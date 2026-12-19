import type { Registration, Webinar } from "@/db/schema";

/** Quando a aula deixa de estar disponível para esta inscrição (null = sem prazo). */
export function lessonExpiresAt(w: Webinar, r: Registration): Date | null {
  if (w.accessMode === "horas") return new Date(r.registeredAt.getTime() + w.accessHours * 3600_000);
  if (w.accessMode === "data") return w.accessUntil ?? null;
  return null;
}

/** O replay vale a partir da inscrição, pelo prazo próprio (0 = sem prazo). */
export function replayExpiresAt(w: Webinar, r: Registration): Date | null {
  if (!w.replayHours) return null;
  const base = lessonExpiresAt(w, r) ?? r.registeredAt;
  return new Date(base.getTime() + w.replayHours * 3600_000);
}

export function isExpired(expiresAt: Date | null, now = new Date()): boolean {
  return !!expiresAt && now.getTime() > expiresAt.getTime();
}
