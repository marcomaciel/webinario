import type { AccessMode, Webinar, WebinarStatus } from "@/db/schema";
import { isValidSlug, slugify } from "./slug";
import { parseVturbEmbed, playerScriptUrl } from "./vturb";

/** Valores do formulário como texto (o que vai nos inputs). */
export type WebinarFormValues = Record<string, string>;

export type WebinarData = Omit<Webinar, "id" | "createdAt" | "updatedAt">;

const BOOL_FIELDS = ["revealSalesAtOffer", "replayShowOffer"] as const;

export function embedFor(account: string, player: string): string {
  if (!account || !player) return "";
  return `<vturb-smartplayer id="vid-${player}" style="display: block; margin: 0 auto; width: 100%;"></vturb-smartplayer> <script type="text/javascript"> var s=document.createElement("script"); s.src="${playerScriptUrl({ account, player })}", s.async=!0,document.head.appendChild(s); </script>`;
}

/** mm:ss ou hh:mm:ss ou segundos */
export function parseClock(v: string): number | null {
  const s = v.trim();
  if (!s) return 0;
  if (/^\d+$/.test(s)) return Number(s);
  const parts = s.split(":").map((p) => p.trim());
  if (parts.some((p) => !/^\d+$/.test(p)) || parts.length > 3) return null;
  return parts.reduce((acc, p) => acc * 60 + Number(p), 0);
}

