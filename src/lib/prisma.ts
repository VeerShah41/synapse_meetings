import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

/**
 * Single PrismaClient instance for the process. Reused across the test suite
 * via a global to avoid exhausting connections during hot reload.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.isProd ? ['warn', 'error'] : ['warn', 'error'],
  });

if (!env.isProd) globalForPrisma.prisma = prisma;
