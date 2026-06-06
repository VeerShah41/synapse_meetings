import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger';

/**
 * Structured request logging. Builds a request-scoped child logger carrying the
 * traceId, method and path, then logs a single line on response finish including
 * the response status and duration in milliseconds.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = process.hrtime.bigint();

  req.log = logger.child({ traceId: req.traceId, method: req.method, path: req.originalUrl });

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const payload = {
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    };
    if (res.statusCode >= 500) {
      req.log.error(payload, 'request completed');
    } else if (res.statusCode >= 400) {
      req.log.warn(payload, 'request completed');
    } else {
      req.log.info(payload, 'request completed');
    }
  });

  next();
}
