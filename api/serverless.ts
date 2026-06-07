import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

const app = createApp();

// Ensure the database is ready (run migrations on cold start)
let migrated = false;
async function ensureDb() {
  if (migrated) return;
  await prisma.$connect();
  migrated = true;
}

export default async function handler(req: any, res: any) {
  await ensureDb();
  return app(req, res);
}
