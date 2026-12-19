import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { fmtDate } from "@/lib/reports";
import { testAlert } from "../../actions";

export default async function Alertas() {
  const alerts = await db.select().from(schema.alerts).orderBy(desc(schema.alerts.lastAt)).limit(200);
  const smtp = !!process.env.SMTP_HOST;
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>Alertas</h2>
        <form action={testAlert}><button className="secondary">Enviar alerta de teste</button></form>
      </div>
      {!smtp && <div className="errors">SMTP não configurado: os alertas ficam só aqui, sem e-mail.</div>}
      <table className="list">
        <thead><tr><th>Último</th><th>Mensagem</th><th>Vezes</th><th>E-mail</th><th>Detalhe</th></tr></thead>
        <tbody>
          {alerts.map((a) => (
            <tr key={a.id}>
              <td>{fmtDate(a.lastAt)}</td>
              <td>{a.message}</td>
              <td>{a.count}</td>
              <td>{a.emailedAt ? "enviado" : ""}</td>
              <td><pre className="small">{a.detail}</pre></td>
            </tr>
          ))}
          {!alerts.length && <tr><td colSpan={5}>Nenhum alerta.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
