/**
 * Exportar e importar um webinário em JSON (backup ou troca de servidor).
 * Nunca leva token, segredo nem configuração do servidor: só o cadastro e, se pedido, os inscritos com o histórico.
 * Importar não dispara mensagem, tag nem lembrete.
 */
import { eq, inArray, like } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Webinar } from "@/db/schema";
import { isValidCode, newCode } from "./codes";
import { parseWebinar, valuesFromWebinar, type WebinarData } from "./webinar-form";

export const EXPORT_FORMAT = "webinario-export";
export const EXPORT_VERSION = 1;

type Iso = string | null;
export type ExportedRegistration = {
  lead: { email: string; name: string; phone: string; createdAt: Iso };
  code: string;
  active: boolean;
  registeredAt: Iso;
  firstOpenAt: Iso;
  lastSeenAt: Iso;
  maxPercent: number;
  notOpenedTagged: boolean;
  source: string;
  consentAt: Iso;
  consentText: string | null;
  reminderAt: Iso;
  reminderSentAt: Iso;
  timeZone: string;
  waWelcomeAt: Iso;
  waReminderAt: Iso;
  offerReachedAt: Iso;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  utmTerm: string;
  events: { kind: string; occurredAt: Iso }[];
  questions: { text: string; videoSecond: number; mode: string; answeredAt: Iso; createdAt: Iso }[];
};
export type WebinarExport = {
  format: typeof EXPORT_FORMAT;
  version: number;
  exportedAt: string;
  includesRegistrations: boolean;
  webinar: Record<string, unknown>;
  registrations?: ExportedRegistration[];
};

const iso = (d: Date | null | undefined): Iso => (d ? d.toISOString() : null);
const date = (v: unknown): Date | null => {
  if (v === null || v === undefined || v === "") return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
};

export async function exportWebinar(id: number, includeRegistrations: boolean): Promise<WebinarExport | null> {
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.id, id));
  if (!w) return null;
  const { id: _id, createdAt: _c, updatedAt: _u, ...cadastro } = w;
  const webinar = { ...cadastro, accessUntil: iso(w.accessUntil) };
  const out: WebinarExport = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    includesRegistrations: includeRegistrations,
    webinar,
  };
  if (!includeRegistrations) return out;

  const rows = await db
    .select({ r: schema.registrations, l: schema.leads })
    .from(schema.registrations)
    .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
    .where(eq(schema.registrations.webinarId, id))
    .orderBy(schema.registrations.id);
  const ids = rows.map((x) => x.r.id);
  const evs = ids.length ? await db.select().from(schema.events).where(inArray(schema.events.registrationId, ids)) : [];
  const qs = ids.length ? await db.select().from(schema.questions).where(inArray(schema.questions.registrationId, ids)) : [];
  out.registrations = rows.map(({ r, l }) => ({
    lead: { email: l.email, name: l.name, phone: l.phone, createdAt: iso(l.createdAt) },
    code: r.code,
    active: r.active,
    registeredAt: iso(r.registeredAt),
    firstOpenAt: iso(r.firstOpenAt),
    lastSeenAt: iso(r.lastSeenAt),
    maxPercent: r.maxPercent,
    notOpenedTagged: r.notOpenedTagged,
    source: r.source,
    consentAt: iso(r.consentAt),
    consentText: r.consentText,
    reminderAt: iso(r.reminderAt),
    reminderSentAt: iso(r.reminderSentAt),
    timeZone: r.timeZone,
    waWelcomeAt: iso(r.waWelcomeAt),
    waReminderAt: iso(r.waReminderAt),
    offerReachedAt: iso(r.offerReachedAt),
    utmSource: r.utmSource,
    utmMedium: r.utmMedium,
    utmCampaign: r.utmCampaign,
    utmContent: r.utmContent,
    utmTerm: r.utmTerm,
    events: evs.filter((e) => e.registrationId === r.id).map((e) => ({ kind: e.kind, occurredAt: iso(e.occurredAt) })),
    questions: qs
      .filter((q) => q.registrationId === r.id)
      .map((q) => ({ text: q.text, videoSecond: q.videoSecond, mode: q.mode, answeredAt: iso(q.answeredAt), createdAt: iso(q.createdAt) })),
  }));
  return out;
}

export type ImportMode = "novo" | "copia" | "substituir";

export type ImportPlan = {
  ok: boolean;
  errors: string[];
  title: string;
  slug: string;
  exportedAt: string;
  existing: { id: number; title: string; registrations: number } | null;
  copySlug: string;
  registrations: number;
  leads: number;
  existingLeads: number; // e-mails que já existem neste servidor (dados deles não são alterados)
  codeConflicts: number; // códigos de link já usados neste servidor (ganham código novo)
  pendingReminders: number; // lembretes ainda não enviados que ficarão sem envio
  images: string[];
};

