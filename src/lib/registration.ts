import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Registration, Webinar } from "@/db/schema";
import { newCode } from "./codes";
import { enqueue } from "./jobs";
import { tagFor, tagMarkFromEventKind } from "./tags";

/** HttpPost repetido dentro desta janela é a mesma inscrição (Leadlovers às vezes reenvia). */
const SAME_REGISTRATION_WINDOW_MS = 10 * 60_000;

export type RegisterInput = { email: string; name?: string; phone?: string };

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
  const phone = (input.phone ?? "").replace(/[^\d+]/g, "").slice(0, 30);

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
          .values({ leadId: lead.id, webinarId: webinar.id, code: newCode() })
          .returning();
        return r;
      } catch (err) {
        if (i >= 3) throw err; // colisão de código é improvável; tenta de novo poucas vezes
      }
    }
  });

  await enqueue("ll.link", { registrationId: registration.id, removeOldTags: reinscription });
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
