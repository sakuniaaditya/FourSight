import { badRequest } from '../lib/errors.js';

/**
 * Validates and replaces req[part] with the parsed (sanitized) value.
 * Unknown keys are stripped by zod's default object behaviour.
 */
export const validate = (schema, part = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[part] ?? {});
  if (!result.success) {
    return next(badRequest('Validation failed', result.error.flatten()));
  }
  if (part === 'query') req.validatedQuery = result.data;
  else req[part] = result.data;
  next();
};
