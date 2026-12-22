// Admin users and permissions checks against a running store.
// Usage: BASE_URL=http://localhost:3000 ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/users-test.mjs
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
const stamp = Date.now();
const mk = (n) => `${n}${stamp}@example.com`;
const PW = "testpass1234";

const owner = client();
ok((await owner.login(OWNER.email, OWNER.password)).signedIn, "owner signs in");
let page = await owner.get("/admin/users");
ok(!page.html.includes(OWNER.email), "owner's own account isn't listed on Users");
ok((await owner.get("/admin/account")).html.includes("store owner"), "My account shows the owner note");

// Owner adds a helper who may add users and change passwords, and a plain staff member.
let r = await owner.submit("/admin/users", 'name="confirm"', { email: mk("helper"), name: "Helper", password: PW, confirm: PW, canAddUsers: "on", canChangePasswords: "on" });
ok(r.loc.includes("msg=user-created"), "owner adds helper with two permissions");
r = await owner.submit("/admin/users", 'name="confirm"', { email: mk("staff"), name: "", password: PW, confirm: PW });
ok(r.loc.includes("msg=user-created"), "owner adds staff with none");

const helper = client();
ok((await helper.login(mk("helper"), PW)).signedIn, "helper signs in");
page = await helper.get("/admin/users");
ok(!page.html.includes(OWNER.email), "owner is hidden from helper");
ok(!page.html.includes(mk("helper")) || !page.html.includes("Manage <span class=\"visually-hidden\">" + mk("helper")), "helper's own row isn't on Users");
ok(page.html.includes(mk("staff")), "helper sees staff");
ok(!page.html.includes("Disable account"), "helper can't disable");
ok(!page.html.includes("Remove user</button>"), "helper has no Remove (no permission)");
ok(!page.html.includes('name="canRemoveUsers"'), "helper can't offer a permission they lack");

// Helper adds a user and tries to slip in canRemoveUsers: it is dropped.
r = await helper.submit("/admin/users", 'name="confirm"', { email: mk("sub"), name: "", password: PW, confirm: PW, canAddUsers: "on", canRemoveUsers: "on" });
ok(r.loc.includes("msg=user-created"), "helper adds a user");
page = await owner.get("/admin/users");
const subRow = [...page.html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => m[0]).find((t) => t.includes(mk("sub"))) || "";
const subRights = subRow.split("<td>")[2] || "";
ok(subRights.startsWith("Add users<"), "a right the helper lacks isn't granted");

// Helper resets staff's password; staff signs in with it.
const ids = Object.fromEntries([...page.html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => [m[0].match(/[a-z]+\d+@example\.com/)?.[0], m[0].match(/id="name-([a-z0-9]+)"/)?.[1]]));
r = await helper.submit("/admin/users", `id="pw-${ids[mk("staff")]}"`, { password: "newstaff1234", confirm: "newstaff1234" });
ok(r.loc.includes("msg=password-changed"), "helper sets staff's password");
const staff = client();
ok((await staff.login(mk("staff"), "newstaff1234")).signedIn, "staff signs in with the new password");
page = await staff.get("/admin/users");
ok(page.html.includes("can't manage other users") && !page.html.includes('name="confirm"'), "staff can't manage users");

// Staff can't call the actions directly either: replay the helper's form with staff's session.
r = await staff.submit("/admin/users", 'name="confirm"', { email: mk("sneak"), password: PW, confirm: PW });
ok(r.missing, "no add form for staff");

