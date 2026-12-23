/**
 * WhatsApp direto pela Leadlovers (POST /zaplovers/sendmessage), com template aprovado pela Meta.
 * Número oficial (Cloud API): fora da janela de 24 h só sai template, por isso boas-vindas e lembrete usam template.
 */

/** De onde vem o valor de cada variável do template. */
export const WA_SOURCES = {
  primeiro_nome: "Primeiro nome",
  nome: "Nome completo",
  titulo: "Título da aula",
  horario: "Horário escolhido (ex.: hoje às 20:00; quem escolheu Agora: agora)",
  link: "Link pessoal da aula",
  fixo: "Texto fixo",
} as const;
export type WaSource = keyof typeof WA_SOURCES;

export type WaVar = { key: string; label: string; source: WaSource; text?: string };
/** Template escolhido para uma mensagem do webinário. */
export type WaTemplateConfig = { templateId: string; name: string; language: string; vars: WaVar[] };

export type WaTemplateInfo = {
  id: string;
  name: string;
  language: string;
  status: string;
  body: string;
  vars: { key: string; label: string }[];
  unsupported?: string; // motivo, quando o envio não consegue preencher o template
};

type Component = { type?: string; text?: string | null; format?: string | null; buttons?: unknown };

/**
 * Lê as variáveis do template na resposta de GET /zaplovers/templates.
 * Chave de cada valor (como a Leadlovers documenta na API nova): corpo {{1}} = "1"; cabeçalho de texto {{1}} = "header.1".
 */
export function parseTemplates(data: unknown): WaTemplateInfo[] {
  const d = data as { templates?: unknown[]; Templates?: unknown[] } | unknown[] | null;
  const arr = (Array.isArray(d) ? d : (d?.templates ?? d?.Templates ?? [])) as Record<string, unknown>[];
  return arr
    .map((t) => {
      const comps = ((t.components ?? t.compoments ?? t.Components ?? []) as Component[]) || [];
      const vars: { key: string; label: string }[] = [];
      let body = "";
      let unsupported = "";
      for (const c of comps) {
        const type = String(c.type ?? "").toUpperCase();
        const text = String(c.text ?? "");
        const nums = [...new Set([...text.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => m[1]))].sort((a, b) => Number(a) - Number(b));
        if (type === "BODY") {
          body = text;
          nums.forEach((n) => vars.push({ key: n, label: `Corpo {{${n}}}` }));
        } else if (type === "HEADER") {
          const fmt = String(c.format ?? "TEXT").toUpperCase();
          if (fmt !== "TEXT") unsupported = `cabeçalho de ${fmt.toLowerCase()} ainda não é suportado`;
          nums.forEach((n) => vars.push({ key: `header.${n}`, label: `Cabeçalho {{${n}}}` }));
        } else if (type === "BUTTONS" && /\{\{\s*\d+\s*\}\}/.test(JSON.stringify(c.buttons ?? ""))) {
          unsupported = "botão com variável ainda não é suportado";
        }
      }
      return {
        id: String(t.id ?? t.Id ?? ""),
        name: String(t.name ?? t.Name ?? ""),
        language: String(t.language ?? t.Language ?? ""),
        status: String(t.status ?? t.Status ?? ""),
        body,
        vars,
        ...(unsupported ? { unsupported } : {}),
      };
    })
    .filter((t) => t.id);
}

/** Valida a configuração vinda do painel (JSON no campo escondido). null = não envia. */
export function parseTemplateConfig(raw: string | undefined): { config: WaTemplateConfig | null; error?: string } {
  const s = (raw ?? "").trim();
  if (!s) return { config: null };
  try {
    const o = JSON.parse(s) as Partial<WaTemplateConfig>;
    if (!o || !o.templateId) return { config: null };
    const vars = (o.vars ?? []).map((x) => ({
      key: String(x.key),
      label: String(x.label ?? x.key),
      source: (x.source in WA_SOURCES ? x.source : "fixo") as WaSource,
      text: x.source === "fixo" ? String(x.text ?? "").slice(0, 250) : undefined,
    }));
    const empty = vars.find((x) => x.source === "fixo" && !x.text?.trim());
    if (empty) return { config: null, error: `Preencha o texto fixo de ${empty.label}.` };
    return { config: { templateId: String(o.templateId), name: String(o.name ?? ""), language: String(o.language ?? ""), vars } };
  } catch {
    return { config: null, error: "Configuração do template inválida. Escolha de novo." };
  }
}

/** Fuso válido para o Intl, senão o de Brasília. */
export function safeTimeZone(tz: string | null | undefined): string {
  if (tz) {
    try {
      new Intl.DateTimeFormat("pt-BR", { timeZone: tz });
      return tz;
    } catch {}
  }
  return "America/Sao_Paulo";
}

/** "hoje às 20:00", "amanhã às 20:00" ou "quinta-feira, 24/12 às 20:00", no fuso da pessoa. */
export function formatWhen(at: Date | null, tz: string, now = new Date()): string {
  if (!at) return "agora";
  const zone = safeTimeZone(tz);
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: zone });
  const time = at.toLocaleTimeString("pt-BR", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
  if (day(at) === day(now)) return `hoje às ${time}`;
  if (day(at) === day(new Date(now.getTime() + 86_400_000))) return `amanhã às ${time}`;
  return `${at.toLocaleDateString("pt-BR", { timeZone: zone, weekday: "long", day: "2-digit", month: "2-digit" })} às ${time}`;
}

export type WaContext = { name: string; title: string; reminderAt: Date | null; timeZone: string; link: string };

/** Monta Fields: { "1": "...", "header.1": "..." } com os valores de cada variável. */
export function buildFields(config: WaTemplateConfig, c: WaContext, now = new Date()): Record<string, string> {
  const first = c.name.trim().split(/\s+/)[0] ?? "";
  const value = (v: WaVar): string => {
    switch (v.source) {
      case "primeiro_nome": return first;
      case "nome": return c.name.trim();
      case "titulo": return c.title;
      case "horario": return formatWhen(c.reminderAt, c.timeZone, now);
      case "link": return c.link;
      default: return v.text ?? "";
    }
  };
  return Object.fromEntries(config.vars.map((v) => [v.key, value(v).slice(0, 1000)]));
}

/** Lê a resposta do sendmessage: {"error":null,"Messages":[{"success":true,"messageId":"wamid...","error":null}]}. */
export function sendResult(data: unknown): { ok: boolean; messageId?: string; error?: string } {
  const d = data as { error?: unknown; Messages?: { success?: boolean; messageId?: string; error?: unknown }[]; id?: string } | null;
  const m = d?.Messages?.[0];
  if (m?.success) return { ok: true, messageId: m.messageId };
  if (!d?.Messages && d?.id && !d?.error) return { ok: true, messageId: d.id }; // formato do exemplo do swagger
  const err = m?.error ?? d?.error ?? "resposta sem confirmação de envio";
  return { ok: false, error: typeof err === "string" ? err : JSON.stringify(err) };
}
