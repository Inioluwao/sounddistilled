import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { formatMoney } from "./money";

export const DISCOUNT_COOKIE = "sd_discount";

export const normCode = (s: string) => s.trim().toUpperCase().replace(/\s+/g, "").slice(0, 40);

type Code = { code: string; kind: string; value: number; minSubtotal: number | null; startsAt: Date | null; endsAt: Date | null; maxUses: number | null; uses: number; active: boolean };

/** Why a code can't be used on this cart right now, or null if it can. */
export function codeProblem(c: Code | null, subtotal: number, currency: string): string | null {
  const now = new Date();
  if (!c || !c.active) return "That code isn't valid.";
  if (c.startsAt && c.startsAt > now) return "That code isn't active yet.";
  if (c.endsAt && c.endsAt < now) return "That code has expired.";
  if (c.maxUses !== null && c.uses >= c.maxUses) return "That code has been used up.";
  if (c.minSubtotal && subtotal < c.minSubtotal) return `That code needs a cart of at least ${formatMoney(c.minSubtotal, currency)}.`;
  return null;
}

/** Amount taken off the subtotal (never more than the subtotal). */
export function discountAmount(c: Pick<Code, "kind" | "value">, subtotal: number): number {
  const raw = c.kind === "PERCENT" ? Math.round((subtotal * Math.min(100, Math.max(0, c.value))) / 100) : c.value;
  return Math.max(0, Math.min(subtotal, raw));
}

export function describeCode(c: Pick<Code, "kind" | "value">, currency: string) {
  return c.kind === "PERCENT" ? `${c.value}% off` : `${formatMoney(c.value, currency)} off`;
}

/** The code saved on this shopper's cart, checked against the current subtotal. */
export async function cartDiscount(subtotal: number, currency: string) {
  const typed = (await cookies()).get(DISCOUNT_COOKIE)?.value;
  if (!typed) return null;
  const code = await db.discountCode.findUnique({ where: { code: normCode(typed) } });
  const problem = codeProblem(code, subtotal, currency);
  return { code: normCode(typed), problem, amount: code && !problem ? discountAmount(code, subtotal) : 0, label: code ? describeCode(code, currency) : "" };
}