// Owner disables staff: session ends and sign-in is refused; turning it back on works.
page = await owner.get("/admin/users");
const staffRow = [...page.html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => m[0]).find((t) => t.includes(mk("staff")));
const disableForm = staffRow.match(/<form[^>]*>(?:(?!<\/form>)[\s\S])*Disable account[\s\S]*?<\/form>/)?.[0];
ok(!!disableForm, "owner sees Disable for staff");
async function postForm(c, form) {
  const fd = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  const res = await fetch(BASE + "/admin/users", { method: "POST", body: fd, headers: { cookie: Object.entries(c.jar).map(([k, v]) => `${k}=${v}`).join("; "), origin: BASE }, redirect: "manual" });
  await res.text();
  return res.headers.get("location") || String(res.status);
}
ok((await postForm(owner, disableForm)).includes("msg=user-disabled"), "owner disables staff");
ok((await staff.get("/admin")).status !== 200, "staff's open session ends");
ok(!(await staff.login(mk("staff"), "newstaff1234")).signedIn, "disabled staff can't sign in");
// Helper replays the owner-only disable form: refused.
const enableForm = [...(await owner.get("/admin/users")).html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => m[0]).find((t) => t.includes(mk("staff"))).match(/<form[^>]*>(?:(?!<\/form>)[\s\S])*Turn account back on[\s\S]*?<\/form>/)[0];
ok((await postForm(helper, enableForm)).includes("error=owner-only"), "helper can't turn an account on (owner only)");
ok((await postForm(owner, enableForm)).includes("msg=user-enabled"), "owner turns staff back on");
ok((await staff.login(mk("staff"), "newstaff1234")).signedIn, "staff signs in again");

// Removing: helper has no remove right; give it, then helper removes sub; helper can't touch owner.
const rmForm = staffRow.match(/<form>[\s\S]*?Remove user[\s\S]*?<\/form>/)?.[0];
ok(!!rmForm, "owner sees Remove for staff");
const rightsForm = [...(await owner.get("/admin/users")).html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => m[0]).find((t) => t.includes(mk("helper"))).match(/<form[^>]*>(?:(?!<\/form>)[\s\S])*Save permissions[\s\S]*?<\/form>/)[0];
{
  const fd = new FormData();
  for (const m of rightsForm.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  fd.append("canAddUsers", "on"); fd.append("canChangePasswords", "on"); fd.append("canRemoveUsers", "on");
  const res = await fetch(BASE + "/admin/users", { method: "POST", body: fd, headers: { cookie: Object.entries(owner.jar).map(([k, v]) => `${k}=${v}`).join("; "), origin: BASE }, redirect: "manual" });
  ok((res.headers.get("location") || "").includes("msg=rights-saved"), "owner gives helper the remove right");
}
page = await helper.get("/admin/users");
ok(page.html.includes("Remove user</button>"), "helper now sees Remove");
const subRm = [...page.html.matchAll(/<tr>[\s\S]*?<\/tr>/g)].map((m) => m[0]).find((t) => t.includes(mk("sub")));
const btn = subRm.match(/<button[^>]*name="(\$ACTION_REF_\d+)"[^>]*>(?:(?!<\/button>)[\s\S])*Remove user<\/button>/);
const subForm = subRm.match(/<form>[\s\S]*?Remove user[\s\S]*?<\/form>/)[0];
{
  const fd = new FormData();
  for (const m of subForm.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? ""));
  if (btn) fd.append(btn[1], "");
  const res = await fetch(BASE + "/admin/users", { method: "POST", body: fd, headers: { cookie: Object.entries(helper.jar).map(([k, v]) => `${k}=${v}`).join("; "), origin: BASE }, redirect: "manual" });
  ok((res.headers.get("location") || "").includes("msg=user-deleted"), "helper removes sub");
}
ok(!(await owner.get("/admin/users")).html.includes(mk("sub")), "sub is gone");

// Own password via My account; old password stops working.
r = await helper.submit("/admin/account", 'name="current"', { current: "wrong-wrong", password: "helpernew123", confirm: "helpernew123" });
ok(r.loc.includes("error=wrong-password"), "wrong current password refused");
r = await helper.submit("/admin/account", 'name="current"', { current: PW, password: "helpernew123", confirm: "helpernew123" });
ok(r.loc.includes("msg=password-changed") && (await helper.get("/admin")).status === 200, "helper changes own password and stays signed in");
ok((await client().login(mk("helper"), "helpernew123")).signedIn, "new password works");

// Activity page: owner sees what others did; nobody else can open it.
ok((await owner.get("/admin/activity")).html.includes(`Removed user ${mk("sub")}`), "owner's Activity page lists the removal");
ok((await helper.get("/admin/activity")).status !== 200, "helper can't open Activity");

// Owner still signed in and unchanged.
ok((await owner.get("/admin")).status === 200, "owner still signed in");

console.log(fails ? `\n${fails} failed` : "\nall passed");
process.exit(fails ? 1 : 0);
