import type { Request } from 'express';
import rateLimit, { type Options } from 'express-rate-limit';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';

const skipInTest = (): boolean => env.NODE_ENV === 'test';

function emailKey(req: Request): string {
  const body = req.body as { email?: unknown } | undefined;
  return typeof body?.email === 'string' ? body.email.toLowerCase() : '';
}

const rejectHandler: Options['handler'] = (_req, _res, next) => {
  next(new AppError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.'));
};

/** 5 attempts / 15 min, keyed by IP + email. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  keyGenerator: (req) => `${req.ip ?? 'unknown'}:${emailKey(req)}`,
  handler: rejectHandler,
});

/** 1 request / 60 s, keyed by email. */
export const resendLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 1,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInTest,
  keyGenerator: (req) => emailKey(req),
  handler: rejectHandler,
});
