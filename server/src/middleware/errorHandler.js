import { AppError, notFound } from '../core/errors.js';
import { logger } from '../core/logger.js';

export function notFoundHandler(_req, _res, next) {
  next(notFound('This address'));
}

// Database errors that have a safe, general meaning for the caller.
const PG_ERRORS = {
  23505: [409, 'DUPLICATE', 'This record already exists.'],
  23503: [409, 'IN_USE', 'This record is linked to other records.'],
  23514: [400, 'BAD_REQUEST', 'A value is outside the allowed range.'],
  '22P02': [400, 'BAD_REQUEST', 'A value has the wrong format.'],
};

/** The only place that turns errors into responses. Never leaks internals. */
export function errorHandler(err, req, res, _next) {
  let error = err;

  if (!(error instanceof AppError)) {
    if (err.type === 'entity.parse.failed') {
      error = new AppError(400, 'BAD_REQUEST', 'The request body is not valid JSON.');
    } else if (err.type === 'entity.too.large') {
      error = new AppError(413, 'TOO_LARGE', 'The request is too large.');
    } else if (PG_ERRORS[err.code]) {
      const [status, code, message] = PG_ERRORS[err.code];
      logger.warn({ err, path: req.path }, 'Database constraint error');
      error = new AppError(status, code, message);
    } else {
      logger.error({ err, path: req.path, method: req.method }, 'Unhandled error');
      error = new AppError(500, 'INTERNAL_ERROR', 'Something went wrong. Please try again.');
    }
  }

  res.status(error.status).json({
    error: { code: error.code, message: error.message, details: error.details },
  });
}