type Parsed = { data: WebinarData; regs: ExportedRegistration[]; file: WebinarExport };

function parseFile(text: string): { parsed?: Parsed; errors: string[] } {
  let file: WebinarExport;
  try {
    file = JSON.parse(text);
  } catch {
    return { errors: ["O arquivo não é um JSON válido."] };
  }
  if (!file || file.format !== EXPORT_FORMAT) return { errors: ["Este arquivo não é uma exportação de webinário."] };
  if (typeof file.version !== "number" || file.version > EXPORT_VERSION) {
    return { errors: [`Versão do arquivo (${file.version}) mais nova que a deste sistema (${EXPORT_VERSION}). Atualize o sistema antes de importar.`] };
  }
  if (!file.webinar || typeof file.webinar !== "object") return { errors: ["O arquivo não tem o cadastro do webinário."] };
  // valida o cadastro pelo mesmo caminho do formulário do painel
  const w = { ...file.webinar, accessUntil: date(file.webinar.accessUntil) } as Partial<Webinar>;
  const { data, errors } = parseWebinar(valuesFromWebinar(w));
  const errs = Object.entries(errors).map(([k, v]) => `Cadastro, campo ${k}: ${v}`);
  const regs = Array.isArray(file.registrations) ? file.registrations : [];
  regs.forEach((r, i) => {
    const email = String(r?.lead?.email ?? "").trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.push(`Inscrição ${i + 1}: e-mail inválido.`);
    if (!date(r?.registeredAt)) errs.push(`Inscrição ${i + 1}: data de inscrição inválida.`);
  });
  if (errs.length || !data) return { errors: errs.slice(0, 30) };
  return { parsed: { data, regs, file }, errors: [] };
}

async function freeCopySlug(slug: string) {
  const taken = new Set(
    (await db.select({ slug: schema.webinars.slug }).from(schema.webinars).where(like(schema.webinars.slug, `${slug}-copia%`))).map((r) => r.slug),
  );
  let s = `${slug}-copia`;
  for (let i = 2; taken.has(s); i++) s = `${slug}-copia-${i}`;
  return s;
}

/** Resumo do que a importação vai fazer, sem gravar nada. */
export async function planImport(text: string): Promise<ImportPlan> {
  const { parsed, errors } = parseFile(text);
  const empty: ImportPlan = {
    ok: false, errors, title: "", slug: "", exportedAt: "", existing: null, copySlug: "",
    registrations: 0, leads: 0, existingLeads: 0, codeConflicts: 0, pendingReminders: 0, images: [],
  };
  if (!parsed) return empty;
  const { data, regs, file } = parsed;
  const [ex] = await db.select().from(schema.webinars).where(eq(schema.webinars.slug, data.slug));
  const exCount = ex ? (await db.select({ id: schema.registrations.id }).from(schema.registrations).where(eq(schema.registrations.webinarId, ex.id))).length : 0;
  const emails = [...new Set(regs.map((r) => r.lead.email.trim().toLowerCase()))];
  const existingLeads = emails.length ? (await db.select({ id: schema.leads.id }).from(schema.leads).where(inArray(schema.leads.email, emails))).length : 0;
  const codes = regs.map((r) => r.code).filter((c) => isValidCode(c));
  const usedCodes = codes.length
    ? await db.select({ code: schema.registrations.code, webinarId: schema.registrations.webinarId }).from(schema.registrations).where(inArray(schema.registrations.code, codes))
    : [];
  const now = Date.now();
  const images = [data.coverUrl, data.logoUrl, data.presenterPhotoUrl, ...data.testimonials.map((t) => t.photoUrl)].filter(Boolean);
  return {
    ok: true,
    errors: [],
    title: data.title,
    slug: data.slug,
    exportedAt: file.exportedAt,
    existing: ex ? { id: ex.id, title: ex.title, registrations: exCount } : null,
    copySlug: await freeCopySlug(data.slug),
    registrations: regs.length,
    leads: emails.length,
    existingLeads,
    // ao substituir, os códigos do próprio webinário apagado ficam livres
    codeConflicts: usedCodes.filter((u) => !ex || u.webinarId !== ex.id).length + (regs.length - codes.length),
    pendingReminders: regs.filter((r) => r.active && !r.reminderSentAt && date(r.reminderAt) && date(r.reminderAt)!.getTime() > now).length,
    images,
  };
}

