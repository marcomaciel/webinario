import { NextResponse, type NextRequest } from "next/server";
import { raiseAlert } from "@/lib/alerts";
import { isValidCode } from "@/lib/codes";
import { findByCode, recordMark, touch, webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

const FIXED_KINDS = new Set(["abriu", "play", "oferta", "replay-abriu", "ping"]);

/** Recebe marcos do tracker. Sempre responde 204 para não dar pistas a quem testa códigos. */
export async function POST(req: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  let body: { slug?: unknown; code?: unknown; kind?: unknown; p?: unknown; mode?: unknown };
  try {
    body = JSON.parse(await req.text());
  } catch {
    return done;
  }
  const slug = String(body.slug ?? "");
  const code = String(body.code ?? "");
  const kind = String(body.kind ?? "");
  const p = Math.max(0, Math.min(100, Math.floor(Number(body.p) || 0)));
  if (!isValidSlug(slug) || !isValidCode(code)) return done;

  const w = await webinarBySlug(slug);
  if (!w || w.status === "rascunho") return done;
  if (kind === "player-erro") {
    await raiseAlert(
      `player:${w.slug}`,
      `O player do VTurb não carregou na página "${w.slug}"`,
      `Visitante ficou 30s sem vídeo (modo ${String(body.mode)}). Confira se o domínio está liberado no VTurb e se o player existe.\nUser-Agent: ${req.headers.get("user-agent") ?? ""}`,
    );
    return done;
  }
  const pctMatch = /^pct-(\d{1,3})$/.exec(kind);
  const validKind = FIXED_KINDS.has(kind) || (pctMatch && w.percentMarks.includes(Number(pctMatch[1])));
  if (!validKind) return done;

  const row = await findByCode(w.id, code);
  if (!row) return done;

  // percentual só conta na aula; replay não altera o % assistido
  const isLessonEvent = body.mode === "aula" && kind !== "replay-abriu";
  await touch(row.r, isLessonEvent ? p : undefined);
  if (kind !== "ping") await recordMark(w, row.r, row.l.email, kind);
  return done;
}
