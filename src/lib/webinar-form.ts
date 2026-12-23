import type { AccessMode, Webinar, WebinarStatus } from "@/db/schema";
import { isValidSlug, slugify } from "./slug";
import { parseVturbEmbed, playerScriptUrl } from "./vturb";
import { parseTime } from "./slots";
import { parseTemplateConfig } from "./whatsapp";

/** Valores do formulário como texto (o que vai nos inputs). */
export type WebinarFormValues = Record<string, string>;

export type WebinarData = Omit<Webinar, "id" | "createdAt" | "updatedAt">;

const BOOL_FIELDS = ["revealSalesAtOffer", "replayShowOffer", "remindersEnabled", "waitingRoom"] as const;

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
    offerDeadlineHours: String(x.offerDeadlineHours ?? 0),
    normalPriceUrl: x.normalPriceUrl ?? "",
    regSubtitle: x.regSubtitle ?? "",
    regEmbed: embedFor(x.regVturbAccount ?? "", x.regVturbPlayer ?? ""),
    learnItems: (x.learnItems ?? []).join("\n"),
    regButtonLabel: x.regButtonLabel ?? "Quero assistir agora",
    consentText: x.consentText ?? "Sim, quero ser avisado(a) no WhatsApp para não correr o risco de perder esta aula.",
    remindersEnabled: x.remindersEnabled === false ? "" : "on",
    waitingRoom: x.waitingRoom === false ? "" : "on",
    waSender: x.waSender ?? "",
    waWelcome: x.waWelcome ? JSON.stringify(x.waWelcome) : "",
    waReminder: x.waReminder ? JSON.stringify(x.waReminder) : "",
    consentMode: x.consentMode ?? "caixa",
    noticeText: x.noticeText ?? "Ao se inscrever, você aceita receber da Universidade Reiki o link e os avisos desta aula por WhatsApp e e-mail.",
    supportWhatsapp: x.supportWhatsapp ?? "",
    supportButtonLabel: x.supportButtonLabel ?? "Tirar dúvida no WhatsApp",
    supportMessage: x.supportMessage ?? "",
    reminderTimes: (x.reminderTimes ?? ["20:00"])[0] ?? "20:00",
    reminderOptions: String(x.reminderOptions ?? 2),
    presenterName: x.presenterName ?? "",
    presenterBio: x.presenterBio ?? "",
    presenterPhotoUrl: x.presenterPhotoUrl ?? "",
    offerBullets: (x.offerBullets ?? []).join("\n"),
    bonuses: (x.bonuses ?? []).map((b) => joinParts([b.title, b.text])).join("\n"),
    guaranteeText: x.guaranteeText ?? "",
    testimonials: (x.testimonials ?? []).map((t) => joinParts([t.name, t.text, t.photoUrl])).join("\n"),
    faq: (x.faq ?? []).map((f) => joinParts([f.q, f.a])).join("\n"),
    logoUrl: x.logoUrl ?? "",
    colorPrimary: x.colorPrimary ?? "#6e2878",
    colorAccent: x.colorAccent ?? "#a848b0",
    colorBackground: x.colorBackground ?? "#ffffff",
    fontFamily: x.fontFamily ?? "marca",
    llMachineCode: x.llMachineCode ?? "",
    llSequenceCode: x.llSequenceCode ?? "",
    llLevelCode: x.llLevelCode ?? "",
  };
}

