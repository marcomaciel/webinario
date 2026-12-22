import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { LessonView, WaitingView } from "@/components/LessonView";
import { RegistrationView } from "@/components/public/RegistrationView";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ modo?: string; espera?: string }> };

/** Pré-visualização para o admin: funciona em rascunho e não grava nada. */
export default async function Preview({ params, searchParams }: P) {
  await requireAdmin();
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.id, Number((await params).id)));
  if (!w) notFound();
  const { modo, espera } = await searchParams;
  if (modo === "inscricao") return <RegistrationView w={w} utm={{}} preview />;
  if (!w.lessonVturbPlayer) return <main className="wrap"><div className="notice">Cole o embed do VTurb e salve antes de pré-visualizar.</div></main>;
  // sala de espera com contagem de 1 minuto; no zero volta para a prévia da aula
  if (espera === "1") return <WaitingView webinar={w} startsAt={new Date(Date.now() + 60_000)} startHref={`/admin/preview/${w.id}`} preview />;
  const mode = modo === "replay" ? "replay" : "aula";
  return <LessonView webinar={w} mode={mode} registration={null} preview />;
}
