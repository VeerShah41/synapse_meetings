import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';
import { sendError } from '../lib/response';

/**
 * Centralized / global error handler. Translates every thrown value into the
 * unified error envelope. Known error types map to clean status codes; anything
 * unexpected becomes a 500 without leaking internals to the client (but is logged
 * in full with the traceId). The app fails gracefully — bad input never crashes it.
 */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  // Body-parser malformed JSON
  if (err instanceof SyntaxError && 'body' in err) {
    sendError(res, 400, 'BAD_REQUEST', 'Malformed JSON in request body');
    return;
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) req.log?.error({ err }, err.message);
    else req.log?.warn({ code: err.code, details: err.details }, err.message);
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  if (err instanceof ZodError) {
    sendError(res, 400, 'VALIDATION_ERROR', 'Request validation failed', err.issues);
    return;
  }

  // Prisma known errors → friendly mappings
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      sendError(res, 409, 'CONFLICT', 'A record with these unique values already exists');
      return;
    }
    if (err.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'Requested record was not found');
      return;
    }
    req.log?.error({ err, prismaCode: err.code }, 'Prisma known request error');
    sendError(res, 400, 'BAD_REQUEST', 'Database request could not be processed');
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    sendError(res, 400, 'BAD_REQUEST', 'Invalid data for database operation');
    return;
  }

  // Unknown → 500, logged in full, generic message to client
  req.log?.error({ err }, 'Unhandled error');
  const message = err instanceof Error ? err.message : 'Unexpected error';
  sendError(
    res,
    500,
    'INTERNAL_ERROR',
    process.env.NODE_ENV === 'production' ? 'Internal server error' : message,
  );
}
