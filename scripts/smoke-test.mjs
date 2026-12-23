/**
 * End-to-end smoke test for the admin portal, run against a running server.
 * It signs in, creates a brand, a series and a product with two photos,
 * reorders the photos, sets a location price, and checks the product list.
 *
 * Usage (server running, e.g. `npm run build && npm start`):
 *   BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/smoke-test.mjs
 *
 * Forms are posted the way a browser does without JavaScript (Next.js server
 * actions support that), so no browser is needed.
 */
import { readFileSync } from "node:fs";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const EMAIL = process.env.ADMIN_EMAIL;
const PASSWORD = process.env.ADMIN_PASSWORD;
if (!EMAIL || !PASSWORD) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD");

let cookie = "";
const stamp = Date.now().toString(36);
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const ok = (cond, msg) => {
  if (!cond) throw new Error(`FAIL: ${msg}`);
  console.log(`ok - ${msg}`);
};

async function request(path, init = {}) {
  const res = await fetch(BASE + path, { ...init, redirect: "manual", headers: { ...(init.headers || {}), cookie } });
  const set = res.headers.getSetCookie?.() ?? [];
  for (const c of set) {
    const pair = c.split(";")[0];
    if (pair.startsWith("sd_admin_session=")) cookie = pair;
  }
  return res;
}

/** Hidden inputs of the first <form> on the page whose HTML contains `marker`. */
function formFields(html, marker) {
  const forms = html.match(/<form[\s\S]*?<\/form>/g) || [];
  const form = forms.find((f) => f.includes(marker));
  if (!form) throw new Error(`No form containing ${marker}`);
  const fields = [];
  for (const tag of form.match(/<input[^>]*type="hidden"[^>]*>/g) || []) {
    const name = tag.match(/name="([^"]*)"/)?.[1];
    const value = tag.match(/value="([^"]*)"/)?.[1] ?? "";
    if (name) fields.push([decode(name), decode(value)]);
  }
  return fields;
}

async function submit(pagePath, marker, values, files = []) {
  const html = await (await request(pagePath)).text();
  const body = new FormData();
  for (const [k, v] of formFields(html, marker)) body.append(k, v);
  for (const [k, v] of Object.entries(values)) for (const item of [v].flat()) body.append(k, item);
  for (const f of files) body.append(f.field, new Blob([f.data], { type: f.type }), f.name);
  return request(pagePath, { method: "POST", body });
}

/** Call a server action directly, the way the browser's JavaScript does. */
async function callAction(pagePath, name, args) {
  const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8")).node;
  const id = Object.entries(manifest).find(([, v]) => v.exportedName === name)?.[0];
  if (!id) throw new Error(`No action ${name}`);
  return request(pagePath, {
    method: "POST",
    headers: { "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" },
    body: JSON.stringify(args),
  });
}

// 1x1 PNGs in two colours.
const png = (b64) => Buffer.from(b64, "base64");
const RED = png("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==");
const BLUE = png("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPj/HwADBwIAMCbHYQAAAABJRU5ErkJggg==");

// --- Signed-out users are sent to the login page
let res = await request("/admin/products");
ok(res.status === 307 && res.headers.get("location")?.endsWith("/admin/login"), "signed-out visit redirects to login");

// --- Wrong password is refused
res = await submit("/admin/login", 'name="password"', { email: EMAIL, password: "wrong-password" });
ok(!cookie && (await res.text()).includes("don"), "wrong password is refused");

// --- Sign in
res = await submit("/admin/login", 'name="password"', { email: EMAIL, password: PASSWORD });
ok(cookie && res.status === 303, "signs in and gets a session cookie");
res = await request("/admin");
ok(res.status === 200 && (await res.text()).includes("Dashboard"), "dashboard loads when signed in");

// --- Brand and series
const brandName = `Smoke Brand ${stamp}`;
res = await submit("/admin/brands", 'placeholder="e.g. JBL"', { name: brandName, website: "example.com", description: "" });
ok(res.status === 303, "creates a brand");
let html = await (await request("/admin/products/new")).text();
const brandId = html.match(new RegExp(`<option value="([^"]+)">${brandName}</option>`))?.[1];
ok(brandId, "new brand shows in the product form");

