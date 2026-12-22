import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { byCampaign, fmtDate, funnel, leadRows, MARK_FILTERS } from "@/lib/reports";

type P = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export default async function Resultados({ params, searchParams }: P) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.id, id));
  if (!w) notFound();
  const f = { webinarId: id, from: sp.de, to: sp.ate, mark: sp.marco ?? "" };
  const { total, byKind } = await funnel(id, f);
  const rows = await leadRows(f, 300);
  const campaigns = await byCampaign(id, f);
  const marks: [string, string][] = [
    ["abriu", "Abriu"],
    ["play", "Deu play"],
    ...w.percentMarks.map((n) => [`pct-${n}`, `Assistiu ${n}%`] as [string, string]),
    ["oferta", "Chegou na oferta"],
    ["clicou", "Clicou em comprar"],
    ["perguntou", "Fez pergunta"],
    ["lembrete", "Pediu lembrete (enviado)"],
    ["nao-abriu", "Não abriu (após prazo)"],
    ["replay-abriu", "Abriu o replay"],
  ];
  const filterOpts: Record<string, string> = { ...MARK_FILTERS, ...Object.fromEntries(w.percentMarks.map((n) => [`pct-${n}`, `Assistiu ${n}%`])) };
  const qs = new URLSearchParams(Object.entries({ webinar: String(id), de: sp.de ?? "", ate: sp.ate ?? "", marco: sp.marco ?? "" }));
  const pct = (n: number) => (total ? `${Math.round((n / total) * 100)}%` : "–");

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>Resultados: {w.title}</h2>
        <Link href={`/admin/webinars/${id}`}>Editar</Link>
      </div>
      <form className="row" style={{ marginBottom: 16 }}>
        <label>De <input type="date" name="de" defaultValue={sp.de} /></label>
        <label>Até <input type="date" name="ate" defaultValue={sp.ate} /></label>
        <label>
          Marco
          <select name="marco" defaultValue={sp.marco ?? ""}>
            {Object.entries(filterOpts).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </label>
        <button>Filtrar</button>
        <a className="btn secondary" href={`/admin/export?${qs}`}>Exportar CSV</a>
      </form>

      <table className="list funnel" style={{ maxWidth: 520, marginBottom: 24 }}>
        <tbody>
          <tr><td>Inscritos</td><td>{total}</td><td></td></tr>
          {marks.map(([k, label]) => (
            <tr key={k}><td>{label}</td><td>{byKind[k] ?? 0}</td><td>{pct(byKind[k] ?? 0)}</td></tr>
          ))}
        </tbody>
      </table>

      <h3>Por origem (UTM)</h3>
      <table className="list funnel" style={{ marginBottom: 24 }}>
        <thead>
          <tr><th>Origem</th><th>Campanha</th><th>Anúncio</th><th>Inscritos</th><th>Abriu</th><th>Oferta</th><th>Clicou</th></tr>
        </thead>
        <tbody>
          {campaigns.map((c, i) => (
            <tr key={i}>
              <td>{c.source}</td><td>{c.campaign}</td><td>{c.content}</td><td>{c.total}</td>
              <td>{c.abriu}</td><td>{c.oferta} ({c.total ? Math.round((c.oferta / c.total) * 100) : 0}%)</td><td>{c.clicou}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Leads ({rows.length >= 300 ? "primeiros 300; o CSV traz todos" : rows.length})</h3>
      <table className="list">
        <thead>
          <tr><th>Nome</th><th>E-mail</th><th>Telefone</th><th>WhatsApp</th><th>Inscrição</th><th>%</th><th>Oferta</th><th>Clicou</th><th>Origem</th><th>Último acesso</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.email}>
              <td>{r.name}</td><td>{r.email}</td><td>{r.phone}</td><td>{r.whatsapp ? "aceitou" : ""}</td><td>{fmtDate(r.registered_at)}</td>
              <td>{r.max_percent}%</td><td>{r.oferta ? "sim" : ""}</td><td>{r.clicou ? "sim" : ""}</td>
              <td>{[r.utm_source, r.utm_campaign].filter(Boolean).join(" / ") || (r.source === "pagina" ? "página" : "leadlovers")}</td><td>{fmtDate(r.last_seen_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