export function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// Datas do painel são no horário de Brasília (sem horário de verão desde 2019).
const BRT = "-03:00";
export function toLocalInput(d: Date | null): string {
  if (!d) return "";
  const t = new Date(d.getTime() - 3 * 3600_000);
  return t.toISOString().slice(0, 16);
}
function fromLocalInput(v: string): Date | null {
  if (!v) return null;
  const d = new Date(`${v}:00${BRT}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function valuesFromWebinar(w?: Partial<Webinar>): WebinarFormValues {
  const x = w ?? {};
  return {
    title: x.title ?? "",
    slug: x.slug ?? "",
    status: x.status ?? "rascunho",
    description: x.description ?? "",
    coverUrl: x.coverUrl ?? "",
    lessonEmbed: embedFor(x.lessonVturbAccount ?? "", x.lessonVturbPlayer ?? ""),
    lessonDuration: x.lessonDurationSeconds ? clock(x.lessonDurationSeconds) : "",
    offerAt: x.offerSecond ? clock(x.offerSecond) : "",
    percentMarks: (x.percentMarks ?? [25, 50, 75, 100]).join(", "),
    lessonSalesHtml: x.lessonSalesHtml ?? "",
    revealSalesAtOffer: x.revealSalesAtOffer === false ? "" : "on",
    replayEmbed: embedFor(x.replayVturbAccount ?? "", x.replayVturbPlayer ?? ""),
    replaySalesHtml: x.replaySalesHtml ?? "",
    replayShowOffer: x.replayShowOffer === false ? "" : "on",
    replayHours: String(x.replayHours ?? 0),
    productName: x.productName ?? "",
    offerText: x.offerText ?? "",
    checkoutUrl: x.checkoutUrl ?? "",
    hotmartProductCode: x.hotmartProductCode ?? "",
    buttonLabel: x.buttonLabel ?? "Quero garantir minha vaga",
    accessMode: x.accessMode ?? "sem_prazo",
    accessHours: String(x.accessHours ?? 48),
    accessUntil: toLocalInput(x.accessUntil ?? null),
    notOpenedHours: String(x.notOpenedHours ?? 24),
    expiredRedirectUrl: x.expiredRedirectUrl ?? "",
  };
}

export function valuesFromForm(fd: FormData): WebinarFormValues {
  const out: WebinarFormValues = {};
  for (const k of Object.keys(valuesFromWebinar())) out[k] = String(fd.get(k) ?? "");
  for (const k of BOOL_FIELDS) out[k] = fd.get(k) ? "on" : "";
  return out;
}

function isHttpsUrl(v: string) {
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Converte e valida. Rascunho aceita cadastro incompleto; "ativo" exige tudo que a página precisa.
 * Retorna erros por campo (mensagens em português).
 */
export function parseWebinar(v: WebinarFormValues): { data?: WebinarData; errors: Record<string, string> } {
  const e: Record<string, string> = {};
  const title = v.title.trim();
  const slug = (v.slug.trim() || slugify(title)).toLowerCase();
  const status = (["rascunho", "ativo", "encerrado"].includes(v.status) ? v.status : "rascunho") as WebinarStatus;
  const accessMode = (["sem_prazo", "horas", "data"].includes(v.accessMode) ? v.accessMode : "sem_prazo") as AccessMode;

  if (!title) e.title = "Informe o título.";
  if (!isValidSlug(slug)) e.slug = "Use só letras minúsculas, números e hífen (sem acento). Não pode ser admin/api.";

  const lesson = v.lessonEmbed.trim() ? parseVturbEmbed(v.lessonEmbed) : null;
  if (v.lessonEmbed.trim() && !lesson) e.lessonEmbed = "Não reconheci o embed do VTurb. Cole o código JavaScript (v4) do player.";
  const replay = v.replayEmbed.trim() ? parseVturbEmbed(v.replayEmbed) : null;
  if (v.replayEmbed.trim() && !replay) e.replayEmbed = "Não reconheci o embed do VTurb do replay.";

  const duration = parseClock(v.lessonDuration);
  if (duration === null) e.lessonDuration = "Use mm:ss (ex.: 42:30).";
  const offer = parseClock(v.offerAt);
  if (offer === null) e.offerAt = "Use mm:ss (ex.: 35:10).";

  const marks = v.percentMarks
    .split(/[,;\s]+/)
    .filter(Boolean)
    .map(Number);
  if (marks.some((n) => !Number.isInteger(n) || n < 1 || n > 100)) e.percentMarks = "Números de 1 a 100 separados por vírgula.";
  const percentMarks = [...new Set(marks)].sort((a, b) => a - b);

  const int = (k: string, min = 0) => {
    const n = Number(v[k]);
    if (!Number.isInteger(n) || n < min) {
      e[k] = `Número inteiro ≥ ${min}.`;
      return min;
    }
    return n;
  };
  const replayHours = int("replayHours");
  const accessHours = int("accessHours", 1);
  const notOpenedHours = int("notOpenedHours", 1);
  const accessUntil = fromLocalInput(v.accessUntil);
  if (accessMode === "data" && !accessUntil) e.accessUntil = "Informe a data limite.";

  const checkoutUrl = v.checkoutUrl.trim();
  if (checkoutUrl && !isHttpsUrl(checkoutUrl)) e.checkoutUrl = "Link de checkout precisa começar com https://";
  const expiredRedirectUrl = v.expiredRedirectUrl.trim();
  if (expiredRedirectUrl && !isHttpsUrl(expiredRedirectUrl)) e.expiredRedirectUrl = "Precisa começar com https://";
  const coverUrl = v.coverUrl.trim();
  if (coverUrl && !isHttpsUrl(coverUrl)) e.coverUrl = "Precisa começar com https://";

  if (status === "ativo") {
    if (!lesson) e.lessonEmbed ??= "Para ativar, cole o embed do vídeo da aula.";
    if (!duration) e.lessonDuration ??= "Para ativar, informe a duração do vídeo.";
    if (!checkoutUrl) e.checkoutUrl ??= "Para ativar, informe o link de checkout.";
    if (duration && offer && offer > duration) e.offerAt ??= "O minuto da oferta passa da duração do vídeo.";
    if (v.replayShowOffer && !checkoutUrl) e.checkoutUrl ??= "O replay mostra o botão: informe o checkout.";
  }

  if (Object.keys(e).length) return { errors: e };
  return {
    errors: e,
    data: {
      slug,
      title,
      status,
      description: v.description.trim(),
      coverUrl,
      lessonVturbAccount: lesson?.account ?? "",
      lessonVturbPlayer: lesson?.player ?? "",
      lessonDurationSeconds: duration ?? 0,
      offerSecond: offer ?? 0,
      percentMarks,
      lessonSalesHtml: v.lessonSalesHtml,
      revealSalesAtOffer: !!v.revealSalesAtOffer,
      replayVturbAccount: replay?.account ?? "",
      replayVturbPlayer: replay?.player ?? "",
      replaySalesHtml: v.replaySalesHtml,
      replayShowOffer: !!v.replayShowOffer,
      replayHours,
      productName: v.productName.trim(),
      offerText: v.offerText.trim(),
      checkoutUrl,
      hotmartProductCode: v.hotmartProductCode.trim(),
      buttonLabel: v.buttonLabel.trim() || "Quero garantir minha vaga",
      accessMode,
      accessHours,
      accessUntil,
      notOpenedHours,
      expiredRedirectUrl,
    },
  };
}
