import { execSync } from 'node:child_process';

/**
 * Runs once before the whole suite: provisions a clean SQLite schema in the test
 * database (prisma/test.db) by force-resetting and pushing the Prisma schema.
 */
export default function setup(): void {
  process.env.DATABASE_URL = 'file:./test.db';
  execSync('npx prisma db push --force-reset --skip-generate', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: 'file:./test.db' },
  });
}
