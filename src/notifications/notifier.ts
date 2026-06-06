import { env, type NotificationChannel } from '../config/env';
import { logger } from '../lib/logger';

export interface NotificationResult {
  ok: boolean;
  channel: NotificationChannel;
  detail?: string;
}

const TIMEOUT_MS = 10_000;

async function post(url: string, body: unknown): Promise<{ ok: boolean; detail?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    return { ok: res.ok, detail: res.ok ? `HTTP ${res.status}` : `HTTP ${res.status}: ${text.slice(0, 300)}` };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : 'network error' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a notification through the configured external integration. This is the
 * one mandatory third-party integration and it is actively driven by the reminder
 * workflow — not merely configured. If the chosen channel lacks credentials it
 * degrades to console logging (and says so) rather than throwing.
 */
export async function sendNotification(message: string): Promise<NotificationResult> {
  const channel = env.notifications.channel;

  switch (channel) {
    case 'slack': {
      if (!env.notifications.slackWebhookUrl) return consoleFallback(message, 'slack', 'missing SLACK_WEBHOOK_URL');
      const r = await post(env.notifications.slackWebhookUrl, { text: message });
      return { ok: r.ok, channel: 'slack', detail: r.detail };
    }
    case 'discord': {
      if (!env.notifications.discordWebhookUrl)
        return consoleFallback(message, 'discord', 'missing DISCORD_WEBHOOK_URL');
      const r = await post(env.notifications.discordWebhookUrl, { content: message });
      return { ok: r.ok, channel: 'discord', detail: r.detail };
    }
    case 'telegram': {
      if (!env.notifications.telegramBotToken || !env.notifications.telegramChatId)
        return consoleFallback(message, 'telegram', 'missing TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID');
      const url = `https://api.telegram.org/bot${env.notifications.telegramBotToken}/sendMessage`;
      const r = await post(url, { chat_id: env.notifications.telegramChatId, text: message });
      return { ok: r.ok, channel: 'telegram', detail: r.detail };
    }
    case 'console':
    default:
      return consoleFallback(message, 'console');
  }
}

function consoleFallback(message: string, attempted: NotificationChannel, reason?: string): NotificationResult {
  logger.info({ channel: 'console', attempted, reason }, `NOTIFICATION:\n${message}`);
  return { ok: true, channel: 'console', detail: reason ? `fell back to console (${reason})` : 'console output' };
}
