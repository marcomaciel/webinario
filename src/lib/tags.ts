/** Padrão de tags na Leadlovers: {slug}-{marco}. Ex.: reiki-nivel-1-oferta */
export function tagFor(slug: string, mark: string): string {
  return `${slug}-${mark}`;
}

/** Marcos que viram tag. "abriu"/"play"/"oferta" + pct-N + "nao-abriu" + "link-pronto" + "replay-abriu". */
export function tagMarkFromEventKind(kind: string): string {
  if (kind.startsWith("pct-")) return kind.slice(4); // pct-50 -> 50
  return kind;
}

export function allMarksFor(percentMarks: number[]): string[] {
  return [
    "link-pronto", "aceita-whatsapp", "lembrete", "lembrete-whatsapp", "abriu", "play", ...percentMarks.map(String), "oferta",
    "clicou", "chamou-whatsapp", "perguntou", "nao-abriu", "replay-abriu",
  ];
}
