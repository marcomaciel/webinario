import type { Registration, Webinar } from "@/db/schema";
import { cleanSalesHtml } from "@/lib/sanitize";
import { offerDeadline, offerExpired } from "@/lib/offer";
import { Faq, Presenter, SalesBlocks, Testimonials } from "./public/Blocks";
import { PlayerEmbed } from "./public/PlayerEmbed";
import { Shell } from "./public/Shell";
import { WaitingCountdown } from "./public/WaitingCountdown";

type Props = {
  webinar: Webinar;
  mode: "aula" | "replay";
  registration: Registration | null; // null = pré-visualização (não grava nada)
  preview?: boolean;
};

/**
 * Os elementos que o /tracker.js mexe (oferta, contador, painel lateral, vendas) têm suppressHydrationWarning:
 * o script pode rodar antes de o React hidratar, e sem isso o React refaz a página inteira e o player do VTurb some.
 *
 * Página da aula/replay. Computador: vídeo à esquerda e, ao lado, a apresentadora; no minuto da oferta
 * o painel lateral vira a oferta, sem cobrir o vídeo. Celular: tudo em coluna, oferta logo abaixo do vídeo.
 * O rastreamento fica em /tracker.js.
 */
export function LessonView({ webinar: w, mode, registration: r, preview }: Props) {
  const isReplay = mode === "replay";
  const account = isReplay && w.replayVturbPlayer ? w.replayVturbAccount : w.lessonVturbAccount;
  const player = isReplay && w.replayVturbPlayer ? w.replayVturbPlayer : w.lessonVturbPlayer;
  const salesHtml = cleanSalesHtml(isReplay ? w.replaySalesHtml : w.lessonSalesHtml);
  const offerFromStart = isReplay || w.offerSecond === 0;
  const showOffer = isReplay ? w.replayShowOffer && !!w.checkoutUrl : !!w.checkoutUrl;
  const hideSales = !isReplay && w.revealSalesAtOffer && w.offerSecond > 0;
  const deadline = r ? offerDeadline(w, r) : null;
  const expired = r ? offerExpired(w, r) : false;
  const buyHref = r ? `/${w.slug}/comprar?id=${r.code}` : w.checkoutUrl;
  // dúvida na hora da oferta: só com número de atendimento configurado
  const helpHref = !w.supportWhatsapp
    ? ""
    : r
      ? `/${w.slug}/duvida?id=${r.code}`
      : `https://wa.me/${w.supportWhatsapp}?text=${encodeURIComponent(w.supportMessage || `Olá! Estou na aula "${w.title}" e tenho uma dúvida.`)}`;
  const help = helpHref ? (
    <a className="btn-wa" href={helpHref} target="_blank" rel="noopener">
      {w.supportButtonLabel}
    </a>
  ) : null;

  return (
    <Shell w={w}>
      {preview && (
        <div className="preview-bar">
          Pré-visualização ({mode}): nada é gravado nem enviado à Leadlovers.
          {!isReplay && !offerFromStart && (
            <span className="preview-switch">
              <button type="button" data-wb-preview="inicio">Início da aula</button>
              <button type="button" data-wb-preview="oferta">Na hora da oferta</button>
              {w.remindersEnabled && w.waitingRoom && <a href={`/admin/preview/${w.id}?espera=1`}>Sala de espera</a>}
            </span>
          )}
          {!isReplay && offerFromStart && <> Minuto da oferta em 0:00: a oferta aparece desde o início.</>}
        </div>
      )}
      <main className="pub-main lesson">
        <header className="lesson-head">
          <span className="kicker">{isReplay ? "Replay da aula" : "Sua aula"}</span>
          <h1>{w.title}</h1>
        </header>
        <div className="lesson-grid">
          <div className="lesson-video">
            <PlayerEmbed account={account} player={player} />
          </div>
          <aside className="lesson-side">
            {showOffer && (
              <div id="wb-offer" className="offer-card" hidden={!offerFromStart} suppressHydrationWarning>
                {w.productName && <h2>{w.productName}</h2>}
                {w.offerText && <p>{w.offerText}</p>}
                {w.offerDeadlineHours > 0 && (
                  <p
                    suppressHydrationWarning
                    id="wb-countdown"
                    className={expired ? "countdown over" : "countdown"}
                    data-deadline={deadline?.toISOString() ?? ""}
                    data-hours={w.offerDeadlineHours}
                    data-has-normal={w.normalPriceUrl ? "1" : ""}
                  >
                    {expired ? "A condição especial terminou." : "Condição especial por tempo limitado."}
                  </p>
                )}
                <a className="cta" href={buyHref} target="_blank" rel="noopener">
                  {w.buttonLabel}
                </a>
                {help}
              </div>
            )}
            <div id="wb-side-default" hidden={showOffer && offerFromStart} suppressHydrationWarning>
              <Presenter w={w} compact />
            </div>
          </aside>
        </div>
        <div
          id="wb"
          hidden
          data-mode={mode}
          data-slug={w.slug}
          data-code={r?.code ?? ""}
          data-preview={preview ? "1" : ""}
          data-duration={isReplay ? 0 : w.lessonDurationSeconds}
          data-offer={isReplay ? 0 : w.offerSecond}
          data-marks={isReplay ? "" : w.percentMarks.join(",")}
          data-offer-from-start={offerFromStart ? "1" : ""}
          data-hide-sales={hideSales ? "1" : ""}
        />
        <div id="wb-sales" hidden={hideSales} suppressHydrationWarning>
          <SalesBlocks w={w} />
          {salesHtml && <section className="block" dangerouslySetInnerHTML={{ __html: salesHtml }} />}
          <Testimonials w={w} />
          {showOffer && (
            <div className="sales-cta">
              <a className="cta" href={buyHref} target="_blank" rel="noopener">
                {w.buttonLabel}
              </a>
              {help}
            </div>
          )}
          <Faq w={w} />
        </div>
      </main>
      <script src="/tracker.js" defer />
    </Shell>
  );
}

