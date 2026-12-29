"use server";

import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { requireProductAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkLowStock } from "@/lib/low-stock";
import { emailEnabled, sendOrderPlacedEmails } from "@/lib/email";
import { parseAmount } from "@/lib/money";
import { manualMethods, orderLabel, type PaymentMethod } from "@/lib/payments";
import { getSettings } from "@/lib/settings";
import { priceFor } from "@/lib/storefront";
import { MANUAL_ROWS } from "../labels";

export type ManualOrderState = { error?: string; values?: Record<string, string> };


/** An order the shop takes itself (phone, WhatsApp, walk-in). Takes the items out of stock like a shop order. */
export async function createManualOrder(_prev: ManualOrderState, formData: FormData): Promise<ManualOrderState> {
  // Staff may enter sales too (Nix 2026-12-26 11:40 Lagos); the order records who entered it.
  const me = await requireProductAccess();
  const values: Record<string, string> = {};
  for (const [k, v] of formData.entries()) if (typeof v === "string" && !k.startsWith("$")) values[k] = v.trim();
  const fail = (error: string): ManualOrderState => ({ error, values });
  const v = (k: string) => values[k] ?? "";

  if (!v("customerName") || !v("phone")) return fail("Enter the customer's name and phone number.");
  if (!/^[+\d][\d\s()-]{6,19}$/.test(v("phone"))) return fail("Enter a valid phone number.");
  if (v("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) return fail("Enter a valid email address, or leave it empty.");
  const method = v("paymentMethod");
  if (!manualMethods().includes(method as PaymentMethod)) return fail("Choose how the customer pays.");
  const paid = v("paymentStatus") === "PAID";

  const region = v("regionId") ? await db.region.findUnique({ where: { id: v("regionId") } }) : null;
  const fee = parseAmount(v("deliveryFee"));
  if (Number.isNaN(fee)) return fail("The delivery fee isn't a valid amount. Leave it empty if it's still to be agreed.");

  // Item rows: "productId" or "productId:variantId", a quantity, and an optional price for this order only.
  type Line = { productId: string; variantId: string | null; name: string; sku: string | null; unitPrice: number; quantity: number };
  const lines: Line[] = [];
  for (let i = 0; i < MANUAL_ROWS; i++) {
    const pick = v(`item_${i}`);
    if (!pick) continue;
    const [productId, variantId = null] = pick.split(":");
    const quantity = Number(v(`qty_${i}`) || "1");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) return fail(`Row ${i + 1}: the quantity must be a whole number from 1.`);
    const product = await db.product.findUnique({
      where: { id: productId },
      select: {
        id: true, name: true, sku: true, price: true, stock: true,
        regionPrices: { where: { regionId: region?.id ?? "__none__" }, select: { price: true } },
        variants: { select: { id: true, name: true, sku: true, price: true, stock: true } },
      },
    });
    if (!product) return fail(`Row ${i + 1}: that product no longer exists.`);
    const variant = variantId ? product.variants.find((x) => x.id === variantId) : undefined;
    if (product.variants.length && !variant) return fail(`Row ${i + 1}: choose which option of ${product.name}.`);
    const own = parseAmount(v(`price_${i}`));
    if (Number.isNaN(own)) return fail(`Row ${i + 1}: the price isn't a valid amount.`);
    const unitPrice = own ?? variant?.price ?? priceFor(product);
    const line = { productId, variantId: variant?.id ?? null, name: variant ? `${product.name} (${variant.name})` : product.name, sku: variant?.sku ?? product.sku, unitPrice, quantity };
    const same = lines.find((l) => l.productId === line.productId && l.variantId === line.variantId && l.unitPrice === line.unitPrice);
    if (same) same.quantity += quantity;
    else lines.push(line);
  }
  if (!lines.length) return fail("Add at least one item.");

  const settings = await getSettings();
  const subtotal = lines.reduce((n, l) => n + l.unitPrice * l.quantity, 0);
  const deliveryFee = fee ?? 0;
  let order;
  try {
    order = await db.$transaction(async (tx) => {
      for (const l of lines) {
        if (l.variantId) {
          const ok = await tx.productVariant.updateMany({ where: { id: l.variantId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
          if (ok.count !== 1) throw new Error(`STOCK:${l.name}`);
          await tx.product.updateMany({ where: { id: l.productId }, data: { stock: { decrement: l.quantity } } });
        } else {
          const ok = await tx.product.updateMany({ where: { id: l.productId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
          if (ok.count !== 1) throw new Error(`STOCK:${l.name}`);
        }
      }
      return tx.order.create({
        data: {
          accessToken: randomBytes(18).toString("base64url"),
          paymentMethod: method,
          paymentStatus: paid ? "PAID" : "UNPAID",
          paidAt: paid ? new Date() : null,
          status: v("status") === "DELIVERED" ? "DELIVERED" : "PROCESSING",
          customerName: v("customerName").slice(0, 120),
          email: v("email").toLowerCase().slice(0, 200),
          phone: v("phone").slice(0, 30),
          address: v("address").slice(0, 500) || "Collected from the shop",
          city: v("city").slice(0, 120),
          regionId: region?.id ?? null,
          regionName: region?.name ?? null,
          notes: v("notes").slice(0, 1000) || null,
          adminNotes: `Entered in the admin by ${me.email}.`,
          enteredById: me.id,
          enteredByName: (me.name || me.email).slice(0, 120),
          currency: settings.currency,
          subtotal,
          deliveryFee,
          deliveryConfirmed: fee !== null,
          total: subtotal + deliveryFee,
          items: { create: lines.map((l) => ({ productId: l.productId, variantId: l.variantId, name: l.name, sku: l.sku, unitPrice: l.unitPrice, quantity: l.quantity, lineTotal: l.unitPrice * l.quantity })) },
        },
        include: { items: true },
      });
    });
  } catch (e) {
    if (e instanceof Error && e.message.startsWith("STOCK:")) return fail(`Not enough "${e.message.slice(6)}" in stock. Lower the quantity or update the stock first.`);
    throw e;
  }
  const stocked = order.items.map((i) => i.productId);
  after(() => checkLowStock(stocked));
  await logActivity(me, `Entered order ${orderLabel(order.number)} for ${order.customerName}`, `/admin/orders/${order.id}`);
  if (emailEnabled() && v("emailCustomer") === "on" && order.email) {
    const placed = order;
    after(() => sendOrderPlacedEmails(placed));
  }
  redirect(`/admin/orders/${order.id}?msg=order-entered`);
}
