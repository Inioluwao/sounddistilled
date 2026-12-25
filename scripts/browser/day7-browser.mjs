// Day 7 browser checks: phone menu keeps focus inside, Share menu, two-step checkout, axe on the
// dark textured pages (phone and desktop). Needs playwright-core and axe-core, and CHROME=<headless shell>.
// Usage: BASE_URL=http://localhost:3000 CHROME=... SHOTS=/tmp/shots node scripts/browser/day7-browser.mjs <product-slug>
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

// Phone
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
let page = await phone.newPage();
await page.goto(`${BASE}/shop`);
await page.screenshot({ path: `${SHOTS}/phone-shop-foam.png` });
await axe(page, "phone shop");
await page.getByRole("button", { name: /^Menu/ }).click();
const inDialog = () => page.evaluate(() => Boolean(document.activeElement?.closest("dialog[open]")));
let inside = true;
for (let i = 0; i < 25; i++) { await page.keyboard.press("Tab"); inside = inside && (await inDialog()); }
for (let i = 0; i < 10; i++) { await page.keyboard.press("Shift+Tab"); inside = inside && (await inDialog()); }
ok(inside, "phone menu: Tab and Shift+Tab stay inside the menu");
ok(await page.evaluate(() => document.querySelector("main")?.closest("[inert]") !== null || document.querySelector("main")?.inert === true), "phone menu: page behind is inert");
await axe(page, "phone menu open");
await page.keyboard.press("Escape");
ok(await page.evaluate(() => !document.querySelector("[inert]")), "menu closed: nothing left inert");
ok(await page.evaluate(() => document.activeElement?.textContent?.includes("Menu")), "menu closed: focus back on Menu");

await page.goto(`${BASE}/shop/product/${slug}`);
await page.screenshot({ path: `${SHOTS}/phone-product-grille.png`, fullPage: true });
await axe(page, "phone product");

// Desktop
const desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
page = await desk.newPage();
await page.goto(`${BASE}/shop/product/${slug}`);
await page.getByRole("button", { name: "Share" }).click();
ok(await page.getByRole("button", { name: "Copy link" }).isVisible(), "desktop Share opens a menu with Copy link");
await page.keyboard.press("Escape");
ok(await page.evaluate(() => document.activeElement?.textContent === "Share"), "Esc closes Share, focus back");
await page.getByText("Find out more").click();
ok(await page.getByRole("link", { name: "Ask about this on WhatsApp" }).isVisible(), "Find out more opens WhatsApp and email");
await page.screenshot({ path: `${SHOTS}/desktop-product-grille.png` });
await axe(page, "desktop product");
await page.getByRole("button", { name: "Add to cart" }).click();
await page.waitForURL(/cart/);
await page.screenshot({ path: `${SHOTS}/desktop-cart-waves.png` });
await axe(page, "desktop cart");
await page.goto(`${BASE}/shop/checkout`);
ok(await page.getByText("Step 1 of 2: Delivery").isVisible(), "checkout opens on step 1");
ok(!(await page.getByText("How would you like to pay?").isVisible()), "payment hidden on step 1");
await page.getByLabel("Full name").fill("Browser Test");
await page.getByLabel("Email").fill("b@example.com");
await page.getByLabel("Phone number").fill("+2348000000009");
await page.selectOption("#region-select", { index: 1 });
await page.waitForLoadState("networkidle");
ok((await page.getByLabel("Full name").inputValue()) === "Browser Test", "typed details kept after choosing a location");
ok(await page.locator(".checkout-delivery-note").innerText().then((t) => t.startsWith("Prices for")), "delivery note follows the location");
await page.getByRole("button", { name: "Continue to payment" }).click();
ok(await page.getByText("Please fill in your name, email, phone number and delivery address.").isVisible(), "missing address stops step 1");
await page.getByLabel("Street address").fill("1 Test Road");
await page.getByLabel("Town or city").fill("Lagos");
await page.getByRole("button", { name: "Continue to payment" }).click();
ok(await page.getByText("How would you like to pay?").isVisible(), "step 2 shows payment");
ok(await page.evaluate(() => document.activeElement?.textContent?.includes("Step 2 of 2")), "focus moves to the step 2 heading");
await page.screenshot({ path: `${SHOTS}/desktop-checkout-metal.png` });
await axe(page, "desktop checkout step 2");
for (const [p, n] of [["/services", "desk"], ["/contact", "desk"], ["/shop/brands", "foam"], ["/account/sign-in", "desk"]]) {
  await page.goto(BASE + p);
  await axe(page, `desktop ${p}`);
}
await page.goto(`${BASE}/services`);
await page.screenshot({ path: `${SHOTS}/desktop-services-desk.png` });
await page.goto(`${BASE}/shop`);
await page.screenshot({ path: `${SHOTS}/desktop-shop-foam.png` });
await browser.close();
console.log(fails ? `${fails} FAILED` : "All browser checks passed.");
process.exit(fails ? 1 : 0);
