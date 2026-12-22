import { NextResponse, type NextRequest } from "next/server";
import { findActiveByEmail, isEmail, normalizeEmail, webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

/**
 * Link reserva: /{slug}/entrar?e=*|EMAIL|* (tag de e-mail da Leadlovers) ou formulário de e-mail.
 * Leva para a URL limpa com o código. E-mail sem inscrição vai para a página de inscrição com aviso.
 */
async function handle(req: NextRequest, slug: string, rawEmail: string | null) {
  const base = new URL(req.url);
  const go = (path: string) => NextResponse.redirect(new URL(path, base), 303);
  if (!isValidSlug(slug)) return go("/");
  const w = await webinarBySlug(slug);
  if (!w || w.status === "rascunho") return go("/");
  const email = normalizeEmail(rawEmail ?? "");
  if (!isEmail(email)) return go(`/${slug}/acesso`);
  const row = await findActiveByEmail(w.id, email);
  if (!row) return go(`/${slug}?aviso=email`);
  return go(`/${slug}?id=${row.r.code}`);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return handle(req, slug, req.nextUrl.searchParams.get("e"));
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const form = await req.formData();
  return handle(req, slug, String(form.get("e") ?? ""));
}
