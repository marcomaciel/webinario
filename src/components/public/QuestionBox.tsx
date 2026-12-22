"use client";

import { useState } from "react";

declare global {
  interface Window {
    __wbTime?: number;
  }
}

/** Perguntas de verdade, respondidas depois por WhatsApp ou e-mail (no lugar de chat simulado). */
export function QuestionBox({ slug, code, mode, preview }: { slug: string; code: string; mode: string; preview: boolean }) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<"" | "enviando" | "ok" | "erro">("");

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    if (preview) {
      setStatus("ok");
      return;
    }
    setStatus("enviando");
    try {
      const res = await fetch("/api/perguntas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, code, mode, text, second: Math.floor(window.__wbTime ?? 0) }),
      });
      if (!res.ok) throw new Error();
      setText("");
      setStatus("ok");
    } catch {
      setStatus("erro");
    }
  }

  return (
    <section className="block questions">
      <h2>Ficou com alguma dúvida?</h2>
      <p className="small">Escreva aqui. A resposta chega pelo seu WhatsApp ou e-mail.</p>
      <form onSubmit={send}>
        <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder="Sua pergunta" />
        <button type="submit" className="cta small-cta" disabled={status === "enviando" || !text.trim()}>
          {status === "enviando" ? "Enviando..." : "Enviar pergunta"}
        </button>
      </form>
      {status === "ok" && <p className="form-ok">Recebemos sua pergunta. Você vai receber a resposta em breve.</p>}
      {status === "erro" && <p className="form-error">Não conseguimos enviar agora. Tente de novo em instantes.</p>}
    </section>
  );
}
