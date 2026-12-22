import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { raiseAlert } from "@/lib/alerts";
import { normalizePhone } from "@/lib/phone";
import { isEmail, pickUtm, register, webinarBySlug } from "@/lib/registration";
import { appUrl } from "@/lib/settings";
import { isValidSlug } from "@/lib/slug";

/**
 * HttpPost da Leadlovers (ação na automação de inscrição):
 *   POST /api/hooks/leadlovers/{LEADLOVERS_HOOK_SECRET}?webinar={slug}
 * Aceita JSON ou formulário. Campos aceitos: email, nome/name, telefone/phone/whatsapp.
 * O link pessoal é gravado no campo dinâmico pela fila (job ll.link), que depois aplica {slug}-link-pronto.
 */
function sameSecret(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

function pick(data: Record<string, unknown>, keys: string[]): string {
  const lower = Object.fromEntries(Object.entries(data).map(([k, v]) => [k.toLowerCase(), v]));
  for (const k of keys) {
    const v = lower[k];
    if (v !== undefined && v !== null && String(v).trim()) return String(v).trim();
  }
  return "";
}

async function readBody(req: NextRequest): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (!text) return {};
  try {
    const json = JSON.parse(text);
    if (json && typeof json === "object") {
      // alguns envios embrulham o lead em { Lead: {...} } ou { data: {...} }
      const inner = (json.Lead ?? json.lead ?? json.data) as Record<string, unknown> | undefined;
      return inner && typeof inner === "object" ? { ...json, ...inner } : json;
    }
  } catch {}
  return Object.fromEntries(new URLSearchParams(text));
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ secret: string }> }) {
  const { secret } = await params;
  const expected = process.env.LEADLOVERS_HOOK_SECRET ?? "";
  if (!expected || !sameSecret(secret, expected)) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }

  const slug = req.nextUrl.searchParams.get("webinar") ?? "";
  const data = { ...Object.fromEntries(req.nextUrl.searchParams), ...(await readBody(req)) };
  // "+" enviado sem codificar chega como espaço (ex.: fulano+teste@gmail.com); e-mail não tem espaço, então volta a ser "+"
  const email = pick(data, ["email", "e-mail", "mail"]).replace(/ /g, "+").toLowerCase();
  const reject = async (reason: string) => {
    await raiseAlert(
      `httppost-rejeitado:${slug || "sem-slug"}`,
      `HttpPost da Leadlovers rejeitado: ${reason}`,
      `webinar=${slug}\ncampos recebidos: ${Object.keys(data).join(", ")}`,
    );
    return NextResponse.json({ ok: false, error: reason }, { status: 422 });
  };

  if (!isValidSlug(slug)) return reject("parâmetro ?webinar= ausente ou inválido");
  const w = await webinarBySlug(slug);
  if (!w) return reject(`webinário "${slug}" não existe`);
  if (w.status !== "ativo") return reject(`webinário "${slug}" não está ativo`);
  if (!isEmail(email)) return reject("e-mail ausente ou inválido");

  const rawPhone = pick(data, ["telefone", "phone", "whatsapp", "celular", "fone"]);
  const { registration, created } = await register(w, {
    email,
    name: pick(data, ["nome", "name", "nome_completo", "fullname"]),
    phone: normalizePhone(rawPhone) ?? rawPhone,
    source: "leadlovers",
    utm: pickUtm((k) => pick(data, [k])),
  });
  return NextResponse.json({
    ok: true,
    created,
    link: `${await appUrl()}/${w.slug}?id=${registration.code}`,
  });
}
