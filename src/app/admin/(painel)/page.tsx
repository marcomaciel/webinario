import Link from "next/link";
import { desc, sql as dsql } from "drizzle-orm";
import { db, schema } from "@/db";
import { duplicateWebinar } from "../actions";

export default async function WebinarsPage() {
  const rows = await db
    .select({
      w: schema.webinars,
      inscritos: dsql<number>`(select count(*)::int from registrations r where r.webinar_id = ${schema.webinars.id} and r.active)`,
    })
    .from(schema.webinars)
    .orderBy(desc(schema.webinars.updatedAt));

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Webinários</h2>
        <span className="row">
          <Link className="btn secondary" href="/admin/webinars/importar">Importar JSON</Link>
          <Link className="btn" href="/admin/webinars/novo">Novo webinário</Link>
        </span>
      </div>
      <table className="list">
        <thead>
          <tr>
            <th>Título</th>
            <th>Endereço</th>
            <th>Status</th>
            <th>Inscritos</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ w, inscritos }) => (
            <tr key={w.id}>
              <td>
                <Link href={`/admin/webinars/${w.id}`}>{w.title}</Link>
              </td>
              <td><code>/{w.slug}</code></td>
              <td><span className={`badge ${w.status}`}>{w.status}</span></td>
              <td>{inscritos}</td>
              <td className="row">
                <Link href={`/admin/webinars/${w.id}/resultados`}>Resultados</Link>
                <Link href={`/admin/preview/${w.id}`} target="_blank">Pré-visualizar</Link>
                <form action={duplicateWebinar}>
                  <input type="hidden" name="id" value={w.id} />
                  <button className="secondary">Duplicar</button>
                </form>
              </td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={5}>Nenhum webinário ainda.</td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}
