"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";

export type TrackState = { error?: string; values?: { number: string; email: string } };

// Brake on guessing: at most 10 look-ups per visitor (IP address) per hour.
const tries = new Map<string, number[]>();
const HOUR = 3_600_000;

export async function trackOrder(_prev: TrackState, formData: FormData): Promise<TrackState> {
  const values = { number: String(formData.get("number") ?? "").trim(), email: String(formData.get("email") ?? "").trim().toLowerCase() };
  const fail = (error: string): TrackState => ({ error, values });
  const num = Number.parseInt(values.number.replace(/^\s*sd[-\s]?/i, ""), 10);
  if (!Number.isInteger(num) || num <= 0 || !values.email) return fail("Enter your order number (for example SD-1001) and the email you used.");

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const recent = (tries.get(ip) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= 10) return fail("Too many look-ups. Please wait an hour, or contact us with your order number.");
  tries.set(ip, [...recent, now]);

  const order = await db.order.findFirst({ where: { number: num, email: values.email }, select: { id: true, accessToken: true } });
  if (!order) return fail("We couldn't find an order with that number and email. Check both and try again.");
  redirect(`/shop/order/${order.id}?t=${order.accessToken}`);
}
