import "server-only";
import { db } from "./db";
import { emailEnabled, sendLowStockEmail } from "./email";
import { getSettings, lowStockDefault } from "./settings";

/**
 * Low-stock alerts (Nix 2026-12-25, approved idea 5).
 * Each product, and each option of a product with options, has an alert level: its own, else the
 * product's, else the shop's level in Settings > Advanced. 0 means no alert. When stock falls to the
 * level or below, the shop inbox gets one email and the item shows on the dashboard; the email
 * doesn't repeat until stock goes back above the level (restock), which clears the mark.
 * Only published products count: drafts aren't for sale.
 */

export type LowItem = { productId: string; variantId: string | null; name: string; stock: number; level: number; alerted: boolean };

const productSelect = {
  id: true, name: true, stock: true, status: true, lowStockAlert: true, lowStockAlertedAt: true,
  variants: { select: { id: true, name: true, stock: true, lowStockAlert: true, lowStockAlertedAt: true }, orderBy: { sortOrder: "asc" as const } },
};

type P = { id: string; name: string; stock: number; status: string; lowStockAlert: number | null; lowStockAlertedAt: Date | null; variants: { id: string; name: string; stock: number; lowStockAlert: number | null; lowStockAlertedAt: Date | null }[] };

/** Every item of these products with its level and whether it is low now. */
function items(products: P[], shopLevel: number) {
  const out: (LowItem & { low: boolean })[] = [];
  for (const p of products) {
    const productLevel = p.lowStockAlert ?? shopLevel;
    if (p.variants.length) {
      for (const v of p.variants) {
        const level = v.lowStockAlert ?? productLevel;
        out.push({ productId: p.id, variantId: v.id, name: `${p.name} (${v.name})`, stock: v.stock, level, alerted: Boolean(v.lowStockAlertedAt), low: p.status === "PUBLISHED" && level > 0 && v.stock <= level });
      }
    } else {
      out.push({ productId: p.id, variantId: null, name: p.name, stock: p.stock, level: productLevel, alerted: Boolean(p.lowStockAlertedAt), low: p.status === "PUBLISHED" && productLevel > 0 && p.stock <= productLevel });
    }
  }
  return out;
}

/** Items running low now, lowest stock first (dashboard list). */
export async function lowStockList(limit = 20): Promise<LowItem[]> {
  const settings = await getSettings();
  const products = await db.product.findMany({ where: { status: "PUBLISHED" }, select: productSelect });
  return items(products, lowStockDefault(settings))
    .filter((i) => i.low)
    .sort((a, b) => a.stock - b.stock)
    .slice(0, limit)
    .map(({ low: _low, ...i }) => i);
}

/**
 * Check these products after their stock changed (order placed, order entered, cancelled, product or
 * options saved). Sends one email for the items that just ran low, and clears the mark on restocked ones.
 * Never throws: a failed check must not break an order.
 */
export async function checkLowStock(productIds: (string | null | undefined)[]) {
  try {
    const ids = [...new Set(productIds.filter((id): id is string => Boolean(id)))];
    if (!ids.length) return;
    const settings = await getSettings();
    const products = await db.product.findMany({ where: { id: { in: ids } }, select: productSelect });
    const all = items(products, lowStockDefault(settings));
    const now = new Date();
    // With emails off (no Resend key yet) nothing is marked, so the first email goes out once they're on.
    const fresh = emailEnabled() ? all.filter((i) => i.low && !i.alerted) : [];
    const restocked = all.filter((i) => !i.low && i.alerted);
    // Mark first (only rows not yet marked), so two orders at once don't send two emails.
    const toSend: typeof fresh = [];
    for (const i of fresh) {
      const marked = i.variantId
        ? await db.productVariant.updateMany({ where: { id: i.variantId, lowStockAlertedAt: null }, data: { lowStockAlertedAt: now } })
        : await db.product.updateMany({ where: { id: i.productId, lowStockAlertedAt: null }, data: { lowStockAlertedAt: now } });
      if (marked.count === 1) toSend.push(i);
    }
    for (const i of restocked) {
      if (i.variantId) await db.productVariant.update({ where: { id: i.variantId }, data: { lowStockAlertedAt: null } });
      else await db.product.update({ where: { id: i.productId }, data: { lowStockAlertedAt: null } });
    }
    if (toSend.length) await sendLowStockEmail(toSend);
  } catch (e) {
    console.error("Low stock check failed:", e);
  }
}
