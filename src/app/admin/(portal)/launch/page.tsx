import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { launchChecks } from "@/lib/launch-checks";

export const metadata = { title: "Launch checklist" };

/** Owner only: what still has to be set up before the store goes live. */
export default async function LaunchPage() {
  const me = await requireAdmin();
  if (!me.isOwner) redirect("/admin?error=owner-only");
  const checks = await launchChecks();
  const required = checks.filter((c) => !c.optional);
  const left = required.filter((c) => !c.ok).length;
  return (
    <>
      <div className="page-head">
        <h1>Launch checklist</h1>
      </div>
      <p className={left ? "notice notice-info" : "notice notice-success"} role="status">
        {left === 0 ? "Everything needed to open the shop is in place." : `${left} of ${required.length} required steps still to do.`}
      </p>
      <p className="muted">Only you can see this page. Changes made in Vercel show here after the next deploy.</p>
      <ul className="launch-list">
        {checks.map((c) => (
          <li key={c.id} className={`card launch-item ${c.ok ? "is-done" : "is-todo"}`}>
            <h2>
              <span className={`badge ${c.ok ? "badge-published" : "badge-draft"}`}>{c.ok ? "Done" : c.optional ? "Optional" : "To do"}</span>{" "}
              {c.title}
            </h2>
            <p>{c.status}</p>
            {!c.ok && (
              <p className="muted">
                {c.fix} {c.href && <Link href={c.href}>Open</Link>}
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
