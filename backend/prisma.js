import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL || process.env.DIRECT_URL;
if (!connectionString) {
  console.warn('[Prisma] Neither DATABASE_URL nor DIRECT_URL is set in environment.');
} else if (process.env.VITEST && process.env.ALLOW_PROD_DB_TESTS !== 'true') {
  const isRemoteCloud = /(supabase\.co|supabase\.com|neon\.tech|rds\.amazonaws\.com)/i.test(connectionString);
  const dbPath = connectionString.split('?')[0].split('/').pop() || '';
  if (isRemoteCloud && !/test/i.test(dbPath)) {
    throw new Error(
      `[Prisma Guard] Refusing to run Vitest against non-test cloud database "${dbPath}". Point DATABASE_URL to a test DB or set ALLOW_PROD_DB_TESTS=true.`
    );
  }
}
const adapter = new PrismaPg({
  connectionString: connectionString || '',
  max: Number(process.env.PG_POOL_MAX || 10),
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 15_000,
});

export const prisma = new PrismaClient({
  adapter,
  transactionOptions: {
    maxWait: 10_000,
    timeout: 15_000,
  },
});
