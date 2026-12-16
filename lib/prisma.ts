import "server-only";

import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  jobmailPrisma?: PrismaClient;
};

/**
 * Lazily create one Prisma client per server runtime.
 * DATABASE_URL must be the pooled Neon connection string (-pooler hostname).
 */
export function getPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing. Add the pooled Neon connection string to .env.local."
    );
  }

  if (!globalForPrisma.jobmailPrisma) {
    const adapter = new PrismaNeon({ connectionString });
    globalForPrisma.jobmailPrisma = new PrismaClient({ adapter });
  }

  return globalForPrisma.jobmailPrisma;
}
