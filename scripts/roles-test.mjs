// Roles (owner, admin, staff) and the owner's site switch, checked against a running store.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/users-test.mjs
// ADMIN_EMAIL must be the owner (the same value the server runs with).
const BASE = process.env.BASE_URL || "http://localhost:3000";
const OWNER = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
if (!OWNER.email || !OWNER.password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;/g, "'");

function client() {
  const jar = {};
  const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
  const keep = (res) => {
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";"); const i = kv.indexOf("=");
      const k = kv.slice(0, i), v = kv.slice(i + 1);
      if (v === "" || /Expires=Thu, 01 Jan 1970/.test(c)) delete jar[k]; else jar[k] = v;
    }
  };
  async function get(path) {
    const r = await fetch(BASE + path, { headers: { cookie: cookie() }, redirect: "manual" });
    keep(r);
    return { status: r.status, loc: r.headers.get("location"), html: await r.text() };
  }
  // Submits the form on `path` that contains `marker`. `button` picks a submit button by its text
  // (for buttons with their own formAction).
  async function submit(path, marker, fields = {}, button) {
    const { html } = await get(path);
    const forms = html.match(/<form[\s\S]*?<\/form>/g) || [];
    const form = forms.find((f) => f.includes(marker));
    if (!form) return { missing: true };
    const fd = new FormData();
    for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
    if (button) {
      const b = [...form.matchAll(/<button[^>]*name="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)].find((m) => m[2].includes(button));
      if (!b) return { missing: true };
      fd.append(b[1], "");
    }
    for (const [k, v] of Object.entries(fields)) { fd.delete(k); fd.append(k, v); }
    const r = await fetch(BASE + path, { method: "POST", body: fd, headers: { cookie: cookie(), origin: BASE }, redirect: "manual" });
    keep(r);
    await r.text();
    return { status: r.status, loc: r.headers.get("location") || "" };
  }
  async function login(email, password) {
    const r = await submit("/admin/login", 'name="password"', { email, password });
    const page = await get("/admin");
    return { ...r, signedIn: page.status === 200 };
  }
  return { get, submit, login, jar };
}

let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
const stamp = Date.now();
const mk = (n) => `${n}${stamp}@example.com`;
const PW = "testpass1234";

async function formWith(c, path, marker) {
  const { html } = await c.get(path);
  return (html.match(/<form[\s\S]*?<\/form>/g) || []).find((f) => f.includes(marker));
}

const owner = client();
ok((await owner.login(OWNER.email, OWNER.password)).signedIn, "owner signs in");
let r = await owner.submit("/admin/users", 'name="confirm"', { email: mk("admin"), name: "Admin", password: PW, confirm: PW, role: "ADMIN" });
ok(r.loc.includes("msg=user-created"), "owner adds an admin");
r = await owner.submit("/admin/users", 'name="confirm"', { email: mk("staff"), name: "Staff", password: PW, confirm: PW, role: "STAFF" });
ok(r.loc.includes("msg=user-created"), "owner adds a staff member");
let page = await owner.get("/admin/users");
ok(!page.html.includes(OWNER.email), "owner's own account isn't listed on Users");
ok(/Staff<\/td>/.test(page.html), "Users shows the Staff role");

// Staff: product work, plus entering sales (Nix 2026-12-26 11:40 Lagos: "staff can edit products and add sales manually").
const staff = client();
await staff.login(mk("staff"), PW);
r = await staff.get("/admin");
ok(r.status === 307 && (r.loc || "").includes("/admin/products"), "staff opening the dashboard go to Products");
ok((await staff.get("/admin/products")).status === 200, "staff open Products");
ok((await staff.get("/admin/products/new")).status === 200, "staff open Add product");
ok((await staff.get("/admin/categories")).status === 200, "staff open Categories");
ok((await staff.get("/admin/account")).status === 200, "staff open My account");
ok((await staff.get("/admin/help")).status === 200, "staff open Help");
for (const p of ["/admin/users", "/admin/settings", "/admin/discounts", "/admin/customers", "/admin/enquiries", "/admin/regions"]) {
  const g = await staff.get(p);
  ok(g.status === 307 && (g.loc || "").includes("staff-only-products"), `staff can't open ${p}`);
}
ok((await staff.get("/api/admin/orders-csv")).status === 403, "staff can't download orders");
ok((await staff.get("/api/admin/products-csv")).status === 200, "staff can download products");
page = await staff.get("/admin/products");
ok(page.html.includes('href="/admin/orders"') && page.html.includes('href="/admin/brands"') && !page.html.includes('href="/admin/settings"') && !page.html.includes('href="/admin/customers"'), "staff menu shows products and sales only");

// Staff enter a walk-in sale and see only the sales they entered.
page = await staff.get("/admin/orders/new");
ok(page.status === 200, "staff open Enter an order");
const pick = [...page.html.matchAll(/<option value="([a-z0-9]{20,})"[^>]*>[^<]*?(\d+) in stock/g)].find((m) => Number(m[2]) > 2)?.[1];
ok(!!pick, "a product in stock to sell");
r = await staff.submit("/admin/orders/new", 'name="customerName"', { customerName: `Staff walk-in ${stamp}`, phone: "+2348033333333", item_0: pick, qty_0: "1", paymentMethod: "IN_PERSON", paymentStatus: "PAID" });
const staffOrder = (r.loc.match(/\/admin\/orders\/([^?]+)\?msg=order-entered/) || [])[1];
ok(!!staffOrder, "staff enter a sale (paid in person)");
page = await staff.get(`/admin/orders/${staffOrder}`);
ok(page.status === 200 && page.html.includes("Entered in the admin by Staff") && !page.html.includes('name="paymentStatus"'), "staff open their sale, see who entered it, can't change it");
r = await owner.submit("/admin/orders/new", 'name="customerName"', { customerName: `Owner sale ${stamp}`, phone: "+2348044444444", item_0: pick, qty_0: "1", paymentMethod: "IN_PERSON", paymentStatus: "PAID" });
const ownerOrder = (r.loc.match(/\/admin\/orders\/([^?]+)\?msg=order-entered/) || [])[1];
ok(!!ownerOrder, "owner enters a sale");
page = await staff.get("/admin/orders");
ok(page.status === 200 && page.html.includes("Sales I entered") && page.html.includes(`Staff walk-in ${stamp}`) && !page.html.includes(`Owner sale ${stamp}`), "staff's order list shows only their own sales");
ok(!page.html.includes("/api/admin/orders-csv"), "staff's order list has no download");
ok((await staff.get(`/admin/orders/${ownerOrder}`)).status === 404, "staff can't open a sale someone else entered");
page = await owner.get("/admin/orders");
ok(page.html.includes("Entered by") && page.html.includes(`Staff walk-in ${stamp}`) && page.html.includes(`Owner sale ${stamp}`), "owner sees every order with who entered it");
r = await staff.submit("/admin/categories", 'name="name"', { name: `Staff cat ${stamp}` });
ok(!r.loc.includes("staff-only"), "staff can add a category");

// Admin: everything but the owner's pages.
const admin = client();
await admin.login(mk("admin"), PW);
for (const p of ["/admin", "/admin/orders", "/admin/users", "/admin/settings"]) ok((await admin.get(p)).status === 200, `admin opens ${p}`);
ok((await admin.get("/admin/launch")).status !== 200, "admin can't open the launch checklist");
page = await admin.get("/admin/users");
ok(page.html.includes(mk("staff")) && !page.html.includes(OWNER.email), "admin sees staff, not the owner");
ok(!page.html.includes("Disable account"), "admin can't disable accounts");
ok(!(await admin.get("/admin/account")).html.includes("Turn the site off"), "admin has no site switch");
const roleForm = await formWith(admin, "/admin/users", 'checked="" value="STAFF"');
ok(!!roleForm, "admin can change a role");

// Owner: turn the site off.
ok((await client().get("/shop")).status === 200, "shop is open");
r = await owner.submit("/admin/account", "Turn the site off", { confirm: "nope" });
ok(r.loc.includes("error=confirm-site-off"), "turning off needs TURN OFF typed");
r = await owner.submit("/admin/account", "Turn the site off", { confirm: "TURN OFF" });
ok(r.loc.includes("msg=site-off"), "owner turns the site off");
await new Promise((res) => setTimeout(res, 16000)); // other server parts pick the switch up within 15 seconds
ok((await client().get("/shop")).status === 404, "shop answers 404");
ok((await client().get("/")).status === 404, "front page answers 404");
ok((await admin.get("/admin")).status === 404, "admin's session gets 404");
ok(!(await client().login(mk("admin"), PW)).signedIn, "admin can't sign in while off");
ok((await owner.get("/admin")).status === 200, "owner still uses the portal");
ok((await client().get("/admin/login")).status === 200, "login page still opens for the owner");
r = await owner.submit("/admin/account", "Turn the site back on");
ok(r.loc.includes("msg=site-on"), "owner turns the site back on");
await new Promise((res) => setTimeout(res, 16000));
ok((await client().get("/shop")).status === 200, "shop is open again");
ok((await admin.get("/admin")).status === 200, "admin's session works again");

// Owner: front page launch switch (no redeploy).
const before = (await client().get("/")).html;
ok(before.includes("Shop by category"), "front page is the new store by default");
let old = await client().get("/index.html");
ok(old.status === 307 && new URL(old.loc, "http://x").pathname === "/", "old /index.html leads to the front page");
old = await client().get("/Contact.html");
ok(old.status === 307 && new URL(old.loc, "http://x").pathname === "/contact", "old /Contact.html leads to the contact page");
ok((await owner.get("/admin/launch")).html.includes("new store home page</strong>"), "checklist says the new page is on");
r = await owner.submit("/admin/launch", "Go back to the old front page");
ok(r.loc.includes("msg=home-old"), "owner goes back to the old site");
await new Promise((res) => setTimeout(res, 16000));
ok((await client().get("/")).html.match(/Welcome to Soundistilled\s*</), "front page is the old site");
ok((await client().get("/Contact.html")).status === 200, "old contact page is back too");
ok((await owner.get("/admin/launch")).html.includes("old site</strong>"), "checklist says the old site is on");
r = await owner.submit("/admin/launch", "Make the new store the front page");
ok(r.loc.includes("msg=home-new"), "owner switches to the new page again");
await new Promise((res) => setTimeout(res, 16000));
ok((await client().get("/")).html.includes("Shop by category"), "front page is the new store again");
ok((await admin.get("/admin/launch")).status !== 200, "admin can't open the switch");

console.log(fails ? `\n${fails} check(s) failed` : "\nAll role checks passed");
process.exit(fails ? 1 : 0);
