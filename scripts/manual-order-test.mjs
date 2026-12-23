// Orders entered in the admin (phone, WhatsApp, walk-in). Uses psql (DATABASE_URL) to set up and read stock.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/manual-order-test.mjs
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

import { execFileSync } from "node:child_process";
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("Set DATABASE_URL");
const sql = (q) => execFileSync("psql", [DB, "-tAc", q], { encoding: "utf8" }).trim();

const stamp = Date.now();
const p1 = `mo1${stamp}`, p2 = `mo2${stamp}`;
sql(`insert into "Product"(id,name,slug,price,stock,status,source,"updatedAt") values ('${p1}','Walkin Amp ${stamp}','walkin-amp-${stamp}',200000,5,'PUBLISHED','OFFICIAL',now()), ('${p2}','Walkin Mic ${stamp}','walkin-mic-${stamp}',100000,0,'DRAFT','OFFICIAL',now())`);
sql(`insert into "ProductVariant"(id,"productId",name,price,stock,"updatedAt") values ('${p2}v','${p2}','Wireless',150000,4,now())`);
sql(`update "Product" set stock=4 where id='${p2}'`);
const stock = (id) => Number(sql(`select stock from "Product" where id='${id}'`));

const admin = client();
ok((await admin.login(OWNER.email, OWNER.password)).signedIn, "admin signs in");
const list = await admin.get("/admin/orders");
ok(list.html.includes('href="/admin/orders/new"'), "Orders page links to Enter an order");
const page = await admin.get("/admin/orders/new");
ok(page.status === 200 && page.html.includes(`Walkin Mic ${stamp} (Wireless) [draft]`), "form lists products, options and drafts");

let r = await admin.submit("/admin/orders/new", 'name="customerName"', { customerName: "Walk In", phone: "+2348022222222", paymentMethod: "IN_PERSON", paymentStatus: "PAID" });
ok(!r.loc, "order with no items is refused (stays on the form)");
r = await admin.submit("/admin/orders/new", 'name="customerName"', { customerName: "Walk In", phone: "+2348022222222", item_0: p1, qty_0: "9", paymentMethod: "IN_PERSON", paymentStatus: "PAID" });
ok(!r.loc && stock(p1) === 5, "more than in stock is refused, stock unchanged");
r = await admin.submit("/admin/orders/new", 'name="customerName"', {
  customerName: "Walk In", phone: "+2348022222222", email: "",
  item_0: p1, qty_0: "2", item_1: `${p2}:${p2}v`, qty_1: "1", price_1: "1400",
  deliveryFee: "0", paymentMethod: "IN_PERSON", paymentStatus: "PAID", status: "DELIVERED",
});
ok(/\/admin\/orders\/[^?]+\?msg=order-entered/.test(r.loc), "order saves");
const id = r.loc.split("/admin/orders/")[1]?.split("?")[0];
ok(stock(p1) === 3 && stock(p2) === 3 && sql(`select stock from "ProductVariant" where id='${p2}v'`) === "3", "items and option come out of stock");
const row = sql(`select "paymentStatus"||'|'||status||'|'||total||'|'||"paymentMethod"||'|'||("paidAt" is not null) from "Order" where id='${id}'`);
ok(row === "PAID|DELIVERED|540000|IN_PERSON|true", `order totals and status right (${row})`);
const detail = await admin.get(`/admin/orders/${id}`);
ok(detail.html.includes("Paid in person") && detail.html.includes(`Walkin Mic ${stamp} (Wireless)`), "order page shows payment way and option");

// The customer's order page: progress steps and "Buy these again" (drafts and sold-out items are left out).
const token = sql(`select "accessToken" from "Order" where id='${id}'`);
const cust = client();
const op = await cust.get(`/shop/order/${id}?t=${token}`);
ok(/aria-current="step"[^>]*>Delivered/.test(op.html) && op.html.includes("Buy these again"), "order page shows progress and Buy again");
r = await cust.submit(`/shop/order/${id}?t=${token}`, "Buy these again", {});
ok(/added=again/.test(r.loc), "Buy again goes to the cart");
const cartPage = await cust.get("/shop/cart?added=again");
ok(cartPage.html.includes(`Walkin Amp ${stamp}`) && !cartPage.html.includes(`Walkin Mic ${stamp}`), "published item is back in the cart, draft item left out");
const bad = client();
r = await bad.submit(`/shop/order/${id}?t=${token}`, "Buy these again", { t: "wrong-token" });
ok(!(await bad.get("/shop/cart")).html.includes(`Walkin Amp ${stamp}`), "Buy again needs the order's secret link");

// Cancelling puts stock back as for shop orders.
r = await admin.submit(`/admin/orders/${id}`, 'name="paymentStatus"', { status: "CANCELLED", paymentStatus: "REFUNDED", deliveryFee: "0", adminNotes: "" });
ok(stock(p1) === 5 && stock(p2) === 4, "cancelling puts the stock back");

// The in-person way is never offered at checkout.
const co = await client().get("/shop/product/test-speaker");
ok(!co.html.includes("IN_PERSON"), "shop never offers paying in person");

sql(`delete from "OrderItem" where "orderId"='${id}'`); sql(`delete from "Order" where id='${id}'`); sql(`delete from "Product" where id in ('${p1}','${p2}')`);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
