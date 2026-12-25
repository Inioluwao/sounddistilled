// Discount code checks against a running store (adds codes SAVE10, ONCE, BIG: use a test database). Needs discount codes ON (Settings > Advanced).
// Usage: BASE_URL=http://localhost:3000 node scripts/discount-test.mjs
const BASE = process.env.BASE_URL || "http://localhost:3000";
let jar = {};
const ch = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
const store = (r) => { for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); const k = kv.slice(0, i), v = kv.slice(i + 1); if (!v || /1970/.test(c)) delete jar[k]; else jar[k] = v; } };
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
const get = async (p) => { const r = await fetch(BASE + p, { headers: { cookie: ch() }, redirect: "manual" }); store(r); return { status: r.status, loc: r.headers.get("location"), text: await r.text() }; };
async function post(path, fieldName, fields, html) {
  html ??= (await get(path)).text;
  const form = (html.match(/<form[\s\S]*?<\/form>/g) || []).find((f) => f.includes(`name="${fieldName}"`));
  if (!form) throw new Error("no form " + fieldName + " on " + path);
  const fd = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  for (const [k, v] of Object.entries(fields)) { fd.delete(k); fd.append(k, v); }
  const r = await fetch(BASE + path, { method: "POST", body: fd, headers: { cookie: ch(), origin: BASE }, redirect: "manual" });
  store(r); return { status: r.status, loc: r.headers.get("location"), text: await r.text() };
}
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
// admin creates codes
await post("/admin/login", "password", { email: process.env.ADMIN_EMAIL || "admin@example.com", password: process.env.ADMIN_PASSWORD || "change-me-please" });
let r = await post("/admin/discounts", "kind", { code: "save10", kind: "PERCENT", value: "10", minSubtotal: "", maxUses: "", startsAt: "", endsAt: "" });
ok(r.loc?.includes("msg=created"), "admin adds SAVE10");
r = await post("/admin/discounts", "kind", { code: "ONCE", kind: "FIXED", value: "2000", minSubtotal: "", maxUses: "1", startsAt: "", endsAt: "" });
ok(r.loc?.includes("msg=created"), "admin adds ONCE (₦2,000, one use)");
r = await post("/admin/discounts", "kind", { code: "BIG", kind: "PERCENT", value: "20", minSubtotal: "100000", maxUses: "", startsAt: "", endsAt: "" });
r = await post("/admin/discounts", "kind", { code: "bad code!", kind: "PERCENT", value: "10" });
ok(r.loc?.includes("error=code-format"), "bad code refused");
r = await post("/admin/discounts", "kind", { code: "X150", kind: "PERCENT", value: "150" });
ok(r.loc?.includes("error=bad-percent"), "150% refused");
const admin = jar.sd_admin_session; delete jar.sd_admin_session;

async function addToCart() {
  const prod = await get("/shop/product/test-speaker");
  await post("/shop/product/test-speaker", "productId", { quantity: "1" }, prod.text.match(/<form class="add-to-cart"[\s\S]*?<\/form>/)[0]);
}
async function checkout(email) {
  return post("/shop/checkout", "customerName", { customerName: "Disc Test", email, phone: "+2348000000002", address: "3 Road", city: "Abuja", notes: "", paymentMethod: "BANK_TRANSFER" });
}
await addToCart();
r = await post("/shop/cart", "code", { code: "nope" });
ok(r.loc?.includes("code=invalid"), "unknown code refused");
r = await post("/shop/cart", "code", { code: " save10 " });
ok(r.loc?.includes("code=applied"), "SAVE10 applied (any case, spaces)");
let cart = await get("/shop/cart");
ok(/Discount \((<!-- -->)?SAVE10/.test(cart.text) && /1,500\.00/.test(cart.text), "cart shows 10% off ₦1,500");
const co = await get("/shop/checkout");
ok(/13,500\.00/.test(co.text), "checkout total ₦13,500");
r = await checkout("d1@example.com");
ok(r.loc?.startsWith("/shop/order/"), "order with SAVE10 placed");
const op = await get(r.loc);
ok(op.text.includes("Discount") && op.text.includes("SAVE10") && /13,500\.00/.test(op.text), "order page shows discount and total");
ok(!jar.sd_discount, "code cleared after order");
// ONCE: one use only
await addToCart(); await post("/shop/cart", "code", { code: "ONCE" });
r = await checkout("d2@example.com"); ok(r.loc?.startsWith("/shop/order/"), "ONCE used by first order");
const onceOrderId = r.loc?.split("/").pop().split("?")[0];
await addToCart();
r = await post("/shop/cart", "code", { code: "ONCE" });
ok(r.loc?.includes("code=invalid"), "ONCE refused the second time");
// Cancelling the order that used ONCE gives its use back.
{
  const shopper = { ...jar }; delete jar.sd_customer; jar.sd_admin_session = admin;
  const page = await get(`/admin/orders/${onceOrderId}`);
  const form = page.text.match(/<form[\s\S]*?<\/form>/g).find((f) => f.includes('name="paymentStatus"'));
  r = await post(`/admin/orders/${onceOrderId}`, "paymentStatus", { status: "CANCELLED", paymentStatus: "UNPAID", deliveryFee: "", adminNotes: "" }, form);
  ok(r.loc?.includes("msg=saved"), "admin cancels the ONCE order");
  for (const k of Object.keys(jar)) delete jar[k]; Object.assign(jar, shopper); delete jar.sd_admin_session;
  r = await post("/shop/cart", "code", { code: "ONCE" });
  ok(r.loc?.includes("code=applied"), "ONCE works again after the cancel");
  delete jar.sd_discount;
}
// min subtotal
r = await post("/shop/cart", "code", { code: "BIG" });
cart = await get("/shop/cart");
ok(cart.text.includes("needs a cart of at least"), "BIG explains the minimum");
r = await checkout("d3@example.com");
ok(r.text.includes("needs a cart of at least") && !r.loc, "checkout blocked while code doesn't apply");
jar.sd_admin_session = admin;
const list = await get("/admin/discounts");
ok(/SAVE10[\s\S]*?<td>1<\/td>/.test(list.text) || list.text.includes("Used up"), "admin list shows uses / used up");
console.log(fails ? `${fails} failed` : "All discount tests passed."); process.exit(fails ? 1 : 0);
