// The admin's two columns: menu on the left, page beside it. Against a running store (test database only).
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/admin-layout-test.mjs
// On 2026-12-29 a loading sign added inside the grid took the menu's place, the menu took the page's, and the page was
// squeezed under the menu. This fails if anything else goes in the grid, or if menu and page lose their named places.
import { readdirSync } from "node:fs";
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
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));

/** Tag and class of each element directly inside the first element with this class. */
function childrenOf(html, className) {
  html = html.replace(/<(script|style|template)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, "");
  const start = html.search(new RegExp(`<\\w+[^>]*class="${className}"`));
  if (start < 0) return null;
  const out = [];
  let depth = 0;
  for (const m of html.slice(start).matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|[^">])*)>/g)) {
    if (m[1]) {
      if (--depth === 0) break;
      continue;
    }
    if (depth === 1) out.push(`${m[2]}.${m[3].match(/class="([^"]*)"/)?.[1] ?? ""}`);
    if (!VOID.has(m[2]) && !m[3].endsWith("/")) depth++;
  }
  return out;
}

const owner = client();
ok((await owner.login(OWNER.email, OWNER.password)).signedIn, "owner signs in");
// Every admin page that doesn't need an id in its address, straight from the code.
const root = "src/app/admin/(portal)";
const pages = readdirSync(root, { recursive: true }).map(String).map((f) => f.replaceAll("\\", "/"))
  .filter((f) => f.endsWith("page.tsx") && !f.includes("[")).map((f) => `/admin/${f.replace(/\/?page\.tsx$/, "")}`.replace(/\/$/, "")).sort();
ok(pages.length > 15, `found ${pages.length} admin pages`);
let html = "";
for (const path of pages) {
  const page = await owner.get(path);
  if (path === "/admin/discounts" && page.status !== 200) continue; // hidden while discount codes are off
  const kids = childrenOf(page.html, "admin");
  ok(page.status === 200 && kids?.join(" ") === "aside.admin-sidebar main.admin-main", `${path}: only the menu and the page are in the grid (${page.status} ${kids})`);
  html = page.html;
}

// The styles the site really serves
let css = "";
for (const m of html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)) css += await (await fetch(BASE + unesc(m[1]))).text();
const areas = [...css.matchAll(/\.admin\{([^}]*)\}/g)].map((m) => m[1].match(/grid(?:-template(?:-areas)?)?:([^;]*)/g)?.join(";") ?? "").filter((v) => v.includes('"'));
ok(areas.some((v) => /"menu page"/.test(v)), "wide screens: menu left, page right");
ok(areas.some((v) => /"menu"[^"]*"page"/.test(v)), "narrow screens: menu on top, page below");
ok(/\.admin-sidebar\{[^}]*grid-area:menu/.test(css) && /\.admin-main\{[^}]*grid-area:page/.test(css), "menu and page have named places");
ok(/\.busy\{[^}]*position:absolute/.test(css), "the loading sign takes no space in the layout");

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
