import { Router } from 'express';
import { activeIntegrationLabel, env } from '../../config/env';

/**
 * System / discovery endpoints. These intentionally return RAW bodies (not the
 * unified envelope) to match the literal contracts in the brief — they are
 * consumed by infrastructure/grading tooling, not application clients.
 */
export const healthRouter = Router();

healthRouter.get('/health', (_req, res) => {
  res.json({
    status: 'UP',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

export const evaluationRouter = Router();

evaluationRouter.get('/evaluation', (_req, res) => {
  res.json({
    candidateName: env.evaluation.candidateName,
    email: env.evaluation.candidateEmail,
    repositoryUrl: env.evaluation.repositoryUrl,
    deployedUrl: env.evaluation.deployedUrl,
    externalIntegration: activeIntegrationLabel(),
    features: [
      'Authentication',
      'Meeting Management',
      'AI Analysis',
      'Grounded Citations',
      'Action Item Management',
      'Overdue Detection',
      'Reminder Scheduler',
      'External Integration',
    ],
  });
});
