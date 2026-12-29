// Browse to order over plain HTTP, the way a browser without JavaScript does it (test database only: places an order).
// Also checks what the Enter key would press in the cart. Needs a published product "test-speaker" and bank transfer set up.
// Usage: BASE_URL=http://localhost:3000 node scripts/checkout-test.mjs
const BASE = process.env.BASE_URL || "http://localhost:3000";
let jar = {};
const store = (r) => { for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); if (/1970/.test(c)) delete jar[kv.slice(0, i)]; else jar[kv.slice(0, i)] = kv.slice(i + 1); } };
const cookie = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;/g, "'");
const get = async (p) => { const r = await fetch(BASE + p, { headers: { cookie: cookie() }, redirect: "manual" }); store(r); return { status: r.status, html: await r.text() }; };
const formWith = (html, text) => (html.match(/<form[\s\S]*?<\/form>/g) || []).find((f) => f.includes(text));
async function submit(path, form, fields) {
  const fd = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  for (const [k, v] of Object.entries(fields)) { fd.delete(k); fd.append(k, v); }
  const r = await fetch(BASE + path, { method: "POST", body: fd, headers: { cookie: cookie(), origin: BASE }, redirect: "manual" });
  store(r);
  return { status: r.status, loc: r.headers.get("location") ?? "", html: await r.text() };
}
let fails = 0;
const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };

ok((await get("/shop")).html.includes("/shop/product/test-speaker"), "the product is in the shop");
const product = await get("/shop/product/test-speaker");
let r = await submit("/shop/product/test-speaker", formWith(product.html, 'name="quantity"'), { quantity: "2" });
ok(r.loc.endsWith("/shop/cart?added=1"), "Add to cart goes to the cart");

let cart = (await get("/shop/cart")).html;
const lines = formWith(cart, 'name="qty-');
const firstSubmit = lines.match(/<button[^>]*type="submit"[\s\S]*?<\/button>/)[0];
ok(firstSubmit.includes("Update quantities") && !/name="\$ACTION/.test(firstSubmit), "Enter in a quantity box updates the cart, it doesn't remove an item");
const qty = lines.match(/name="(qty-[^"]+)"/)[1];
r = await submit("/shop/cart", lines, { [qty]: "3" });
cart = (await get("/shop/cart")).html;
ok(new RegExp(`name="${qty}"[^>]*value="3"`).test(cart), "the new quantity is kept");

const checkout = (await get("/shop/checkout")).html;
ok(/<noscript><style>[^<]*checkout-form/.test(checkout), "without JavaScript both checkout steps show");
const form = formWith(checkout, 'name="customerName"');
r = await submit("/shop/checkout", form, { customerName: "Ada", email: "not-an-email", phone: "+234 800 000 0001", address: "1 Test Street", city: "Ikeja", paymentMethod: "BANK_TRANSFER" });
ok(r.status === 200 && r.html.includes("valid email address") && r.html.includes('value="Ikeja"'), "a wrong email is explained and what was typed is kept");
r = await submit("/shop/checkout", form, { customerName: "Ada Test", email: "ada@example.com", phone: "+234 800 000 0001", address: "1 Test Street", city: "Ikeja", paymentMethod: "BANK_TRANSFER" });
ok(r.loc.includes("/shop/order/"), "Place order opens the order page");
const order = (await get(r.loc.replace(BASE, ""))).html;
ok(order.includes("How to pay") && order.includes("Test Speaker") && order.includes("45,000"), "the order page shows how to pay, the item and the total");
ok((await get("/shop/cart")).html.includes("Your cart is empty"), "the cart is empty after ordering");
ok((await get(r.loc.replace(BASE, "").replace(/t=.*/, "t=wrong"))).status === 404, "the order page needs its private link");
if (fails) { console.log(`\n${fails} check(s) failed`); process.exit(1); }
console.log("\nAll checks passed");
