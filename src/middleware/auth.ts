import type { NextFunction, Request, Response } from 'express';
import { Unauthorized } from '../lib/errors';
import { verifyToken } from '../lib/jwt';

/**
 * JWT auth guard for protected routes. Expects `Authorization: Bearer <token>`.
 * Populates req.user on success; throws UNAUTHORIZED otherwise (handled globally).
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization') ?? '';
  const [scheme, token] = header.split(' ');

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw Unauthorized('Missing or malformed Authorization header. Use: Bearer <token>');
  }

  req.user = verifyToken(token);
  next();
}
