import type { Webinar } from "@/db/schema";

function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function eventWindow(w: Webinar, start: Date) {
  const minutes = Math.max(30, Math.ceil((w.lessonDurationSeconds || 3600) / 60));
  return { start, end: new Date(start.getTime() + minutes * 60_000) };
}

export function googleCalendarUrl(w: Webinar, start: Date, link: string): string {
  const { end } = eventWindow(w, start);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: w.title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details: `Seu link da aula: ${link}`,
    location: link,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

function esc(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export function icsFile(w: Webinar, start: Date, link: string, uid: string): string {
  const { end } = eventWindow(w, start);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Universidade Reiki//Aulas//PT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}@aulas`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(w.title)}`,
    `DESCRIPTION:${esc(`Seu link da aula: ${link}`)}`,
    `URL:${link}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT10M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(w.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
