// Product options (variants) checks against a running store. Uses psql (DATABASE_URL) to set up and read stock.
// Needs bank transfer set up in Settings.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/variants-test.mjs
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
const slug = `opt-cable-${stamp}`;
const pid = `optc${stamp}`;
sql(`insert into "Product"(id,name,slug,price,stock,status,source,"updatedAt") values ('${pid}','Opt Cable ${stamp}','${slug}',500000,9,'PUBLISHED','OFFICIAL',now())`);
const stock = () => Number(sql(`select stock from "Product" where id='${pid}'`));
const vstock = (n) => Number(sql(`select stock from "ProductVariant" where "productId"='${pid}' and name='${n}'`));
// What the browser sends back for the options already saved (the form's visible fields).
const existing = () =>
  Object.fromEntries(
    sql(`select id||'|'||name||'|'||coalesce(sku,'')||'|'||coalesce((price/100)::text,'')||'|'||stock from "ProductVariant" where "productId"='${pid}' order by "sortOrder"`)
      .split("\n").filter(Boolean)
      .flatMap((line) => { const [id, name, sku, price, st] = line.split("|"); return [[`v_${id}_name`, name], [`v_${id}_sku`, sku], [`v_${id}_price`, price], [`v_${id}_stock`, st]]; }),
  );
const vid = (n) => sql(`select id from "ProductVariant" where "productId"='${pid}' and name='${n}'`);

const admin = client();
ok((await admin.login(OWNER.email, OWNER.password)).signedIn, "admin signs in");
const edit = `/admin/products/${pid}`;
let r = await admin.submit(edit, 'name="new_0_name"', { new_0_name: "", new_0_stock: "4" });
ok(/error=option-name/.test(r.loc), "option without a name is refused");
r = await admin.submit(edit, 'name="new_0_name"', { new_0_name: "Black", new_0_stock: "3", new_1_name: "White", new_1_price: "6000", new_1_stock: "0", new_2_name: "Red", new_2_stock: "2" });
ok(/msg=options-saved/.test(r.loc), "options save");
ok(stock() === 5, "product stock becomes the options' total (5)");
let page = await admin.get(edit);
ok(page.html.includes("Total of the options below") && /readOnly=""[^>]*name="stock"|name="stock"[^>]*readOnly/.test(page.html), "stock box is read-only with options");
r = await admin.submit(edit, 'name="new_0_name"', { ...existing(), new_0_name: "Blue", new_0_sku: "DUP-SKU", new_1_name: "Green", new_1_sku: "DUP-SKU" });
ok(/error=option-sku/.test(r.loc), "duplicate option SKUs are refused");

const shopper = client();
let shop = await shopper.get(`/shop/product/${slug}`);
ok(shop.html.includes("Choose an option") && shop.html.includes("From <!-- -->₦5,000") || shop.html.includes("From ₦5,000"), "shop shows option picker and From price");
ok(/<option value="[^"]+" disabled="">White: ₦6,000[^<]*\(out of stock\)/.test(shop.html.replace(/<!-- -->/g, "")), "sold-out option can't be picked");

const list = await shopper.get(`/shop?q=${encodeURIComponent(`Opt Cable ${stamp}`)}`);
ok(/From (<!-- -->)?₦5,000/.test(list.html), "shop list shows From price for a product with options");
// No option chosen.
r = await shopper.submit(`/shop/product/${slug}`, 'class="add-to-cart"', { quantity: "1", variantId: "" });
ok(/option=required/.test(r.loc), "adding without an option asks for one");
shop = await shopper.get(`/shop/product/${slug}?option=required`);
ok(shop.html.includes("Please choose an option."), "option error shown");

r = await shopper.submit(`/shop/product/${slug}`, 'class="add-to-cart"', { quantity: "2", variantId: vid("Black") });
ok(/added=1/.test(r.loc), "adds Black");
r = await shopper.submit(`/shop/product/${slug}`, 'class="add-to-cart"', { quantity: "1", variantId: vid("Red") });
r = await shopper.submit(`/shop/product/${slug}`, 'class="add-to-cart"', { quantity: "1", variantId: vid("White") });
ok(!/added=1/.test(r.loc), "sold-out option isn't added");
let cart = await shopper.get("/shop/cart");
ok(cart.html.includes(`Opt Cable ${stamp} (Black)`) && cart.html.includes(`Opt Cable ${stamp} (Red)`) && !cart.html.includes("(White)"), "cart has Black and Red as separate lines");
ok(cart.html.includes("₦10,000"), "Black line total ₦10,000");
r = await shopper.submit("/shop/cart", "Update quantities", { [`qty-${pid}_${vid("Black")}`]: "3" });
cart = await shopper.get("/shop/cart");
ok(cart.html.includes("₦15,000"), "quantity of Black updated to 3");

r = await shopper.submit("/shop/checkout", "customerName", { customerName: "Opt Buyer", email: `opt${stamp}@example.com`, phone: "+2348011111111", address: "1 Test St", city: "Ikeja", notes: "", paymentMethod: "BANK_TRANSFER" });
ok(/\/shop\/order\//.test(r.loc), "order placed");
const orderId = sql(`select "orderId" from "OrderItem" where "productId"='${pid}' limit 1`);
ok(vstock("Black") === 0 && vstock("Red") === 1 && stock() === 1, "option stock and product total go down");
ok(sql(`select count(*) from "OrderItem" where "orderId"='${orderId}' and "variantId" is not null`) === "2", "order lines record the option");

r = await admin.submit(`/admin/orders/${orderId}`, 'name="paymentStatus"', { status: "CANCELLED", paymentStatus: "UNPAID", deliveryFee: "", adminNotes: "" });
ok(vstock("Black") === 3 && vstock("Red") === 2 && stock() === 5, "cancelling puts option stock back");

// Removing an option drops it from carts.
await shopper.submit(`/shop/product/${slug}`, 'class="add-to-cart"', { quantity: "1", variantId: vid("Red") });
const redId = vid("Red");
r = await admin.submit(edit, 'name="new_0_name"', { ...existing(), [`v_${redId}_remove`]: "on" });
ok(/msg=options-saved/.test(r.loc) && stock() === 3, "removing Red leaves stock 3");
cart = await shopper.get("/shop/cart");
ok(!cart.html.includes("(Red)"), "removed option drops out of the cart");

// A product without options still works as before.
const plain = client();
r = await plain.submit("/shop/product/test-speaker", 'class="add-to-cart"', { quantity: "1" });
ok(/added=1/.test(r.loc), "product without options adds to cart");

sql(`delete from "Product" where id='${pid}'`);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
