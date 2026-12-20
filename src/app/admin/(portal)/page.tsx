import Link from "next/link";
import { db } from "@/lib/db";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const [newOrders, unpaid, newEnquiries, products, published, drafts, outOfStock, categories, brands, series] = await Promise.all([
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
  ]);
  const stats = [
    { label: "New orders", value: newOrders, href: "/admin/orders?status=PENDING" },
    { label: "Orders not paid", value: unpaid, href: "/admin/orders?payment=UNPAID" },
    { label: "New enquiries", value: newEnquiries, href: "/admin/enquiries?status=NEW" },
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
            In <Link href="/admin/settings">Settings</Link>, add the bank details for bank transfer payments.
          </li>
          <li>
            Give the client their own sign-in under <Link href="/admin/users">Users</Link>.
          </li>
        </ol>
      </section>
    </>
  );
}
