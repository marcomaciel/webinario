import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { LessonView, Notice, WaitingView } from "@/components/LessonView";
import { RegistrationView } from "@/components/public/RegistrationView";
import { resolveAccess } from "@/lib/lesson-access";
import { webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

/** Título e imagem ao compartilhar o link (WhatsApp, redes). */
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const { slug } = await params;
  const w = isValidSlug(slug) ? await webinarBySlug(slug) : null;
  if (!w) return {};
  const description = w.regSubtitle || w.description || undefined;
  return {
    title: w.title,
    description,
    openGraph: { title: w.title, description, images: w.coverUrl ? [{ url: w.coverUrl }] : undefined, type: "website" },
  };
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

  // sem código: é a página de inscrição (endereço dos anúncios)
  if (!sp.id) {
    const notice =
      sp.aviso === "link"
        ? "Não encontramos sua inscrição nesta aula. Preencha abaixo para liberar seu acesso agora."
        : sp.aviso === "email"
          ? "Esse e-mail ainda não está inscrito nesta aula. Preencha abaixo para liberar seu acesso agora."
          : undefined;
    const utm = Object.fromEntries(
      Object.entries(sp).filter(([k, v]) => k.startsWith("utm_") && typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 200)]),
    );
    return <RegistrationView w={w} utm={utm} notice={notice} />;
  }

  const access = await resolveAccess(w, sp.id, "aula");
  // link sem inscrição válida (código errado, cortado ou de outra pessoa): vai para a inscrição com aviso
  if (access.kind === "ask-email") redirect(`/${w.slug}?aviso=link`);
  if (access.kind === "expired") {
    if (w.expiredRedirectUrl) redirect(w.expiredRedirectUrl);
    return <Notice title="O prazo para assistir esta aula terminou" />;
  }
  const r = access.registration.r;
  // sala de espera: escolheu um horário, abriu o link antes dele e ainda não começou a aula.
  // "Começar agora" (agora=1) libera; quem já abriu a aula uma vez não volta para a espera.
  if (w.waitingRoom && r.reminderAt && r.reminderAt.getTime() > Date.now() && !r.firstOpenAt && sp.agora !== "1") {
    return <WaitingView webinar={w} startsAt={r.reminderAt} startHref={`/${w.slug}?id=${r.code}&agora=1`} />;
  }
  return <LessonView webinar={w} mode="aula" registration={r} />;
}
