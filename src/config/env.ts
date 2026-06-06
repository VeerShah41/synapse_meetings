import dotenv from 'dotenv';

dotenv.config();

/** Read an env var with a fallback; trims whitespace. */
function str(key: string, fallback = ''): string {
  const v = process.env[key];
  return v === undefined || v === '' ? fallback : v.trim();
}

function bool(key: string, fallback: boolean): boolean {
  const v = process.env[key];
  if (v === undefined || v === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase());
}

function int(key: string, fallback: number): number {
  const v = process.env[key];
  const n = v ? Number.parseInt(v, 10) : NaN;
  return Number.isFinite(n) ? n : fallback;
}

export type LlmProvider =
  | 'anthropic'
  | 'openai'
  | 'groq'
  | 'gemini'
  | 'openrouter'
  | 'heuristic';

export type NotificationChannel = 'slack' | 'discord' | 'telegram' | 'console';

export const env = {
  nodeEnv: str('NODE_ENV', 'development'),
  isProd: str('NODE_ENV', 'development') === 'production',
  isTest: str('NODE_ENV', 'development') === 'test',
  port: int('PORT', 4000),
  corsOrigin: str('CORS_ORIGIN', '*'),
  logLevel: str('LOG_LEVEL', 'info'),

  jwt: {
    secret: str('JWT_SECRET', 'dev-super-secret-change-me'),
    expiresIn: str('JWT_EXPIRES_IN', '7d'),
  },

  databaseUrl: str('DATABASE_URL', 'file:./dev.db'),

  llm: {
    provider: str('LLM_PROVIDER', 'heuristic') as LlmProvider,
    model: str('LLM_MODEL', ''),
    anthropicKey: str('ANTHROPIC_API_KEY'),
    openaiKey: str('OPENAI_API_KEY'),
    groqKey: str('GROQ_API_KEY'),
    geminiKey: str('GEMINI_API_KEY'),
    openrouterKey: str('OPENROUTER_API_KEY'),
  },

  notifications: {
    channel: str('NOTIFICATION_CHANNEL', 'console') as NotificationChannel,
    slackWebhookUrl: str('SLACK_WEBHOOK_URL'),
    discordWebhookUrl: str('DISCORD_WEBHOOK_URL'),
    telegramBotToken: str('TELEGRAM_BOT_TOKEN'),
    telegramChatId: str('TELEGRAM_CHAT_ID'),
  },

  reminder: {
    cron: str('REMINDER_CRON', '* * * * *'),
    enabled: bool('REMINDER_ENABLED', true),
    // Don't re-notify the same action item more often than this (anti-spam).
    cooldownMinutes: int('REMINDER_COOLDOWN_MINUTES', 1440),
  },

  evaluation: {
    candidateName: str('CANDIDATE_NAME', 'Your Name'),
    candidateEmail: str('CANDIDATE_EMAIL', 'you@example.com'),
    repositoryUrl: str(
      'REPOSITORY_URL',
      'https://github.com/your-username/hintro-meeting-intelligence',
    ),
    deployedUrl: str('DEPLOYED_URL', 'https://your-deployment.example.com'),
  },
} as const;

/** Human-readable label for the active external integration (for /api/evaluation). */
export function activeIntegrationLabel(): string {
  switch (env.notifications.channel) {
    case 'slack':
      return 'Slack Webhook';
    case 'discord':
      return 'Discord Webhook';
    case 'telegram':
      return 'Telegram Bot API';
    default:
      return 'Console (no external channel configured)';
  }
}
