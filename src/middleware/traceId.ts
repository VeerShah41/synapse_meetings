import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';

const TRACE_HEADER = 'x-trace-id';

/**
 * Request traceability: reuse an incoming X-Trace-Id (so callers can correlate
 * across services) or generate a fresh UUID. The id is attached to the request,
 * mirrored into res.locals (consumed by the response envelope) and echoed back
 * in the X-Trace-Id response header.
 */
export function traceId(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.header(TRACE_HEADER);
  const id = incoming && incoming.trim() !== '' ? incoming.trim() : randomUUID();
  req.traceId = id;
  res.locals.traceId = id;
  res.setHeader('X-Trace-Id', id);
  next();
}
