import { db } from '../db.js';
import { notFound } from '../errors.js';
import { offsetOf, paginate } from '../sql.js';

/** Sends one notification. Pass q to make it part of the caller's transaction. */
export async function notifyUser(q, userId, { type, title, body = '', entityType = null, entityId = null }) {
  if (!userId) return;
  await q.query(
    `insert into notifications (recipient_user_id, type, title, body, entity_type, entity_id)
     values ($1, $2, $3, $4, $5, $6)`,
    [userId, type, title, body, entityType, entityId == null ? null : String(entityId)],
  );
}

/** Sends the notification to every active user with the role. */
export async function notifyRole(q, role, { type, title, body = '', entityType = null, entityId = null }) {
  await q.query(
    `insert into notifications (recipient_user_id, type, title, body, entity_type, entity_id)
     select u.id, $2, $3, $4, $5, $6 from users u where u.role_key = $1 and u.is_active`,
    [role, type, title, body, entityType, entityId == null ? null : String(entityId)],
  );
}

export async function list(userId, { page, limit, unread }) {
  const { rows } = await db.query(
    `select n.id, n.type, n.title, n.body, n.entity_type, n.entity_id, n.read_at, n.created_at,
            count(*) over() as total_count
     from notifications n
     where n.recipient_user_id = $1 and ($2::boolean is not true or n.read_at is null)
     order by n.created_at desc, n.id desc
     limit $3 offset $4`,
    [userId, unread ?? null, limit, offsetOf({ page, limit })],
  );
  return paginate(rows, { page, limit });
}

export async function unreadCount(userId) {
  const { rows } = await db.query(
    'select count(*) as count from notifications where recipient_user_id = $1 and read_at is null',
    [userId],
  );
  return rows[0].count;
}

export async function markRead(userId, notificationId) {
  const { rowCount } = await db.query(
    'update notifications set read_at = coalesce(read_at, now()) where id = $1 and recipient_user_id = $2',
    [notificationId, userId],
  );
  if (!rowCount) throw notFound('Notification');
}

export async function markAllRead(userId) {
  await db.query('update notifications set read_at = now() where recipient_user_id = $1 and read_at is null', [userId]);
}
