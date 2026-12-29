import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { BANK_DETAILS_EDITOR_EMAIL } from "@/lib/bank-details";
import { db } from "@/lib/db";
import { lowStockList } from "@/lib/low-stock";
import { formatMoney } from "@/lib/money";
import { orderLabel } from "@/lib/payments";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  await requireAdmin();
  const [newOrders, unpaid, newEnquiries, products, published, drafts, outOfStock, categories, brands, series, pendingReviews] = await Promise.all([
    db.order.count({ where: { status: "PENDING" } }),
    db.order.count({ where: { paymentStatus: "UNPAID", status: { not: "CANCELLED" } } }),
    db.enquiry.count({ where: { status: "NEW" } }),
    db.product.count(),
    db.product.count({ where: { status: "PUBLISHED" } }),
    db.product.count({ where: { status: "DRAFT" } }),
    db.product.count({ where: { stock: { lte: 0 } } }),
    db.category.count(),
    db.brand.count(),
    db.series.count(),
    db.review.count({ where: { status: "PENDING" } }),
  ]);
  // Each item's own alert level (product, option or the shop's level in Settings).
  const lowStock = await lowStockList(15);
  // Unpaid orders older than 3 days still hold their items out of stock until someone cancels them.
  const staleUnpaid = await db.order.findMany({
    where: { paymentStatus: "UNPAID", status: { not: "CANCELLED" }, createdAt: { lt: new Date(Date.now() - 3 * 86_400_000) } },
    orderBy: { createdAt: "asc" },
    take: 10,
    select: { id: true, number: true, customerName: true, createdAt: true, paymentMethod: true },
  });
  // Paid sales by the day payment came in (Lagos time). Cancelled orders don't count.
  const now = new Date();
  const lagosMidnight = new Date(`${now.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" })}T00:00:00+01:00`);
  const daysAgo = (n: number) => new Date(lagosMidnight.getTime() - n * 86_400_000);
  const paid = (since: Date) => ({ paymentStatus: "PAID", status: { not: "CANCELLED" }, paidAt: { gte: since } });
  const [today, week, month, top, settings] = await Promise.all([
    db.order.aggregate({ where: paid(lagosMidnight), _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: paid(daysAgo(6)), _sum: { total: true }, _count: true }),
    db.order.aggregate({ where: paid(daysAgo(29)), _sum: { total: true }, _count: true }),
    db.orderItem.groupBy({
      by: ["name"],
      where: { order: paid(daysAgo(29)) },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    getSettings(),
  ]);
  const sales = [
    { label: "Today", sum: today._sum.total ?? 0, count: today._count },
    { label: "Last 7 days", sum: week._sum.total ?? 0, count: week._count },
    { label: "Last 30 days", sum: month._sum.total ?? 0, count: month._count },
  ];
  const stats = [
    { label: "New orders", value: newOrders, href: "/admin/orders?status=PENDING" },
    { label: "Orders not paid", value: unpaid, href: "/admin/orders?payment=UNPAID" },
    { label: "New enquiries", value: newEnquiries, href: "/admin/enquiries?status=NEW" },
    ...(pendingReviews ? [{ label: "Reviews to approve", value: pendingReviews, href: "/admin/reviews" }] : []),
    { label: "Products", value: products, href: "/admin/products" },
    { label: "Published", value: published, href: "/admin/products?status=PUBLISHED" },
    { label: "Drafts", value: drafts, href: "/admin/products?status=DRAFT" },
    { label: "Out of stock", value: outOfStock, href: "/admin/products?stock=out" },
    { label: "Categories", value: categories, href: "/admin/categories" },
    { label: "Brands", value: brands, href: "/admin/brands" },
    { label: "Series", value: series, href: "/admin/series" },
  ];
  return (
    <>
      <div className="page-head">
        <h1>Dashboard</h1>
        <Link className="btn btn-primary" href="/admin/products/new">
          Add a product
        </Link>
      </div>
      <div className="stats">
        {stats.map((s) => (
          <Link key={s.label} className="stat" href={s.href}>
            <strong>{s.value}</strong>
            <span>{s.label}</span>
          </Link>
        ))}
      </div>
      <section className="card" aria-labelledby="sales-heading">
        <h2 id="sales-heading">Paid sales</h2>
        <p className="card-note">Orders marked paid, by the day the payment came in. Cancelled orders aren&apos;t counted.</p>
        <div className="stats">
          {sales.map((s) => (
            <div key={s.label} className="stat">
              <strong>{formatMoney(s.sum, settings.currency)}</strong>
              <span>
                {s.label} · {s.count} order{s.count === 1 ? "" : "s"}
              </span>
            </div>
          ))}
        </div>
        {top.length > 0 && (
          <>
            <h3>Best sellers, last 30 days</h3>
            <ol>
              {top.map((t) => (
                <li key={t.name}>
                  {t.name}: {t._sum.quantity ?? 0} sold ({formatMoney(t._sum.lineTotal ?? 0, settings.currency)})
                </li>
              ))}
            </ol>
          </>
        )}
      </section>
      {staleUnpaid.length > 0 && (
        <section className="card" aria-labelledby="stale-heading">
          <h2 id="stale-heading">Not paid after 3 days</h2>
          <p className="card-note">
            These orders still hold their items out of stock. Follow up with the customer, or cancel the order to put the items back.
          </p>
          <ul>
            {staleUnpaid.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`}>{orderLabel(o.number)}</Link>: {o.customerName}, ordered{" "}
                {o.createdAt.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short" })}
              </li>
            ))}
          </ul>
        </section>
      )}
      {lowStock.length > 0 && (
        <section className="card" aria-labelledby="low-stock-heading">
          <h2 id="low-stock-heading">Running low</h2>
          <p className="card-note">
            Published products and options at or below their low stock level. Change the levels in <Link href="/admin/settings">Settings</Link> (Advanced) or on each product.
          </p>
          <ul>
            {lowStock.map((p) => (
              <li key={`${p.productId}-${p.variantId ?? ""}`}>
                <Link href={`/admin/products/${p.productId}`}>{p.name}</Link>: {p.stock === 0 ? "sold out" : `${p.stock} left`} (alert at {p.level})
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="card">
        <h2>Getting started</h2>
        <ol>
          <li>
            Add the <Link href="/admin/brands">brands</Link> you sell, and any <Link href="/admin/series">series</Link>{" "}
            (product ranges) under them.
          </li>
          <li>
            Check the <Link href="/admin/categories">categories</Link>. You can rename, move or add to them.
          </li>
          <li>
            <Link href="/admin/products/new">Add a product</Link> with photos. Keep it as a draft until it's ready, then
            set it to published.
          </li>
          <li>
            In <Link href="/admin/settings">Settings</Link>, add the bank details for bank transfer payments. Only {BANK_DETAILS_EDITOR_EMAIL} can do this.
          </li>
          <li>
            Give the client their own sign-in under <Link href="/admin/users">Users</Link>.
          </li>
        </ol>
      </section>
    </>
  );
}
