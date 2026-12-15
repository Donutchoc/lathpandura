import { randomBytes } from 'node:crypto';
import { config } from '../config.js';
import { db } from '../db.js';
import { recordAudit } from '../audit.js';
import { badRequest, conflict, notFound, unauthorized } from '../errors.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { hashToken, newRefreshToken, signAccessToken } from './tokens.js';

const USER_COLUMNS = 'u.id, u.username, u.email, u.full_name, u.phone, u.role_key as role, u.is_active';

// Verified when the user does not exist, so both cases take the same time.
const dummyHash = hashPassword(randomBytes(16).toString('hex'));

const publicUser = ({ id, username, email, fullName, phone, role }) => ({ id, username, email, fullName, phone, role });
const actorOf = (user) => ({ id: user.id, name: user.fullName });

async function issueRefreshToken(q, userId) {
  const { token, hash } = newRefreshToken();
  await q.query(
    `insert into refresh_tokens (user_id, token_hash, expires_at)
     values ($1, $2, now() + make_interval(days => $3::integer))`,
    [userId, hash, config.refreshTokenTtlDays],
  );
  return token;
}

const session = (user, refreshToken) => ({
  user: publicUser(user),
  accessToken: signAccessToken(user),
  refreshToken,
});

export async function login({ identifier, password }) {
  const { rows } = await db.query(
    `select ${USER_COLUMNS}, u.password_hash from users u
     where lower(u.username) = $1 or lower(u.email) = $1 limit 1`,
    [identifier.toLowerCase()],
  );
  const user = rows[0];
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? (await dummyHash));
  // One message for every failure, so nobody can test which usernames exist.
  if (!user || !passwordOk || !user.isActive) {
    throw unauthorized('INVALID_CREDENTIALS', 'Invalid username/email or password.');
  }

  return db.tx(async (q) => {
    await q.query('update users set last_login_at = now() where id = $1', [user.id]);
    const refreshToken = await issueRefreshToken(q, user.id);
    await recordAudit(q, { actor: actorOf(user), action: 'auth.login', entityType: 'user', entityId: user.id, entityLabel: user.username });
    return session(user, refreshToken);
  });
}

/**
 * Exchanges a refresh token for a new one (rotation). A token that was
 * replaced more than 30 seconds ago and shows up again is treated as stolen:
 * every session of that user is closed.
 */
export async function refresh(refreshToken) {
  if (!refreshToken) throw unauthorized('SESSION_EXPIRED', 'Your session has ended. Please sign in again.');

  const result = await db.tx(async (q) => {
    const { rows } = await q.query(
      `select rt.id as token_id, ${USER_COLUMNS},
              rt.expires_at <= now() as is_expired,
              rt.revoked_at is not null as is_revoked,
              coalesce(rt.revoked_at < now() - interval '30 seconds', false) as is_reused
       from refresh_tokens rt join users u on u.id = rt.user_id
       where rt.token_hash = $1
       for update of rt`,
      [hashToken(refreshToken)],
    );
    const row = rows[0];
    if (!row || row.isExpired || !row.isActive) return null;
    if (row.isReused) {
      await q.query('update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null', [row.id]);
      return null;
    }
    if (!row.isRevoked) {
      await q.query('update refresh_tokens set revoked_at = now() where id = $1', [row.tokenId]);
    }
    return session(row, await issueRefreshToken(q, row.id));
  });

  if (!result) throw unauthorized('SESSION_EXPIRED', 'Your session has ended. Please sign in again.');
  return result;
}

export async function logout(refreshToken) {
  if (!refreshToken) return;
  await db.query('update refresh_tokens set revoked_at = now() where token_hash = $1 and revoked_at is null', [
    hashToken(refreshToken),
  ]);
}

export async function getProfile(userId) {
  const { rows } = await db.query(`select ${USER_COLUMNS} from users u where u.id = $1 and u.is_active`, [userId]);
  if (!rows[0]) throw notFound('User');
  return publicUser(rows[0]);
}

export async function updateProfile(userId, { fullName, email, phone }) {
  return db.tx(async (q) => {
    const taken = await q.query('select 1 from users where lower(email) = lower($1) and id <> $2', [email, userId]);
    if (taken.rowCount) throw conflict('EMAIL_TAKEN', 'Another user already has this email address.');
    const { rows } = await q.query(
      `update users u set full_name = $2, email = $3, phone = $4 where u.id = $1 and u.is_active
       returning ${USER_COLUMNS}`,
      [userId, fullName, email, phone ?? null],
    );
    if (!rows[0]) throw notFound('User');
    await recordAudit(q, { actor: actorOf(rows[0]), action: 'profile.update', entityType: 'user', entityId: userId, entityLabel: rows[0].username });
    return publicUser(rows[0]);
  });
}

/** Changes the password, closes every other session and starts a new one. */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const { rows } = await db.query(`select ${USER_COLUMNS}, u.password_hash from users u where u.id = $1 and u.is_active`, [userId]);
  const user = rows[0];
  if (!user) throw notFound('User');
  if (!(await verifyPassword(currentPassword, user.passwordHash))) {
    throw badRequest('Your current password is not correct.', [{ field: 'currentPassword', message: 'Current password is not correct' }]);
  }
  const passwordHash = await hashPassword(newPassword);

  return db.tx(async (q) => {
    await q.query('update users set password_hash = $2, password_changed_at = now() where id = $1', [userId, passwordHash]);
    await q.query('update refresh_tokens set revoked_at = now() where user_id = $1 and revoked_at is null', [userId]);
    const refreshToken = await issueRefreshToken(q, userId);
    await recordAudit(q, { actor: actorOf(user), action: 'profile.change_password', entityType: 'user', entityId: userId, entityLabel: user.username });
    return session(user, refreshToken);
  });
}
