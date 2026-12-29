import { SubmitButton } from "@/components/SubmitButton";
import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { ADMIN_PAGE_SIZE, AdminPager, pageFrom } from "@/components/AdminPager";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { SERVICES } from "@/lib/site-content";
import { deleteEnquiry, setEnquiryStatus } from "./actions";

export const metadata = { title: "Enquiries" };

const STATUS: Record<string, string> = { NEW: "New", REPLIED: "Replied", CLOSED: "Closed" };

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const params = await searchParams;
  const status = typeof params.status === "string" && params.status in STATUS ? params.status : "";
  const where = status ? { status } : {};
  const page = pageFrom(params);
  const [total, enquiries] = await Promise.all([
    db.enquiry.count({ where }),
    db.enquiry.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * ADMIN_PAGE_SIZE, take: ADMIN_PAGE_SIZE }),
  ]);
  return (
    <>
      <div className="page-head">
        <h1>Enquiries</h1>
        <a className="btn" href="/api/admin/enquiries-csv">
          Download all enquiries
        </a>
      </div>
      <p className="muted">Messages from the services pages, including rental and quote requests.</p>
      <Flash params={params} />
      <nav className="actions" aria-label="Filter enquiries" style={{ marginBottom: 16 }}>
        <Link href="/admin/enquiries" aria-current={status === "" ? "page" : undefined} className="btn btn-small">
          All
        </Link>
        {Object.entries(STATUS).map(([k, v]) => (
          <Link key={k} href={`/admin/enquiries?status=${k}`} aria-current={status === k ? "page" : undefined} className="btn btn-small">
            {v}
          </Link>
        ))}
      </nav>
      <AdminPager basePath="/admin/enquiries" params={params} page={page} total={total} noun="enquiries" />
      {enquiries.length === 0 ? (
        <p className="card muted">No enquiries.</p>
      ) : (
        enquiries.map((e) => (
          <article key={e.id} className="card">
            <h2>
              {e.name} · {SERVICES.find((s) => s.slug === e.service)?.name ?? (e.service === "general" ? "General message" : e.service)}
            </h2>
            <p className="muted">
              {e.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" })} · {STATUS[e.status] ?? e.status}
            </p>
            <p>
              <a href={`tel:${e.phone.replace(/\s/g, "")}`}>{e.phone}</a>
              {e.email && (
                <>
                  {" · "}
                  <a href={`mailto:${e.email}`}>{e.email}</a>
                </>
              )}
            </p>
            {(e.eventDate || e.location) && (
              <p>
                {e.eventDate && <>Event date: {e.eventDate}. </>}
                {e.location && <>Venue: {e.location}</>}
              </p>
            )}
            <p style={{ whiteSpace: "pre-wrap" }}>{e.message}</p>
            <form className="actions">
              {e.status !== "REPLIED" && (
                <SubmitButton className="btn btn-small" formAction={setEnquiryStatus.bind(null, e.id, "REPLIED")}>
                  Mark replied
                </SubmitButton>
              )}
              {e.status !== "CLOSED" && (
                <SubmitButton className="btn btn-small" formAction={setEnquiryStatus.bind(null, e.id, "CLOSED")}>
                  Close
                </SubmitButton>
              )}
              {e.status !== "NEW" && (
                <SubmitButton className="btn btn-small" formAction={setEnquiryStatus.bind(null, e.id, "NEW")}>
                  Mark new
                </SubmitButton>
              )}
              <ConfirmButton className="btn btn-danger btn-small" formAction={deleteEnquiry.bind(null, e.id)} message={`Delete the message from ${e.name}?`}>
                Delete
              </ConfirmButton>
            </form>
          </article>
        ))
      )}
    </>
  );
}
