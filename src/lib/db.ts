import { PrismaClient } from "@prisma/client";
import { resolveDatabaseUrls } from "./database-url";

// Reuse one client during development hot reloads.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const { pooled } = resolveDatabaseUrls();
  return new PrismaClient(pooled ? { datasourceUrl: pooled.value } : undefined);
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
