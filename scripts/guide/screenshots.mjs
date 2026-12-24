// Annotated screenshots for docs/ADMIN-GUIDE.md, taken from a local run with demo data.
// Needs: a local build running on port 3100 with demo data (npx tsx scripts/demo-data.ts), an admin
// shop@example.com / shop-password-123, playwright-core and a Chrome headless shell (path below).
// Usage: node scripts/guide/screenshots.mjs <product id> <order id>
import { chromium } from "playwright-core";
const B = "http://localhost:3100";
const OUT = "public/admin-guide"; // run from the repo folder
const [PRODUCT, ORDER] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: "/home/user/work/chrome/chrome-headless-shell-linux64/chrome-headless-shell" });
const p = await browser.newPage({ viewport: { width: 1280, height: 860 } });

async function annotate(marks) {
  const boxes = [];
  for (const [n, loc] of marks) {
    const el = loc.first();
    await el.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
    const b = await el.boundingBox({ timeout: 3000 }).catch(() => null);
    if (!b) { console.log("missing mark", n); continue; }
    const sy = await p.evaluate(() => window.scrollY);
    boxes.push({ n, x: b.x, y: b.y + sy, w: b.width, h: b.height });
  }
  await p.evaluate((boxes) => {
    for (const { n, x, y, w, h } of boxes) {
      const box = document.createElement("div");
      box.className = "guide-mark";
      Object.assign(box.style, { position: "absolute", left: `${x - 5}px`, top: `${y - 5}px`, width: `${w + 10}px`, height: `${h + 10}px`, border: "3px solid #ff3d00", borderRadius: "8px", boxShadow: "0 0 0 2px #fff", zIndex: 99998, pointerEvents: "none", boxSizing: "border-box" });
      const badge = document.createElement("div");
      badge.className = "guide-mark";
      badge.textContent = String(n);
      Object.assign(badge.style, { position: "absolute", left: `${x - 20}px`, top: `${y - 20}px`, width: "30px", height: "30px", borderRadius: "50%", background: "#ff3d00", color: "#fff", font: "bold 17px/30px system-ui, sans-serif", textAlign: "center", boxShadow: "0 0 0 2px #fff", zIndex: 99999 });
      document.body.append(box, badge);
    }
  }, boxes);
  return boxes;
}
async function shot(name, marks, { full = false } = {}) {
  await p.evaluate(() => window.scrollTo(0, 0));
  const boxes = await annotate(marks);
  if (full) await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  else {
    // Show the area around the marks.
    if (!boxes.length) { await p.screenshot({ path: `${OUT}/${name}.png` }); console.log('no marks', name); return; }
    const top = Math.max(0, Math.min(...boxes.map((b) => b.y)) - 120);
    const bottom = Math.max(...boxes.map((b) => b.y + b.h)) + 60;
    await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true, clip: { x: 0, y: top, width: 1280, height: Math.max(500, Math.min(1700, bottom - top)) } });
  }
  await p.evaluate(() => document.querySelectorAll(".guide-mark").forEach((e) => e.remove()));
  console.log("saved", name);
}

// 1 Sign in
await p.goto(B + "/admin/login");
await shot("01-sign-in", [[1, p.getByLabel("Email")], [2, p.getByLabel("Password")], [3, p.getByRole("button", { name: /sign in/i })]]);
await p.getByLabel("Email").fill("shop@example.com");
await p.getByLabel("Password").fill("shop-password-123");
await p.getByRole("button", { name: /sign in/i }).click();
await p.waitForURL(/\/admin$/);

// 2 Dashboard
await shot("02-dashboard", [[1, p.locator(".admin-nav")], [2, p.getByRole("link", { name: "Add a product" })], [3, p.locator(".admin-main a, .admin-main div").filter({ hasText: /^\d+\s*Orders not paid$/ })], [4, p.getByRole("heading", { name: "Running low" })]]);

// 3 Products list
await p.goto(B + "/admin/products");
await shot("03-products", [[1, p.locator(".admin-main").getByRole("link", { name: /Add (a )?product/ })], [2, p.locator(".admin-main form").first()], [3, p.getByRole("link", { name: "Yamaha DXR12 Active Speaker" })]]);

