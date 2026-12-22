import { notFound, redirect } from "next/navigation";
import { EmailForm, LessonView, Notice } from "@/components/LessonView";
import { Shell } from "@/components/public/Shell";
import { resolveAccess } from "@/lib/lesson-access";
import { webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export default async function ReplayPage({ params, searchParams }: P) {
  const { slug } = await params;
  const sp = await searchParams;
  if (!isValidSlug(slug)) notFound();
  const w = await webinarBySlug(slug);
  if (!w || w.status === "rascunho") notFound();

  const access = await resolveAccess(w, sp.id, "replay");
  if (access.kind === "ask-email")
    return (
      <Shell w={w}>
        <EmailForm slug={w.slug} message={access.message} />
      </Shell>
    );
  if (access.kind === "expired" || w.status === "encerrado") {
    if (w.expiredRedirectUrl) redirect(w.expiredRedirectUrl);
    return <Notice title="O replay não está mais disponível" />;
  }
  return <LessonView webinar={w} mode="replay" registration={access.registration.r} />;
}
