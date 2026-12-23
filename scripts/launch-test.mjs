// Launch checklist checks against a running store.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/launch-test.mjs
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

const anon = client();
const a = await anon.get("/admin/launch");
ok(a.status >= 300 && a.status < 400 && /\/admin\/login/.test(a.loc || ""), "signed-out visitor is sent to sign-in");

const owner = client();
ok((await owner.login(OWNER.email, OWNER.password)).signedIn, "owner signs in");
const p = await owner.get("/admin/launch");
ok(p.status === 200 && p.html.includes("Launch checklist"), "owner sees the launch checklist");
ok(/required steps still to do|Everything needed to open the shop/.test(p.html), "summary line shown");
for (const t of ["Products are published", "At least one way to pay", "Sign-in secret is set", "Shop address (domain) is set", "New store home page is switched on"])
  ok(p.html.includes(t), `check listed: ${t}`);
ok(!/re_[A-Za-z0-9]{8}|sk_(live|test)_/.test(p.html), "no secret values on the page");
const nav = await owner.get("/admin");
ok(nav.html.includes('href="/admin/launch"'), "owner's menu links to the checklist");

// A user without owner rights is turned away.
const email = `launch${Date.now()}@example.com`, PW = "testpass1234";
const add = await owner.submit("/admin/users", 'name="confirm"', { email, name: "Launch tester", password: PW, confirm: PW });
const staff = client();
if ((await staff.login(email, PW)).signedIn) {
  const s = await staff.get("/admin/launch");
  ok(s.status >= 300 && s.status < 400 && /owner-only/.test(s.loc || ""), "non-owner is turned away");
  const n = await staff.get("/admin");
  ok(!n.html.includes('href="/admin/launch"'), "non-owner's menu has no checklist link");
} else ok(false, `could not create a test user (${add.status} ${add.loc})`);

console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
