import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { toInputAmount } from "@/lib/money";
import { orderLabel, PAYMENT_METHODS, type PaymentMethod } from "@/lib/payments";
import { PAYMENT_LABELS, STATUS_LABELS } from "@/app/admin/(portal)/orders/labels";

/** All orders as a spreadsheet (CSV), newest first, for the client's books. */
export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return new NextResponse("Sign in first.", { status: 401 });
  if (admin.isStaff) return new NextResponse("Staff accounts can only work on products.", { status: 403 });
  const orders = await db.order.findMany({ orderBy: { createdAt: "desc" }, include: { items: true } });
  const rows: unknown[][] = [
    ["order", "date", "status", "payment", "method", "customer", "email", "phone", "address", "city", "location", "items", "currency", "subtotal", "discount_code", "discount", "delivery_fee", "total", "paid_at"],
  ];
  for (const o of orders) {
    rows.push([
      orderLabel(o.number),
      o.createdAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos" }),
      STATUS_LABELS[o.status] ?? o.status,
      PAYMENT_LABELS[o.paymentStatus] ?? o.paymentStatus,
      PAYMENT_METHODS[o.paymentMethod as PaymentMethod] ?? o.paymentMethod,
      o.customerName,
      o.email,
      o.phone,
      o.address,
      o.city,
      o.regionName ?? "",
      o.items.map((i) => `${i.quantity} x ${i.name}`).join("; "),
      o.currency,
      toInputAmount(o.subtotal),
      o.discountCode ?? "",
      toInputAmount(o.discount),
      o.deliveryConfirmed ? toInputAmount(o.deliveryFee) : "to be confirmed",
      toInputAmount(o.total),
      o.paidAt ? o.paidAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos" }) : "",
    ]);
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="soundistilled-orders-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
