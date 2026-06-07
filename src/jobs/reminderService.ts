import { env } from '../config/env';
import { logger } from '../lib/logger';
import { prisma } from '../lib/prisma';
import { overdueWhere } from '../modules/actionItems/actionItems.service';
import { sendNotification } from '../notifications/notifier';

export interface ReminderRunSummary {
  checkedAt: string;
  overdue: number;
  sent: number;
  failed: number;
  skipped: number; // within cooldown window
}

function buildReminderMessage(item: {
  task: string;
  assignee: string | null;
  dueDate: Date | null;
}): string {
  const due = item.dueDate ? item.dueDate.toISOString().slice(0, 10) : 'unknown';
  return [`Reminder: ${item.task}`, `Assigned To: ${item.assignee ?? 'Unassigned'}`, `Due Date: ${due}`].join('\n');
}

/**
 * One pass of the reminder workflow:
 *   1. find overdue action items (status != COMPLETED AND dueDate < now)
 *   2. skip any reminded within the cooldown window (anti-spam)
 *   3. send a reminder through the external integration
 *   4. record every attempt in the reminder history (SENT / FAILED)
 *
 * Pure and idempotent enough to be called by the cron scheduler or directly from
 * tests / an admin trigger.
 */
export async function runReminderPass(now: Date = new Date()): Promise<ReminderRunSummary> {
  const cooldownCutoff = new Date(now.getTime() - env.reminder.cooldownMinutes * 60_000);

  const overdueItems = await prisma.actionItem.findMany({
    where: overdueWhere(now),
    include: {
      reminders: { where: { status: 'SENT' }, orderBy: { createdAt: 'desc' }, take: 1 },
    },
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const item of overdueItems) {
    const lastSent = item.reminders[0]?.createdAt;
    if (lastSent && lastSent.getTime() > cooldownCutoff.getTime()) {
      skipped++;
      continue;
    }

    const message = buildReminderMessage(item);
    const result = await sendNotification(message);

    await prisma.reminder.create({
      data: {
        actionItemId: item.id,
        channel: result.channel,
        status: result.ok ? 'SENT' : 'FAILED',
        message,
        detail: result.detail ?? null,
      },
    });

    if (result.ok) sent++;
    else failed++;
  }

  const summary: ReminderRunSummary = {
    checkedAt: now.toISOString(),
    overdue: overdueItems.length,
    sent,
    failed,
    skipped,
  };

  if (overdueItems.length > 0) {
    logger.info(summary, 'reminder pass complete');
  }
  return summary;
}
