import { and, asc, eq, inArray, isNull, lt, lte, sql as dsql } from "drizzle-orm";
import { db, schema, sql } from "@/db";
import type { Job } from "@/db/schema";
import * as ll from "./leadlovers";
import { raiseAlert, errorText } from "./alerts";
import { appUrl, getSetting, SETTING_KEYS } from "./settings";
import { allMarksFor, tagFor } from "./tags";
import { buildFields, messageVars, sendResult, type WaButtonFormat } from "./whatsapp";

export type JobPayloads = {
  /** Grava o link pessoal no campo dinâmico e aplica {slug}-link-pronto (dispara as boas-vindas). */
  "ll.link": { registrationId: number; removeOldTags?: boolean };
  /** Aplica uma tag ao lead. */
  "ll.tag": { email: string; tag: string };
  /** WhatsApp direto por template: boas-vindas (na inscrição) ou lembrete (antes do horário). */
  "wa.send": { registrationId: number; kind: "boas-vindas" | "lembrete" };
};

/** Erro que não adianta repetir (a Leadlovers recusou): o job falha na hora, sem novas tentativas. */
export class PermanentJobError extends Error {}
export type JobType = keyof JobPayloads;

const MAX_ATTEMPTS = 5;
const BACKOFF_MIN = [1, 5, 15, 60]; // minutos entre tentativas

export async function enqueue<T extends JobType>(type: T, payload: JobPayloads[T], runAt = new Date()) {
  await db.insert(schema.jobs).values({ type, payload: payload as Record<string, unknown>, runAt });
}

/** Reenvio manual pelo painel. */
export async function retryJob(id: number) {
  await db
    .update(schema.jobs)
    .set({ status: "pendente", attempts: 0, runAt: new Date(), lastError: null, updatedAt: new Date() })
    .where(eq(schema.jobs.id, id));
}

