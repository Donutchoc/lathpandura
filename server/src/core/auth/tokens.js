import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const ISSUER = 'lathpandura-api';
const ALGORITHM = 'HS256';

export function signAccessToken(user) {
  return jwt.sign({ role: user.role, name: user.fullName }, config.jwtAccessSecret, {
    algorithm: ALGORITHM,
    issuer: ISSUER,
    subject: String(user.id),
    expiresIn: config.accessTokenTtlMin * 60,
  });
}

/** Throws if the token is missing, changed, expired or signed another way. */
export function verifyAccessToken(token) {
  const payload = jwt.verify(token, config.jwtAccessSecret, { algorithms: [ALGORITHM], issuer: ISSUER });
  return { id: Number(payload.sub), role: payload.role, name: payload.name };
}

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

/** A random refresh token. Only its hash is stored in the database. */
export function newRefreshToken() {
  const token = randomBytes(48).toString('base64url');
  return { token, hash: hashToken(token) };
}
