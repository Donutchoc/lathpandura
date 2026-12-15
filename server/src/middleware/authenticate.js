import { verifyAccessToken } from '../core/auth/tokens.js';
import { unauthorized } from '../core/errors.js';

/** Requires a valid access token. Sets req.user = { id, role, name }. */
export function authenticate(req, _res, next) {
  const header = req.headers.authorization ?? '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch {
    return next(unauthorized('TOKEN_INVALID', 'Your session has ended. Please sign in again.'));
  }
}
