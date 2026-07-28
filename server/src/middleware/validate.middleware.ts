import type { NextFunction, Request, Response } from 'express';
import type { z, ZodTypeAny } from 'zod';
import { AppError } from '../utils/app-error';

/**
 * Validates and replaces `req.body` with the parsed (output) result. Runs at the
 * route boundary so controllers/services can trust the shape of the body.
 */
export function validate<S extends ZodTypeAny>(schema: S) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    req.body = parseInput(schema, req.body);
    next();
  };
}

/**
 * Parse arbitrary input (e.g. `req.query`) against a schema, throwing an
 * `AppError` on failure. Returns the schema's output type (defaults applied).
 */
export function parseInput<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const message = result.error.issues.map((issue) => issue.message).join(' ');
    throw new AppError(400, 'VALIDATION_ERROR', message);
  }
  return result.data;
}
