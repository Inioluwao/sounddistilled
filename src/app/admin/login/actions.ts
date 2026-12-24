"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, ownerId, startSession } from "@/lib/auth";
import { siteIsOff } from "@/lib/site-switch";
import { clearHits, recentHits, recordHit } from "@/lib/rate-limit";

// Brake on password guessing: 5 failed tries per email per 15 minutes (kept in the database).
const WINDOW_MS = 15 * 60 * 1000;

export type LoginState = { error?: string; email?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const key = `admin-login:${email}`;
  if ((await recentHits(key, WINDOW_MS)) >= 5) {
    return { error: "Too many attempts. Wait 15 minutes and try again.", email };
  }

  const admin = await db.adminUser.findUnique({ where: { email } });
  // Compare against a dummy hash when the user doesn't exist so timing doesn't reveal it.
  const ok = await bcrypt.compare(password, admin?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!admin || !ok) {
    await recordHit(key);
    return { error: "That email and password don't match.", email };
  }

  const isOwner = (await ownerId()) === admin.id;
  // While the site is turned off, only the owner can sign in.
  if (!isOwner && (await siteIsOff())) {
    return { error: "That email and password don't match.", email };
  }
  if (admin.disabled && !isOwner) {
    return { error: "This account has been disabled. Ask the store owner to turn it back on.", email };
  }

  await clearHits(key);
  await startSession(admin.id);
  redirect(admin.role === "STAFF" && !isOwner ? "/admin/products" : "/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}
