import { sql } from "@/db";

export type Filters = { webinarId?: number; from?: string; to?: string; mark?: string };

// Datas dos filtros são dias no horário de Brasília.
function range(f: Filters) {
  const from = /^\d{4}-\d{2}-\d{2}$/.test(f.from ?? "") ? new Date(`${f.from}T00:00:00-03:00`) : null;
  const to = /^\d{4}-\d{2}-\d{2}$/.test(f.to ?? "") ? new Date(`${f.to}T23:59:59.999-03:00`) : null;
  return { from, to };
}

export const MARK_FILTERS: Record<string, string> = {
  "": "Todos",
  abriu: "Abriu a aula",
  "nao-abriu": "Não abriu",
  play: "Deu play",
  oferta: "Chegou na oferta",
  "nao-oferta": "Abriu mas não chegou na oferta",
  "replay-abriu": "Abriu o replay",
  clicou: "Clicou em comprar",
  "chamou-whatsapp": "Chamou no WhatsApp",
  "nao-clicou": "Chegou na oferta e não clicou",
  perguntou: "Fez pergunta",
};

/** Funil: quantas inscrições ativas atingiram cada marco. */
export async function funnel(webinarId: number, f: Filters) {
  const { from, to } = range(f);
  const [{ total }] = await sql<{ total: number }[]>`
    select count(*)::int as total from registrations r
    where r.webinar_id = ${webinarId} and r.active
      and (${from}::timestamptz is null or r.registered_at >= ${from})
      and (${to}::timestamptz is null or r.registered_at <= ${to})`;
  const rows = await sql<{ kind: string; n: number }[]>`
    select e.kind, count(*)::int as n from events e
    join registrations r on r.id = e.registration_id
    where r.webinar_id = ${webinarId} and r.active
      and (${from}::timestamptz is null or r.registered_at >= ${from})
      and (${to}::timestamptz is null or r.registered_at <= ${to})
    group by e.kind`;
  return { total, byKind: Object.fromEntries(rows.map((r) => [r.kind, r.n])) as Record<string, number> };
}

export type LeadRow = {
  name: string;
  email: string;
  phone: string;
  webinar: string;
  registered_at: string;
  max_percent: number;
  oferta: boolean;
  clicou: boolean;
  whatsapp: boolean;
  source: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  last_seen_at: string | null;
};

export async function leadRows(f: Filters, limit = 100_000): Promise<LeadRow[]> {
  const { from, to } = range(f);
  const mark = f.mark ?? "";
  const pct = /^pct-\d{1,3}$/.test(mark) ? mark : null;
  return sql<LeadRow[]>`
    select l.name, l.email, l.phone, w.title as webinar, r.max_percent,
      to_json(r.registered_at)#>>'{}' as registered_at, to_json(r.last_seen_at)#>>'{}' as last_seen_at,
      exists(select 1 from events e where e.registration_id = r.id and e.kind = 'oferta') as oferta,
      exists(select 1 from events e where e.registration_id = r.id and e.kind = 'clicou') as clicou,
      r.consent_at is not null as whatsapp, r.source, r.utm_source, r.utm_medium, r.utm_campaign, r.utm_content
    from registrations r
    join leads l on l.id = r.lead_id
    join webinars w on w.id = r.webinar_id
    where r.active
      and (${f.webinarId ?? null}::int is null or r.webinar_id = ${f.webinarId ?? null})
      and (${from}::timestamptz is null or r.registered_at >= ${from})
      and (${to}::timestamptz is null or r.registered_at <= ${to})
      and (
        ${mark} = ''
        or (${mark} = 'nao-abriu' and r.first_open_at is null)
        or (${mark} = 'nao-oferta' and r.first_open_at is not null
            and not exists(select 1 from events e where e.registration_id = r.id and e.kind = 'oferta'))
        or (${mark} = 'nao-clicou'
            and exists(select 1 from events e where e.registration_id = r.id and e.kind = 'oferta')
            and not exists(select 1 from events e where e.registration_id = r.id and e.kind = 'clicou'))
        or (${mark} in ('abriu','play','oferta','replay-abriu','clicou','chamou-whatsapp','perguntou')
            and exists(select 1 from events e where e.registration_id = r.id and e.kind = ${mark}))
        or (${pct}::text is not null and exists(select 1 from events e where e.registration_id = r.id and e.kind = ${pct}))
      )
    order by r.registered_at desc
    limit ${limit}`;
}

/** O cliente do Drizzle devolve datas do SQL cru como texto; aceita os dois. */
export function fmtDate(v: Date | string | null): string {
  if (!v) return "";
  const d = typeof v === "string" ? new Date(v) : v;
  if (Number.isNaN(d.getTime())) return String(v);
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(d);
}

/** CSV com ; e BOM (abre certo no Excel em português). */
export function toCsv(rows: LeadRow[]): string {
  const head = [
    "nome", "e-mail", "telefone", "webinário", "data inscrição", "% assistido", "chegou na oferta", "clicou em comprar",
    "último acesso", "entrada", "aceitou whatsapp", "utm_source", "utm_medium", "utm_campaign", "utm_content",
  ];
  const esc = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  // evita injeção de fórmula ao abrir no Excel/Sheets
  const safe = (v: string) => esc(/^[=@\t\r]|^[+-](?!\d)/.test(v) ? `'${v}` : v);
  const lines = rows.map((r) =>
    [
      r.name, r.email, r.phone, r.webinar, fmtDate(r.registered_at), String(r.max_percent), r.oferta ? "sim" : "não",
      r.clicou ? "sim" : "não", fmtDate(r.last_seen_at), r.source === "pagina" ? "página" : "leadlovers",
      r.whatsapp ? "sim" : "não", r.utm_source, r.utm_medium, r.utm_campaign, r.utm_content,
    ]
      .map(safe)
      .join(";"),
  );
  return "\uFEFF" + [head.join(";"), ...lines].join("\r\n");
}

/** Resultado por origem (UTM): inscritos, abriram, chegaram na oferta e clicaram. */
export async function byCampaign(webinarId: number, f: Filters) {
  const { from, to } = range(f);
  return sql<{ source: string; campaign: string; content: string; total: number; abriu: number; oferta: number; clicou: number }[]>`
    select
      coalesce(nullif(r.utm_source, ''), case when r.source = 'pagina' then '(direto)' else '(leadlovers)' end) as source,
      r.utm_campaign as campaign, r.utm_content as content,
      count(*)::int as total,
      count(*) filter (where exists(select 1 from events e where e.registration_id = r.id and e.kind = 'abriu'))::int as abriu,
      count(*) filter (where exists(select 1 from events e where e.registration_id = r.id and e.kind = 'oferta'))::int as oferta,
      count(*) filter (where exists(select 1 from events e where e.registration_id = r.id and e.kind = 'clicou'))::int as clicou
    from registrations r
    where r.webinar_id = ${webinarId} and r.active
      and (${from}::timestamptz is null or r.registered_at >= ${from})
      and (${to}::timestamptz is null or r.registered_at <= ${to})
    group by 1, 2, 3
    order by total desc
    limit 200`;
}
