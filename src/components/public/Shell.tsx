import type { Webinar } from "@/db/schema";
import { FONTS } from "@/lib/webinar-form";

/** Moldura das páginas públicas: cores, fonte e logo do webinário em variáveis de tema. */
export function Shell({ w, children }: { w: Webinar; children: React.ReactNode }) {
  const font = FONTS[w.fontFamily] ?? FONTS.marca;
  const style = {
    "--brand": w.colorPrimary,
    "--brand-accent": w.colorAccent,
    "--brand-bg": w.colorBackground,
    "--brand-font": font.css,
    "--brand-head": font.head ?? font.css,
  } as React.CSSProperties;
  return (
    <div className="pub" style={style}>
      {font.google && (
        <>
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
          <link rel="stylesheet" href={`https://fonts.googleapis.com/css2?family=${font.google}&display=swap`} />
        </>
      )}
      <header className="pub-header">
        {w.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={w.logoUrl} alt="Universidade Reiki" className="pub-logo" />
        ) : (
          <span className="pub-logo-text">Universidade Reiki</span>
        )}
      </header>
      {children}
      <footer className="pub-footer">Universidade Reiki · {new Date().getFullYear()}</footer>
    </div>
  );
}
