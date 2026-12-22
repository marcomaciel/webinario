import { NextResponse, type NextRequest } from "next/server";
import { isValidCode } from "@/lib/codes";
import { checkoutLink, offerExpired } from "@/lib/offer";
import { findByCode, recordMark, webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

/**
 * Botão de compra: registra o clique da pessoa ({slug}-clicou) e leva ao checkout
 * com nome, e-mail e telefone preenchidos e o código da inscrição no sck.
 * O prazo é conferido aqui no servidor: vencido, vai para o link do preço normal.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const code = req.nextUrl.searchParams.get("id");
  const home = new URL(`/${isValidSlug(slug) ? slug : ""}`, req.url);
  if (!isValidSlug(slug)) return NextResponse.redirect(home, 303);
  const w = await webinarBySlug(slug);
  if (!w || !w.checkoutUrl) return NextResponse.redirect(home, 303);
  const row = isValidCode(code) ? await findByCode(w.id, code) : null;
  if (!row) return NextResponse.redirect(w.checkoutUrl, 303);

  await recordMark(w, row.r, row.l.email, "clicou");
  const base = offerExpired(w, row.r) ? w.normalPriceUrl : w.checkoutUrl;
  return NextResponse.redirect(checkoutLink(base, row.l, row.r.code), 303);
}