/**
 * Sala de espera: quem escolheu um horário e abriu o link antes dele. Sem player (nada carrega nem toca escondido)
 * e sem /tracker.js (espiar a sala não conta como "abriu", então o lembrete continua saindo). No zero, abre a aula.
 */
export function WaitingView({ webinar: w, startsAt, startHref, preview }: { webinar: Webinar; startsAt: Date; startHref: string; preview?: boolean }) {
  const cover = /^https:\/\/[^"'()\s\\]+$/.test(w.coverUrl ?? "") ? w.coverUrl : "";
  return (
    <Shell w={w}>
      {preview && (
        <div className="preview-bar">
          Pré-visualização (sala de espera): contagem de teste de 1 minuto.
          <span className="preview-switch">
            <a href={startHref}>Início da aula</a>
          </span>
        </div>
      )}
      <main className="pub-main lesson">
        <header className="lesson-head">
          <span className="kicker">Sua aula</span>
          <h1>{w.title}</h1>
        </header>
        <div className="lesson-grid">
          <div className="lesson-video">
            <div className="waiting" style={cover ? { backgroundImage: `linear-gradient(rgba(20,16,24,.72), rgba(20,16,24,.72)), url("${cover}")` } : undefined}>
              <WaitingCountdown iso={startsAt.toISOString()} startHref={startHref} />
            </div>
          </div>
          <aside className="lesson-side">
            <Presenter w={w} compact />
          </aside>
        </div>
      </main>
    </Shell>
  );
}

export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="wrap">
      <div className="notice">
        <h2>{title}</h2>
        {children}
      </div>
    </main>
  );
}

export function EmailForm({ slug, message }: { slug: string; message?: string }) {
  return (
    <Notice title="Acesse sua aula">
      <p>{message ?? "Digite o e-mail que você usou na inscrição."}</p>
      <form className="inline" method="post" action={`/${slug}/entrar`}>
        <input type="email" name="e" required placeholder="seu@email.com" style={{ maxWidth: 280 }} />
        <button type="submit">Entrar</button>
      </form>
      <p className="hint">
        Ainda não se inscreveu? <a href={`/${slug}`}>Faça sua inscrição</a>
      </p>
    </Notice>
  );
}
