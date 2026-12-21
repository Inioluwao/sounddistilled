import { NextResponse, type NextRequest } from "next/server";
import { getCurrentAdmin } from "@/lib/auth";
import { exportProductsCsv, templateCsv } from "@/lib/product-csv";

/** Download every product as a spreadsheet (CSV), or an example file with ?template=1. */
export async function GET(request: NextRequest) {
  if (!(await getCurrentAdmin())) return new NextResponse("Sign in first.", { status: 401 });
  const template = request.nextUrl.searchParams.get("template") === "1";
  const body = template ? templateCsv() : await exportProductsCsv();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${template ? "soundistilled-products-template.csv" : `soundistilled-products-${date}.csv`}"`,
      "Cache-Control": "no-store",
    },
  });
}
