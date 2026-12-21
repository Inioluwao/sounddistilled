import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { CUSTOMER_COOKIE, CUSTOMER_MAX_AGE_SECONDS, readCustomerSession, signCustomerSession } from "./session";

export async function getCurrentCustomer() {
  const store = await cookies();
  const session = await readCustomerSession(store.get(CUSTOMER_COOKIE)?.value);
  if (!session) return null;
  const c = await db.customer.findUnique({
    where: { id: session.customerId },
    select: { id: true, email: true, name: true, phone: true, address: true, city: true, passwordChangedAt: true },
  });
  // A password change (or reset) signs out every older session.
  if (!c || session.issuedAt < Math.floor(c.passwordChangedAt.getTime() / 1000)) return null;
  const { passwordChangedAt: _, ...customer } = c;
  return customer;
}

export async function requireCustomer() {
  const customer = await getCurrentCustomer();
  if (!customer) redirect("/account/sign-in");
  return customer;
}

export async function startCustomerSession(customerId: string) {
  (await cookies()).set(CUSTOMER_COOKIE, await signCustomerSession(customerId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CUSTOMER_MAX_AGE_SECONDS,
  });
}

export async function endCustomerSession() {
  (await cookies()).delete(CUSTOMER_COOKIE);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PHONE_RE = /^[+\d][\d\s()-]{6,19}$/;
export const MIN_PASSWORD = 8;
