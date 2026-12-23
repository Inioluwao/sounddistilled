// Customer reviews checks against a running store. Needs a published product with slug "test-speaker".
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/reviews-test.mjs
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
const PAGE = "/shop/product/test-speaker";
const stamp = Date.now();

const admin = client();
ok((await admin.login(OWNER.email, OWNER.password)).signedIn, "admin signs in");
// Settings form: send every current value with reviews switched off, then on.
async function setReviews(on, extra = {}) {
  const { html } = await admin.get("/admin/settings");
  const form = html.match(/<form[\s\S]*?<\/form>/g).find((f) => f.includes('name="reviewsEnabled"'));
  const fields = {};
  for (const m of form.matchAll(/<input[^>]*name="([^"]+)"[^>]*value="([^"]*)"/g)) if (!m[1].startsWith("$")) fields[m[1]] = unesc(m[2]);
  fields.currency = "NGN";
  if (on) fields.reviewsEnabled = "yes"; else delete fields.reviewsEnabled;
  Object.assign(fields, extra);
  return admin.submit("/admin/settings", 'name="reviewsEnabled"', fields);
}
await setReviews(false);
const shopper = client();
let page = await shopper.get(PAGE);
ok(!page.html.includes('id="reviews-heading"'), "no reviews section while switched off");
ok((await admin.get("/admin/reviews")).html.includes("Reviews are turned off"), "admin says reviews are off");

await setReviews(true);
page = await shopper.get(PAGE);
ok(page.html.includes('id="reviews-heading"') && page.html.includes("Write a review"), "reviews section shows when switched on");
let r = await shopper.submit(PAGE, 'name="rating"', { name: "Ada", rating: "5", body: "short" });
ok((await shopper.get(PAGE)).html.includes("Write a review"), "too-short review is refused");
const body = `Great speaker, very clear sound ${stamp} <b>bold</b>`;
r = await shopper.submit(PAGE, 'name="rating"', { name: `Ada${stamp}`, rating: "4", body });
page = await shopper.get(PAGE);
ok(!page.html.includes(`clear sound ${stamp}`), "new review isn't shown before approval");
let list = await admin.get("/admin/reviews");
ok(list.html.includes(`clear sound ${stamp}`), "review waits for approval in admin");
r = await admin.submit("/admin/reviews", `Approve<span class="visually-hidden"> review by <!-- -->Ada${stamp}`, {});
ok(/msg=review-approve/.test(r.loc), "admin approves it");
page = await shopper.get(PAGE);
ok(page.html.includes(`clear sound ${stamp}`) && !page.html.includes("<b>bold</b>"), "approved review shows, as text");
ok(page.html.includes('"aggregateRating"'), "rating in search-engine data");

// Bots filling the hidden field are ignored.
await shopper.submit(PAGE, 'name="rating"', { name: "Bot", rating: "1", body: `spam spam spam ${stamp}`, website: "x" });
ok(!(await admin.get("/admin/reviews")).html.includes(`spam spam spam ${stamp}`), "bot review is dropped");

list = await admin.get("/admin/reviews?show=approved");
r = await admin.submit("/admin/reviews?show=approved", `Delete<span class="visually-hidden"> review by <!-- -->Ada${stamp}`, {});
ok(/msg=review-delete/.test(r.loc) && !(await shopper.get(PAGE)).html.includes(`clear sound ${stamp}`), "deleted review is gone");

// Social links in the footer: only https addresses.
r = await setReviews(false, { instagramUrl: "javascript:alert(1)" });
ok(/error=bad-url/.test(r.loc), "non-https social address is refused");
ok(!(await shopper.get("/shop")).html.includes("javascript:alert"), "refused address isn't saved");
r = await setReviews(false, { instagramUrl: "https://instagram.com/example" });
ok(/msg=saved/.test(r.loc) && (await shopper.get("/shop")).html.includes('href="https://instagram.com/example"'), "Instagram link shows in the footer");
await setReviews(false, { instagramUrl: "" });
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
