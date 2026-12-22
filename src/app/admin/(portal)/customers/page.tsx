import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ADMIN_PAGE_SIZE, AdminPager, pageFrom } from "@/components/AdminPager";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Customers" };

type Params = Record<string, string | string[] | undefined>;

/** Shoppers who made an account. Guests who only checked out are under Orders. */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const params = await searchParams;
  const raw = params.q;
  const q = (typeof raw === "string" ? raw : "").trim();
  const where: Prisma.CustomerWhereInput = q
    ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] }
    : {};
  const page = pageFrom(params);
  const [total, customers] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      select: { id: true, name: true, email: true, phone: true, city: true, createdAt: true, _count: { select: { orders: true } } },
    }),
  ]);
  return (
    <>
      <div className="page-head">
        <h1>Customers</h1>
      </div>
      <p className="muted">People who created an account in the shop. Guests who checked out without one are listed under Orders.</p>
      <form method="get" className="card filters">
        <div className="field">
          <label htmlFor="c-q">Search</label>
          <input id="c-q" name="q" type="search" defaultValue={q} placeholder="Name, email or phone" />
        </div>
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>
      <AdminPager basePath="/admin/customers" params={params} page={page} total={total} noun="customers" />
      <section className="card">
        {customers.length === 0 ? (
          <p className="muted">{q ? "No customers match that search." : "No customer accounts yet."}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Phone</th>
                  <th scope="col">Town</th>
                  <th scope="col">Orders</th>
                  <th scope="col">Joined</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.name}</th>
                    <td>{c.email}</td>
                    <td>{c.phone ?? "Not given"}</td>
                    <td>{c.city ?? "Not given"}</td>
                    <td>{c._count.orders > 0 ? <Link href={`/admin/orders?q=${encodeURIComponent(c.email)}`}>{c._count.orders}</Link> : 0}</td>
                    <td>{c.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}</td>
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
