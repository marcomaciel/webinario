import { notFound } from "next/navigation";
import { EmailForm } from "@/components/LessonView";
import { Shell } from "@/components/public/Shell";
import { webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ nao?: string }> };

export default async function Acesso({ params, searchParams }: P) {
  const { slug } = await params;
  if (!isValidSlug(slug)) notFound();
  const w = await webinarBySlug(slug);
  if (!w || w.status === "rascunho") notFound();
  const nao = (await searchParams).nao;
  return (
    <Shell w={w}>
      <EmailForm slug={w.slug} message={nao ? "Não encontramos inscrição com esse e-mail." : undefined} />
    </Shell>
  );
}
