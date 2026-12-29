// Who may change the shop's bank details (src/lib/bank-details.ts), against a running store (test database only).
// Usage: BASE_URL=http://localhost:3000 DATABASE_URL=... ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/bank-details-test.mjs
// ADMIN_EMAIL must be the owner and not the bank details email.
import { execFileSync } from "node:child_process";
const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("Set DATABASE_URL");
const sql = (q) => execFileSync("psql", [DB, "-tAc", q], { encoding: "utf8" }).trim();
const EDITOR = "soundistilledventures@gmail.com";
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
const PW = "testpass1234";
const stamp = Date.now();
const adminEmail = `admin${stamp}@example.com`;
const saved = (key) => sql(`select value from "Setting" where key='${key}'`);
const editorRow = () => sql(`select id||'|'||role||'|'||coalesce(name,'')||'|'||"passwordHash" from "AdminUser" where email='${EDITOR}'`);
const newUser = (email, role = "ADMIN") => ({ email, name: "Test", password: PW, confirm: PW, role });
/** Everything on the Settings form as it stands, so a save changes only what the test changes. */
async function settingsFields(c) {
  const { html } = await c.get("/admin/settings");
  const form = html.match(/<form[\s\S]*?<\/form>/g).find((f) => f.includes('name="announcement"'));
  const out = { currency: "NGN" };
  for (const m of form.matchAll(/<input[^>]*>/g)) {
    const name = m[0].match(/name="([^"]+)"/)?.[1];
    if (!name || name.startsWith("$") || /type="hidden"/.test(m[0]) || (/checkbox/.test(m[0]) && !/checked/.test(m[0]))) continue;
    out[name] = unesc(m[0].match(/value="([^"]*)"/)?.[1] ?? "");
  }
  return { fields: out, html };
}
const saveSettings = (c, fields) => c.submit("/admin/settings", 'name="announcement"', fields);
/** Presses a Users button meant for `fromId`, with the id swapped for `toId`, as someone going round the page would. */
async function forged(c, marker, fromId, toId, fields = {}, button) {
  const { html } = await c.get("/admin/users");
  const form = (html.match(/<form[\s\S]*?<\/form>/g) || []).find((f) => f.includes(marker) && f.includes(fromId));
  if (!form) return { loc: "no form" };
  const fd = new FormData();
  for (const m of form.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)) fd.append(m[1], unesc(m[2] ?? "").replaceAll(fromId, toId));
  if (button) for (const m of form.matchAll(/<button[^>]*name="([^"]+)"/g)) fd.append(m[1], "");
  for (const [k, v] of Object.entries(fields)) { fd.delete(k); fd.append(k, v); }
  const cookie = Object.entries(c.jar).map(([k, v]) => `${k}=${v}`).join("; ");
  const r = await fetch(BASE + "/admin/users", { method: "POST", body: fd, headers: { cookie, origin: BASE }, redirect: "manual" });
  return { loc: r.headers.get("location") || "" };
}

sql(`delete from "AdminUser" where email='${EDITOR}'`);
const number = saved("bankAccountNumber");
ok(number !== "", "the test database has bank details to protect");

// Owner: sees them, can't change them
const owner = client();
ok((await owner.login(OWNER.email, OWNER.password)).signedIn, "owner signs in");
let s = await settingsFields(owner);
ok(!s.html.includes('name="bankAccountNumber"') && s.html.includes(number), "owner sees the bank details, with no boxes to type in");
ok(s.html.includes(EDITOR) && s.html.includes("there is no account with that email"), "owner is told the account is missing and to add it");
let r = await saveSettings(owner, { ...s.fields, announcement: "Hello" });
ok(r.loc.includes("msg=saved") && saved("announcement") === "Hello" && saved("bankAccountNumber") === number, "owner saves other settings, bank details kept");
r = await saveSettings(owner, { ...s.fields, announcement: "Bad", bankAccountNumber: "9999999999" });
ok(r.loc.includes("error=bank-locked") && saved("bankAccountNumber") === number && saved("announcement") === "Hello", "owner's posted bank number is refused and nothing is saved");
r = await saveSettings(owner, { ...s.fields, bankAccountNumber: "" });
ok(r.loc.includes("error=bank-locked") && saved("bankAccountNumber") === number, "nobody else can empty it either");

