"use client";
import { useEffect, useState } from "react";

function left(target: number) {
  return Math.max(0, Math.floor((target - Date.now()) / 1000));
}
function pad(n: number) {
  return (n < 10 ? "0" : "") + n;
}

/** Contagem até o horário escolhido (no fuso do aparelho). No zero, abre a aula sozinha. */
export function WaitingCountdown({ iso, startHref }: { iso: string; startHref: string }) {
  const target = new Date(iso).getTime();
  const [secs, setSecs] = useState<number | null>(null);
  const [when, setWhen] = useState("");

  useEffect(() => {
    const d = new Date(iso);
    const today = new Date().toDateString() === d.toDateString();
    const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    setWhen(today ? `hoje às ${time}` : `${d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })} às ${time}`);
    const tick = () => {
      const s = left(target);
      setSecs(s);
      if (s === 0) {
        clearInterval(timer);
        window.location.replace(startHref);
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [iso, target, startHref]);

  let text = "";
  if (secs !== null) {
    const d = Math.floor(secs / 86400), h = Math.floor((secs % 86400) / 3600), m = Math.floor((secs % 3600) / 60), s = secs % 60;
    text = `${d ? `${d}d ` : ""}${h || d ? `${pad(h)}:` : ""}${pad(m)}:${pad(s)}`;
  }

  return (
    <div className="waiting-box">
      <p className="waiting-label">Sua aula começa em</p>
      <p className="waiting-clock" aria-live="off">{text || "\u00a0"}</p>
      {when && <p className="waiting-when">Marcada para {when}. Deixe esta página aberta: a aula abre sozinha.</p>}
      <a className="waiting-start" href={startHref}>
        Começar agora
      </a>
    </div>
  );
}