const seriesName = `Smoke Series ${stamp}`;
res = await submit("/admin/series", 'placeholder="e.g. VRX"', { name: seriesName, brandId, description: "" });
ok(res.status === 303, "creates a series under the brand");
html = await (await request("/admin/products/new")).text();
const seriesId = html.match(new RegExp(`<option value="([^"]+)">${brandName} – ${seriesName}</option>`))?.[1];
ok(seriesId, "new series shows in the product form");
const touringId = [...html.matchAll(/value="([^"]+)"[^>]*\/><span>Touring<span class="visually-hidden"> \(Speakers › Active › Touring\)/g)][0]?.[1];
ok(touringId, "seeded category Speakers › Active › Touring is offered");

// --- Product with two photos
const productName = `Smoke Speaker ${stamp}`;
res = await submit(
  "/admin/products/new",
  'name="categoryIds"',
  {
    name: productName, description: "Test product", productType: "Line array speaker", sku: `SMOKE-${stamp}`,
    price: "1,250,000.50", compareAtPrice: "", stock: "4", brandId, seriesId, categoryIds: [touringId],
    status: "PUBLISHED", source: "OFFICIAL", slug: "", specs: "Power: 1000 W\n  Weight:   18 kg\n\nIP54 rated",
  },
  [
    { field: "images", data: RED, type: "image/png", name: "red.png" },
    { field: "images", data: BLUE, type: "image/png", name: "blue.png" },
  ],
);
const location = res.headers.get("location") || "";
ok(res.status === 303 && /\/admin\/products\/[^/?]+\?msg=product-created$/.test(location), "creates a product with photos");
const productPath = new URL(location, BASE).pathname;

// --- Specifications show as a table in the shop and go into the spreadsheet
{
  const shop = await (await request(`/shop/product/smoke-speaker-${stamp}`)).text();
  ok(/<th scope="row">Power<\/th><td>1000 W<\/td>/.test(shop) && /<th scope="row">Weight<\/th><td>18 kg<\/td>/.test(shop) && shop.includes("<td>IP54 rated</td>"), "specifications table on the shop page");
  ok(shop.includes('"additionalProperty"'), "specifications in search-engine data");
  const csv = await (await request("/api/admin/products-csv")).text();
  ok(csv.split("\n")[0].trim().endsWith(",specs") && csv.includes("Power: 1000 W\nWeight: 18 kg\nIP54 rated"), "specifications column in the products spreadsheet");
}

html = await (await request(productPath)).text();
const imageUrls = [...html.matchAll(/<img src="(\/uploads\/products\/[^"]+)"/g)].map((m) => m[1]);
ok(imageUrls.length === 2, "product page shows 2 photos");
for (const url of imageUrls) {
  const img = await request(url);
  ok(img.status === 200 && img.headers.get("content-type") === "image/png", `photo is served (${url.split("/").pop()})`);
}

// --- Reorder photos (swap them)
const productId = productPath.split("/").pop();
// Read the page's React data (it holds the photo ids). Next.js redirects once to add a cache key.
let flightRes = await request(productPath, { headers: { RSC: "1" } });
if (flightRes.status === 307) flightRes = await request(flightRes.headers.get("location"), { headers: { RSC: "1" } });
const flight = await flightRes.text();
const ids = [...new Set([...flight.matchAll(/"id":"([a-z0-9]{20,})","url":"\/uploads/g)].map((m) => m[1]))];
ok(ids.length === 2, "finds both photo ids");
res = await callAction(productPath, "reorderProductImages", [productId, [ids[1], ids[0]]]);
ok(res.status === 200, "reorder action succeeds");
html = await (await request(productPath)).text();
const after = [...html.matchAll(/<img src="(\/uploads\/products\/[^"]+)"/g)].map((m) => m[1]);
ok(after[0] === imageUrls[1] && after[1] === imageUrls[0], "photo order is swapped; second photo is now main");

// --- Location price
const lagosId = html.match(/<label for="price_([^"]+)"[^>]*>Lagos<\/label>/)?.[1];
ok(lagosId, "Lagos is offered for location pricing");
res = await submit(productPath, `name="price_${lagosId}"`, { [`price_${lagosId}`]: "1300000" });
ok(res.status === 303 && (res.headers.get("location") || "").includes("prices-saved"), "saves a Lagos price");

// --- Listed, searchable, filterable
html = await (await request(`/admin/products?q=${encodeURIComponent(productName)}`)).text();
ok(html.includes(productName) && html.includes(after[0]) && html.includes("₦1,250,000.50"), "product is listed with main photo and price");
html = await (await request(`/admin/products?category=${touringId}&status=PUBLISHED`)).text();
ok(html.includes(productName), "category + status filter finds it");

console.log("\nAll smoke tests passed.");
