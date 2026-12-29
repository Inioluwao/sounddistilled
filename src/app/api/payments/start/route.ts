import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { orderForCustomer } from "@/lib/order-access";
import { cardPaymentsOn } from "@/lib/card-payments";
import { newReference, startPayment } from "@/lib/payments";

/** Sends the customer to Paystack or Flutterwave to pay for their order. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const order = await orderForCustomer(sp.get("order"), sp.get("t"));
  if (!order) return NextResponse.redirect(new URL("/shop", request.url));
  const orderUrl = new URL(`/shop/order/${order.id}?t=${order.accessToken}`, request.url);
  if (order.paymentStatus !== "UNPAID" || order.status === "CANCELLED" || (order.paymentMethod !== "PAYSTACK" && order.paymentMethod !== "FLUTTERWAVE")) {
    return NextResponse.redirect(orderUrl);
  }
  // CARD-PAYMENTS-SWITCH: no payment starts while card payments are off.
  if (!cardPaymentsOn()) return NextResponse.redirect(orderUrl);
  const reference = newReference(order.number);
  await db.order.update({ where: { id: order.id }, data: { paymentRef: reference } });
  const callback = new URL(`/api/payments/callback?order=${order.id}&t=${order.accessToken}`, request.url).toString();
  const result = await startPayment(order.paymentMethod, order, reference, callback);
  if ("error" in result) {
    orderUrl.searchParams.set("payment", "failed-to-start");
    return NextResponse.redirect(orderUrl);
  }
  return NextResponse.redirect(result.url);
}
