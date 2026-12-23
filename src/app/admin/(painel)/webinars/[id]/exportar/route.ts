import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import { exportWebinar } from "@/lib/webinar-io";

/** Baixa o webinário em JSON. ?inscritos=1 inclui inscritos e histórico (dados pessoais). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const withRegs = req.nextUrl.searchParams.get("inscritos") === "1";
  const data = Number.isInteger(id) ? await exportWebinar(id, withRegs) : null;
  if (!data) return new NextResponse("Webinário não encontrado", { status: 404 });
  const day = new Date().toISOString().slice(0, 10);
  const name = `webinario-${String(data.webinar.slug)}-${day}${withRegs ? "-com-inscritos" : ""}.json`;
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