/** Fontes oferecidas no painel. "system" não carrega nada de fora. */
export const FONTS: Record<string, { label: string; css: string; google?: string; head?: string }> = {
  marca: {
    label: "Universidade Reiki (Mulish + Lato)",
    css: "'Lato', system-ui, sans-serif",
    head: "'Mulish', 'Lato', sans-serif",
    google: "Lato:wght@400;700;900&family=Mulish:wght@600;700;800",
  },
  system: { label: "Do sistema", css: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  montserrat: { label: "Montserrat", css: "'Montserrat', sans-serif", google: "Montserrat:wght@400;600;700" },
  poppins: { label: "Poppins", css: "'Poppins', sans-serif", google: "Poppins:wght@400;600;700" },
  nunito: { label: "Nunito", css: "'Nunito', sans-serif", google: "Nunito:wght@400;600;700" },
  lora: { label: "Lora (serifada)", css: "'Lora', serif", google: "Lora:wght@400;600;700" },
  playfair: { label: "Playfair Display (serifada)", css: "'Playfair Display', serif", google: "Playfair+Display:wght@400;600;700" },
};

function joinParts(parts: string[]): string {
  const p = [...parts];
  while (p.length && !p[p.length - 1]) p.pop();
  return p.join(" | ");
}

function lines(v: string): string[] {
  return v
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function splitLine(l: string): string[] {
  return l.split("|").map((p) => p.trim());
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

  // um horário por dia, repetido todos os dias
  const reminderTime = parseTime(v.reminderTimes ?? "");
  if (!reminderTime && (v.reminderTimes?.trim() || v.remindersEnabled)) e.reminderTimes = "Use um horário como 20:00 ou 19h30.";
  const reminderTimes = reminderTime ? [reminderTime] : [];
  const reminderOptions = Number(v.reminderOptions ?? 2);
  if (![1, 2, 3].includes(reminderOptions)) e.reminderOptions = "Escolha 1, 2 ou 3.";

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

  const offerDeadlineHours = int("offerDeadlineHours");
  const normalPriceUrl = v.normalPriceUrl.trim();
  if (normalPriceUrl && !isHttpsUrl(normalPriceUrl)) e.normalPriceUrl = "Precisa começar com https://";
  if (offerDeadlineHours > 0 && !normalPriceUrl) e.normalPriceUrl = "Com prazo na oferta, informe o link do preço normal.";

  const reg = v.regEmbed.trim() ? parseVturbEmbed(v.regEmbed) : null;
  if (v.regEmbed.trim() && !reg) e.regEmbed = "Não reconheci o embed do VTurb do vídeo de apresentação.";

  for (const k of ["logoUrl", "presenterPhotoUrl"]) {
    if (v[k].trim() && !isHttpsUrl(v[k].trim())) e[k] = "Precisa começar com https://";
  }
  for (const k of ["colorPrimary", "colorAccent", "colorBackground"]) {
    if (!/^#[0-9a-f]{6}$/i.test(v[k].trim())) e[k] = "Cor no formato #RRGGBB.";
  }
  const fontFamily = v.fontFamily in FONTS ? v.fontFamily : "marca";
  for (const k of ["llMachineCode", "llSequenceCode", "llLevelCode"]) {
    if (v[k].trim() && !/^\d+$/.test(v[k].trim())) e[k] = "Só números (o código aparece na Leadlovers).";
  }
  // WhatsApp de atendimento: com DDI, só dígitos (ex.: 5511999990000 ou 351912345678)
  const supportWhatsapp = (v.supportWhatsapp ?? "").replace(/\D/g, "");
  if (supportWhatsapp && (supportWhatsapp.length < 10 || supportWhatsapp.length > 15)) e.supportWhatsapp = "Número com DDI, ex.: 55 11 99999-0000.";
  // a Leadlovers exige os três juntos para criar o lead
  if (v.llMachineCode.trim() && !v.llSequenceCode.trim()) e.llSequenceCode = "Escolha a sequência da máquina.";
  if (v.llMachineCode.trim() && !v.llLevelCode.trim()) e.llLevelCode = "Escolha o nível.";

  const bonuses = lines(v.bonuses).map((l) => {
    const [title, ...rest] = splitLine(l);
    return { title, text: rest.join(" | ") };
  });
  const testimonials = lines(v.testimonials).map((l) => {
    const [name, text = "", photoUrl = ""] = splitLine(l);
    return { name, text, photoUrl };
  });
  if (testimonials.some((t) => !t.text)) e.testimonials = "Use uma linha por depoimento: Nome | texto | foto (opcional).";
  if (testimonials.some((t) => t.photoUrl && !isHttpsUrl(t.photoUrl))) e.testimonials = "A foto do depoimento precisa começar com https://";
  const faq = lines(v.faq).map((l) => {
    const [q, ...rest] = splitLine(l);
    return { q, a: rest.join(" | ") };
  });
  if (faq.some((f) => !f.a)) e.faq = "Use uma linha por pergunta: Pergunta | resposta.";

  if (status === "ativo") {
    if (!lesson) e.lessonEmbed ??= "Para ativar, cole o embed do vídeo da aula.";
    if (!duration) e.lessonDuration ??= "Para ativar, informe a duração do vídeo.";
    if (!checkoutUrl) e.checkoutUrl ??= "Para ativar, informe o link de checkout.";
    if (duration && offer && offer > duration) e.offerAt ??= "O minuto da oferta passa da duração do vídeo.";
    if (v.replayShowOffer && !checkoutUrl) e.checkoutUrl ??= "O replay mostra o botão: informe o checkout.";
  }

  const waSender = (v.waSender ?? "").replace(/\D/g, "");
  const waWelcome = parseTemplateConfig(v.waWelcome);
  const waReminder = parseTemplateConfig(v.waReminder);
  if (waWelcome.error) e.waWelcome = waWelcome.error;
  if (waReminder.error) e.waReminder = waReminder.error;
  if ((waWelcome.config || waReminder.config) && !waSender) e.waSender = "Escolha o número que envia.";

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
      offerDeadlineHours,
      normalPriceUrl,
      regSubtitle: v.regSubtitle.trim(),
      regVturbAccount: reg?.account ?? "",
      regVturbPlayer: reg?.player ?? "",
      learnItems: lines(v.learnItems),
      regButtonLabel: v.regButtonLabel.trim() || "Quero assistir agora",
      consentText: v.consentText.trim() || "Sim, quero ser avisado(a) no WhatsApp para não correr o risco de perder esta aula.",
      remindersEnabled: !!v.remindersEnabled,
      waitingRoom: !!v.waitingRoom,
      waSender,
      waWelcome: waWelcome.config,
      waReminder: waReminder.config,
      consentMode: v.consentMode === "aviso" ? "aviso" : "caixa",
      noticeText: (v.noticeText ?? "").trim() || "Ao se inscrever, você aceita receber da Universidade Reiki o link e os avisos desta aula por WhatsApp e e-mail.",
      supportWhatsapp,
      supportButtonLabel: (v.supportButtonLabel ?? "").trim() || "Tirar dúvida no WhatsApp",
      supportMessage: (v.supportMessage ?? "").trim(),
      reminderTimes: reminderTimes.length ? reminderTimes : ["20:00"],
      reminderOptions: [1, 2, 3].includes(reminderOptions) ? reminderOptions : 2,
      presenterName: v.presenterName.trim(),
      presenterBio: v.presenterBio.trim(),
      presenterPhotoUrl: v.presenterPhotoUrl.trim(),
      offerBullets: lines(v.offerBullets),
      bonuses,
      guaranteeText: v.guaranteeText.trim(),
      testimonials,
      faq,
      logoUrl: v.logoUrl.trim(),
      colorPrimary: v.colorPrimary.trim().toLowerCase(),
      colorAccent: v.colorAccent.trim().toLowerCase(),
      colorBackground: v.colorBackground.trim().toLowerCase(),
      fontFamily,
      llMachineCode: v.llMachineCode.trim(),
      llSequenceCode: v.llSequenceCode.trim(),
      llLevelCode: v.llLevelCode.trim(),
    },
  };
}
