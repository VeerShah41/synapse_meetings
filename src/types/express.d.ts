import type { Logger } from 'pino';
import type { JwtClaims } from '../lib/jwt';

declare global {
  namespace Express {
    interface Request {
      /** Per-request trace identifier (incoming X-Trace-Id header or generated). */
      traceId: string;
      /** Request-scoped child logger carrying traceId/method/path. */
      log: Logger;
      /** Authenticated user, populated by the auth guard. */
      user?: JwtClaims;
    }
  }
}

export {};
