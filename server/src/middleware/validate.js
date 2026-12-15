import { validationError } from '../core/errors.js';

/**
 * Checks params, query and body against zod schemas.
 * The checked values are placed in req.valid.params / .query / .body.
 * Handlers must read from req.valid, never from the raw request.
 */
export function validate(schemas) {
  return (req, _res, next) => {
    const valid = {};
    for (const part of ['params', 'query', 'body']) {
      if (!schemas[part]) continue;
      const result = schemas[part].safeParse(req[part] ?? {});
      if (!result.success) {
        return next(
          validationError(result.error.issues.map((i) => ({ in: part, field: i.path.join('.'), message: i.message }))),
        );
      }
      valid[part] = result.data;
    }
    req.valid = valid;
    return next();
  };
}
