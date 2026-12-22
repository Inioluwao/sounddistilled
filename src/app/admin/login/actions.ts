"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { endSession, ownerId, startSession } from "@/lib/auth";

// Simple in-memory brake on password guessing: 5 failed tries per email per 15 minutes.
const failures = new Map<string, { count: number; first: number }>();
const WINDOW_MS = 15 * 60 * 1000;

export type LoginState = { error?: string; email?: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password.", email };

  const record = failures.get(email);
  if (record && Date.now() - record.first < WINDOW_MS && record.count >= 5) {
    return { error: "Too many attempts. Wait 15 minutes and try again.", email };
  }

  const admin = await db.adminUser.findUnique({ where: { email } });
  // Compare against a dummy hash when the user doesn't exist so timing doesn't reveal it.
  const ok = await bcrypt.compare(password, admin?.passwordHash ?? "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!admin || !ok) {
    const fresh = !record || Date.now() - record.first >= WINDOW_MS;
    failures.set(email, fresh ? { count: 1, first: Date.now() } : { count: record.count + 1, first: record.first });
    return { error: "That email and password don't match.", email };
  }

  if (admin.disabled && (await ownerId()) !== admin.id) {
    return { error: "This account has been disabled. Ask the store owner to turn it back on.", email };
  }

  failures.delete(email);
  await startSession(admin.id);
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}
