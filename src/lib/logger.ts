import pino from 'pino';
import { env } from '../config/env';

/**
 * Structured JSON logger. In development we pretty-print; in production we emit
 * raw JSON lines (one object per line) so log aggregators can parse them.
 *
 * Every log line carries a timestamp. Request-scoped logs additionally carry
 * traceId / method / path / status via a child logger (see requestLogger).
 */
export const logger = pino({
  level: env.isTest ? 'silent' : env.logLevel,
  base: { service: 'hintro-meeting-intelligence' },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  ...(env.isProd
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname,service' },
        },
      }),
});

export type Logger = typeof logger;
