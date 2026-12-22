import { notFound } from "next/navigation";
import { LocalTime } from "@/components/public/LocalTime";
import { Shell } from "@/components/public/Shell";
import { googleCalendarUrl } from "@/lib/calendar";
import { isValidCode } from "@/lib/codes";
import { findByCode, webinarBySlug } from "@/lib/registration";
import { appUrl } from "@/lib/settings";
import { isValidSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ id?: string }> };

/** Depois de escolher o horário: confirma, oferece agenda e o botão para começar agora. */
export default async function Confirmado({ params, searchParams }: P) {
  const { slug } = await params;
  const { id } = await searchParams;
  if (!isValidSlug(slug) || !isValidCode(id)) notFound();
  const w = await webinarBySlug(slug);
  if (!w || w.status === "rascunho") notFound();
  const row = await findByCode(w.id, id);
  if (!row) notFound();
  const link = `${await appUrl()}/${w.slug}?id=${row.r.code}`;
  const at = row.r.reminderAt;

  return (
    <Shell w={w}>
      <main className="pub-main">
        <div className="card confirm">
          <h1>Pronto{row.l.name ? `, ${row.l.name.split(" ")[0]}` : ""}!</h1>
          {at ? (
            <>
              <p>
                Sua aula está marcada para <strong><LocalTime iso={at.toISOString()} fallback={formatBrt(at)} /></strong>. No horário, você
                recebe o link no seu WhatsApp.
              </p>
              <div className="row-buttons">
                <a className="btn-outline" href={googleCalendarUrl(w, at, link)} target="_blank" rel="noopener">
                  Adicionar ao Google Agenda
                </a>
                <a className="btn-outline" href={`/${w.slug}/agenda.ics?id=${row.r.code}`}>
                  Adicionar ao calendário (Apple, Outlook)
                </a>
              </div>
            </>
          ) : (
            <p>Sua inscrição está confirmada.</p>
          )}
          <p>Se der para assistir antes, a aula já está liberada:</p>
          <a className="cta" href={`/${w.slug}?id=${row.r.code}`}>
            Começar agora
          </a>
        </div>
      </main>
    </Shell>
  );
}

function formatBrt(d: Date) {
  const tz = { timeZone: "America/Sao_Paulo" } as const;
  return `${d.toLocaleDateString("pt-BR", { ...tz, weekday: "long", day: "2-digit", month: "2-digit" })} às ${d.toLocaleTimeString("pt-BR", { ...tz, hour: "2-digit", minute: "2-digit" })}`;
}

