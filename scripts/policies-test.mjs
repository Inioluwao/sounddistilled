// Policy pages and cart quote checks against a running store.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/policies-test.mjs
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

const owner = client();
ok((await owner.login(OWNER.email, OWNER.password)).signedIn, "admin signs in");
let p = await owner.get("/admin/policies");
ok(p.status === 200 && p.html.includes("Not written yet") || p.html.includes("Shown"), "policy list shows");

// Start with the returns page empty.
await owner.submit("/admin/policies?edit=returns", 'name="slug"', { text: "" });
// Placeholders left in are refused.
let r = await owner.submit("/admin/policies?edit=returns", 'name="slug"', { text: "Returns within [[number]] days." });
ok(/error=policy-placeholders/.test(r.loc), "draft with [[placeholders]] is refused");
let shop = await owner.get("/policies/returns");
ok(shop.status === 404, "unwritten page is not shown in the shop");

const text = "## Changing your mind\nReturn unused items within 7 days.\n\nRefunds go back to how you paid. <script>alert(1)</script>";
r = await owner.submit("/admin/policies?edit=returns", 'name="slug"', { text });
ok(/msg=policy-saved/.test(r.loc), "page saves");
shop = await owner.get("/policies/returns");
ok(shop.status === 200 && shop.html.includes("<h2>Changing your mind</h2>") && shop.html.includes("Return unused items within 7 days."), "shop shows heading and text");
ok(!shop.html.includes("<script>alert(1)</script>"), "text is shown as text, not as HTML");
const home = await owner.get("/shop");
ok(home.html.includes('href="/policies/returns"'), "footer links to the page");
ok(!home.html.includes('href="/policies/privacy"'), "footer leaves out unwritten pages");
const map = await owner.get("/sitemap.xml");
ok(map.html.includes("/policies/returns"), "sitemap lists the page");
const launch = await owner.get("/admin/launch");
ok(launch.html.includes("1 of 4 pages are written"), "launch checklist counts written pages");

r = await owner.submit("/admin/policies?edit=returns", 'name="slug"', { text: "" });
ok(/msg=policy-removed/.test(r.loc), "emptying a page removes it");
ok((await owner.get("/policies/returns")).status === 404, "removed page is gone from the shop");
ok((await owner.get("/policies/nope")).status === 404, "unknown policy address is not found");

// Signed-out visitors can't save.
const anon = client();
const a = await anon.get("/admin/policies");
ok(a.status >= 300 && a.status < 400, "signed-out visitor can't open the editor");

// Quote request from the cart.
const q = await anon.get("/contact?quote=cart");
ok(q.status === 200 && q.html.includes("Ask for a quote"), "quote page opens");

console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
