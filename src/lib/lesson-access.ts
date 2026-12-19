import { redirect } from "next/navigation";
import type { Webinar } from "@/db/schema";
import { isValidCode } from "./codes";
import { findActiveByEmail, findByCode } from "./registration";
import { db, schema } from "@/db";
import { and, desc, eq } from "drizzle-orm";
import { isExpired, lessonExpiresAt, replayExpiresAt } from "./access";

export type AccessResult =
  | { kind: "ok"; registration: NonNullable<Awaited<ReturnType<typeof findByCode>>> }
  | { kind: "ask-email"; message?: string }
  | { kind: "expired" };

/** Resolve o código da URL para a inscrição, tratando reinscrição e prazos. Pode redirecionar. */
export async function resolveAccess(w: Webinar, code: string | undefined, mode: "aula" | "replay"): Promise<AccessResult> {
  if (!isValidCode(code)) return { kind: "ask-email" };
  const row = await findByCode(w.id, code);
  if (!row) return { kind: "ask-email", message: "Não reconhecemos este link. Digite o e-mail da sua inscrição." };

  if (!row.r.active) {
    // link antigo após reinscrição: leva para o link atual
    const [current] = await db
      .select()
      .from(schema.registrations)
      .where(
        and(
          eq(schema.registrations.leadId, row.r.leadId),
          eq(schema.registrations.webinarId, w.id),
          eq(schema.registrations.active, true),
        ),
      )
      .orderBy(desc(schema.registrations.id))
      .limit(1);
    if (current) redirect(`/${w.slug}${mode === "replay" ? "/replay" : ""}?id=${current.code}`);
  }

  const lessonEnd = lessonExpiresAt(w, row.r);
  const replayEnd = replayExpiresAt(w, row.r);
  if (mode === "aula" && isExpired(lessonEnd)) {
    if (!isExpired(replayEnd)) redirect(`/${w.slug}/replay?id=${row.r.code}`);
    return { kind: "expired" };
  }
  if (mode === "replay" && isExpired(replayEnd)) return { kind: "expired" };
  return { kind: "ok", registration: row };
}

export { findActiveByEmail };
