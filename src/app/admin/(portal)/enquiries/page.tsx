import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Flash } from "@/components/Flash";
import { db } from "@/lib/db";
import { SERVICES } from "@/lib/site-content";
import { deleteEnquiry, setEnquiryStatus } from "./actions";

export const metadata = { title: "Enquiries" };

const STATUS: Record<string, string> = { NEW: "New", REPLIED: "Replied", CLOSED: "Closed" };

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const status = typeof params.status === "string" && params.status in STATUS ? params.status : "";
  const enquiries = await db.enquiry.findMany({ where: status ? { status } : {}, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <div className="page-head">
        <h1>Enquiries</h1>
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
                <button type="submit" className="btn btn-small" formAction={setEnquiryStatus.bind(null, e.id, "REPLIED")}>
                  Mark replied
                </button>
              )}
              {e.status !== "CLOSED" && (
                <button type="submit" className="btn btn-small" formAction={setEnquiryStatus.bind(null, e.id, "CLOSED")}>
                  Close
                </button>
              )}
              {e.status !== "NEW" && (
                <button type="submit" className="btn btn-small" formAction={setEnquiryStatus.bind(null, e.id, "NEW")}>
                  Mark new
                </button>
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
