"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type CurrentAdmin, ownerId, requireAdmin, RIGHTS, startSession, type UserRights } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";

const back = (query: string, to = "/admin/users"): never => redirect(`${to}?${query}`);
const MIN_PASSWORD = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Rights ticked on a form, limited to the rights the person granting them holds. */
function rightsFrom(formData: FormData, me: CurrentAdmin): UserRights {
  const out = { canAddUsers: false, canChangePasswords: false, canRemoveUsers: false };
  for (const { key } of RIGHTS) out[key] = formData.get(key) === "on" && me[key];
  return out;
}

/**
 * Loads another user that `me` may manage. Never the owner, never yourself (your own
 * account is on My account), and never someone holding a right you don't hold.
 */
async function managedUser(id: string, me: CurrentAdmin) {
  if (id === me.id || id === (await ownerId())) back("error=not-found");
  const user = await db.adminUser.findUnique({ where: { id } });
  if (!user) back("error=not-found");
  if (!me.isOwner && RIGHTS.some(({ key }) => user![key] && !me[key])) back("error=outranks-you");
  return user!;
}

export async function createUser(formData: FormData) {
  const me = await requireAdmin();
  if (!me.canAddUsers) back("error=not-allowed");
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || null;
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!EMAIL_RE.test(email)) back("error=bad-email");
  if (password.length < MIN_PASSWORD) back("error=short-password");
  if (password !== confirm) back("error=password-mismatch");
  if (await db.adminUser.findUnique({ where: { email } })) back("error=email-taken");
  const rights = rightsFrom(formData, me);
  await db.adminUser.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 12), ...rights } });
  const given = RIGHTS.filter(({ key }) => rights[key]).map((r) => r.label.toLowerCase());
  await logActivity(me, `Added user ${email}${given.length ? ` (${given.join(", ")})` : ""}`, "/admin/users");
  revalidatePath("/admin/users");
  back("msg=user-created");
}

export async function changePassword(id: string, formData: FormData) {
  const me = await requireAdmin();
  if (!me.canChangePasswords) back("error=not-allowed");
  const target = await managedUser(id, me);
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < MIN_PASSWORD) back("error=short-password");
  if (password !== confirm) back("error=password-mismatch");
  await db.adminUser.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(password, 12), passwordChangedAt: new Date() },
  });
  await logActivity(me, `Set a new password for ${target.email}`, "/admin/users");
  revalidatePath("/admin/users");
  back("msg=password-changed");
}

export async function renameUser(id: string, formData: FormData) {
  const me = await requireAdmin();
  if (!me.canChangePasswords) back("error=not-allowed");
  const target = await managedUser(id, me);
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || null;
  await db.adminUser.update({ where: { id }, data: { name } });
  await logActivity(me, `Renamed ${target.email}`, "/admin/users");
  revalidatePath("/admin/users");
  back("msg=saved");
}

/** Owner only: which optional rights a user has. */
export async function setRights(id: string, formData: FormData) {
  const me = await requireAdmin();
  if (!me.isOwner) back("error=owner-only");
  const target = await managedUser(id, me);
  const rights = rightsFrom(formData, me);
  await db.adminUser.update({ where: { id }, data: rights });
  const given = RIGHTS.filter(({ key }) => rights[key]).map((r) => r.label.toLowerCase());
  await logActivity(me, `Set permissions for ${target.email}: ${given.length ? given.join(", ") : "none"}`, "/admin/users");
  revalidatePath("/admin/users");
  back("msg=rights-saved");
}

/** Owner only: a disabled user can't sign in, and is signed out straight away. */
export async function setDisabled(id: string, disabled: boolean) {
  const me = await requireAdmin();
  if (!me.isOwner) back("error=owner-only");
  const target = await managedUser(id, me);
  await db.adminUser.update({ where: { id }, data: { disabled } });
  await logActivity(me, `${disabled ? "Disabled" : "Turned back on"} ${target.email}`, "/admin/users");
  revalidatePath("/admin/users");
  back(disabled ? "msg=user-disabled" : "msg=user-enabled");
}

export async function deleteUser(id: string) {
  const me = await requireAdmin();
  if (!me.canRemoveUsers) back("error=not-allowed");
  const target = await managedUser(id, me);
  await db.adminUser.delete({ where: { id } }).catch(() => null);
  await logActivity(me, `Removed user ${target.email}`, "/admin/users");
  revalidatePath("/admin/users");
  back("msg=user-deleted");
}

/** Your own account: name and password. Changing the password needs the current one. */
export async function updateMyName(formData: FormData) {
  const me = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || null;
  await db.adminUser.update({ where: { id: me.id }, data: { name } });
  revalidatePath("/admin", "layout");
  back("msg=saved", "/admin/account");
}

export async function changeMyPassword(formData: FormData) {
  const me = await requireAdmin();
  const user = await db.adminUser.findUnique({ where: { id: me.id } });
  if (!user) back("error=not-found", "/admin/account");
  const current = String(formData.get("current") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!(await bcrypt.compare(current, user!.passwordHash))) back("error=wrong-password", "/admin/account");
  if (password.length < MIN_PASSWORD) back("error=short-password", "/admin/account");
  if (password !== confirm) back("error=password-mismatch", "/admin/account");
  await db.adminUser.update({
    where: { id: me.id },
    data: { passwordHash: await bcrypt.hash(password, 12), passwordChangedAt: new Date() },
  });
  await logActivity(me, "Changed their own password");
  // Other sessions for this account are signed out; this one stays signed in.
  await startSession(me.id);
  back("msg=password-changed", "/admin/account");
}
