import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../middleware/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { sendSuccess } from '../../lib/response';
import { prisma } from '../../lib/prisma';
import { runReminderPass } from '../../jobs/reminderService';

export const remindersRouter = Router();

remindersRouter.use(requireAuth);

/**
 * Manually trigger one reminder pass (the same logic the cron scheduler runs).
 * Useful for demos / evaluation so the external integration can be exercised
 * on demand without waiting for the next scheduled tick.
 */
remindersRouter.post(
  '/run',
  asyncHandler(async (req, res) => {
    const summary = await runReminderPass();
    req.log.info(summary, 'manual reminder pass triggered');
    sendSuccess(res, summary);
  }),
);

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** Reminder history scoped to the caller's own action items. */
remindersRouter.get(
  '/',
  validate({ query: listQuery }),
  asyncHandler(async (req, res) => {
    const { page, limit } = req.query as unknown as z.infer<typeof listQuery>;
    const where = { actionItem: { ownerId: req.user!.sub } };

    const [total, rows] = await Promise.all([
      prisma.reminder.count({ where }),
      prisma.reminder.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const items = rows.map((r) => ({
      id: r.id,
      actionItemId: r.actionItemId,
      channel: r.channel,
      status: r.status,
      message: r.message,
      detail: r.detail,
      createdAt: r.createdAt.toISOString(),
    }));

    sendSuccess(res, items, 200, {
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    });
  }),
);
