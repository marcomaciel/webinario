import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { JobStatus } from "@/db/schema";
import { fmtDate } from "@/lib/reports";
import { retryJobAction } from "../../actions";

type P = { searchParams: Promise<{ status?: string }> };

export default async function Integracoes({ searchParams }: P) {
  const status = (await searchParams).status as JobStatus | undefined;
  const base = db.select().from(schema.jobs);
  const jobs = await (status ? base.where(eq(schema.jobs.status, status)) : base).orderBy(desc(schema.jobs.id)).limit(200);
  return (
    <>
      <h2>Integrações com a Leadlovers</h2>
      <p className="row">
        Filtrar: <a href="/admin/integracoes">todas</a> <a href="?status=pendente">pendentes</a> <a href="?status=falhou">falhas</a>{" "}
        <a href="?status=ok">enviadas</a>
      </p>
      <table className="list">
        <thead>
          <tr><th>#</th><th>Tipo</th><th>Dados</th><th>Status</th><th>Tentativas</th><th>Atualizado</th><th>Erro</th><th></th></tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id}>
              <td>{j.id}</td>
              <td>{j.type === "ll.link" ? "link + link-pronto" : j.type === "wa.send" ? `WhatsApp ${String((j.payload as { kind?: string }).kind ?? "")}` : "tag"}</td>
              <td><pre className="small">{JSON.stringify(j.payload)}</pre></td>
              <td><span className={`badge ${j.status}`}>{j.status}</span></td>
              <td>{j.attempts}</td>
              <td>{fmtDate(j.updatedAt)}</td>
              <td><pre className="small">{j.lastError?.split("\n")[0] ?? ""}</pre></td>
              <td>
                {j.status !== "pendente" && (
                  <form action={retryJobAction}>
                    <input type="hidden" name="id" value={j.id} />
                    <button className="secondary">Reenviar</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
