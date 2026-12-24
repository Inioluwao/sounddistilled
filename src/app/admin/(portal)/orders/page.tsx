import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ADMIN_PAGE_SIZE, AdminPager, pageFrom } from "@/components/AdminPager";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { orderLabel, PAYMENT_METHODS, type PaymentMethod } from "@/lib/payments";
import { PAYMENT_LABELS, STATUS_LABELS } from "./labels";

export const metadata = { title: "Orders" };

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const params = await searchParams;
  const status = one(params.status);
  const payment = one(params.payment);
  const q = one(params.q).trim();
  const where: Prisma.OrderWhereInput = {};
  if (status in STATUS_LABELS) where.status = status;
  if (payment in PAYMENT_LABELS) where.paymentStatus = payment;
  if (q) {
    const n = Number.parseInt(q.replace(/^SD-?/i, ""), 10);
    where.OR = [
      { customerName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q } },
      ...(Number.isInteger(n) && n < 2_000_000_000 ? [{ number: n }] : []),
    ];
  }
  const page = pageFrom(params);
  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      include: { _count: { select: { items: true } } },
    }),
  ]);
  return (
    <>
      <div className="page-head">
        <h1>Orders</h1>
        <div className="actions">
          <Link className="btn btn-primary" href="/admin/orders/new">
            Enter an order
          </Link>
          <a className="btn" href="/api/admin/orders-csv">
            Download all orders
          </a>
        </div>
      </div>
      <Flash params={params} />
      <form method="get" className="card filters">
        <div className="field-row">
          <div className="field">
            <label htmlFor="o-q">Search</label>
            <input id="o-q" name="q" type="search" defaultValue={q} placeholder="Order number, name, email or phone" />
          </div>
          <div className="field">
            <label htmlFor="o-status">Status</label>
            <select id="o-status" name="status" defaultValue={status}>
              <option value="">Any</option>
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="o-payment">Payment</label>
            <select id="o-payment" name="payment" defaultValue={payment}>
              <option value="">Any</option>
              {Object.entries(PAYMENT_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button type="submit" className="btn btn-primary">
          Show orders
        </button>
      </form>
      <AdminPager basePath="/admin/orders" params={params} page={page} total={total} noun="orders" />
      <section className="card">
        {orders.length === 0 ? (
          <p className="muted">{q || status || payment ? "No orders match these filters." : "No orders yet."}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Order</th>
                  <th scope="col">Date</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Total</th>
                  <th scope="col">Payment</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/admin/orders/${o.id}`}>{orderLabel(o.number)}</Link>
                      <div className="muted">
                        {o._count.items} item{o._count.items === 1 ? "" : "s"}
                      </div>
                    </td>
                    <td>{o.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })}</td>
                    <td>
                      {o.customerName}
                      <div className="muted">{o.phone}</div>
                    </td>
                    <td>{formatMoney(o.total, o.currency)}</td>
                    <td>
                      {PAYMENT_LABELS[o.paymentStatus] ?? o.paymentStatus}
                      <div className="muted">{PAYMENT_METHODS[o.paymentMethod as PaymentMethod] ?? o.paymentMethod}</div>
                    </td>
                    <td>{STATUS_LABELS[o.status] ?? o.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
