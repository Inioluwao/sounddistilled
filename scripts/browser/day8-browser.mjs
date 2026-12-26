// Day 8 browser checks: new home page (axe on phone and desktop, chooser tabs by keyboard, level meter still when
// reduced motion is asked for), checkout payment tiles and the card payment test page.
// Needs playwright-core and axe-core, and CHROME=<headless shell>.
// Usage: BASE_URL=http://localhost:3000 CHROME=... SHOTS=/tmp/shots node scripts/browser/day8-browser.mjs [product-slug]
import { chromium } from "playwright-core";
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(process.cwd() + "/");
const axeSource = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const BASE = process.env.BASE_URL || "http://localhost:3000";
const SHOTS = process.env.SHOTS || "/tmp/shots";
fs.mkdirSync(SHOTS, { recursive: true });
const slug = process.argv[2] || "test-speaker";
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
const browser = await chromium.launch({ executablePath: process.env.CHROME });

async function axe(page, label) {
  await page.addScriptTag({ content: axeSource });
  const res = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] })).violations.map((v) => `${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}`));
  ok(res.length === 0, `axe: ${label}${res.length ? "\n    " + res.join("\n    ") : ""}`);
}

for (const [name, opts] of [
  ["phone", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }],
  ["desktop", { viewport: { width: 1366, height: 900 } }],
]) {
  const ctx = await browser.newContext({ ...opts, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/home`);
  await page.screenshot({ path: `${SHOTS}/${name}-home.png`, fullPage: true });
  await axe(page, `${name} home`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(overflow <= 0, `${name} home: no sideways scrolling (${overflow}px)`);
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector(".h2-meter span")).animationName);
  ok(anim === "none", `${name} home: meter still with reduced motion`);
  if (name === "phone") {
    await page.getByRole("tab", { name: "Church" }).focus();
    await page.keyboard.press("ArrowRight");
    const sel = await page.evaluate(() => [document.activeElement?.textContent, document.activeElement?.getAttribute("aria-selected")]);
    ok(sel[0] === "Event or concert" && sel[1] === "true", "chooser: arrow key moves to the next tab and selects it");
    ok(await page.getByRole("tabpanel", { name: "Event or concert" }).isVisible(), "chooser: its panel shows");
    await page.keyboard.press("End");
    ok((await page.evaluate(() => document.activeElement?.textContent)) === "Studio or band", "chooser: End goes to the last tab");
    await page.getByRole("tabpanel").screenshot({ path: `${SHOTS}/phone-chooser.png` });
  }
  await ctx.close();
}

// three.js scene: loads when motion is allowed and WebGL works; the text around it stays HTML.
{
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(`${BASE}/home`);
  const live = await page.waitForSelector(".h2-scene.is-live canvas", { timeout: 15000 }).then(() => true, () => false);
  ok(live, "home: 3D scene starts when motion is allowed");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${SHOTS}/desktop-home-3d.png` });
  ok(await page.evaluate(() => document.querySelector(".h2-scene").getAttribute("aria-hidden") === "true"), "home: 3D scene hidden from screen readers");
  ok(errors.length === 0, `home: no script errors${errors.length ? " " + errors.join(" | ") : ""}`);
  await axe(page, "desktop home with 3D scene");
  await ctx.close();
}

// Checkout payment tiles and test page (phone)
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto(`${BASE}/shop/product/${slug}`);
await page.getByRole("button", { name: "Add to cart" }).click();
await page.waitForLoadState("networkidle");
await page.goto(`${BASE}/shop/checkout`);
await page.fill("#customerName", "Browser Test");
await page.fill("#email", "bt@example.com");
await page.fill("#phone", "+2348000000010");
await page.fill("#address", "10 Road");
await page.fill("#city", "Lagos");
await page.getByRole("button", { name: /Continue to payment/ }).click();
await page.getByRole("radio", { name: /Paystack/ }).check();
await page.screenshot({ path: `${SHOTS}/phone-checkout-payment.png`, fullPage: true });
await axe(page, "phone checkout payment step");
await page.getByRole("button", { name: /Place order/ }).click();
await page.waitForURL(/\/shop\/pay\/test/);
ok(true, "Place order with Paystack opens the test payment page");
await page.screenshot({ path: `${SHOTS}/phone-pay-test.png`, fullPage: true });
await axe(page, "phone test payment page");
await page.getByRole("link", { name: "See a successful payment" }).click();
await page.waitForURL(/result=paid/);
await page.screenshot({ path: `${SHOTS}/phone-pay-paid.png`, fullPage: true });
await axe(page, "phone payment received view");
await browser.close();
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
