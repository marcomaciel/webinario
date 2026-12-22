/** Horários de lembrete da inscrição: "Agora" sempre e os próximos horários diários configurados no webinário. */

export const SLOT_MIN_LEAD_MINUTES = 60; // horário que começa em menos de 1 hora some e a lista segue com o próximo

export type Slot = { value: string; day: string; time: string; label: string };

/** Aceita "20", "20h", "20:00", "19h30", "9:05". Devolve "HH:MM" ou null. */
export function parseTime(raw: string): string | null {
  const m = raw.trim().toLowerCase().match(/^(\d{1,2})(?:\s*(?:h|:)\s*(\d{2})?)?\s*h?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/**
 * Próximos `count` horários a partir de agora, no fuso de `now` (o aparelho da pessoa).
 * `times` em "HH:MM". Valores em ISO (UTC).
 */
export function nextSlots(times: string[], count: number, now = new Date()): Slot[] {
  const valid = [...new Set(times.map(parseTime).filter((t): t is string => !!t))].sort();
  if (!valid.length || count < 1) return [];
  const out: Slot[] = [];
  for (let day = 0; day < 8 && out.length < count; day++) {
    for (const t of valid) {
      const [h, m] = t.split(":").map(Number);
      const d = new Date(now);
      d.setDate(d.getDate() + day);
      d.setHours(h, m, 0, 0);
      if (d.getTime() - now.getTime() < SLOT_MIN_LEAD_MINUTES * 60_000) continue;
      const dayLabel = day === 0 ? "Hoje" : day === 1 ? "Amanhã" : WEEKDAYS[d.getDay()];
      const time = m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
      out.push({ value: d.toISOString(), day: dayLabel, time, label: `${day <= 1 ? dayLabel.toLowerCase() : dayLabel} às ${time}` });
      if (out.length >= count) break;
    }
  }
  return out;
}