async function runJob(job: Job): Promise<void> {
  switch (job.type as JobType) {
    case "ll.link": {
      const p = job.payload as JobPayloads["ll.link"];
      const [row] = await db
        .select({ r: schema.registrations, l: schema.leads, w: schema.webinars })
        .from(schema.registrations)
        .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
        .innerJoin(schema.webinars, eq(schema.webinars.id, schema.registrations.webinarId))
        .where(eq(schema.registrations.id, p.registrationId));
      if (!row) return; // inscrição apagada: nada a fazer
      const fieldId = Number(await getSetting(SETTING_KEYS.linkFieldId));
      if (!fieldId) throw new Error("Id do campo dinâmico do link não configurado (Painel > Configurações)");

      if (p.removeOldTags) {
        const marks = new Set(allMarksFor(row.w.percentMarks).map((m) => tagFor(row.w.slug, m)));
        const tags = await ll.listTags();
        for (const t of tags.filter((t) => marks.has(t.title))) {
          await ll.removeTag(row.l.email, t.id);
        }
      }
      // Lead da nossa página: cria na máquina/sequência configurada (quem veio da Leadlovers já está lá)
      if (row.r.source === "pagina" && row.w.llMachineCode) {
        await ll.createLead({
          email: row.l.email,
          name: row.l.name,
          phone: row.l.phone,
          machineCode: row.w.llMachineCode,
          sequenceCode: row.w.llSequenceCode,
          levelCode: row.w.llLevelCode,
        });
      }
      const link = `${await appUrl()}/${row.w.slug}?id=${row.r.code}`;
      await ll.upsertLead({
        email: row.l.email,
        ...(row.r.source === "pagina" ? { name: row.l.name, phone: row.l.phone } : {}),
        dynamicFields: [{ id: fieldId, value: link }],
        // {slug}-aceita-whatsapp só para quem aceitou o WhatsApp; o e-mail sai para todos pela link-pronto
        tags: [tagFor(row.w.slug, "link-pronto"), ...(row.r.consentAt ? [tagFor(row.w.slug, "aceita-whatsapp")] : [])],
      });
      return;
    }
    case "ll.tag": {
      const p = job.payload as JobPayloads["ll.tag"];
      await ll.upsertLead({ email: p.email, tags: [p.tag] });
      return;
    }
    case "wa.send": {
      const p = job.payload as JobPayloads["wa.send"];
      const [row] = await db
        .select({ r: schema.registrations, l: schema.leads, w: schema.webinars })
        .from(schema.registrations)
        .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
        .innerJoin(schema.webinars, eq(schema.webinars.id, schema.registrations.webinarId))
        .where(eq(schema.registrations.id, p.registrationId));
      if (!row || !row.r.active || !row.r.consentAt) return;
      const reminder = p.kind === "lembrete";
      if (reminder ? row.r.waReminderAt : row.r.waWelcomeAt) return; // já enviado: nunca duplica
      const config = reminder ? row.w.waReminder : row.w.waWelcome;
      if (!config || !row.w.waSender) return; // template tirado do painel depois de agendar
      if (!row.l.phone) throw new PermanentJobError("Lead sem WhatsApp");
      // lembrete que só conseguiria sair depois do horário escolhido não serve mais
      if (reminder && row.r.reminderAt && Date.now() > row.r.reminderAt.getTime()) {
        throw new PermanentJobError("Lembrete não enviado: o horário escolhido já passou");
      }
      const body = {
        From: row.w.waSender,
        To: row.l.phone,
        Type: "Template",
        TemplateId: config.templateId,
        ...messageVars(buildFields(config, {
          name: row.l.name,
          title: row.w.title,
          reminderAt: row.r.reminderAt,
          timeZone: row.r.timeZone,
          link: `${await appUrl()}/${row.w.slug}?id=${row.r.code}`,
        }), ((await getSetting(SETTING_KEYS.waButtonFormat)) === "campos" ? "campos" : "lista") as WaButtonFormat),
      };
      const res = await ll.rawCall("POST", "/zaplovers/sendmessage", {}, body);
      let data: unknown = null;
      try {
        data = JSON.parse(res.text);
      } catch {}
      const out = res.status === 200 ? sendResult(data) : { ok: false, error: `HTTP ${res.status}` };
      if (!out.ok) {
        const detail = `WhatsApp ${p.kind} (${config.name}) recusado: ${out.error}\nEnviado: ${JSON.stringify(body)}\nResposta: ${res.text.slice(0, 1500)}`;
        // sem resposta ou erro do servidor: tenta de novo; recusa da Leadlovers/Meta: não adianta repetir
        if (res.status === 0 || res.status >= 500) throw new Error(detail);
        throw new PermanentJobError(detail);
      }
      await db
        .update(schema.registrations)
        .set(reminder ? { waReminderAt: new Date() } : { waWelcomeAt: new Date() })
        .where(eq(schema.registrations.id, row.r.id));
      return;
    }
    default:
      throw new Error(`Tipo de job desconhecido: ${job.type}`);
  }
}

/** Processa jobs vencidos. FOR UPDATE SKIP LOCKED permite mais de um processo sem duplicar envio. */
export async function processDueJobs(limit = 20): Promise<number> {
  const claimed = await sql.begin(async (tx) => {
    const rows = await tx<{ id: number }[]>`
      select id from jobs
      where status = 'pendente' and run_at <= now()
      order by id
      limit ${limit}
      for update skip locked`;
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    // reserva: empurra run_at para frente enquanto processa (se o processo morrer, volta sozinho)
    await tx`update jobs set run_at = now() + interval '5 minutes' where id in ${tx(ids)}`;
    return ids;
  });
  if (!claimed.length) return 0;
  const jobs = await db.select().from(schema.jobs).where(inArray(schema.jobs.id, claimed)).orderBy(asc(schema.jobs.id));
  for (const job of jobs) {
    try {
      await runJob(job);
      await db
        .update(schema.jobs)
        .set({ status: "ok", attempts: job.attempts + 1, lastError: null, updatedAt: new Date() })
        .where(eq(schema.jobs.id, job.id));
    } catch (err) {
      const attempts = job.attempts + 1;
      const failed = attempts >= MAX_ATTEMPTS || err instanceof PermanentJobError;
      const delayMin = BACKOFF_MIN[Math.min(attempts - 1, BACKOFF_MIN.length - 1)];
      await db
        .update(schema.jobs)
        .set({
          status: failed ? "falhou" : "pendente",
          attempts,
          lastError: errorText(err).slice(0, 4000),
          runAt: new Date(Date.now() + delayMin * 60_000),
          updatedAt: new Date(),
        })
        .where(eq(schema.jobs.id, job.id));
      if (failed) {
        await raiseAlert(
          `job-falhou:${job.type}`,
          err instanceof PermanentJobError ? "A Leadlovers recusou um envio" : `Integração com a Leadlovers falhou após ${MAX_ATTEMPTS} tentativas`,
          `Job #${job.id} (${job.type}) ${JSON.stringify(job.payload)}\n${errorText(err)}`,
        );
      }
    }
  }
  return jobs.length;
}

