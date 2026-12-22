"use client";
import { useEffect, useState } from "react";

/** Mostra a data no fuso do aparelho (o servidor renderiza em horário de Brasília até o navegador assumir). */
export function LocalTime({ iso, fallback }: { iso: string; fallback: string }) {
  const [text, setText] = useState(fallback);
  useEffect(() => {
    const d = new Date(iso);
    setText(
      `${d.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`,
    );
  }, [iso]);
  return <time dateTime={iso}>{text}</time>;
}
