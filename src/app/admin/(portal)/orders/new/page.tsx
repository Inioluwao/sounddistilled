import { requireProductAccess } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { emailEnabled } from "@/lib/email";
import { formatMoney } from "@/lib/money";
import { manualMethods, methodLabel } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { MANUAL_ROWS } from "../labels";
import { ManualOrderForm } from "./ManualOrderForm";

export const metadata = { title: "Enter an order" };

/** For sales made by phone, WhatsApp or in the shop, so stock and the books stay right. */
export default async function NewOrderPage() {
  // Staff may enter sales too (Nix 2026-12-26 11:40 Lagos).
  await requireProductAccess();
  const [settings, products, regions] = await Promise.all([
    getSettings(),
    db.product.findMany({
      orderBy: { name: "asc" },
      take: 2000,
      select: { id: true, name: true, sku: true, price: true, stock: true, status: true, variants: { orderBy: { sortOrder: "asc" }, select: { id: true, name: true, price: true, stock: true } } },
    }),
    db.region.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  const money = (n: number) => formatMoney(n, settings.currency);
  const items = products.flatMap((p) => {
    const tag = p.status === "PUBLISHED" ? "" : " [draft]";
    if (!p.variants.length) return [{ value: p.id, label: `${p.name}${p.sku ? ` (${p.sku})` : ""}${tag}: ${money(p.price)}, ${p.stock} in stock` }];
    return p.variants.map((v) => ({ value: `${p.id}:${v.id}`, label: `${p.name} (${v.name})${tag}: ${money(v.price ?? p.price)}, ${v.stock} in stock` }));
  });
  return (
    <>
      <div className="breadcrumbs">
        <Link href="/admin/orders">Orders</Link>
      </div>
      <div className="page-head">
        <h1>Enter an order</h1>
      </div>
      <p className="muted">For sales made by phone, WhatsApp or in the shop. The items come out of stock, and the order shows with the others.</p>
      <ManualOrderForm
        items={items}
        regions={regions.map((r) => ({ value: r.id, label: r.name }))}
        methods={manualMethods().map((m) => ({ value: m, label: methodLabel(m) }))}
        rows={MANUAL_ROWS}
        currency={settings.currency}
        emailsOn={emailEnabled()}
      />
    </>
  );
}
