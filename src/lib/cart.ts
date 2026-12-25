import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { PUBLISHED, priceFor } from "./storefront";

export const CART_COOKIE = "sd_cart";
export const MAX_LINES = 50;
export const MAX_QTY = 99;

/** p = product id, v = option (variant) id when the product has options, q = quantity. */
export type CartEntry = { p: string; v?: string; q: number };

/** Key for one cart line: the product id, plus the option id when there is one. Used in form field names. */
export const lineKey = (e: { p: string; v?: string | null }) => (e.v ? `${e.p}_${e.v}` : e.p);

/** Cart kept in a cookie: a short list of product ids and quantities, nothing else. */
export async function readCartCookie(): Promise<CartEntry[]> {
  const store = await cookies();
  try {
    const raw = JSON.parse(store.get(CART_COOKIE)?.value ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(
        (e): e is CartEntry =>
          e && typeof e.p === "string" && e.p.length < 40 && (e.v === undefined || (typeof e.v === "string" && e.v.length < 40)) && Number.isInteger(e.q) && e.q > 0,
      )
      .slice(0, MAX_LINES)
      .map((e) => (e.v ? { p: e.p, v: e.v, q: Math.min(e.q, MAX_QTY) } : { p: e.p, q: Math.min(e.q, MAX_QTY) }));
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
  key: string;
  productId: string;
  variantId: string | null;
  /** Product name, with the option in brackets when there is one, e.g. "Mic cable (10 m)". */
  name: string;
  slug: string;
  sku: string | null;
  image: string | null;
  unitPrice: number;
  quantity: number;
  stock: number;
  lineTotal: number;
  /** Discount codes count this line (the product's "discount codes apply" tick). */
  discountable: boolean;
};

/** The cart with current prices for the shopper's location. Unpublished or deleted products drop out. */
export async function loadCart(regionId: string | null) {
  const entries = await readCartCookie();
  if (entries.length === 0) return { lines: [] as CartLine[], subtotal: 0, eligibleSubtotal: 0, count: 0 };
  const products = await db.product.findMany({
    where: { ...PUBLISHED, id: { in: entries.map((e) => e.p) } },
    select: {
      id: true, name: true, slug: true, sku: true, price: true, stock: true, discountable: true,
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      regionPrices: { where: { regionId: regionId ?? "__none__" }, select: { price: true } },
      variants: { select: { id: true, name: true, sku: true, price: true, stock: true } },
    },
  });
  const lines: CartLine[] = [];
  for (const e of entries) {
    const p = products.find((x) => x.id === e.p);
    if (!p) continue;
    // A product with options needs one of its options; a line for a removed option drops out.
    const variant = p.variants.length ? p.variants.find((v) => v.id === e.v) : undefined;
    if (p.variants.length ? !variant : e.v) continue;
    const unitPrice = variant?.price ?? priceFor(p);
    lines.push({
      key: lineKey(e), productId: p.id, variantId: variant?.id ?? null,
      name: variant ? `${p.name} (${variant.name})` : p.name, slug: p.slug, sku: variant?.sku ?? p.sku, image: p.images[0]?.url ?? null,
      unitPrice, quantity: e.q, stock: variant ? variant.stock : p.stock, lineTotal: unitPrice * e.q, discountable: p.discountable,
    });
  }
  return {
    lines,
    subtotal: lines.reduce((sum, l) => sum + l.lineTotal, 0),
    /** Part of the subtotal that discount codes work on. */
    eligibleSubtotal: lines.filter((l) => l.discountable).reduce((sum, l) => sum + l.lineTotal, 0),
    count: lines.reduce((sum, l) => sum + l.quantity, 0),
  };
}
