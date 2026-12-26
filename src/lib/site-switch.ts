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
 * Launch switch for the front page, kept as the `newHomePage` setting so the owner can flip it from the
 * Launch checklist without a redeploy. USE_NEW_HOME_PAGE=true in Vercel still forces it on, and preview
 * builds (VERCEL_ENV=preview) always show it. Preview and live share one database, so a setting can't do that.
 */
export const NEW_HOME_KEY = "newHomePage";
let homeCached: { value: boolean; at: number } | null = null;

export async function newHomeIsOn(): Promise<boolean> {
  if (process.env.USE_NEW_HOME_PAGE === "true") return true;
  // Vercel preview builds always show the new home page so it can be reviewed (day 8). The live site waits for the switch.
  if (previewShowsNewHome()) return true;
  return storedNewHome();
}

/** The Launch checklist's switch as saved, which is what the live site follows. */
export async function storedNewHome(): Promise<boolean> {
  if (homeCached && Date.now() - homeCached.at < CACHE_MS) return homeCached.value;
  try {
    const row = await db.setting.findUnique({ where: { key: NEW_HOME_KEY } });
    homeCached = { value: row?.value === "yes", at: Date.now() };
  } catch {
    homeCached = { value: homeCached?.value ?? false, at: Date.now() };
  }
  return homeCached.value;
}

export async function setNewHome(on: boolean) {
  const value = on ? "yes" : "no";
  await db.setting.upsert({ where: { key: NEW_HOME_KEY }, update: { value }, create: { key: NEW_HOME_KEY, value } });
  homeCached = { value: on, at: Date.now() };
}

/** True on Vercel preview builds, which always show the new home page. */
export function previewShowsNewHome() {
  return process.env.VERCEL_ENV === "preview";
}