/**
 * Grava a importação numa transação só. "novo": slug livre; "copia": slug -copia, rascunho, códigos novos;
 * "substituir": apaga o webinário com o mesmo slug (e os inscritos dele) e grava o do arquivo.
 */
export async function runImport(text: string, mode: ImportMode): Promise<{ id?: number; error?: string }> {
  const { parsed, errors } = parseFile(text);
  if (!parsed) return { error: errors.join(" ") };
  const { data, regs } = parsed;
  const [ex] = await db.select({ id: schema.webinars.id }).from(schema.webinars).where(eq(schema.webinars.slug, data.slug));
  if (mode === "novo" && ex) return { error: "Já existe um webinário com este endereço. Escolha criar uma cópia ou substituir." };
  if (mode === "substituir" && !ex) mode = "novo";
  const copySlug = mode === "copia" ? await freeCopySlug(data.slug) : "";

  const id = await db.transaction(async (tx) => {
    if (mode === "substituir" && ex) await tx.delete(schema.webinars).where(eq(schema.webinars.id, ex.id)); // apaga inscritos em cascata
    const values =
      mode === "copia" ? { ...data, slug: copySlug, title: `${data.title} (cópia)`, status: "rascunho" as const } : data;
    const [w] = await tx.insert(schema.webinars).values(values).returning({ id: schema.webinars.id });

    const now = new Date();
    for (const r of regs) {
      const email = r.lead.email.trim().toLowerCase();
      // lead que já existe aqui fica como está (pode ter dados mais novos de outros webinários)
      await tx
        .insert(schema.leads)
        .values({ email, name: String(r.lead.name ?? "").slice(0, 200), phone: String(r.lead.phone ?? "").replace(/\D/g, "").slice(0, 20), createdAt: date(r.lead.createdAt) ?? now })
        .onConflictDoNothing({ target: schema.leads.email });
      const [lead] = await tx.select({ id: schema.leads.id }).from(schema.leads).where(eq(schema.leads.email, email));

      // código do link pessoal: mantém (links já enviados continuam valendo), salvo na cópia ou se já estiver em uso aqui
      let code = mode !== "copia" && isValidCode(r.code) ? r.code : newCode();
      for (let i = 0; ; i++) {
        const [used] = await tx.select({ id: schema.registrations.id }).from(schema.registrations).where(eq(schema.registrations.code, code));
        if (!used) break;
        if (i > 5) throw new Error("Não consegui gerar códigos de link livres.");
        code = newCode();
      }
      const [reg] = await tx
        .insert(schema.registrations)
        .values({
          leadId: lead.id,
          webinarId: w.id,
          code,
          active: !!r.active,
          registeredAt: date(r.registeredAt) ?? now,
          firstOpenAt: date(r.firstOpenAt),
          lastSeenAt: date(r.lastSeenAt),
          maxPercent: Math.max(0, Math.min(100, Number(r.maxPercent) || 0)),
          // importar não dispara nada: lembrete e "não abriu" ficam marcados como tratados
          notOpenedTagged: true,
          source: String(r.source ?? "leadlovers"),
          consentAt: date(r.consentAt),
          consentText: r.consentText ?? null,
          reminderAt: date(r.reminderAt),
          reminderSentAt: date(r.reminderSentAt) ?? (date(r.reminderAt) ? now : null),
          timeZone: String(r.timeZone ?? ""),
          waWelcomeAt: date(r.waWelcomeAt),
          waReminderAt: date(r.waReminderAt),
          offerReachedAt: date(r.offerReachedAt),
          utmSource: String(r.utmSource ?? ""),
          utmMedium: String(r.utmMedium ?? ""),
          utmCampaign: String(r.utmCampaign ?? ""),
          utmContent: String(r.utmContent ?? ""),
          utmTerm: String(r.utmTerm ?? ""),
        })
        .returning({ id: schema.registrations.id });
      const evs = (r.events ?? []).filter((e) => e?.kind).map((e) => ({ registrationId: reg.id, kind: String(e.kind), occurredAt: date(e.occurredAt) ?? now }));
      if (evs.length) await tx.insert(schema.events).values(evs).onConflictDoNothing();
      const qs = (r.questions ?? []).filter((q) => q?.text).map((q) => ({
        registrationId: reg.id,
        webinarId: w.id,
        text: String(q.text),
        videoSecond: Number(q.videoSecond) || 0,
        mode: String(q.mode ?? "aula"),
        answeredAt: date(q.answeredAt),
        createdAt: date(q.createdAt) ?? now,
      }));
      if (qs.length) await tx.insert(schema.questions).values(qs);
    }
    return w.id;
  });
  return { id };
}
