// CARD-PAYMENTS-SWITCH: checks that Paystack and Flutterwave are hidden while the switch is off, and that test mode still
// works while it is on. Run it twice, against a local server with no provider keys (test database only):
//   server without CARD_PAYMENTS:  BASE_URL=... DATABASE_URL=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/card-payments-test.mjs
//   server with CARD_PAYMENTS=on:  the same, with CARD_PAYMENTS=on
// Needs a published product "test-speaker" and saved bank details.
import { execFileSync } from "node:child_process";
const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("Set DATABASE_URL");
const ON = process.env.CARD_PAYMENTS === "on";
const sql = (q) => execFileSync("psql", [DB, "-tAc", q], { encoding: "utf8" }).trim();
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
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
const NAMES = /paystack|flutterwave|card payment|pay by card/i;
const buyer = (paymentMethod) => ({ customerName: "Card Test", email: "ct@example.com", phone: "+2348000000008", address: "8 Road", city: "Lagos", notes: "", paymentMethod });

const p = await get("/shop/product/test-speaker");
await post("/shop/product/test-speaker", "productId", { quantity: "1" }, p.text.match(/<form class="add-to-cart"[\s\S]*?<\/form>/)[0]);
const checkout = (await get("/shop/checkout")).text;
const orders = sql(`select count(*) from "Order"`);
const stock = sql(`select stock from "Product" where slug='test-speaker'`);

if (ON) {
  ok(checkout.includes('value="PAYSTACK"') && checkout.includes('value="FLUTTERWAVE"') && checkout.includes("Test mode: no money is taken"), "on: card options shown in test mode");
  const r = await post("/shop/checkout", "customerName", buyer("PAYSTACK"), checkout);
  ok(r.loc === "/shop/pay/test?method=PAYSTACK", "Paystack in test mode goes to the test payment page");
  ok(sql(`select count(*) from "Order"`) === orders && sql(`select stock from "Product" where slug='test-speaker'`) === stock, "test mode saves no order and moves no stock");
  const pay = (await get("/shop/pay/test?method=PAYSTACK")).text;
  ok(/Paying with (<!-- -->)?Paystack/.test(pay) && pay.includes("no money is taken") && !/name="card|cvv|expiry/i.test(pay), "test page: provider, warning, no card fields");
  ok((await get("/shop/pay/test?method=FLUTTERWAVE&result=paid")).text.includes("Payment received"), "test page: success view");
  ok((await get("/shop/pay/test?method=FLUTTERWAVE&result=failed")).text.includes("didn&#x27;t go through"), "test page: failed view");
  ok((await get("/shop/cart")).text.includes("Test Speaker"), "cart kept after the test payment");
} else {
  ok(checkout.includes('value="BANK_TRANSFER"') && !NAMES.test(checkout), "off: checkout offers bank transfer and names no card provider");
  for (const m of ["PAYSTACK", "FLUTTERWAVE"]) {
    const r = await post("/shop/checkout", "customerName", buyer(m), checkout);
    ok(!r.loc && sql(`select count(*) from "Order"`) === orders && sql(`select stock from "Product" where slug='test-speaker'`) === stock, `off: a posted ${m} order is refused`);
  }
  ok((await get("/shop/pay/test?method=PAYSTACK")).status === 404, "off: the test payment page is a 404");
  for (const path of ["/home", "/shop", "/shop/product/test-speaker", "/shop/cart", "/contact"]) ok(!NAMES.test((await get(path)).text), `off: no mention on ${path}`);
  await post("/admin/login", "password", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
  for (const path of ["/admin", "/admin/orders", "/admin/orders/new", "/admin/settings", "/admin/policies", "/admin/launch", "/admin/help"]) {
    const page = await get(path);
    ok(page.status === 200 && !NAMES.test(page.text), `off: no mention on ${path}`);
  }
  // No way to pay at all: say so instead of showing a form that can't be sent.
  const bank = sql(`select coalesce(json_agg(s),'[]') from "Setting" s where key like 'bank%'`);
  sql(`delete from "Setting" where key like 'bank%'`);
  const closed = (await get("/shop/checkout")).text;
  ok(closed.includes("Online ordering isn") && !closed.includes('name="customerName"') && closed.includes("/contact?quote=cart"), "off, no bank details: checkout says ordering isn't open and offers a quote");
  sql(`insert into "Setting" select * from json_populate_recordset(null::"Setting", '${bank.replace(/'/g, "''")}')`);
  ok((await get("/shop/checkout")).text.includes('value="BANK_TRANSFER"'), "bank details back: checkout opens again");
}

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
