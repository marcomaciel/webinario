import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { EmailForm, LessonView, Notice } from "@/components/LessonView";
import { resolveAccess } from "@/lib/lesson-access";
import { webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const w = isValidSlug(slug) ? await webinarBySlug(slug) : null;
  return w ? { title: w.title, description: w.description || undefined } : {};
}

export default async function LessonPage({ params, searchParams }: P) {
  const { slug } = await params;
  const sp = await searchParams;
  if (!isValidSlug(slug)) notFound();
  const w = await webinarBySlug(slug);
  if (!w || w.status === "rascunho") notFound();

  if (w.status === "encerrado") {
    if (w.expiredRedirectUrl) redirect(w.expiredRedirectUrl);
    return <Notice title="Esta aula foi encerrada" />;
  }

  const access = await resolveAccess(w, sp.id, "aula");
  if (access.kind === "ask-email") {
    return <EmailForm slug={w.slug} message={sp.nao ? "Não encontramos inscrição com esse e-mail." : access.message} />;
  }
  if (access.kind === "expired") {
    if (w.expiredRedirectUrl) redirect(w.expiredRedirectUrl);
    return <Notice title="O prazo para assistir esta aula terminou" />;
  }
  return <LessonView webinar={w} mode="aula" code={access.registration.r.code} />;
}
