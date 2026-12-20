import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { markPaid, paystackSignatureOk, verifyPayment } from "@/lib/payments";

/** Paystack tells us about payments here too, in case the customer closes the page before coming back. */
export async function POST(request: NextRequest) {
  const body = await request.text();
  if (!paystackSignatureOk(body, request.headers.get("x-paystack-signature"))) return new NextResponse(null, { status: 401 });
  const event = JSON.parse(body);
  const reference = event?.data?.reference;
  if (event?.event === "charge.success" && typeof reference === "string") {
    const order = await db.order.findUnique({ where: { paymentRef: reference } });
    if (order && order.paymentStatus === "UNPAID" && (await verifyPayment("PAYSTACK", { reference }, order))) await markPaid(reference);
  }
  return NextResponse.json({ received: true });
}
