/* eslint-disable @next/next/no-img-element */
import type { Webinar } from "@/db/schema";

export function LearnList({ w }: { w: Webinar }) {
  if (!w.learnItems.length) return null;
  return (
    <section className="block">
      <h2>O que você vai aprender</h2>
      <ul className="checks">
        {w.learnItems.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </section>
  );
}

export function Presenter({ w, compact }: { w: Webinar; compact?: boolean }) {
  if (!w.presenterName && !w.presenterBio) return null;
  return (
    compact ? (
      // cartão ao lado do vídeo: foto e nome numa linha, bio embaixo ocupando a largura toda
      <section className="presenter compact">
        <div className="presenter-head">
          {w.presenterPhotoUrl && <img src={w.presenterPhotoUrl} alt={w.presenterName} />}
          <div>
            <span className="presenter-label">Com</span>
            {w.presenterName && <strong>{w.presenterName}</strong>}
          </div>
        </div>
        {w.presenterBio && <p>{w.presenterBio}</p>}
      </section>
    ) : (
      <section className="block presenter">
        {w.presenterPhotoUrl && <img src={w.presenterPhotoUrl} alt={w.presenterName} />}
        <div>
          <h2>Quem vai conduzir a aula</h2>
          {w.presenterName && <strong>{w.presenterName}</strong>}
          {w.presenterBio && <p>{w.presenterBio}</p>}
        </div>
      </section>
    )
  );
}

export function Testimonials({ w }: { w: Webinar }) {
  if (!w.testimonials.length) return null;
  return (
    <section className="block">
      <h2>O que dizem os alunos</h2>
      <div className="testimonials">
        {w.testimonials.map((t, i) => (
          <figure key={i}>
            <blockquote>{t.text}</blockquote>
            <figcaption>
              {t.photoUrl && <img src={t.photoUrl} alt="" />}
              {t.name}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Faq({ w }: { w: Webinar }) {
  if (!w.faq.length) return null;
  return (
    <section className="block">
      <h2>Perguntas frequentes</h2>
      {w.faq.map((f, i) => (
        <details key={i} className="faq">
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </section>
  );
}

/** Blocos de venda em campos: o que está incluído, bônus e garantia. */
export function SalesBlocks({ w }: { w: Webinar }) {
  const has = w.offerBullets.length || w.bonuses.length || w.guaranteeText;
  if (!has) return null;
  return (
    <>
      {w.offerBullets.length > 0 && (
        <section className="block">
          <h2>{w.productName ? `O que está incluído em ${w.productName}` : "O que está incluído"}</h2>
          <ul className="checks">
            {w.offerBullets.map((b, i) => (
              <li key={i}>{b}</li>
            ))}
          </ul>
        </section>
      )}
      {w.bonuses.length > 0 && (
        <section className="block">
          <h2>Bônus</h2>
          <div className="bonuses">
            {w.bonuses.map((b, i) => (
              <div key={i} className="bonus">
                <strong>{b.title}</strong>
                {b.text && <p>{b.text}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
      {w.guaranteeText && (
        <section className="block guarantee">
          <h2>Garantia</h2>
          <p>{w.guaranteeText}</p>
        </section>
      )}
    </>
  );
}
