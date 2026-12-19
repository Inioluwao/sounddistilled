/**
 * Run a command with DATABASE_URL and DATABASE_URL_UNPOOLED filled in from
 * whichever Postgres variables the host provides (see src/lib/database-url.ts).
 * Usage: tsx scripts/with-db-env.ts prisma migrate deploy
 */
import { spawnSync } from "node:child_process";
import { resolveDatabaseUrls } from "../src/lib/database-url";

const { pooled, direct } = resolveDatabaseUrls();
if (!pooled || !direct) {
  console.error(
    "\nNo Postgres connection found. In Vercel, open Storage, create or pick a Neon database,\n" +
      "and connect it to this project (Production and Preview). It adds DATABASE_URL.\n" +
      "Accepted names: DATABASE_URL, POSTGRES_PRISMA_URL, POSTGRES_URL (optionally prefixed).\n",
  );
  process.exit(1);
}
console.log(`Database: using ${pooled.name} (app) and ${direct.name} (migrations).`);

const env: NodeJS.ProcessEnv = { ...process.env, DATABASE_URL: pooled.value, DATABASE_URL_UNPOOLED: direct.value };
// Migrations take a lock that some connection poolers don't support; skip it when
// only a pooled connection is available.
if (direct.name === pooled.name) env.PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK = "1";

const [command, ...args] = process.argv.slice(2);
const result = spawnSync(command, args, { stdio: "inherit", env, shell: process.platform === "win32" });
process.exit(result.status ?? 1);
