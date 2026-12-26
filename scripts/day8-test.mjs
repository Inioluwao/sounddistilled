// Day 8 checks against a running store (test database only).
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
// Day 8 checks: new home page, icons next to button text, reviews on by default, card payment test mode.
// Run with a local server that has no Paystack/Flutterwave keys (test mode on). Needs: a published product
// with slug "test-speaker", DATABASE_URL (test database).
// Usage: BASE_URL=http://localhost:3000 DATABASE_URL=... node scripts/day8-test.mjs
import { execFileSync } from "node:child_process";
const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("Set DATABASE_URL");
const sql = (q) => execFileSync("psql", [DB, "-tAc", q], { encoding: "utf8" }).trim();
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };

// Home page
const home = (await get("/home")).text;
ok(home.includes(">Welcome to Soundistilled Ventures</h1>") && home.includes("best listening experience") && home.includes("Who are you setting up for?"), "home: client's title, tagline and chooser");
ok(home.includes("Sound equipment rentals for events") && home.includes("Architectural acoustic design and execution"), "home: service names from the client's notes");
ok((home.match(/role="tab"/g) || []).length === 4 && (home.match(/role="tabpanel"/g) || []).length === 4, "home: 4 tabs and 4 panels");
ok((home.match(/aria-selected="true"/g) || []).length === 1, "home: one tab selected");
ok(home.includes("/services/live-sound") && home.includes("/shop/category/speakers"), "home: chooser links to services and categories");
ok(home.includes("tel:+2348065139327") && home.includes("mailto:soundistilledventures@gmail.com") && home.includes("https://wa.me/2348065139327"), "home: real contact details");
ok(!/<svg[^>]*class="icon[^"]*"(?![^>]*aria-hidden="true")/.test(home), "home: every icon is hidden from screen readers");
ok((home.match(/<h1/g) || []).length === 1, "home: one h1");

// Icons keep their text
const product = (await get("/shop/product/test-speaker")).text;
ok(/<svg[^>]*aria-hidden="true"[\s\S]{0,400}?<\/svg>Add to cart/.test(product), "product: Add to cart has an icon and its text");
ok(/<\/svg>Share/.test(product) && /<\/svg>Ask about this on WhatsApp/.test(product), "product: Share and WhatsApp have icons");

// Reviews on by default (no saved setting)
sql(`delete from "Setting" where key='reviewsEnabled'`);
ok((await get("/shop/product/test-speaker")).text.includes("Write a review"), "reviews on when nothing is saved");

// Card payment test mode
const p = await get("/shop/product/test-speaker");
await post("/shop/product/test-speaker", "productId", { quantity: "1" }, p.text.match(/<form class="add-to-cart"[\s\S]*?<\/form>/)[0]);
const checkout = (await get("/shop/checkout")).text;
ok(checkout.includes('value="PAYSTACK"') && checkout.includes('value="FLUTTERWAVE"') && checkout.includes("Test mode: no money is taken"), "checkout: card options shown in test mode");
const orders = sql(`select count(*) from "Order"`);
const stock = sql(`select stock from "Product" where slug='test-speaker'`);
let r = await post("/shop/checkout", "customerName", { customerName: "Test Mode", email: "tm@example.com", phone: "+2348000000008", address: "8 Road", city: "Lagos", notes: "", paymentMethod: "PAYSTACK" }, checkout);
ok(r.loc === "/shop/pay/test?method=PAYSTACK", "Paystack in test mode goes to the test payment page");
ok(sql(`select count(*) from "Order"`) === orders && sql(`select stock from "Product" where slug='test-speaker'`) === stock, "test mode saves no order and moves no stock");
const pay = (await get("/shop/pay/test?method=PAYSTACK")).text;
ok(/Paying with (<!-- -->)?Paystack/.test(pay) && pay.includes("no money is taken") && !/name="card|cvv|expiry/i.test(pay), "test page: provider, warning, no card fields");
ok((await get("/shop/pay/test?method=FLUTTERWAVE&result=paid")).text.includes("Payment received"), "test page: success view");
ok((await get("/shop/pay/test?method=FLUTTERWAVE&result=failed")).text.includes("didn&#x27;t go through"), "test page: failed view");
ok((await get("/shop/cart")).text.includes("Test Speaker"), "cart kept after the test payment");
r = await post("/shop/checkout", "customerName", { customerName: "Bank Buyer", email: "bb@example.com", phone: "+2348000000009", address: "9 Road", city: "Lagos", notes: "", paymentMethod: "BANK_TRANSFER" });
ok(r.loc?.startsWith("/shop/order/"), "bank transfer still places a real order");

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
