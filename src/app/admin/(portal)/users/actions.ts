"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type CurrentAdmin, ownerId, requireAdmin, requireProductAccess, type Role, roleLabel, startSession } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { isBankEditorEmail } from "@/lib/bank-details";
import { db } from "@/lib/db";

const back = (query: string, to = "/admin/users"): never => redirect(`${to}?${query}`);
const MIN_PASSWORD = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Role picked on a form. Only admins reach these actions, so either role can be given. */
function roleFrom(formData: FormData): Role {
  return formData.get("role") === "STAFF" ? "STAFF" : "ADMIN";
}

/**
 * Loads another user that `me` may manage. Never the owner, never yourself (your own
 * account is on My account). The account that may change the bank details is the owner's to
 * manage, so another admin can't take it over (src/lib/bank-details.ts).
 */
async function managedUser(id: string, me: CurrentAdmin) {
  if (id === me.id || id === (await ownerId())) back("error=not-found");
  const user = await db.adminUser.findUnique({ where: { id } });
  if (!user) back("error=not-found");
  if (isBankEditorEmail(user!.email) && !me.isOwner) back("error=bank-account-owner-only");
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
  if (isBankEditorEmail(email) && !me.isOwner) back("error=bank-account-owner-only");
  if (password.length < MIN_PASSWORD) back("error=short-password");
  if (password !== confirm) back("error=password-mismatch");
  if (await db.adminUser.findUnique({ where: { email } })) back("error=email-taken");
  const role = roleFrom(formData);
  await db.adminUser.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 12), role } });
  await logActivity(me, `Added user ${email} (${roleLabel(role)})`, "/admin/users");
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

/** Admin or Staff. Staff never reach this (requireAdmin), so nobody gives a role above their own. */
export async function setRole(id: string, formData: FormData) {
  const me = await requireAdmin();
  const target = await managedUser(id, me);
  const role = roleFrom(formData);
  await db.adminUser.update({ where: { id }, data: { role } });
  await logActivity(me, `Set ${target.email}'s role to ${roleLabel(role)}`, "/admin/users");
  revalidatePath("/admin/users");
  back("msg=role-saved");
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
  const me = await requireProductAccess();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || null;
  await db.adminUser.update({ where: { id: me.id }, data: { name } });
  revalidatePath("/admin", "layout");
  back("msg=saved", "/admin/account");
}

export async function changeMyPassword(formData: FormData) {
  const me = await requireProductAccess();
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
