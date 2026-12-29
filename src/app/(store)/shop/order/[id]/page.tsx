import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/money";
import { orderForCustomer } from "@/lib/order-access";
import { methodLabel, orderLabel } from "@/lib/payments";
import { cardPaymentsOn } from "@/lib/card-payments";
import { getSettings } from "@/lib/settings";
import { CONTACT } from "@/lib/site-content";
import { PrintButton } from "@/components/PrintButton";
import { buyAgain } from "../../../actions";

const STEPS = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED"] as const;

export const metadata = { title: "Your order", robots: { index: false } };

const STATUS: Record<string, string> = {
  PENDING: "Received",
  PROCESSING: "Being prepared",
  SHIPPED: "On its way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function OrderPage({ params, searchParams }: Props) {
  const sp = await searchParams;
  const order = await orderForCustomer((await params).id, typeof sp.t === "string" ? sp.t : null);
  if (!order) notFound();
  const settings = await getSettings();
  const money = (n: number) => formatMoney(n, order.currency);
  const label = orderLabel(order.number);
  const paid = order.paymentStatus === "PAID";
  // CARD-PAYMENTS-SWITCH: "Pay now" shows only while card payments are on.
  const online = cardPaymentsOn() && (order.paymentMethod === "PAYSTACK" || order.paymentMethod === "FLUTTERWAVE");
  return (
    <>
      <div className="store-page-head">
        <h1>{paid ? "Thank you, your order is paid" : "Thank you for your order"}</h1>
        <p>
          Order <strong>{label}</strong> · {STATUS[order.status] ?? order.status}
        </p>
      </div>
      {order.status !== "CANCELLED" && (
        <ol className="order-steps no-print" aria-label="Order progress">
          {STEPS.map((s, i) => {
            const at = STEPS.indexOf(order.status as (typeof STEPS)[number]);
            const state = i < at ? "done" : i === at ? "current" : "todo";
            return (
              <li key={s} className={`order-step is-${state}`} aria-current={state === "current" ? "step" : undefined}>
                {STATUS[s]}
                {state === "done" && <span className="visually-hidden"> (done)</span>}
              </li>
            );
          })}
        </ol>
      )}
      <p className="muted no-print">
        Keep this page&apos;s address to check your order later, or find it again with <Link href="/shop/track">Track your order</Link>.
      </p>

      {sp.payment === "not-confirmed" && !paid && (
        <div className="notice notice-error" role="alert">
          We couldn&apos;t confirm your payment yet. If money left your account, it will show here once the payment service confirms it.
        </div>
      )}
      {sp.payment === "failed-to-start" && (
        <div className="notice notice-error" role="alert">
          The payment page didn&apos;t open. Please try again, or contact us.
        </div>
      )}

      {!paid && order.status !== "CANCELLED" && order.paymentMethod === "BANK_TRANSFER" && (
        <section className="card" aria-labelledby="pay-heading">
          <h2 id="pay-heading">How to pay</h2>
          <p>
            Please transfer <strong>{money(order.total)}</strong> to the account below and use <strong>{label}</strong> as the payment
            reference. We&apos;ll confirm once it arrives and contact you about delivery.
          </p>
          <dl className="product-facts">
            <dt>Bank</dt>
            <dd>{settings.bankName}</dd>
            <dt>Account name</dt>
            <dd>{settings.bankAccountName}</dd>
            <dt>Account number</dt>
            <dd>{settings.bankAccountNumber}</dd>
          </dl>
        </section>
      )}
      {!paid && order.status !== "CANCELLED" && online && (
        <section className="card">
          <h2>Payment</h2>
          <p>Your order is saved but not paid yet.</p>
          <a className="btn btn-primary" href={`/api/payments/start?order=${order.id}&t=${order.accessToken}`}>
            Pay {money(order.total)} now
          </a>
        </section>
      )}

      <section className="card" aria-labelledby="items-heading">
        <h2 id="items-heading">Items</h2>
        <ul className="summary-lines">
          {order.items.map((i) => (
            <li key={i.id}>
              <span>
                {i.name} × {i.quantity}
              </span>
              <span>{money(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="product-facts">
          <dt>Subtotal</dt>
          <dd>{money(order.subtotal)}</dd>
          {order.discount > 0 && (
            <>
              <dt>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</dt>
              <dd>−{money(order.discount)}</dd>
            </>
          )}
          <dt>Delivery</dt>
          <dd>{order.deliveryConfirmed ? (order.deliveryFee === 0 ? "Free" : money(order.deliveryFee)) : "To be confirmed"}</dd>
          <dt>Total</dt>
          <dd>
            <strong>{money(order.total)}</strong>
          </dd>
          <dt>Payment</dt>
          <dd>
            {methodLabel(order.paymentMethod)} · {paid ? "Paid" : "Not paid yet"}
          </dd>
          <dt>Deliver to</dt>
          <dd>
            {order.customerName}, {order.address}, {order.city}
            {order.regionName ? `, ${order.regionName}` : ""}
          </dd>
        </dl>
      </section>
      <p>
        Questions? Call <a href={`tel:${CONTACT.phone.replace(/\s/g, "")}`}>{CONTACT.phone}</a> or email{" "}
        <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>. <Link href="/shop">Back to the shop</Link>
      </p>
      <p className="muted print-only">
        Soundistilled Ventures · {CONTACT.address} · Printed {new Date().toLocaleDateString("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" })}
      </p>
      <div className="actions no-print">
        <PrintButton />
        <form action={buyAgain}>
          <input type="hidden" name="orderId" value={order.id} />
          <input type="hidden" name="t" value={order.accessToken} />
          <SubmitButton className="btn" busyText="Adding to your cart">
            Buy these again
          </SubmitButton>
        </form>
      </div>
    </>
  );
}
