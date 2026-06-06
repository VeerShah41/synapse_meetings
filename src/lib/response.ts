import type { Response } from 'express';
import type { ErrorCode } from './errors';

/**
 * Unified API response envelope. EVERY response (success or error) carries the
 * request's traceId and a boolean `success`, exactly as specified in the brief.
 */
export interface SuccessEnvelope<T> {
  traceId: string;
  success: true;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ErrorEnvelope {
  traceId: string;
  success: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

function traceIdOf(res: Response): string {
  return (res.locals.traceId as string) ?? 'unknown';
}

/** Send a success envelope. `meta` is for pagination and similar side-channel data. */
export function sendSuccess<T>(
  res: Response,
  data: T,
  status = 200,
  meta?: Record<string, unknown>,
): Response {
  const body: SuccessEnvelope<T> = {
    traceId: traceIdOf(res),
    success: true,
    data,
    ...(meta ? { meta } : {}),
  };
  return res.status(status).json(body);
}

/** Send an error envelope. Used by the global error handler. */
export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
): Response {
  const body: ErrorEnvelope = {
    traceId: traceIdOf(res),
    success: false,
    error: { code, message, ...(details !== undefined ? { details } : {}) },
  };
  return res.status(status).json(body);
}
