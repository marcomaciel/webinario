/* eslint-disable @next/next/no-img-element */
import type { Webinar } from "@/db/schema";
import { formToken } from "@/lib/formtoken";
import { Faq, LearnList, Presenter, Testimonials } from "./Blocks";
import { Shell } from "./Shell";
import { SignupForm } from "./SignupForm";
import { PlayerEmbed } from "./PlayerEmbed";

export function RegistrationView({ w, utm, preview }: { w: Webinar; utm: Record<string, string>; preview?: boolean }) {
  const hasMedia = !!(w.regVturbPlayer || w.coverUrl);
  return (
    <Shell w={w}>
      {preview && <div className="preview-bar">Pré-visualização da inscrição: o envio funciona só com o webinário ativo.</div>}
      <main className="pub-main">
        <section className="hero">
          <div className="hero-media">
            <h1>{w.title}</h1>
            {w.regSubtitle && <p className="subtitle">{w.regSubtitle}</p>}
            {w.regVturbPlayer ? (
              <PlayerEmbed account={w.regVturbAccount} player={w.regVturbPlayer} />
            ) : w.coverUrl ? (
              <img className="cover" src={w.coverUrl} alt="" />
            ) : (
              // sem vídeo nem capa: o conteúdo sobe para o lado do formulário, sem espaço vazio
              <>
                <LearnList w={w} />
                <Presenter w={w} compact />
              </>
            )}
          </div>
          <div className="hero-form card">
            <h2>Inscrição gratuita</h2>
            <SignupForm
              slug={w.slug}
              token={formToken()}
              utm={utm}
              consentText={w.consentText}
              buttonLabel={w.regButtonLabel}
              remindersEnabled={w.remindersEnabled}
            />
            <p className="small">
              Já se inscreveu? <a href={`/${w.slug}/acesso`}>Acesse sua aula</a>
            </p>
          </div>
        </section>
        {hasMedia && <LearnList w={w} />}
        {hasMedia && <Presenter w={w} />}
        <Testimonials w={w} />
        <Faq w={w} />
      </main>
    </Shell>
  );
}
