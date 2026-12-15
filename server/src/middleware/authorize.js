import { forbidden, unauthorized } from '../core/errors.js';

/** Allows only the listed roles. Use after authenticate. */
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    return next();
  };
}
