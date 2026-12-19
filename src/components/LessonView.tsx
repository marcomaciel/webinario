import type { Webinar } from "@/db/schema";
import { cleanSalesHtml } from "@/lib/sanitize";

type Props = {
  webinar: Webinar;
  mode: "aula" | "replay";
  code: string | null; // null = pré-visualização (não grava nada)
  preview?: boolean;
};

/**
 * Página da aula/replay. O HTML do player é gerado aqui a partir dos IDs validados
 * (nunca do embed colado). O rastreamento fica em /tracker.js, sem React no cliente.
 */
export function LessonView({ webinar: w, mode, code, preview }: Props) {
  const isReplay = mode === "replay";
  const account = isReplay && w.replayVturbPlayer ? w.replayVturbAccount : w.lessonVturbAccount;
  const player = isReplay && w.replayVturbPlayer ? w.replayVturbPlayer : w.lessonVturbPlayer;
  const scriptUrl = `https://scripts.converteai.net/${account}/players/${player}/v4/player.js`;
  const salesHtml = cleanSalesHtml(isReplay ? w.replaySalesHtml : w.lessonSalesHtml);
  const hideSales = !isReplay && w.revealSalesAtOffer && w.offerSecond > 0;
  const showButton = isReplay && w.replayShowOffer && !!w.checkoutUrl;

  return (
    <>
      <link rel="preload" href={scriptUrl} as="script" />
      <link rel="preload" href="https://scripts.converteai.net/lib/js/smartplayer-wc/v4/smartplayer.js" as="script" />
      <link rel="dns-prefetch" href="https://cdn.converteai.net" />
      <link rel="dns-prefetch" href="https://scripts.converteai.net" />
      <link rel="dns-prefetch" href="https://images.converteai.net" />
      <link rel="dns-prefetch" href="https://api.vturb.com.br" />
      {preview && <div className="preview-bar">Pré-visualização ({mode}): nada é gravado nem enviado à Leadlovers.</div>}
      <main className="wrap lesson">
        <h1>{w.title}</h1>
        {/* O script do VTurb mexe no elemento antes do React hidratar; a diferença é esperada. */}
        <div
          className="player"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `<vturb-smartplayer id="vid-${player}" style="display:block;margin:0 auto;width:100%"></vturb-smartplayer>`,
          }}
        />
        <div
          id="wb"
          hidden
          data-mode={mode}
          data-slug={w.slug}
          data-code={code ?? ""}
          data-preview={preview ? "1" : ""}
          data-duration={isReplay ? 0 : w.lessonDurationSeconds}
          data-offer={isReplay ? 0 : w.offerSecond}
          data-marks={isReplay ? "" : w.percentMarks.join(",")}
        />
        {(salesHtml || showButton) && (
          <section id="wb-sales" className="sales" hidden={hideSales}>
            {showButton && (
              <a className="cta" href={w.checkoutUrl} target="_blank" rel="noopener noreferrer">
                {w.buttonLabel}
              </a>
            )}
            {isReplay && w.offerText && <p style={{ textAlign: "center" }}>{w.offerText}</p>}
            <div dangerouslySetInnerHTML={{ __html: salesHtml }} />
          </section>
        )}
      </main>
      <script src={scriptUrl} async />
      <script src="/tracker.js" defer />
    </>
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
    </Notice>
  );
}
