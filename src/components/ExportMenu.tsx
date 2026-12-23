"use client";

import { useEffect, useRef } from "react";

/** Menu "Exportar": fecha ao clicar fora, ao apertar Esc ou ao escolher uma opção. */
export function ExportMenu({ id }: { id: number }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);
  const done = () => {
    if (ref.current) ref.current.open = false;
  };
  return (
    <details className="menu" ref={ref}>
      <summary>Exportar</summary>
      <div className="menu-pop">
        <a href={`/admin/webinars/${id}/exportar`} onClick={done}>
          Só o cadastro (JSON)
        </a>
        <a href={`/admin/webinars/${id}/exportar?inscritos=1`} onClick={done}>
          Cadastro, inscritos e histórico (JSON)
          <span className="hint">Tem dados pessoais: nome, e-mail e WhatsApp. Guarde com cuidado.</span>
        </a>
      </div>
    </details>
  );
}
