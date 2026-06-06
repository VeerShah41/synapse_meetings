import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { sendError } from '../lib/response';

/**
 * Rate limiting (bonus). A general limiter for the whole API plus a stricter one
 * for auth endpoints to blunt credential stuffing. Disabled under NODE_ENV=test
 * so the suite isn't throttled. Responses use the unified error envelope.
 */
const handler = (_req: Request, res: Response): void => {
  sendError(res, 429, 'RATE_LIMITED', 'Too many requests, please slow down');
};

export const apiRateLimiter = rateLimit({
  windowMs: 60_000,
  limit: env.isTest ? 100_000 : 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: env.isTest ? 100_000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler,
});
