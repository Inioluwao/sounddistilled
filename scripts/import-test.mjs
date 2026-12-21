// Product spreadsheet import/export checks against a running store.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/import-test.mjs
const BASE = process.env.BASE_URL || "http://localhost:3000";
let jar = {};
const ch = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ");
const store = (r) => { for (const c of r.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar[kv.slice(0, i)] = kv.slice(i + 1); } };
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&gt;/g, ">").replace(/&lt;/g, "<");
const get = async (p) => { const r = await fetch(BASE + p, { headers: { cookie: ch() }, redirect: "manual" }); store(r); return { status: r.status, type: r.headers.get("content-type"), text: await r.text() }; };
async function post(path, html, fieldName, fields, file) {
  const form = (html.match(/<form[\s\S]*?<\/form>/g) || []).find((f) => f.includes(`name="${fieldName}"`));
  if (!form) throw new Error("no form " + fieldName);
  const fd = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  for (const [k, v] of Object.entries(fields)) { fd.delete(k); fd.append(k, v); }
  if (file) fd.append("file", new Blob([file], { type: "text/csv" }), "products.csv");
  const r = await fetch(BASE + path, { method: "POST", body: fd, headers: { cookie: ch(), origin: BASE }, redirect: "manual" });
  store(r); return { status: r.status, loc: r.headers.get("location"), text: await r.text() };
}
let fails = 0; const ok = (c, m) => { console.log(`${c ? "ok" : "FAIL"} - ${m}`); if (!c) fails++; };
ok((await get("/api/admin/products-csv")).status === 401, "export needs sign-in");
const login = await get("/admin/login");
await post("/admin/login", login.text, "password", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
const t = await get("/api/admin/products-csv?template=1");
ok(t.status === 200 && t.type.includes("text/csv") && t.text.includes("sku,name,status"), "template downloads");
const sku = "IMP-" + Date.now();
const csv = [
  "sku,name,status,source,brand,series,type,price,compare_at_price,stock,featured,categories,description",
  `${sku},Imported Mixer,published,official,ImpBrand${Date.now()},ImpSeries${Date.now()},Digital mixer,"₦250,000",,3,yes,Speakers > Active > Portable | Speakers,"Line one, with comma"`,
  `,Bad Price Item,draft,official,,,,abc,,1,no,,`,
  `,Bad Cat Item,draft,official,,,,1000,,1,no,Nope > Nothing,`,
  `,Black market top,draft,non-official,,,Line array,420000,,2,no,,"-starts with dash"`,
].join("\n");
let page = await get("/admin/products/import");
let r = await post("/admin/products/import", page.text, "file", { mode: "check" }, csv);
ok(/2<!-- --> new <!-- -->products<!-- --> to add|2 new products to add/.test(r.text), "check: 2 to add");
ok(r.text.includes("isn") && r.text.includes("Nope &gt; Nothing") || r.text.includes("Nope > Nothing"), "check: bad rows reported");
const before = await get("/api/admin/products-csv");
ok(!before.text.includes(sku), "check saved nothing");
r = await post("/admin/products/import", r.text, "fileText", {});
ok(r.text.includes("Import finished"), "import applied");
let after = await get("/api/admin/products-csv");
const line = after.text.split("\r\n").find((l) => l.startsWith(sku));
ok(line && line.includes("250000") && line.includes("published") && line.includes("Speakers > Active > Portable") && line.includes('"Line one, with comma"'), "imported row exported: " + line);
ok(after.text.includes("non-official") && after.text.includes("'-starts with dash"), "non-official row imported, formula-safe export");
// update by SKU with fewer columns
page = await get("/admin/products/import");
r = await post("/admin/products/import", page.text, "file", { mode: "check" }, `sku,name,price,stock\n${sku},Imported Mixer v2,260000,9\n`);
ok(/1<!-- --> existing|1 existing/.test(r.text), "check: 1 to update");
r = await post("/admin/products/import", r.text, "fileText", {});
after = await get("/api/admin/products-csv");
const line2 = after.text.split("\r\n").find((l) => l.startsWith(sku));
ok(line2 && line2.includes("Imported Mixer v2") && line2.includes("260000") && line2.includes(",9,") && line2.includes("Speakers > Active > Portable") && line2.includes("published"), "update kept untouched columns: " + line2);
console.log(fails ? `${fails} failed` : "All import tests passed."); process.exit(fails ? 1 : 0);
