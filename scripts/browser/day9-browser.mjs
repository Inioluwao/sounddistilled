// Day 9 browser checks: hero holds only the title, tagline, Shop now and the speaker; Pause / Play for the animation
// (3D scene and the CSS level meter, by keyboard, remembered after reload, hidden with reduced motion); filters sit in
// the page on desktop with no Filters button, and phones keep the button; axe on home and shop.
// Needs playwright-core and axe-core, and CHROME=<headless shell>.
// Usage: BASE_URL=http://localhost:3000 CHROME=... SHOTS=/tmp/shots node scripts/browser/day9-browser.mjs
import { chromium } from "playwright-core";
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(import.meta.url);
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "/tmp/shots";
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
async function axe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`));
  ok(res.length === 0, `axe: ${label}${res.length ? "\n    " + res.join("\n    ") : ""}`);
}

// Hero contents (Nix 2026-12-26 15:12 Lagos: "Yes, just those").
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/home`);
  const hero = page.locator(".h2-hero");
  ok((await hero.locator("h1").textContent()) === "Welcome to Soundistilled Ventures", "hero: title");
  ok(await hero.getByRole("link", { name: "Shop now" }).isVisible(), "hero: Shop now");
  const links = await hero.getByRole("link").count();
  ok(links === 1 && (await hero.locator("form, input").count()) === 0, "hero: no other links or search box");
  ok(!(await hero.textContent()).includes("Lagos"), "hero: no location");
  ok((await page.locator(".h2-cta").textContent()).includes("Lagos, Nigeria"), "location shows in the contact section");
  await ctx.close();
}

// Pause / Play, with the 3D scene and with the level meter (forced colours never start the 3D scene).
for (const forced of [false, true]) {
  const name = forced ? "level meter" : "3D scene";
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, forcedColors: forced ? "active" : "none" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${BASE}/home`);
  if (!forced) await page.waitForSelector(".h2-scene.is-live canvas", { timeout: 15000 });
  const pause = page.getByRole("button", { name: "Pause animation" });
  await pause.waitFor();
  ok(true, `${name}: Pause animation button`);
  // Icon only (Nix 2026-12-27), with the name kept for screen readers and a comfortable touch size.
  const look = await pause.evaluate((b) => {
    const r = b.getBoundingClientRect();
    const words = b.querySelector("span").getBoundingClientRect();
    return { w: r.width, h: r.height, words: words.width * words.height, title: b.title };
  });
  ok(look.words <= 1 && look.w >= 44 && look.w <= 56 && look.h === look.w && look.title === "Pause animation", `${name}: icon only, ${look.w}x${look.h} px`);
  await pause.focus();
  await page.keyboard.press("Enter");
  ok(await page.getByRole("button", { name: "Play animation" }).isVisible(), `${name}: Enter pauses, button says Play`);
  if (forced) {
    ok((await page.evaluate(() => getComputedStyle(document.querySelector(".h2-meter span")).animationPlayState)) === "paused", "level meter stops");
  } else {
    await page.waitForTimeout(300);
    const a = await page.locator(".h2-scene").screenshot();
    await page.waitForTimeout(700);
    const b = await page.locator(".h2-scene").screenshot();
    ok(a.equals(b), "3D scene stops moving");
    await page.screenshot({ path: `${SHOTS}/day9-home-paused.png` });
  }
  await page.reload();
  await page.getByRole("button", { name: "Play animation" }).waitFor({ timeout: 10000 }).then(() => ok(true, `${name}: paused choice kept after reload`), () => ok(false, `${name}: paused choice kept after reload`));
  await page.getByRole("button", { name: "Play animation" }).press("Space");
  ok(await page.getByRole("button", { name: "Pause animation" }).isVisible(), `${name}: Space plays again`);
  if (!forced) {
    await page.waitForTimeout(300);
    const a = await page.locator(".h2-scene").screenshot();
    await page.waitForTimeout(700);
    const b = await page.locator(".h2-scene").screenshot();
    ok(!a.equals(b), "3D scene moves again after Play");
    await axe(page, "desktop home");
  }
  ok(errors.length === 0, `${name}: no script errors${errors.length ? " " + errors.join(" | ") : ""}`);
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/home`);
  await page.waitForTimeout(800);
  ok((await page.getByRole("button", { name: /animation/ }).count()) === 0, "reduced motion: still picture, no Pause button");
  await ctx.close();
}

// Filters: in the page on desktop (Nix 2026-12-26: "no need for filter dialog on desktop"); phones keep the button.
for (const [name, opts] of [
  ["desktop", { viewport: { width: 1366, height: 900 } }],
  ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
]) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(`${BASE}/shop`);
  const button = await page.getByRole("button", { name: /^Filters/ }).isVisible();
  const form = await page.getByRole("form", { name: "Filter products" }).isVisible();
  const menu = await page.getByRole("button", { name: /^Menu/ }).isVisible();
  if (name === "desktop") ok(!button && form && !menu, "desktop: filters in the page, no Filters or Menu button");
  else ok(button && !form && menu, "phone: Filters and Menu buttons open side panels");
  await page.screenshot({ path: `${SHOTS}/day9-${name}-shop.png` });
  await axe(page, `${name} shop`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(overflow <= 0, `${name} shop: no sideways scrolling`);
  await page.goto(`${BASE}/home`);
  await axe(page, `${name} home`);
  ok((await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0, `${name} home: no sideways scrolling`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
