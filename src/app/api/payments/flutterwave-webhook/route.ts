import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { flutterwaveHashOk, markPaid, verifyPayment } from "@/lib/payments";

/** Flutterwave tells us about payments here too, in case the customer closes the page before coming back. */
export async function POST(request: NextRequest) {
  if (!flutterwaveHashOk(request.headers.get("verif-hash"))) return new NextResponse(null, { status: 401 });
  const event = await request.json().catch(() => null);
  const reference = event?.data?.tx_ref;
  const transactionId = event?.data?.id;
  if (typeof reference === "string" && transactionId) {
    const order = await db.order.findUnique({ where: { paymentRef: reference } });
    if (order && order.paymentStatus === "UNPAID" && (await verifyPayment("FLUTTERWAVE", { reference, transactionId: String(transactionId) }, order))) {
      await markPaid(reference);
    }
  }
  return NextResponse.json({ received: true });
}
