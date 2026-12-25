"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { sendPaymentReceivedEmail, sendStatusEmail } from "@/lib/email";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { db } from "@/lib/db";
import { checkLowStock } from "@/lib/low-stock";
import { parseAmount } from "@/lib/money";

import { PAYMENT_LABELS, STATUS_LABELS } from "./labels";

export async function updateOrder(id: string, formData: FormData) {
  const me = await requireAdmin();
  const back = (q: string): never => redirect(`/admin/orders/${id}?${q}`);
  const order = await db.order.findUnique({ where: { id }, include: { items: true } });
  if (!order) redirect("/admin/orders?error=not-found");
  const status = String(formData.get("status") ?? order!.status);
  const paymentStatus = String(formData.get("paymentStatus") ?? order!.paymentStatus);
  if (!(status in STATUS_LABELS) || !(paymentStatus in PAYMENT_LABELS)) back("error=bad-status");
  const fee = parseAmount(formData.get("deliveryFee"));
  if (Number.isNaN(fee)) back("error=bad-price");
  const deliveryFee = fee ?? 0;
  // An empty box keeps the fee "to be confirmed"; any amount (0 = free) confirms it.
  const deliveryConfirmed = fee !== null;
  const adminNotes = String(formData.get("adminNotes") ?? "").trim().slice(0, 2000) || null;

  await db.$transaction(async (tx) => {
    // Cancelling puts the items back in stock; un-cancelling takes them out again.
    const wasCancelled = order!.status === "CANCELLED";
    const nowCancelled = status === "CANCELLED";
    if (wasCancelled !== nowCancelled) {
      for (const item of order!.items) {
        if (!item.productId) continue;
        const change = nowCancelled ? { increment: item.quantity } : { decrement: item.quantity };
        if (item.variantId) await tx.productVariant.updateMany({ where: { id: item.variantId }, data: { stock: change } });
        await tx.product.updateMany({ where: { id: item.productId }, data: { stock: change } });
      }
      // Cancelling also gives back the discount code's use (so a one-use code can be used again).
      if (order!.discountCode) {
        await tx.discountCode.updateMany({
          where: { code: order!.discountCode, ...(nowCancelled ? { uses: { gt: 0 } } : {}) },
          data: { uses: nowCancelled ? { decrement: 1 } : { increment: 1 } },
        });
      }
    }
    await tx.order.update({
      where: { id },
      data: {
        status,
        paymentStatus,
        paidAt: paymentStatus === "PAID" ? (order!.paidAt ?? new Date()) : order!.paidAt,
        deliveryFee,
        deliveryConfirmed,
        total: order!.subtotal - order!.discount + deliveryFee,
        adminNotes,
      },
    });
  });
  if ((order!.status === "CANCELLED") !== (status === "CANCELLED")) after(() => checkLowStock(order!.items.map((i) => i.productId)));
  const changes = [
    status !== order!.status && `status to ${STATUS_LABELS[status]}`,
    paymentStatus !== order!.paymentStatus && `payment to ${PAYMENT_LABELS[paymentStatus]}`,
    (deliveryFee !== order!.deliveryFee || deliveryConfirmed !== order!.deliveryConfirmed) && "delivery fee",
    adminNotes !== order!.adminNotes && "notes",
  ].filter(Boolean);
  if (changes.length) await logActivity(me, `Order SD-${order!.number}: changed ${changes.join(", ")}`, `/admin/orders/${id}`);
  // Tell the customer when the order moves on, or when the shop confirms a bank transfer.
  const emailNotice = formData.get("notifyCustomer") === "on";
  if (emailNotice) {
    const fresh = { ...order!, status, paymentStatus, deliveryFee, deliveryConfirmed, total: order!.subtotal - order!.discount + deliveryFee };
    if (status !== order!.status) after(() => sendStatusEmail(fresh, status));
    if (paymentStatus === "PAID" && order!.paymentStatus !== "PAID") after(() => sendPaymentReceivedEmail(fresh));
  }
  revalidatePath("/admin/orders");
  back("msg=saved");
}
