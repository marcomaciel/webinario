import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { leadRows, toCsv } from "@/lib/reports";

export async function GET(req: NextRequest) {
  const s = await getSession();
  if (!s.adminId) return NextResponse.redirect(new URL("/admin/login", req.url));
  const p = req.nextUrl.searchParams;
  const webinarId = Number(p.get("webinar")) || undefined;
  const rows = await leadRows({ webinarId, from: p.get("de") ?? "", to: p.get("ate") ?? "", mark: p.get("marco") ?? "" });
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