// Another admin: can't change them, or get hold of the account that can
await owner.submit("/admin/users", 'name="confirm"', newUser(adminEmail));
const helperEmail = `helper${stamp}@example.com`;
await owner.submit("/admin/users", 'name="confirm"', newUser(helperEmail));
const admin = client();
ok((await admin.login(adminEmail, PW)).signedIn, "another admin signs in");
s = await settingsFields(admin);
ok(!s.html.includes('name="bankName"') && s.html.includes("Ask the store owner"), "admin sees them read-only");
for (const key of ["bankName", "bankAccountName", "bankAccountNumber"]) {
  const before = saved(key);
  r = await saveSettings(admin, { ...s.fields, [key]: "1234567890" });
  ok(r.loc.includes("error=bank-locked") && saved(key) === before, `admin's posted ${key} is refused`);
}
r = await saveSettings(admin, { ...s.fields, announcement: "From admin" });
ok(r.loc.includes("msg=saved") && saved("announcement") === "From admin" && saved("bankAccountNumber") === number, "admin saves other settings, bank details kept");
for (const e of [EDITOR, " SoundistilledVentures@Gmail.com "]) {
  r = await admin.submit("/admin/users", 'name="confirm"', newUser(e));
  ok(r.loc.includes("error=bank-account-owner-only") && editorRow() === "", `admin can't add the account (${e.trim()})`);
}
r = await owner.submit("/admin/users", 'name="confirm"', newUser(EDITOR));
ok(r.loc.includes("msg=user-created"), "owner adds the account");
const row = editorRow();
const editorId = row.split("|")[0];
const helperId = sql(`select id from "AdminUser" where email='${helperEmail}'`);
ok((await admin.get("/admin/users")).html.includes("only the store owner can manage it"), "admin has no Manage button for it");
r = await forged(admin, 'name="confirm"', helperId, editorId, { password: "takeover12345", confirm: "takeover12345" });
ok(r.loc.includes("error=bank-account-owner-only") && editorRow() === row, "admin can't set its password");
r = await forged(admin, 'name="role"', helperId, editorId, { role: "STAFF" });
ok(r.loc.includes("error=bank-account-owner-only") && editorRow() === row, "admin can't change its role");
r = await forged(admin, "Save name", helperId, editorId, { name: "Mine" });
ok(r.loc.includes("error=bank-account-owner-only") && editorRow() === row, "admin can't rename it");
r = await forged(admin, "Remove user", helperId, editorId, {}, true);
ok(r.loc.includes("error=bank-account-owner-only") && editorRow() === row, "admin can't remove it");
r = await forged(admin, 'name="confirm"', helperId, helperId, { password: "another12345", confirm: "another12345" });
ok(r.loc.includes("msg=password-changed"), "admin still manages other users");

// The account itself
const editor = client();
ok((await editor.login("Soundistilledventures@gmail.com", PW)).signedIn, "the bank details account signs in, capitals or not");
s = await settingsFields(editor);
ok(s.html.includes('name="bankAccountNumber"') && s.fields.bankAccountNumber === number, "it gets the boxes, filled in");
r = await saveSettings(editor, { ...s.fields, bankName: "New Bank", bankAccountNumber: "0123456789" });
ok(r.loc.includes("msg=saved") && saved("bankName") === "New Bank" && saved("bankAccountNumber") === "0123456789", "it changes the bank details");
ok(sql(`select count(*) from "AdminLog" where action='Changed the bank transfer details'`) !== "0", "the change is in the activity log");
s = await settingsFields(owner);
ok(s.html.includes("0123456789") && !s.html.includes("Nobody can change them yet"), "owner sees the new details, and no warning");

// Account not usable: the owner is told why
sql(`update "AdminUser" set role='STAFF' where id='${editorId}'`);
ok((await editor.get("/admin/settings")).status !== 200, "as Staff it can't open Settings");
ok((await owner.get("/admin/settings")).html.includes("has the Staff role"), "owner is told it has the Staff role");
sql(`update "AdminUser" set role='ADMIN', disabled=true where id='${editorId}'`);
ok((await owner.get("/admin/settings")).html.includes("is disabled"), "owner is told it's disabled");

console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
