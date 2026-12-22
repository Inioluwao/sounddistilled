import Link from "next/link";
import { redirect } from "next/navigation";
import { ADMIN_PAGE_SIZE, AdminPager, pageFrom } from "@/components/AdminPager";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Activity" };

const when = (d: Date) =>
  d.toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

/** Owner only: what each admin user did, newest first. */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireAdmin();
  if (!me.isOwner) redirect("/admin?error=owner-only");
  const params = await searchParams;
  const who = typeof params.who === "string" ? params.who.trim().toLowerCase() : "";
  const where = who ? { actor: who } : {};
  const page = pageFrom(params);
  const [total, rows, actors] = await Promise.all([
    db.adminLog.count({ where }),
    db.adminLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE }),
    db.adminLog.findMany({ distinct: ["actor"], select: { actor: true }, orderBy: { actor: "asc" } }),
  ]);
  return (
    <>
      <div className="page-head">
        <h1>Activity</h1>
      </div>
      <p className="muted">What each admin user changed: products, orders, discounts, settings and users. Only you can see this page.</p>
      <form method="get" className="card filters">
        <div className="field">
          <label htmlFor="who">User</label>
          <select id="who" name="who" defaultValue={who}>
            <option value="">Everyone</option>
            {actors.map((a) => (
              <option key={a.actor} value={a.actor}>
                {a.actor}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary">
          Show
        </button>
      </form>
      <AdminPager basePath="/admin/activity" params={params} page={page} total={total} noun="entries" />
      <section className="card">
        {rows.length === 0 ? (
          <p className="muted">Nothing recorded yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <caption className="visually-hidden">Admin activity</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">Who</th>
                  <th scope="col">What</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{when(r.createdAt)}</td>
                    <td>{r.actor}</td>
                    <td>{r.link && r.link.startsWith("/admin") ? <Link href={r.link}>{r.action}</Link> : r.action}</td>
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
