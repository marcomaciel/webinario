import { NextResponse, type NextRequest } from "next/server";
import { isValidCode } from "@/lib/codes";
import { findByCode, recordMark, webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

/**
 * Botão "tirar dúvida no WhatsApp" da oferta: registra o clique ({slug}-chamou-whatsapp)
 * e abre a conversa com o número de atendimento do webinário, com a mensagem inicial preenchida.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const home = new URL(`/${isValidSlug(slug) ? slug : ""}`, req.url);
  if (!isValidSlug(slug)) return NextResponse.redirect(home, 303);
  const w = await webinarBySlug(slug);
  if (!w || !w.supportWhatsapp) return NextResponse.redirect(home, 303);

  const code = req.nextUrl.searchParams.get("id");
  const row = isValidCode(code) ? await findByCode(w.id, code) : null;
  if (row) await recordMark(w, row.r, row.l.email, "chamou-whatsapp");

  const text = w.supportMessage || `Olá! Estou na aula "${w.title}" e tenho uma dúvida.`;
  return NextResponse.redirect(`https://wa.me/${w.supportWhatsapp}?text=${encodeURIComponent(text)}`, 303);
}
