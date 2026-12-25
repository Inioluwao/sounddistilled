import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ensureVisitorId, logEvents } from "@/lib/suggestions";
import { PUBLISHED } from "@/lib/storefront";
import { tooMany } from "@/lib/rate-limit";

/** A product page view, for "Works well with" suggestions. Sent by the page itself after it loads. */
export async function POST(req: Request) {
  let productId = "";
  try {
    productId = String(((await req.json()) as { productId?: unknown }).productId ?? "").slice(0, 40);
  } catch {}
  if (!productId) return new NextResponse(null, { status: 204 });
  const visitor = await ensureVisitorId();
  if (await tooMany(`view:${visitor}`, 120, 60 * 60_000)) return new NextResponse(null, { status: 204 });
  const exists = await db.product.findFirst({ where: { ...PUBLISHED, id: productId }, select: { id: true } });
  if (exists) await logEvents(visitor, "VIEW", [productId]);
  return new NextResponse(null, { status: 204 });
}
