import { rateLimit } from 'express-rate-limit';
import { config } from '../core/config.js';
import { AppError } from '../core/errors.js';

const tooMany = (message) => (_req, _res, next) => next(new AppError(429, 'TOO_MANY_REQUESTS', message));

const base = { standardHeaders: 'draft-7', legacyHeaders: false, skip: () => config.isTest };

/** Slows down password guessing. */
export const loginLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  handler: tooMany('Too many attempts. Please wait 15 minutes and try again.'),
});

/** General protection for the whole API. */
export const apiLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 600,
  handler: tooMany('Too many requests. Please slow down.'),
});
