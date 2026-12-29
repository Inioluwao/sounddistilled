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

/**
 * The front page. The new store home page has been the front page since 2026-12-29 (Nix: "no just swtich it now").
 * The owner can go back to the old site, and return, from the Launch checklist without a redeploy. The choice is the
 * `frontPage` setting ("new" or "old"); nothing saved means new. The setting used before that day, `newHomePage`, is
 * ignored, so a "no" saved back then can't bring the old site back.
 * Vercel preview builds (VERCEL_ENV=preview) always show the new page. Preview and live share one database.
 */
export const FRONT_PAGE_KEY = "frontPage";
let homeCached: { value: boolean; at: number } | null = null;

export async function newHomeIsOn(): Promise<boolean> {
  return previewShowsNewHome() || (await storedNewHome());
}

/** The Launch checklist's switch as saved, which is what the live site follows. */
export async function storedNewHome(): Promise<boolean> {
  if (homeCached && Date.now() - homeCached.at < CACHE_MS) return homeCached.value;
  try {
    const row = await db.setting.findUnique({ where: { key: FRONT_PAGE_KEY } });
    homeCached = { value: row?.value !== "old", at: Date.now() };
  } catch {
    homeCached = { value: homeCached?.value ?? true, at: Date.now() };
  }
  return homeCached.value;
}

export async function setNewHome(on: boolean) {
  const value = on ? "new" : "old";
  await db.setting.upsert({ where: { key: FRONT_PAGE_KEY }, update: { value }, create: { key: FRONT_PAGE_KEY, value } });
  homeCached = { value: on, at: Date.now() };
}

/** True on Vercel preview builds, which always show the new home page. */
export function previewShowsNewHome() {
  return process.env.VERCEL_ENV === "preview";
}
