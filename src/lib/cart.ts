import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { PUBLISHED, priceFor } from "./storefront";

export const CART_COOKIE = "sd_cart";
export const MAX_LINES = 50;
export const MAX_QTY = 99;

export type CartEntry = { p: string; q: number };

/** Cart kept in a cookie: a short list of product ids and quantities, nothing else. */
export async function readCartCookie(): Promise<CartEntry[]> {
  const store = await cookies();
  try {
    const raw = JSON.parse(store.get(CART_COOKIE)?.value ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((e): e is CartEntry => e && typeof e.p === "string" && e.p.length < 40 && Number.isInteger(e.q) && e.q > 0)
      .slice(0, MAX_LINES)
      .map((e) => ({ p: e.p, q: Math.min(e.q, MAX_QTY) }));
  } catch {
    return [];
  }
}

export async function writeCartCookie(entries: CartEntry[]) {
  const store = await cookies();
  if (entries.length === 0) store.delete(CART_COOKIE);
  else store.set(CART_COOKIE, JSON.stringify(entries.slice(0, MAX_LINES)), { path: "/", sameSite: "lax", httpOnly: true, maxAge: 60 * 60 * 24 * 30 });
}

export type CartLine = {
  productId: string;
  name: string;
  slug: string;
  sku: string | null;
  image: string | null;
  unitPrice: number;
  quantity: number;
  stock: number;
  lineTotal: number;
};

/** The cart with current prices for the shopper's location. Unpublished or deleted products drop out. */
export async function loadCart(regionId: string | null) {
  const entries = await readCartCookie();
  if (entries.length === 0) return { lines: [] as CartLine[], subtotal: 0, count: 0 };
  const products = await db.product.findMany({
    where: { ...PUBLISHED, id: { in: entries.map((e) => e.p) } },
    select: {
      id: true, name: true, slug: true, sku: true, price: true, stock: true,
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      regionPrices: { where: { regionId: regionId ?? "__none__" }, select: { price: true } },
    },
  });
  const lines: CartLine[] = [];
  for (const e of entries) {
    const p = products.find((x) => x.id === e.p);
    if (!p) continue;
    const unitPrice = priceFor(p);
    lines.push({
      productId: p.id, name: p.name, slug: p.slug, sku: p.sku, image: p.images[0]?.url ?? null,
      unitPrice, quantity: e.q, stock: p.stock, lineTotal: unitPrice * e.q,
    });
  }
  return {
    lines,
    subtotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
    count: lines.reduce((sum, l) => sum + l.quantity, 0),
  };
}
