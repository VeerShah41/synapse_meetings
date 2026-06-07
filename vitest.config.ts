import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'],
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'file:./test.db',
      JWT_SECRET: 'test-secret',
      JWT_EXPIRES_IN: '1h',
      LLM_PROVIDER: 'heuristic',
      NOTIFICATION_CHANNEL: 'console',
      REMINDER_ENABLED: 'false',
      LOG_LEVEL: 'silent',
    },
    pool: 'forks', // isolate the shared SQLite client per worker
    fileParallelism: false, // single SQLite file — run suites sequentially
    hookTimeout: 30_000,
    testTimeout: 30_000,
  },
});
