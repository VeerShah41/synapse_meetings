import cron, { type ScheduledTask } from 'node-cron';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { runReminderPass } from './reminderService';

let task: ScheduledTask | null = null;
let running = false; // guard against overlapping passes on slow channels

/** Start the background reminder scheduler (node-cron). No-op if disabled. */
export function startScheduler(): void {
  if (!env.reminder.enabled) {
    logger.info('reminder scheduler disabled (REMINDER_ENABLED=false)');
    return;
  }
  if (!cron.validate(env.reminder.cron)) {
    logger.error({ cron: env.reminder.cron }, 'invalid REMINDER_CRON expression — scheduler not started');
    return;
  }

  task = cron.schedule(env.reminder.cron, async () => {
    if (running) return; // previous pass still in flight
    running = true;
    try {
      await runReminderPass();
    } catch (err) {
      logger.error({ err }, 'reminder pass threw');
    } finally {
      running = false;
    }
  });

  logger.info({ cron: env.reminder.cron, channel: env.notifications.channel }, 'reminder scheduler started');
}

export function stopScheduler(): void {
  task?.stop();
  task = null;
}
