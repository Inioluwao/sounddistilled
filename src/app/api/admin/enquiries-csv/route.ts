import { NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { SERVICES } from "@/lib/site-content";

const STATUS: Record<string, string> = { NEW: "New", REPLIED: "Replied", CLOSED: "Closed" };

/** All enquiries and quote requests as a spreadsheet (CSV), newest first. */
export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return new NextResponse("Sign in first.", { status: 401 });
  if (admin.isStaff) return new NextResponse("Staff accounts can only work on products.", { status: 403 });
  const enquiries = await db.enquiry.findMany({ orderBy: { createdAt: "desc" } });
  const service = (slug: string) => (slug === "general" ? "General / quote" : (SERVICES.find((s) => s.slug === slug)?.name ?? slug));
  const rows: unknown[][] = [["date", "status", "service", "name", "phone", "email", "event_date", "location", "message"]];
  for (const e of enquiries) {
    rows.push([
      e.createdAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos" }),
      STATUS[e.status] ?? e.status,
      service(e.service),
      e.name,
      e.phone,
      e.email ?? "",
      e.eventDate ?? "",
      e.location ?? "",
      e.message,
    ]);
  }
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="soundistilled-enquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
