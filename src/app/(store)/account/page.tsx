import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { requireCustomer } from "@/lib/customer";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { orderLabel } from "@/lib/payments";
import { signOut } from "./actions";
import { DetailsForm, PasswordForm } from "./forms";

export const metadata = { title: "Your account", robots: { index: false } };

const STATUS: Record<string, string> = { PENDING: "Received", PROCESSING: "Being prepared", SHIPPED: "On its way", DELIVERED: "Delivered", CANCELLED: "Cancelled" };
const PAYMENT: Record<string, string> = { UNPAID: "Not paid yet", PAID: "Paid", REFUNDED: "Refunded" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AccountPage({ searchParams }: Props) {
  const me = await requireCustomer();
  const sp = await searchParams;
  const orders = await db.order.findMany({
    where: { customerId: me.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: { id: true, number: true, accessToken: true, status: true, paymentStatus: true, total: true, currency: true, createdAt: true, _count: { select: { items: true } } },
  });
  return (
    <>
      <div className="store-page-head">
        <h1>Hello, {me.name.split(" ")[0]}</h1>
        <p>Signed in as {me.email}.</p>
      </div>
      {sp.msg === "password-set" && (
        <div className="notice notice-success" role="status">
          Your new password is set.
        </div>
      )}

      <section aria-labelledby="orders-heading" className="card">
        <h2 id="orders-heading">Your orders</h2>
        {orders.length === 0 ? (
          <p>
            No orders yet. <Link href="/shop">Browse the shop</Link>. Orders you placed as a guest can be found with{" "}
            <Link href="/shop/track">Track your order</Link>.
          </p>
        ) : (
          <div className="table-wrap">
          <table>
            <caption className="visually-hidden">Your orders, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Date</th>
                <th scope="col">Status</th>
                <th scope="col">Payment</th>
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <th scope="row">
                    <Link href={`/shop/order/${o.id}?t=${o.accessToken}`}>{orderLabel(o.number)}</Link>
                  </th>
                  <td>{o.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</td>
                  <td>{STATUS[o.status] ?? o.status}</td>
                  <td>{PAYMENT[o.paymentStatus] ?? o.paymentStatus}</td>
                  <td>{formatMoney(o.total, o.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </section>

      <section aria-labelledby="details-heading" className="card">
        <h2 id="details-heading">Your details</h2>
        <DetailsForm initial={me} />
      </section>

      <section aria-labelledby="password-heading" className="card">
        <h2 id="password-heading">Password</h2>
        <PasswordForm />
      </section>

      <form action={signOut}>
        <SubmitButton className="btn" busyText="Signing out">
          Sign out
        </SubmitButton>
      </form>
    </>
  );
}
