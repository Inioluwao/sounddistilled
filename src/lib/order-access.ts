import "server-only";
import { timingSafeEqual } from "node:crypto";
import { db } from "./db";

/** Load an order only when the secret from the customer's order link matches. */
export async function orderForCustomer(id: string | null, token: string | null) {
  if (!id || !token || id.length > 40 || token.length > 60) return null;
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) return null;
  const a = Buffer.from(order.accessToken);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b) ? order : null;
}
