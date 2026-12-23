import { and, desc, eq, isNull } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Registration, Webinar } from "@/db/schema";
import { newCode } from "./codes";
import { enqueue } from "./jobs";
import { tagFor, tagMarkFromEventKind } from "./tags";

/** HttpPost repetido dentro desta janela é a mesma inscrição (Leadlovers às vezes reenvia). */
const SAME_REGISTRATION_WINDOW_MS = 10 * 60_000;

export type Utm = { source: string; medium: string; campaign: string; content: string; term: string };
export type RegisterInput = {
  email: string;
  name?: string;
  phone?: string;
  source?: "leadlovers" | "pagina";
  consent?: boolean;
  consentText?: string;
  reminderAt?: Date | null;
  timeZone?: string;
  utm?: Partial<Utm>;
};

const UTM_KEYS = ["source", "medium", "campaign", "content", "term"] as const;

/** Lê utm_* de qualquer objeto de campos (formulário, query ou HttpPost). */
export function pickUtm(get: (k: string) => string | null | undefined): Partial<Utm> {
  const out: Partial<Utm> = {};
  for (const k of UTM_KEYS) {
    const v = get(`utm_${k}`);
    if (v) out[k] = String(v).trim().slice(0, 200);
  }
  return out;
}

function utmColumns(u?: Partial<Utm>) {
  return {
    utmSource: u?.source ?? "",
    utmMedium: u?.medium ?? "",
    utmCampaign: u?.campaign ?? "",
    utmContent: u?.content ?? "",
    utmTerm: u?.term ?? "",
  };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isEmail(s: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;
}

/**
 * Inscreve o lead no webinário.
 * - Repetição em até 10 min: devolve a mesma inscrição, sem novo envio.
 * - Depois disso: reinscrição. Desativa a anterior, gera código novo e remove as tags antigas do slug.
 */
export async function register(webinar: Webinar, input: RegisterInput) {
  const email = normalizeEmail(input.email);
  const name = (input.name ?? "").trim().slice(0, 200);
  const phone = (input.phone ?? "").replace(/\D/g, "").slice(0, 20);

  const [lead] = await db
    .insert(schema.leads)
    .values({ email, name, phone })
    .onConflictDoUpdate({
      target: schema.leads.email,
      set: {
        ...(name ? { name } : {}),
        ...(phone ? { phone } : {}),
        email, // garante returning mesmo sem nome/telefone
      },
    })
    .returning();

  const [last] = await db
    .select()
    .from(schema.registrations)
    .where(
      and(
        eq(schema.registrations.leadId, lead.id),
        eq(schema.registrations.webinarId, webinar.id),
        eq(schema.registrations.active, true),
      ),
    )
    .orderBy(desc(schema.registrations.id))
    .limit(1);

  if (last && Date.now() - last.registeredAt.getTime() < SAME_REGISTRATION_WINDOW_MS) {
    // mesmo envio repetido: só atualiza o horário do lembrete e o aceite do WhatsApp se mudaram
    const newReminder = input.reminderAt !== undefined && input.reminderAt?.getTime() !== last.reminderAt?.getTime();
    const newConsent = input.consent !== undefined && input.consent !== !!last.consentAt;
    if (newReminder || newConsent) {
      const [updated] = await db
        .update(schema.registrations)
        .set({
          ...(newReminder ? { reminderAt: input.reminderAt, reminderSentAt: null, waReminderAt: null } : {}),
          ...(newConsent ? { consentAt: input.consent ? new Date() : null, consentText: input.consent ? (input.consentText ?? null) : null } : {}),
        })
        .where(eq(schema.registrations.id, last.id))
        .returning();
      if (updated.consentAt && !updated.waWelcomeAt && webinar.waWelcome && webinar.waSender && newConsent) {
        await enqueue("wa.send", { registrationId: updated.id, kind: "boas-vindas" });
      }
      return { registration: updated, lead, created: false };
    }
    return { registration: last, lead, created: false };
  }

  const reinscription = !!last;
  const registration = await db.transaction(async (tx) => {
    if (last) {
      await tx
        .update(schema.registrations)
        .set({ active: false })
        .where(and(eq(schema.registrations.leadId, lead.id), eq(schema.registrations.webinarId, webinar.id)));
    }
    for (let i = 0; ; i++) {
      try {
        const [r] = await tx
          .insert(schema.registrations)
          .values({
            leadId: lead.id,
            webinarId: webinar.id,
            code: newCode(),
            source: input.source ?? "leadlovers",
            consentAt: input.consent ? new Date() : null,
            consentText: input.consent ? (input.consentText ?? null) : null,
            reminderAt: input.reminderAt ?? null,
            timeZone: input.timeZone ?? "",
            ...utmColumns(input.utm),
          })
          .returning();
        return r;
      } catch (err) {
        if (i >= 3) throw err; // colisão de código é improvável; tenta de novo poucas vezes
      }
    }
  });

  await enqueue("ll.link", { registrationId: registration.id, removeOldTags: reinscription });
  if (registration.consentAt && webinar.waWelcome && webinar.waSender) {
    await enqueue("wa.send", { registrationId: registration.id, kind: "boas-vindas" });
  }
  return { registration, lead, created: true };
}

export async function findByCode(webinarId: number, code: string) {
  const [row] = await db
    .select({ r: schema.registrations, l: schema.leads })
    .from(schema.registrations)
    .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
    .where(and(eq(schema.registrations.webinarId, webinarId), eq(schema.registrations.code, code)));
  return row ?? null;
}

export async function findActiveByEmail(webinarId: number, email: string) {
  const [row] = await db
    .select({ r: schema.registrations, l: schema.leads })
    .from(schema.registrations)
    .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
    .where(
      and(
        eq(schema.registrations.webinarId, webinarId),
        eq(schema.leads.email, normalizeEmail(email)),
        eq(schema.registrations.active, true),
      ),
    )
    .orderBy(desc(schema.registrations.id))
    .limit(1);
  return row ?? null;
}

/**
 * Registra um marco (uma vez por inscrição) e, se for novo, enfileira a tag na Leadlovers.
 * Retorna true se o marco é novo.
 */
export async function recordMark(
  webinar: Webinar,
  registration: Registration,
  email: string,
  kind: string,
): Promise<boolean> {
  const inserted = await db
    .insert(schema.events)
    .values({ registrationId: registration.id, kind })
    .onConflictDoNothing()
    .returning({ id: schema.events.id });
  if (!inserted.length) return false;
  // prazo da oferta conta a partir daqui (no replay a oferta aparece desde o início)
  if ((kind === "oferta" || kind === "replay-abriu") && !registration.offerReachedAt) {
    await db
      .update(schema.registrations)
      .set({ offerReachedAt: new Date() })
      .where(and(eq(schema.registrations.id, registration.id), isNull(schema.registrations.offerReachedAt)));
  }
  if (registration.active) {
    await enqueue("ll.tag", { email, tag: tagFor(webinar.slug, tagMarkFromEventKind(kind)) });
  }
  return true;
}

/** Marca acesso (primeira abertura e último acesso). */
export async function touch(registration: Registration, percent?: number) {
  const now = new Date();
  await db
    .update(schema.registrations)
    .set({
      lastSeenAt: now,
      ...(registration.firstOpenAt ? {} : { firstOpenAt: now }),
      ...(percent !== undefined && percent > registration.maxPercent ? { maxPercent: Math.min(100, percent) } : {}),
    })
    .where(eq(schema.registrations.id, registration.id));
}

export async function webinarBySlug(slug: string) {
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.slug, slug));
  return w ?? null;
}
