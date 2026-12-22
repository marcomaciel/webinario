import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { LessonView } from "@/components/LessonView";
import { RegistrationView } from "@/components/public/RegistrationView";
import { requireAdmin } from "@/lib/session";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ modo?: string }> };

/** Pré-visualização para o admin: funciona em rascunho e não grava nada. */
export default async function Preview({ params, searchParams }: P) {
  await requireAdmin();
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.id, Number((await params).id)));
  if (!w) notFound();
  const modo = (await searchParams).modo;
  if (modo === "inscricao") return <RegistrationView w={w} utm={{}} preview />;
  if (!w.lessonVturbPlayer) return <main className="wrap"><div className="notice">Cole o embed do VTurb e salve antes de pré-visualizar.</div></main>;
  const mode = modo === "replay" ? "replay" : "aula";
  return <LessonView webinar={w} mode={mode} registration={null} preview />;
}
