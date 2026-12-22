import { and, desc, eq, isNull, isNotNull, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { whatsappLink } from "@/lib/phone";
import { fmtDate } from "@/lib/reports";
import { toggleAnswered } from "../../actions";

type P = { searchParams: Promise<{ status?: string; webinar?: string }> };

function mmss(s: number) {
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default async function Perguntas({ searchParams }: P) {
  const sp = await searchParams;
  const status = sp.status ?? "abertas";
  const conds: SQL[] = [];
  if (status === "abertas") conds.push(isNull(schema.questions.answeredAt));
  if (status === "respondidas") conds.push(isNotNull(schema.questions.answeredAt));
  if (Number(sp.webinar)) conds.push(eq(schema.questions.webinarId, Number(sp.webinar)));
  const rows = await db
    .select({ q: schema.questions, l: schema.leads, w: schema.webinars })
    .from(schema.questions)
    .innerJoin(schema.registrations, eq(schema.registrations.id, schema.questions.registrationId))
    .innerJoin(schema.leads, eq(schema.leads.id, schema.registrations.leadId))
    .innerJoin(schema.webinars, eq(schema.webinars.id, schema.questions.webinarId))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(schema.questions.createdAt))
    .limit(300);

  return (
    <>
      <h2>Perguntas</h2>
      <p className="row">
        <a href="?status=abertas">abertas</a> <a href="?status=respondidas">respondidas</a> <a href="?status=todas">todas</a>
      </p>
      <table className="list">
        <thead>
          <tr><th>Quando</th><th>Webinário</th><th>Pessoa</th><th>Minuto</th><th>Pergunta</th><th></th></tr>
        </thead>
        <tbody>
          {rows.map(({ q, l, w }) => (
            <tr key={q.id}>
              <td>{fmtDate(q.createdAt)}</td>
              <td>{w.title}</td>
              <td>
                {l.name || "(sem nome)"}
                <br />
                <a href={`mailto:${l.email}`}>{l.email}</a>
                {l.phone && (
                  <>
                    <br />
                    <a href={whatsappLink(l.phone)} target="_blank" rel="noopener">WhatsApp</a>
                  </>
                )}
              </td>
              <td>{mmss(q.videoSecond)}{q.mode === "replay" ? " (replay)" : ""}</td>
              <td style={{ whiteSpace: "pre-wrap", maxWidth: 420 }}>{q.text}</td>
              <td>
                <form action={toggleAnswered}>
                  <input type="hidden" name="id" value={q.id} />
                  <input type="hidden" name="answered" value={q.answeredAt ? "0" : "1"} />
                  <button className="secondary">{q.answeredAt ? "Reabrir" : "Marcar respondida"}</button>
                </form>
              </td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={6}>Nenhuma pergunta.</td></tr>}
        </tbody>
      </table>
    </>
  );
}
