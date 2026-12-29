// Customer account checks against a running store. Needs a published product with slug "test-speaker"
// and bank transfer set up in Settings. Usage: BASE_URL=http://localhost:3000 node scripts/account-test.mjs
const BASE = process.env.BASE_URL || "http://localhost:3000";
let jar = {};
const cookieHeader = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
function store(res) {
  for (const c of res.headers.getSetCookie()) {
    const [kv] = c.split(";"); const i = kv.indexOf("=");
    const k = kv.slice(0, i), v = kv.slice(i + 1);
    if (v === "" || /Expires=Thu, 01 Jan 1970/.test(c)) delete jar[k]; else jar[k] = v;
  }
}
async function get(path) { const r = await fetch(BASE + path, { headers: { cookie: cookieHeader() }, redirect: "manual" }); store(r); return { status: r.status, loc: r.headers.get("location"), html: await r.text() }; }
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
async function submit(path, fieldName, fields, ip = "9.9.9.9") {
  const { html } = await get(path);
  const forms = html.match(/<form[\s\S]*?<\/form>/g) || [];
  const form = forms.find((f) => f.includes(`name="${fieldName}"`));
  if (!form) throw new Error(`no form with ${fieldName} on ${path}`);
  const fd = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  for (const [k, v] of Object.entries(fields)) { fd.delete(k); fd.append(k, v); }
  const r = await fetch(BASE + path, { method: "POST", body: fd, headers: { cookie: cookieHeader(), origin: BASE, "x-forwarded-for": ip }, redirect: "manual" });
  store(r);
  const body = await r.text();
  // The first message with words in it (the loading sign near the top is an empty status).
  const alert = body.match(/role="(?:alert|status)"[^>]*>([^<]+)/)?.[1];
  return { status: r.status, loc: r.headers.get("location"), alert: alert && unesc(alert) };
}
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };

const email = `buyer${Date.now()}@example.com`;
ok((await get("/account")).loc?.includes("/account/sign-in"), "account page needs sign-in");
let r = await submit("/account/register", "password", { name: "Bola Buyer", email, phone: "", password: "short" });
ok(r.alert?.includes("at least 8"), "short password refused");
r = await submit("/account/register", "password", { name: "Bola Buyer", email, phone: "", password: "goodpass123" });
ok(r.loc === "/account" && jar.sd_customer, "register signs in and goes to account");
const tok = jar.sd_customer;
let page = await get("/account");
ok(/Hello, (<!-- -->)?Bola/.test(page.html) && page.html.includes("No orders yet"), "account page shows name, no orders");
ok((await get("/shop")).html.includes("Your account"), "header shows Your account");
r = await submit("/account", "address", { name: "Bola Buyer", phone: "+2348011111111", address: "5 Allen Ave", city: "Ikeja" });
ok(r.alert?.includes("saved"), "details saved");
// Customer cookie must not open admin.
const a = await fetch(BASE + "/admin", { headers: { cookie: `sd_admin_session=${tok}` }, redirect: "manual" });
ok(a.status === 307 || a.status === 302 || a.status === 303, `customer token refused by admin (${a.status})`);
// add to cart and check out
const prod = await get("/shop/product/test-speaker");
const cartForm = prod.html.match(/<form class="add-to-cart"[\s\S]*?<\/form>/)[0];
const fd = new FormData();
for (const m of cartForm.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
fd.append("quantity", "1");
const ar = await fetch(BASE + "/shop/product/test-speaker", { method: "POST", body: fd, headers: { cookie: cookieHeader(), origin: BASE }, redirect: "manual" }); store(ar);
const co = await get("/shop/checkout");
ok(co.html.includes("Signed in as") && co.html.includes("5 Allen Ave") && co.html.includes(email), "checkout is filled in from the account");
r = await submit("/shop/checkout", "customerName", { customerName: "Bola Buyer", email, phone: "+2348011111111", address: "5 Allen Ave", city: "Ikeja", notes: "", paymentMethod: "BANK_TRANSFER" });
ok(r.loc?.startsWith("/shop/order/"), "order placed");
page = await get("/account");
ok(/SD-\d+/.test(page.html) && !page.html.includes("No orders yet"), "order shows in account");
r = await submit("/account", "current", { current: "wrong-one", password: "newpass1234" });
ok(r.alert?.includes("isn't right"), "wrong current password refused");
await new Promise((res) => setTimeout(res, 1100));
r = await submit("/account", "current", { current: "goodpass123", password: "newpass1234" });
ok(r.alert?.includes("Password changed"), "password changed");
const oldTok = tok;
const old = await fetch(BASE + "/account", { headers: { cookie: `sd_customer=${oldTok}` }, redirect: "manual" });
ok(old.status >= 300 && old.status < 400, "old session signed out after password change");
const so = await get("/account"); ok(so.status === 200, "this device still signed in");
// sign out, sign in
jar = {};
r = await submit("/account/sign-in", "password", { email, password: "goodpass123", next: "/account" });
ok(r.alert?.includes("don't match"), "old password refused");
r = await submit("/account/sign-in", "password", { email, password: "newpass1234", next: "//evil.example" });
ok(r.loc === "/account", "sign in works and ignores outside next");
r = await submit("/account/reset", "email", { email });
ok(r.alert?.includes("isn't available yet") || r.alert?.includes("If there's an account"), "reset form answers: " + r.alert);
r = await submit("/account/reset?token=bogus", "token", { password: "another1234" });
ok(r.alert?.includes("expired"), "bad reset token refused");
const adminCustomers = await get("/admin/customers");
ok(adminCustomers.loc?.includes("/admin/login"), "admin customers needs admin sign-in");
console.log(fails ? `${fails} failed` : "All account tests passed.");
process.exit(fails ? 1 : 0);
