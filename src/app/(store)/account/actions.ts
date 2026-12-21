"use server";

import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { EMAIL_RE, MIN_PASSWORD, PHONE_RE, endCustomerSession, requireCustomer, startCustomerSession } from "@/lib/customer";
import { emailEnabled, sendPasswordResetEmail } from "@/lib/email";

export type FormState = { error?: string; ok?: string; values?: Record<string, string> };

const DUMMY_HASH = "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva";
const field = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

// Brakes on guessing and spam, per visitor (IP address).
const buckets = new Map<string, number[]>();
async function tooMany(kind: string, limit: number, windowMs: number) {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const key = `${kind}:${ip}`;
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  buckets.set(key, [...recent, now]);
  return recent.length >= limit;
}

/** Only follow "next" to a page on this site. */
const safeNext = (v: string) => (v.startsWith("/") && !v.startsWith("//") ? v : "/account");

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const values = { name: field(fd, "name"), email: field(fd, "email").toLowerCase(), phone: field(fd, "phone") };
  const password = String(fd.get("password") ?? "");
  const fail = (error: string): FormState => ({ error, values });
  if (!values.name) return fail("Please enter your name.");
  if (!EMAIL_RE.test(values.email)) return fail("Please enter a valid email address.");
  if (values.phone && !PHONE_RE.test(values.phone)) return fail("Please enter a valid phone number, or leave it empty.");
  if (password.length < MIN_PASSWORD) return fail(`Please choose a password of at least ${MIN_PASSWORD} characters.`);
  if (await tooMany("register", 5, 3_600_000)) return fail("Too many new accounts from here. Please try again later.");
  if (await db.customer.findUnique({ where: { email: values.email }, select: { id: true } })) {
    return fail("There's already an account with this email. Sign in instead, or reset your password.");
  }
  const customer = await db.customer.create({
    data: { name: values.name.slice(0, 120), email: values.email.slice(0, 200), phone: values.phone.slice(0, 30) || null, passwordHash: await bcrypt.hash(password, 12) },
  });
  await startCustomerSession(customer.id);
  redirect(safeNext(field(fd, "next")));
}

export async function signIn(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = field(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  const fail = (error: string): FormState => ({ error, values: { email } });
  if (!email || !password) return fail("Enter your email and password.");
  if (await tooMany("signin", 10, 15 * 60_000)) return fail("Too many attempts. Wait 15 minutes and try again.");
  const customer = await db.customer.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, customer?.passwordHash ?? DUMMY_HASH);
  if (!customer || !ok) return fail("That email and password don't match.");
  await startCustomerSession(customer.id);
  redirect(safeNext(field(fd, "next")));
}

export async function signOut() {
  await endCustomerSession();
  redirect("/shop");
}

export async function updateDetails(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireCustomer();
  const values = { name: field(fd, "name"), phone: field(fd, "phone"), address: field(fd, "address"), city: field(fd, "city") };
  const fail = (error: string): FormState => ({ error, values });
  if (!values.name) return fail("Please enter your name.");
  if (values.phone && !PHONE_RE.test(values.phone)) return fail("Please enter a valid phone number, or leave it empty.");
  await db.customer.update({
    where: { id: me.id },
    data: { name: values.name.slice(0, 120), phone: values.phone.slice(0, 30) || null, address: values.address.slice(0, 500) || null, city: values.city.slice(0, 120) || null },
  });
  return { ok: "Your details are saved.", values };
}

export async function changePassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const me = await requireCustomer();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("password") ?? "");
  if (next.length < MIN_PASSWORD) return { error: `Please choose a new password of at least ${MIN_PASSWORD} characters.` };
  const row = await db.customer.findUniqueOrThrow({ where: { id: me.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(current, row.passwordHash))) return { error: "Your current password isn't right." };
  await db.customer.update({ where: { id: me.id }, data: { passwordHash: await bcrypt.hash(next, 12), passwordChangedAt: new Date() } });
  await startCustomerSession(me.id); // keep this device signed in; others are signed out
  return { ok: "Password changed. Other devices are signed out." };
}

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

/** Email a one-time link to set a new password. Always gives the same answer, so it doesn't reveal who has an account. */
export async function requestReset(_prev: FormState, fd: FormData): Promise<FormState> {
  const email = field(fd, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Please enter a valid email address.", values: { email } };
  if (!emailEnabled()) return { error: "Password reset by email isn't available yet. Please contact us and we'll help.", values: { email } };
  const done: FormState = { ok: "If there's an account with that email, we've sent a link to set a new password. It works for one hour." };
  if (await tooMany("reset", 5, 3_600_000)) return done;
  const customer = await db.customer.findUnique({ where: { email }, select: { id: true, name: true, email: true } });
  if (customer) {
    const token = randomBytes(24).toString("base64url");
    await db.customer.update({ where: { id: customer.id }, data: { resetTokenHash: hashToken(token), resetExpiresAt: new Date(Date.now() + 3_600_000) } });
    after(() => sendPasswordResetEmail(customer, token));
  }
  return done;
}

export async function resetPassword(_prev: FormState, fd: FormData): Promise<FormState> {
  const token = field(fd, "token");
  const password = String(fd.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Please choose a password of at least ${MIN_PASSWORD} characters.` };
  const customer = token ? await db.customer.findUnique({ where: { resetTokenHash: hashToken(token) }, select: { id: true, resetExpiresAt: true } }) : null;
  if (!customer || !customer.resetExpiresAt || customer.resetExpiresAt < new Date()) {
    return { error: "This link has expired or was already used. Please ask for a new one." };
  }
  await db.customer.update({
    where: { id: customer.id },
    data: { passwordHash: await bcrypt.hash(password, 12), passwordChangedAt: new Date(), resetTokenHash: null, resetExpiresAt: null },
  });
  await startCustomerSession(customer.id);
  redirect("/account?msg=password-set");
}
