/* eslint-disable @next/next/no-img-element */
import type { Webinar } from "@/db/schema";
import { formToken } from "@/lib/formtoken";
import { LearnList, Presenter } from "./Blocks";
import { Shell } from "./Shell";
import { SignupForm } from "./SignupForm";
import { PlayerEmbed } from "./PlayerEmbed";

export function RegistrationView({ w, utm, preview, notice }: { w: Webinar; utm: Record<string, string>; preview?: boolean; notice?: string }) {
  const hasMedia = !!(w.regVturbPlayer || w.coverUrl);
  return (
    <Shell w={w}>
      {preview && <div className="preview-bar">Pré-visualização da inscrição: o envio funciona só com o webinário ativo.</div>}
      <main className="pub-main">
        {notice && (
          <div className="notice-bar" role="status">
            {notice}
          </div>
        )}
        <section className="hero">
          <div className="hero-media">
            <span className="kicker">Aula gratuita · assista agora</span>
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
            <h2>Garanta seu acesso</h2>
            <p className="form-lead">
              Preencha e libere seu acesso agora mesmo.{w.consentMode === "caixa" && " O link da aula também vai para o seu e-mail."}
            </p>
            <SignupForm
              slug={w.slug}
              token={formToken()}
              utm={utm}
              consentText={w.consentText}
              consentMode={w.consentMode}
              noticeText={w.noticeText}
              buttonLabel={w.regButtonLabel}
              remindersEnabled={w.remindersEnabled}
              reminderTimes={w.reminderTimes}
              reminderOptions={w.reminderOptions}
            />
            <ul className="trust">
              <li>100% gratuito</li>
              <li>Sem spam</li>
              <li>Acesso imediato</li>
            </ul>
            <p className="small already">
              Já se inscreveu? <a href={`/${w.slug}/acesso`}>Acesse sua aula</a>
            </p>
          </div>
        </section>
        {hasMedia && <LearnList w={w} />}
        {hasMedia && <Presenter w={w} />}
      </main>
    </Shell>
  );
}
