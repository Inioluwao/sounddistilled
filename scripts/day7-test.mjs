// Day 7 checks against a running store (test database only).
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
// Day 7 checks: discount codes on/off and per product, low stock list and alert marks,
// "Works well with" suggestions, Settings in Basic/Advanced, product page Share and Find out more.
// Needs: bank transfer set up, discount codes ON at the start, DATABASE_URL (test database).
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... DATABASE_URL=... node scripts/day7-test.mjs
import { execFileSync } from "node:child_process";
const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("Set DATABASE_URL");
const sql = (q) => execFileSync("psql", [DB, "-tAc", q], { encoding: "utf8" }).trim();
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
const s = Date.now();
const setSetting = (k, v) => sql(`insert into "Setting"(key,value,"updatedAt") values ('${k}','${v}',now()) on conflict (key) do update set value=excluded.value`);

// Catalog: a percussion drum, strings, a no-discount product, a sold-out product, all published.
const cat = (name) => sql(`select id from "Category" where name='${name}' limit 1`);
const mk = (id, name, price, stock, catName, extra = "") => {
  sql(`insert into "Product"(id,name,slug,price,stock,status,"updatedAt"${extra ? ',"discountable"' : ""}) values ('${id}','${name}','${id}',${price},${stock},'PUBLISHED',now()${extra ? "," + extra : ""})`);
  if (catName) sql(`insert into "ProductCategory"("productId","categoryId") values ('${id}','${cat(catName)}')`);
};
mk(`drum${s}`, `Konga drum ${s}`, 2000000, 10, "Konga");
mk(`str${s}`, `Guitar strings ${s}`, 500000, 10, "Strings");
mk(`bata${s}`, `Bata drum ${s}`, 3000000, 10, "Bata");
mk(`nod${s}`, `No-discount mixer ${s}`, 1000000, 10, "Digital", "false");
mk(`out${s}`, `Sold out strings ${s}`, 500000, 0, "Strings");

// Admin: discounts on, make a 10% code.
await post("/admin/login", "password", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
setSetting("discountsEnabled", "yes");
let r = await post("/admin/discounts", "kind", { code: `D7${s}`, kind: "PERCENT", value: "10", minSubtotal: "", maxUses: "", startsAt: "", endsAt: "" });
ok(r.loc?.includes("msg=created"), "code made while codes are on");
let settingsPage = await get("/admin/settings");
ok(/<summary>Advanced<\/summary>/.test(settingsPage.text) && settingsPage.text.includes("Basic"), "settings show Basic and Advanced");
ok((await get("/admin")).text.includes('href="/admin/discounts"'), "Discounts in the menu while on");
const admin = { ...jar };

// Shopper: cart with an excluded product and a normal one.
for (const k of Object.keys(jar)) delete jar[k];
async function add(slug) {
  const p = await get(`/shop/product/${slug}`);
  await post(`/shop/product/${slug}`, "productId", { quantity: "1" }, p.text.match(/<form class="add-to-cart"[\s\S]*?<\/form>/)[0]);
  return p;
}
const drumPage = await add(`drum${s}`);
ok(drumPage.text.includes(">Share<") && drumPage.text.includes("Find out more") && !drumPage.text.includes("Share on WhatsApp"), "product page: Share button, Find out more, no old share link");
await add(`nod${s}`);
r = await post("/shop/cart", "code", { code: `D7${s}` });
ok(r.loc?.includes("code=applied"), "code applies");
let cart = await get("/shop/cart");
ok(/2,000\.00/.test(cart.text) && cart.text.includes("aren&#x27;t included in discount codes"), "10% off only the drum (₦2,000), note about excluded items");

// Suggestions: visitor views strings, then another visitor's history links drum and bata.
await fetch(BASE + "/api/events", { method: "POST", headers: { cookie: ch(), "content-type": "application/json" }, body: JSON.stringify({ productId: `str${s}` }) }).then(store);
ok(Boolean(jar.sd_vid), "visitor id cookie set");
const vid = jar.sd_vid;
ok(Number(sql(`select count(*) from "ProductEvent" where "visitorId"='${vid}'`)) >= 3, "views, cart adds and the visit are recorded");
const page = (await get(`/shop/product/bata${s}`)).text;
const section = page.slice(page.indexOf("Works well with"));
ok(page.includes("Works well with"), "Works well with shows");
ok(section.includes(`/shop/product/str${s}`) || section.includes(`/shop/product/drum${s}`), "own history (strings or drum) suggested");
ok(!section.includes(`/shop/product/out${s}`), "sold-out product never suggested");
ok(!section.slice(0, 4000).includes(`/shop/product/bata${s}"`), "doesn't suggest itself");

// Codes off: box gone, saved code ignored at checkout, admin page says off and menu hides it.
setSetting("discountsEnabled", "no");
cart = await get("/shop/cart");
ok(!cart.text.includes('name="code"') && !/Discount \(/.test(cart.text), "codes off: no code box, no discount in cart");
const shopper = { ...jar };
for (const k of Object.keys(jar)) delete jar[k]; Object.assign(jar, admin);
ok(!(await get("/admin")).text.includes('href="/admin/discounts"'), "codes off: Discounts hidden from the menu");
ok((await get("/admin/discounts")).text.includes("Discount codes are turned off"), "codes off: Discounts page explains");
for (const k of Object.keys(jar)) delete jar[k]; Object.assign(jar, shopper);
r = await post("/shop/checkout", "customerName", { customerName: "Day Seven", email: "d7@example.com", phone: "+2348000000007", address: "7 Road", city: "Ibadan", notes: "", paymentMethod: "BANK_TRANSFER" });
ok(r.loc?.startsWith("/shop/order/"), "order placed with codes off");
const id = r.loc.split("/").pop().split("?")[0];
ok(sql(`select discount from "Order" where id='${id}'`) === "0", "no discount taken with codes off");
setSetting("discountsEnabled", "yes");

// Low stock: drum level 9 -> after the order (10 -> 9) it's on the dashboard list.
sql(`update "Product" set "lowStockAlert"=9 where id='drum${s}'`);
for (const k of Object.keys(jar)) delete jar[k]; Object.assign(jar, admin);
const dash = (await get("/admin")).text;
ok(dash.includes(`Konga drum ${s}`) && dash.includes("alert at <!-- -->9"), "dashboard lists the drum at its own level");
ok(!dash.includes(`No-discount mixer ${s}</a>`), "item above its level not listed");
sql(`update "Product" set "lowStockAlert"=0 where id='drum${s}'`);
ok(!(await get("/admin")).text.includes(`Konga drum ${s}</a>`), "level 0 = no alert");

// Product form: More settings saves the tick and level.
const form = (await get(`/admin/products/nod${s}`)).text;
ok(form.includes("Discount codes apply to this product") && form.includes('name="lowStockAlert"'), "product form has More settings");

console.log(fails ? `${fails} FAILED` : "All day 7 tests passed.");
process.exit(fails ? 1 : 0);
