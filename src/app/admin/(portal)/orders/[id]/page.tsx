import { requireProductAccess } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { formatMoney, toInputAmount } from "@/lib/money";
import { orderLabel, PAYMENT_METHODS, type PaymentMethod } from "@/lib/payments";
import { emailEnabled } from "@/lib/email";
import { updateOrder } from "../actions";
import { PAYMENT_LABELS, STATUS_LABELS } from "../labels";

export const metadata = { title: "Order" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function OrderPage({ params, searchParams }: Props) {
  const me = await requireProductAccess();
  const order = await db.order.findUnique({ where: { id: (await params).id }, include: { items: true } });
  // Staff can open only the sales they entered themselves.
  if (!order || (me.isStaff && order.enteredById !== me.id)) notFound();
  const money = (n: number) => formatMoney(n, order.currency);
  return (
    <>
      <div className="breadcrumbs">
        <Link href="/admin/orders">Orders</Link>
      </div>
      <div className="page-head">
        <h1>Order {orderLabel(order.number)}</h1>
        <a className="btn" href={`/shop/order/${order.id}?t=${order.accessToken}`} target="_blank" rel="noopener">
          Customer&apos;s view (print receipt)<span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </div>
      <Flash params={await searchParams} />
      <div className="field-row">
        <section className="card">
          <h2>Customer</h2>
          <p>
            <strong>{order.customerName}</strong>
            <br />
            <a href={`mailto:${order.email}`}>{order.email}</a>
            <br />
            <a href={`tel:${order.phone.replace(/\s/g, "")}`}>{order.phone}</a>
          </p>
          <p className="muted">
            {order.enteredByName ? `Entered in the admin by ${order.enteredByName}.` : order.customerId ? "Placed with a customer account." : "Placed as a guest."}
          </p>
          <p>
            {order.address}
            <br />
            {order.city}
            {order.regionName && `, ${order.regionName}`}
          </p>
          {order.notes && (
            <p>
              <strong>Customer&apos;s note:</strong> {order.notes}
            </p>
          )}
          <p className="muted">
            Placed {order.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}
            {order.paidAt && ` · paid ${order.paidAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}`}
          </p>
          <p className="muted">
            {PAYMENT_METHODS[order.paymentMethod as PaymentMethod] ?? order.paymentMethod}
            {order.paymentRef && ` · reference ${order.paymentRef}`}
          </p>
        </section>
        <section className="card">
          <h2>Items</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((i) => (
                  <tr key={i.id}>
                    <td>
                      {i.productId ? <Link href={`/admin/products/${i.productId}`}>{i.name}</Link> : i.name}
                      <div className="muted">
                        {money(i.unitPrice)} each{i.sku && ` · ${i.sku}`}
                      </div>
                    </td>
                    <td>{i.quantity}</td>
                    <td>{money(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Subtotal {money(order.subtotal)}
            {order.discount > 0 && ` · Discount ${order.discountCode ?? ""} −${money(order.discount)}`} · Delivery {order.deliveryConfirmed ? money(order.deliveryFee) : "to be confirmed"} · <strong>Total {money(order.total)}</strong>
          </p>
        </section>
      </div>
      {me.isStaff ? (
        <p className="card muted">An admin can change this order&apos;s status, payment or delivery fee.</p>
      ) : (
      <form action={updateOrder.bind(null, order.id)} className="card">
        <h2>Update order</h2>
        <div className="field-row">
          <div className="field">
            <label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={order.status}>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="paymentStatus">
              Payment <span className="hint">Mark bank transfers paid once the money arrives</span>
            </label>
            <select id="paymentStatus" name="paymentStatus" defaultValue={order.paymentStatus}>
              {Object.entries(PAYMENT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="deliveryFee">
              Delivery fee ({order.currency}) <span className="hint">Added to the total. Leave empty while it&apos;s to be confirmed; 0 means free.</span>
            </label>
            <input id="deliveryFee" name="deliveryFee" type="text" inputMode="decimal" defaultValue={order.deliveryConfirmed ? toInputAmount(order.deliveryFee) : ""} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="adminNotes">
            Notes for the team <span className="hint">The customer doesn&apos;t see these</span>
          </label>
          <textarea id="adminNotes" name="adminNotes" defaultValue={order.adminNotes ?? ""} style={{ minHeight: 80 }} />
        </div>
        {emailEnabled() ? (
          <label className="choice">
            <input type="checkbox" name="notifyCustomer" defaultChecked />
            Email the customer when the order is shipped, delivered, cancelled or marked paid
          </label>
        ) : (
          <p className="muted">Customer emails are off until the email service (Resend) is set up.</p>
        )}
        <p className="muted">Cancelling an order puts its items back in stock.</p>
        <button type="submit" className="btn btn-primary">
          Save order
        </button>
      </form>
      )}
    </>
  );
}
