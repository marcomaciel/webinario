import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { WebinarForm } from "@/components/WebinarForm";
import { hookBaseUrl } from "@/lib/admin-urls";
import { appUrl } from "@/lib/settings";
import { valuesFromWebinar } from "@/lib/webinar-form";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ criado?: string }> };

export default async function EditWebinar({ params, searchParams }: P) {
  const id = Number((await params).id);
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.id, id));
  if (!w) notFound();
  return (
    <>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{w.title}</h2>
        <Link href={`/admin/webinars/${w.id}/resultados`}>Resultados →</Link>
      </div>
      <form className="export-box" method="get" action={`/admin/webinars/${w.id}/exportar`}>
        <button className="secondary">Exportar JSON</button>
        <label className="hint">
          <input type="checkbox" name="inscritos" value="1" /> Incluir inscritos e histórico (o arquivo passa a ter dados pessoais:
          nome, e-mail e WhatsApp; guarde com cuidado)
        </label>
      </form>
      <WebinarForm
        id={w.id}
        initial={valuesFromWebinar(w)}
        hookUrl={await hookBaseUrl()}
        appUrl={await appUrl()}
        justCreated={!!(await searchParams).criado}
      />
    </>
  );
}