// 4 Product form (edit page, whole)
await p.goto(B + `/admin/products/${PRODUCT}`);
await shot("04-product-details", [[1, p.getByLabel("Product name")], [2, p.getByLabel("Description")], [3, p.getByLabel(/^Specifications/)], [4, p.getByLabel(/^Price/).first()], [5, p.getByLabel(/^In stock/).first()]]);
await shot("05-product-brand-categories", [[1, p.getByRole("group", { name: "Where is it from?" })], [2, p.getByLabel("Brand", { exact: true })], [3, p.getByLabel("Find a category")], [4, p.getByRole("group", { name: "Status" })], [5, p.getByRole("button", { name: "Save changes" })]]);

// 6 Photos: upload two demo photos
await p.locator('input[type="file"]').first().setInputFiles(["/home/user/work/photos/speaker-front.png", "/home/user/work/photos/speaker-side.png"]);
await p.waitForTimeout(4000);
await p.reload();
const photos = p.locator("section, .card").filter({ has: p.getByRole("heading", { name: "Photos" }) }).first();
await shot("06-photos", [[1, photos.getByRole("button", { name: "Make main photo" }).first()], [2, photos.getByRole("button", { name: "Move photo 2 earlier" })], [3, photos.getByLabel(/description/i).first()], [4, photos.getByRole("button", { name: "Remove" }).first()]]);

// 7 Options
await shot("07-options", [[1, p.getByRole("heading", { name: "Options" })], [2, p.locator('input[name^="name"], input[placeholder="e.g. Black"]').first()], [3, p.getByRole("button", { name: "Save options" })]]);

// 8 Orders list and an order
await p.goto(B + "/admin/orders");
await shot("08-orders", [[1, p.locator(".admin-main form").first()], [2, p.getByRole("link", { name: /SD-1001/ })], [3, p.getByRole("link", { name: /Enter an order/ })]]);
await p.goto(B + `/admin/orders/${ORDER}`);
await shot("09-order", [[1, p.getByLabel("Status")], [2, p.getByLabel(/^Payment/)], [3, p.getByLabel(/^Delivery fee/)], [4, p.getByRole("button", { name: "Save order" })], [5, p.getByRole("link", { name: /Customer's view/ })]]);

// 10 Enter an order
await p.goto(B + "/admin/orders/new");
await shot("10-enter-order", [[1, p.locator(".admin-main select").first()], [2, p.getByLabel("Paid by")], [3, p.getByRole("button", { name: "Save order" })]], { full: true });

// 11 Enquiries
await p.goto(B + "/admin/enquiries");
await shot("11-enquiries", [[1, p.getByText("Tunde Bello").first()], [2, p.getByRole("link", { name: /\+234 800 000 0001/ })]]);

// 12 Users
await p.goto(B + "/admin/users");
await shot("12-users", [[1, p.getByLabel("Email")], [2, p.getByRole("group", { name: "Role" }).first()], [3, p.getByRole("button", { name: "Add user" })]]);

// 13 Settings
await p.goto(B + "/admin/settings");
await shot("13-settings", [[1, p.getByLabel(/Currency|currency/).first()], [2, p.getByLabel("Bank", { exact: true })], [3, p.getByLabel(/Account number/i)], [4, p.getByRole("button", { name: /Save/ }).first()]]);

// 14 Policy pages
await p.goto(B + "/admin/policies?edit=returns");
await shot("14-policies", [[1, p.getByRole("button", { name: "Load the full draft" })], [2, p.getByLabel(/Page text/)], [3, p.getByRole("button", { name: /Save/ }).first()]]);

// 15 My account
await p.goto(B + "/admin/account");
await shot("15-my-account", [[1, p.getByLabel("Current password")], [2, p.getByLabel(/^New password/)], [3, p.getByRole("button", { name: "Save password" })], [4, p.getByRole("button", { name: "Sign out" })]]);
await browser.close();
