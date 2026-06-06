import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny } from 'zod';
import { ValidationError } from '../lib/errors';

interface Schemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

/** Flatten a ZodError into a compact, client-friendly list of field issues. */
function formatZodError(err: ZodError): { field: string; message: string }[] {
  return err.issues.map((i) => ({
    field: i.path.join('.') || '(root)',
    message: i.message,
  }));
}

/**
 * Validates and COERCES request parts against Zod schemas. Parsed values replace
 * the originals (so controllers receive typed, defaulted, trimmed data). Any
 * failure becomes a single VALIDATION_ERROR with per-field details.
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) {
        // req.query is a read-only getter in Express 5-style setups; assign defensively.
        Object.defineProperty(req, 'query', { value: schemas.query.parse(req.query), writable: true });
      }
      if (schemas.body) req.body = schemas.body.parse(req.body);
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(ValidationError('Request validation failed', formatZodError(err)));
        return;
      }
      next(err);
    }
  };
}
