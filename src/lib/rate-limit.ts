import "server-only";
import { headers } from "next/headers";
import { db } from "./db";

/** The visitor's IP address as Vercel passes it on. */
export async function visitorIp() {
  return (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** How many tries `key` has made in the last `windowMs`. */
export async function recentHits(key: string, windowMs: number) {
  return db.rateHit.count({ where: { key, at: { gt: new Date(Date.now() - windowMs) } } });
}

/** Records one try for `key`, and now and then clears tries older than a day. */
export async function recordHit(key: string) {
  await db.rateHit.create({ data: { key } });
  if (Math.random() < 0.05) {
    await db.rateHit.deleteMany({ where: { at: { lt: new Date(Date.now() - 86_400_000) } } }).catch(() => null);
  }
}

export async function clearHits(key: string) {
  await db.rateHit.deleteMany({ where: { key } });
}

/**
 * Records a try and says whether `key` was already at `limit` tries within `windowMs`
 * (true = refuse this one).
 */
export async function tooMany(key: string, limit: number, windowMs: number) {
  const count = await recentHits(key, windowMs);
  await recordHit(key);
  return count >= limit;
}
