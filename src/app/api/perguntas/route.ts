import { NextResponse, type NextRequest } from "next/server";
import { db, schema } from "@/db";
import { errorText, raiseAlert } from "@/lib/alerts";
import { isValidCode } from "@/lib/codes";
import { mailAdmin } from "@/lib/mail";
import { whatsappLink } from "@/lib/phone";
import { allow } from "@/lib/ratelimit";
import { findByCode, recordMark, webinarBySlug } from "@/lib/registration";
import { appUrl } from "@/lib/settings";
import { isValidSlug } from "@/lib/slug";

function mmss(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const slug = String(body.slug ?? "");
  const code = String(body.code ?? "");
  const text = String(body.text ?? "").trim().slice(0, 1000);
  const second = Math.max(0, Math.min(24 * 3600, Math.floor(Number(body.second) || 0)));
  const mode = body.mode === "replay" ? "replay" : "aula";
  if (!isValidSlug(slug) || !isValidCode(code) || !text) return NextResponse.json({ ok: false }, { status: 400 });
  if (!allow(`pergunta:${code}`, 10, 24 * 3600_000)) return NextResponse.json({ ok: false }, { status: 429 });

  const w = await webinarBySlug(slug);
  const row = w ? await findByCode(w.id, code) : null;
  if (!w || !row) return NextResponse.json({ ok: false }, { status: 404 });

  const [q] = await db
    .insert(schema.questions)
    .values({ registrationId: row.r.id, webinarId: w.id, text, videoSecond: second, mode })
    .returning();
  await recordMark(w, row.r, row.l.email, "perguntou");

  // aviso por e-mail ao admin; falha de e-mail não pode perder a pergunta
  try {
    await mailAdmin(
      `[Pergunta] ${w.title}: ${row.l.name || row.l.email}`,
      [
        `${row.l.name || "(sem nome)"} perguntou aos ${mmss(second)} (${mode}):`,
        "",
        text,
        "",
        `E-mail: ${row.l.email}`,
        row.l.phone ? `WhatsApp: ${whatsappLink(row.l.phone)}` : "",
        "",
        `Todas as perguntas: ${await appUrl()}/admin/perguntas`,
      ].join("\n"),
    );
  } catch (err) {
    await raiseAlert("pergunta:email", "Não consegui enviar o e-mail de uma pergunta", `Pergunta #${q.id}\n${errorText(err)}`);
  }
  return NextResponse.json({ ok: true });
}
