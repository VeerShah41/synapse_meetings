import path from 'node:path';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { openapiSpec } from './docs/openapi';
import { apiRateLimiter } from './middleware/rateLimit';
import { errorHandler } from './middleware/errorHandler';
import { notFound } from './middleware/notFound';
import { requestLogger } from './middleware/requestLogger';
import { traceId } from './middleware/traceId';
import { authRouter } from './modules/auth/auth.routes';
import { meetingsRouter } from './modules/meetings/meetings.routes';
import { actionItemsRouter } from './modules/actionItems/actionItems.routes';
import { remindersRouter } from './modules/reminders/reminders.routes';
import { evaluationRouter, healthRouter } from './modules/system/system.routes';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1); // correct client IPs behind a platform proxy (rate limiting)

  // Security headers. CSP disabled so Swagger UI + the bundled dashboard (which
  // use inline styles/scripts) render without a custom policy.
  app.use(helmet({ contentSecurityPolicy: false }));

  // CORS — required for evaluation. "*" or a comma-separated allow-list.
  const origins = env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((o) => o.trim());
  app.use(cors({ origin: origins }));

  // Traceability + structured logging FIRST, so even body-parse failures carry
  // a trace id in their response envelope.
  app.use(traceId);
  app.use(requestLogger);

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Static dashboard (cool UI) at the root.
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // System / discovery (no envelope, no auth).
  app.use('/', healthRouter);

  // API docs — publicly accessible.
  app.get('/openapi.json', (_req, res) => res.json(openapiSpec));
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec, { customSiteTitle: 'Hintro API Docs' }));

  // Business API.
  app.use('/api', apiRateLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/meetings', meetingsRouter);
  app.use('/api/action-items', actionItemsRouter);
  app.use('/api/reminders', remindersRouter);
  app.use('/api', evaluationRouter);

  // 404 + centralized error handling (must be last).
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
