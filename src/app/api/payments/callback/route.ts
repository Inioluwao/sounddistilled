import { NextResponse, type NextRequest } from "next/server";
import { orderForCustomer } from "@/lib/order-access";
import { markPaid, verifyPayment } from "@/lib/payments";

/** Where Paystack / Flutterwave send the customer back. The payment is checked with the provider before it counts. */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const order = await orderForCustomer(sp.get("order"), sp.get("t"));
  if (!order) return NextResponse.redirect(new URL("/shop", request.url));
  const orderUrl = new URL(`/shop/order/${order.id}?t=${order.accessToken}`, request.url);
  if (order.paymentStatus === "UNPAID" && order.paymentRef && (order.paymentMethod === "PAYSTACK" || order.paymentMethod === "FLUTTERWAVE")) {
    const ok = await verifyPayment(
      order.paymentMethod,
      { reference: order.paymentRef, transactionId: sp.get("transaction_id") ?? undefined },
      order,
    );
    if (ok) await markPaid(order.paymentRef);
    else orderUrl.searchParams.set("payment", "not-confirmed");
  }
  return NextResponse.redirect(orderUrl);
}
