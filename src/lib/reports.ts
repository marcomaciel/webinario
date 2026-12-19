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
  last_seen_at: string | null;
};

export async function leadRows(f: Filters, limit = 100_000): Promise<LeadRow[]> {
  const { from, to } = range(f);
  const mark = f.mark ?? "";
  const pct = /^pct-\d{1,3}$/.test(mark) ? mark : null;
  return sql<LeadRow[]>`
    select l.name, l.email, l.phone, w.title as webinar, r.max_percent,
      to_json(r.registered_at)#>>'{}' as registered_at, to_json(r.last_seen_at)#>>'{}' as last_seen_at,
      exists(select 1 from events e where e.registration_id = r.id and e.kind = 'oferta') as oferta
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
        or (${mark} in ('abriu','play','oferta','replay-abriu')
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
  const head = ["nome", "e-mail", "telefone", "webinário", "data inscrição", "% assistido", "chegou na oferta", "último acesso"];
  const esc = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  // evita injeção de fórmula ao abrir no Excel/Sheets
  const safe = (v: string) => esc(/^[=@\t\r]|^[+-](?!\d)/.test(v) ? `'${v}` : v);
  const lines = rows.map((r) =>
    [r.name, r.email, r.phone, r.webinar, fmtDate(r.registered_at), String(r.max_percent), r.oferta ? "sim" : "não", fmtDate(r.last_seen_at)]
      .map(safe)
      .join(";"),
  );
  return "\uFEFF" + [head.join(";"), ...lines].join("\r\n");
}
