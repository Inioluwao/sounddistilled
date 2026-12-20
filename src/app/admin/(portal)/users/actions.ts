"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, startSession } from "@/lib/auth";
import { db } from "@/lib/db";

const back = (query: string): never => redirect(`/admin/users?${query}`);
const MIN_PASSWORD = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createUser(formData: FormData) {
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || null;
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (!EMAIL_RE.test(email)) back("error=bad-email");
  if (password.length < MIN_PASSWORD) back("error=short-password");
  if (password !== confirm) back("error=password-mismatch");
  if (await db.adminUser.findUnique({ where: { email } })) back("error=email-taken");
  await db.adminUser.create({ data: { email, name, passwordHash: await bcrypt.hash(password, 12) } });
  revalidatePath("/admin/users");
  back("msg=user-created");
}

export async function changePassword(id: string, formData: FormData) {
  const me = await requireAdmin();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  const user = await db.adminUser.findUnique({ where: { id } });
  if (!user) back("error=not-found");
  if (id === me.id) {
    // Changing your own password needs the current one, in case a signed-in screen is left open.
    const current = String(formData.get("current") ?? "");
    if (!(await bcrypt.compare(current, user!.passwordHash))) back("error=wrong-password");
  }
  if (password.length < MIN_PASSWORD) back("error=short-password");
  if (password !== confirm) back("error=password-mismatch");
  await db.adminUser.update({
    where: { id },
    data: { passwordHash: await bcrypt.hash(password, 12), passwordChangedAt: new Date() },
  });
  // Everyone signed in as this user is signed out; keep the person who changed their own password signed in.
  if (id === me.id) await startSession(id);
  revalidatePath("/admin/users");
  back("msg=password-changed");
}

export async function renameUser(id: string, formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim().slice(0, 120) || null;
  await db.adminUser.update({ where: { id }, data: { name } }).catch(() => back("error=not-found"));
  revalidatePath("/admin/users");
  back("msg=saved");
}

export async function deleteUser(id: string) {
  const me = await requireAdmin();
  if (id === me.id) back("error=delete-self");
  if ((await db.adminUser.count()) <= 1) back("error=last-user");
  await db.adminUser.delete({ where: { id } }).catch(() => null);
  revalidatePath("/admin/users");
  back("msg=user-deleted");
}
