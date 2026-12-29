import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { db } from "./db";
import type { SettingKey } from "./settings";
import { cardPaymentsOn } from "./card-payments";

/**
 * CARD-PAYMENTS-SWITCH: Paystack and Flutterwave are hidden for now; see src/lib/card-payments.ts.
 * Payment methods. Nix (2026-12-19): bank transfer, Paystack and Flutterwave.
 * Each one only shows at checkout once it is set up:
 * - Bank transfer: the shop's bank details in Admin › Settings.
 * - Paystack: PAYSTACK_SECRET_KEY in Vercel.
 * - Flutterwave: FLUTTERWAVE_SECRET_KEY (+ FLUTTERWAVE_WEBHOOK_HASH for webhooks) in Vercel.
 */
export const PAYMENT_METHODS = {
  BANK_TRANSFER: "Bank transfer",
  PAYSTACK: "Card, bank or USSD (Paystack)",
  FLUTTERWAVE: "Card, bank or USSD (Flutterwave)",
  /** Only for orders the shop enters itself in the admin (phone, WhatsApp, walk-in). Never offered at checkout. */
  IN_PERSON: "Paid in person (cash, POS or transfer to the shop)",
} as const;
export type PaymentMethod = keyof typeof PAYMENT_METHODS;

const isCard = (m: string) => m === "PAYSTACK" || m === "FLUTTERWAVE";

/** A payment method's name for people. While card payments are hidden, an old card order just says "Card payment". */
export function methodLabel(method: string): string {
  if (isCard(method) && !cardPaymentsOn()) return "Card payment";
  return PAYMENT_METHODS[method as PaymentMethod] ?? method;
}

/** Ways to pay the shop can record on an order it enters itself (card providers only while they're on). */
export function manualMethods(): PaymentMethod[] {
  return (Object.keys(PAYMENT_METHODS) as PaymentMethod[]).filter((m) => !isCard(m) || cardPaymentsOn());
}

/** What checkout offers. placeOrder uses this list too, so a method that isn't here is refused by the server. */
export function availableMethods(settings: Record<SettingKey, string>): PaymentMethod[] {
  const out: PaymentMethod[] = [];
  if (settings.bankAccountNumber.trim()) out.push("BANK_TRANSFER");
  if (!cardPaymentsOn()) return out;
  const test = paymentTestMode();
  if (process.env.PAYSTACK_SECRET_KEY || test) out.push("PAYSTACK");
  if (process.env.FLUTTERWAVE_SECRET_KEY || test) out.push("FLUTTERWAVE");
  return out;
}

/**
 * Test mode for the card payment step (day 8, Nix 2026-12-25: "Add the UI for online ordering so I can see how it looks").
 * With card payments switched on, on preview builds and locally, while neither Paystack nor Flutterwave has keys, both show at checkout marked as a test.
 * Choosing one checks the order as usual, then opens /shop/pay/test instead of the provider's page: no order is saved,
 * no stock moves and no money is taken. Never on the live site (VERCEL_ENV=production). PAYMENT_TEST_MODE=off turns it off.
 */
export function paymentTestMode() {
  if (!cardPaymentsOn()) return false;
  if (process.env.PAYSTACK_SECRET_KEY || process.env.FLUTTERWAVE_SECRET_KEY) return false;
  if (process.env.VERCEL_ENV === "production") return false;
  return process.env.PAYMENT_TEST_MODE !== "off";
}

export const PROVIDER_NAMES = { PAYSTACK: "Paystack", FLUTTERWAVE: "Flutterwave" } as const;

export function newReference(orderNumber: number) {
  return `SD${orderNumber}-${randomBytes(6).toString("hex")}`;
}

type StartResult = { url: string } | { error: string };

/** Ask the provider for a payment page; the customer is sent there. */
export async function startPayment(
  method: "PAYSTACK" | "FLUTTERWAVE",
  order: { number: number; email: string; customerName: string; phone: string; total: number; currency: string },
  reference: string,
  callbackUrl: string,
): Promise<StartResult> {
  try {
    if (method === "PAYSTACK") {
      const res = await fetch("https://api.paystack.co/transaction/initialize", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ email: order.email, amount: order.total, currency: order.currency, reference, callback_url: callbackUrl }),
      });
      const json = await res.json();
      if (!res.ok || !json?.data?.authorization_url) return { error: "Paystack couldn't start the payment." };
      return { url: json.data.authorization_url };
    }
    const res = await fetch("https://api.flutterwave.com/v3/payments", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        tx_ref: reference,
        amount: order.total / 100,
        currency: order.currency,
        redirect_url: callbackUrl,
        customer: { email: order.email, name: order.customerName, phonenumber: order.phone },
        customizations: { title: `Soundistilled order SD-${order.number}` },
      }),
    });
    const json = await res.json();
    if (!res.ok || !json?.data?.link) return { error: "Flutterwave couldn't start the payment." };
    return { url: json.data.link };
  } catch {
    return { error: "The payment service couldn't be reached." };
  }
}

/**
 * Ask the provider whether a payment really went through, and for the full amount.
 * Never trust what comes back in the browser's address bar alone.
 */
export async function verifyPayment(
  method: "PAYSTACK" | "FLUTTERWAVE",
  ref: { reference: string; transactionId?: string },
  expected: { total: number; currency: string },
): Promise<boolean> {
  try {
    if (method === "PAYSTACK") {
      const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref.reference)}`, {
        headers: { Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}` },
        cache: "no-store",
      });
      const d = (await res.json())?.data;
      return res.ok && d?.status === "success" && d.reference === ref.reference && d.amount === expected.total && d.currency === expected.currency;
    }
    if (!ref.transactionId || !/^\d+$/.test(ref.transactionId)) return false;
    const res = await fetch(`https://api.flutterwave.com/v3/transactions/${ref.transactionId}/verify`, {
      headers: { Authorization: `Bearer ${process.env.FLUTTERWAVE_SECRET_KEY}` },
      cache: "no-store",
    });
    const d = (await res.json())?.data;
    return (
      res.ok && d?.status === "successful" && d.tx_ref === ref.reference && Math.round(Number(d.amount) * 100) >= expected.total && d.currency === expected.currency
    );
  } catch {
    return false;
  }
}

/** Mark an order paid once (safe to call again from both the return page and a webhook). */
export async function markPaid(reference: string) {
  const { count } = await db.order.updateMany({
    where: { paymentRef: reference, paymentStatus: "UNPAID" },
    data: { paymentStatus: "PAID", paidAt: new Date(), status: "PROCESSING" },
  });
  // Only the call that actually marked it paid sends the email, so the webhook and the
  // customer's return don't both send one.
  if (count === 1) {
    const order = await db.order.findUnique({ where: { paymentRef: reference }, include: { items: true } });
    const { sendPaymentReceivedEmail } = await import("./email");
    if (order) after(() => sendPaymentReceivedEmail(order));
  }
}

export function paystackSignatureOk(body: string, signature: string | null) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  const expected = createHmac("sha512", secret).update(body).digest("hex");
  return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function flutterwaveHashOk(hash: string | null) {
  const secret = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  if (!secret || !hash) return false;
  return secret.length === hash.length && timingSafeEqual(Buffer.from(secret), Buffer.from(hash));
}

export function orderLabel(number: number) {
  return `SD-${number}`;
}