/** Inscrições que passaram do prazo sem abrir a aula recebem {slug}-nao-abriu (uma vez). */
export async function tagNotOpened(): Promise<void> {
  const rows = await db
    .select({ r: schema.registrations, l: schema.leads, w: schema.webinars })
    .from(schema.registrations)
    .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
    .innerJoin(schema.webinars, eq(schema.webinars.id, schema.registrations.webinarId))
    .where(
      and(
        eq(schema.registrations.active, true),
        isNull(schema.registrations.firstOpenAt),
        eq(schema.registrations.notOpenedTagged, false),
        // conta a partir do horário escolhido para o lembrete, se houver
        lte(
          dsql`coalesce(${schema.registrations.reminderAt}, ${schema.registrations.registeredAt})`,
          dsql`now() - (${schema.webinars.notOpenedHours} * interval '1 hour')`,
        ),
      ),
    )
    .limit(500);
  for (const { r, l, w } of rows) {
    await db.update(schema.registrations).set({ notOpenedTagged: true }).where(eq(schema.registrations.id, r.id));
    await db.insert(schema.events).values({ registrationId: r.id, kind: "nao-abriu" }).onConflictDoNothing();
    await enqueue("ll.tag", { email: l.email, tag: tagFor(w.slug, "nao-abriu") });
  }
}

/** Minutos de antecedência do lembrete: compensa atraso de e-mail e WhatsApp. A inscrição só oferece horários a 60+ minutos. */
export const REMINDER_LEAD_MINUTES = 10; // o modelo webinario_lembrete_aula diz "10 minutos" (docs/modelos-whatsapp.md): mudar um exige mudar o outro

/** Lembrete antes do horário escolhido: {slug}-lembrete (e-mail, todos) e {slug}-lembrete-whatsapp (só quem aceitou). */
export async function sendReminders(): Promise<void> {
  const rows = await db
    .select({ r: schema.registrations, l: schema.leads, w: schema.webinars })
    .from(schema.registrations)
    .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
    .innerJoin(schema.webinars, eq(schema.webinars.id, schema.registrations.webinarId))
    .where(
      and(
        eq(schema.registrations.active, true),
        isNull(schema.registrations.reminderSentAt),
        lte(schema.registrations.reminderAt, new Date(Date.now() + REMINDER_LEAD_MINUTES * 60_000)),
      ),
    )
    .limit(500);
  for (const { r, l, w } of rows) {
    await db.update(schema.registrations).set({ reminderSentAt: new Date() }).where(eq(schema.registrations.id, r.id));
    // quem já abriu a aula (a aula, não a sala de espera) não precisa do lembrete
    if (r.firstOpenAt) continue;
    await db.insert(schema.events).values({ registrationId: r.id, kind: "lembrete" }).onConflictDoNothing();
    await enqueue("ll.tag", { email: l.email, tag: tagFor(w.slug, "lembrete") });
    if (r.consentAt) await enqueue("ll.tag", { email: l.email, tag: tagFor(w.slug, "lembrete-whatsapp") });
    if (r.consentAt && w.waReminder && w.waSender) await enqueue("wa.send", { registrationId: r.id, kind: "lembrete" });
  }
}

/** Alerta se existe job vencido há mais de 5 minutos: a fila parou. */
export async function checkQueueStalled(): Promise<void> {
  const [stuck] = await db
    .select({ id: schema.jobs.id, runAt: schema.jobs.runAt })
    .from(schema.jobs)
    .where(and(eq(schema.jobs.status, "pendente"), lt(schema.jobs.runAt, new Date(Date.now() - 10 * 60_000))))
    .limit(1);
  if (stuck) {
    await raiseAlert(
      "fila-parada",
      "A fila de integrações parece parada",
      `Job #${stuck.id} deveria ter rodado em ${stuck.runAt.toISOString()} e continua pendente.`,
    );
  }
}
