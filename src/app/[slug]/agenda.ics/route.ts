import { NextResponse, type NextRequest } from "next/server";
import { icsFile } from "@/lib/calendar";
import { isValidCode } from "@/lib/codes";
import { findByCode, webinarBySlug } from "@/lib/registration";
import { appUrl } from "@/lib/settings";
import { isValidSlug } from "@/lib/slug";

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const code = req.nextUrl.searchParams.get("id");
  if (!isValidSlug(slug) || !isValidCode(code)) return new NextResponse(null, { status: 404 });
  const w = await webinarBySlug(slug);
  const row = w ? await findByCode(w.id, code) : null;
  if (!w || !row?.r.reminderAt) return new NextResponse(null, { status: 404 });
  const link = `${await appUrl()}/${w.slug}?id=${row.r.code}`;
  return new NextResponse(icsFile(w, row.r.reminderAt, link, `${row.r.code}-${w.slug}`), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${w.slug}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
