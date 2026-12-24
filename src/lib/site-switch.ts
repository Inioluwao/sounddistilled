import { db } from "./db";

/**
 * The owner's "Turn the site off" switch (Nix 2026-12-23: "disable site with 404 (in case client does
 * not pay maintenance)"). Kept as the `siteOff` setting. While it is on, every public page answers 404
 * and only the owner can sign in to the admin. Read through a short cache because the proxy asks on
 * every request; other servers pick a change up within CACHE_MS.
 */
export const SITE_OFF_KEY = "siteOff";
const CACHE_MS = 15_000;
let cached: { value: boolean; at: number } | null = null;

export async function siteIsOff(): Promise<boolean> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  try {
    const row = await db.setting.findUnique({ where: { key: SITE_OFF_KEY } });
    cached = { value: row?.value === "yes", at: Date.now() };
  } catch {
    // If the database can't be read, keep the last known answer (or leave the site on).
    cached = { value: cached?.value ?? false, at: Date.now() };
  }
  return cached.value;
}

export async function setSiteOff(off: boolean) {
  await db.setting.upsert({ where: { key: SITE_OFF_KEY }, update: { value: off ? "yes" : "no" }, create: { key: SITE_OFF_KEY, value: off ? "yes" : "no" } });
  cached = { value: off, at: Date.now() };
}
