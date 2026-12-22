import { NextResponse, type NextRequest } from "next/server";
import { getIsAdmin } from "@/lib/auth/session";
import { salesReportCsv } from "@/lib/commerce/sales-report";
import { getSalesReport } from "@/lib/data/admin";
import { parseReportRange } from "@/lib/validation/admin-filters";

export const dynamic = "force-dynamic";

/** CSV of the sales report for ?from=YYYY-MM-DD&to=YYYY-MM-DD (admins only). */
export async function GET(request: NextRequest) {
  if (!(await getIsAdmin())) return new NextResponse("Forbidden", { status: 403 });
  const { from, to } = parseReportRange(Object.fromEntries(request.nextUrl.searchParams));
  const res = await getSalesReport(from, to);
  if ("error" in res) return new NextResponse(res.error, { status: 400, headers: { "Cache-Control": "no-store" } });
  // BOM so Excel opens the file as UTF-8 (product names may contain Urdu or symbols)
  return new NextResponse(`\uFEFF${salesReportCsv(res.report)}\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="scootykit-sales-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
