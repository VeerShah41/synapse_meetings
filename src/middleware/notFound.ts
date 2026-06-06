import type { Request, Response } from 'express';
import { sendError } from '../lib/response';

/** Catch-all for unmatched routes → unified 404 envelope. */
export function notFound(req: Request, res: Response): void {
  sendError(res, 404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`);
}
