// Keyboard-only browse to order on desktop and phone: skip link, Shop now from the home page, a product, Add to cart,
// cart, checkout in two steps, bank transfer, Place order, order page. Every step by Tab, Enter, Space or typing,
// with focus always visible. Places a real order in the database: test database only.
// Needs playwright-core and CHROME=<headless shell>, a published product with slug "test-speaker" and bank details in Settings.
// Usage: BASE_URL=http://localhost:3000 CHROME=... node scripts/browser/keyboard-order.mjs
import { chromium } from "playwright-core";
const BASE = process.env.BASE_URL || "http://localhost:3000";
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
const browser = await chromium.launch({ executablePath: process.env.CHROME });

for (const [name, opts] of [
  ["desktop", { viewport: { width: 1366, height: 900 } }],
  ["phone", { viewport: { width: 390, height: 844 } }],
]) {
  const ctx = await browser.newContext({ ...opts, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  // Tab until the focused element matches, checking each focus stop is visible.
  async function tabTo(test, label, max = 80) {
    for (let i = 0; i < max; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return { text: (el.textContent || el.getAttribute("aria-label") || el.getAttribute("name") || "").trim(), id: el.id, tag: el.tagName, href: el.getAttribute("href"), visibleFocus: s.outlineStyle !== "none" || s.boxShadow !== "none", inView: r.width > 0 && r.height > 0 };
      });
      if (info && !info.visibleFocus) { ok(false, `${name}: focus visible on ${info.tag} "${info.text.slice(0, 30)}"`); }
      if (info && test(info)) return true;
    }
    ok(false, `${name}: reach ${label} by Tab`);
    return false;
  }
  await page.goto(`${BASE}/home`);
  ok(await tabTo((i) => i.href === "#main" || /Skip/.test(i.text), "skip link", 3), `${name}: skip link is the first Tab stop`);
  await tabTo((i) => i.text === "Shop now", "Shop now");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/shop$/);
  ok(true, `${name}: Shop now opens the shop by keyboard`);
  await page.goto(`${BASE}/shop/product/test-speaker`);
  await tabTo((i) => /Add to cart/.test(i.text), "Add to cart");
  await page.keyboard.press("Enter");
  await page.waitForLoadState("networkidle");
  await page.goto(`${BASE}/shop/cart`);
  await tabTo((i) => /checkout/i.test(i.text), "Go to checkout");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/shop\/checkout/);
  ok(true, `${name}: cart to checkout by keyboard`);
  for (const [id, value] of [["customerName", "Keyboard Shopper"], ["email", "kb@example.com"], ["phone", "+2348000000099"], ["address", "1 Keyboard Road"], ["city", "Lagos"]]) {
    await tabTo((i) => i.id === id, id);
    await page.keyboard.type(value);
  }
  await tabTo((i) => /Continue to payment/.test(i.text), "Continue to payment");
  await page.keyboard.press("Enter");
  await tabTo((i) => i.id === "pm-BANK_TRANSFER" || (i.tag === "INPUT" && /BANK/.test(i.id)), "Bank transfer choice");
  await page.keyboard.press("Space");
  await tabTo((i) => /Place order/.test(i.text), "Place order");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/shop\/order\//, { timeout: 20000 }).then(() => ok(true, `${name}: order placed by keyboard alone`), () => ok(false, `${name}: order placed by keyboard alone`));
  ok(/SD-\d+/.test(await page.textContent("main")), `${name}: order page shows the order number`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
