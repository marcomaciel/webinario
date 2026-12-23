"use client";

import { useState } from "react";
import { previewImportAction, runImportAction } from "@/app/admin/actions";
import type { ImportMode, ImportPlan } from "@/lib/webinar-io";

const fmt = (iso: string) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "");

export function ImportWebinar() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [mode, setMode] = useState<ImportMode>("novo");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ id?: number; error?: string } | null>(null);

  async function onFile(f: File | undefined) {
    setPlan(null);
    setResult(null);
    setConfirm(false);
    if (!f) return;
    setFileName(f.name);
    const t = await f.text();
    setText(t);
    setBusy(true);
    try {
      const p = await previewImportAction(t);
      setPlan(p);
      setMode(p.existing ? "copia" : "novo");
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    setBusy(true);
    try {
      setResult(await runImportAction(text, mode, confirm));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wa-test">
      <fieldset>
        <legend>1. Arquivo</legend>
        <input type="file" accept="application/json,.json" onChange={(e) => onFile(e.target.files?.[0])} />
        {busy && !plan && <p className="hint">Lendo {fileName}...</p>}
      </fieldset>

      {plan && !plan.ok && (
        <fieldset>
          <legend>Não dá para importar</legend>
          <ul className="err">
            {plan.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        </fieldset>
      )}

      {plan?.ok && (
        <fieldset>
          <legend>2. Resumo</legend>
          <ul className="import-summary">
            <li>
              <strong>{plan.title}</strong> em <code>/{plan.slug}</code>, exportado em {fmt(plan.exportedAt)}.
            </li>
            <li>
              {plan.registrations
                ? `${plan.registrations} inscrições de ${plan.leads} pessoas, com o histórico (marcos, aceite, UTM).`
                : "Só o cadastro, sem inscritos."}
            </li>
            {plan.existingLeads > 0 && (
              <li>{plan.existingLeads} dessas pessoas já existem neste servidor: nome e WhatsApp delas aqui ficam como estão.</li>
            )}
            {plan.codeConflicts > 0 && (
              <li className="err">Links pessoais já em uso neste servidor ({plan.codeConflicts}): ganham código novo, e os links antigos dessas pessoas não abrem este webinário.</li>
            )}
            {plan.pendingReminders > 0 && (
              <li>Lembretes ainda não enviados ({plan.pendingReminders}): não serão enviados daqui, porque importar não dispara nada.</li>
            )}
            {plan.images.length > 0 && (
              <li>
                Imagens: o arquivo guarda os endereços, não as imagens. Elas continuam valendo enquanto esses endereços estiverem no ar
                ({plan.images.length}: {plan.images.join(", ")}).
              </li>
            )}
            <li>Tokens, senhas e configurações do servidor não vão no arquivo: confira Configurações e o .env no servidor novo.</li>
          </ul>

          {plan.existing ? (
            <>
              <p>
                Já existe aqui <strong>{plan.existing.title}</strong> em <code>/{plan.slug}</code>, com {plan.existing.registrations} inscrições.
              </p>
              <div className="choices">
                <label>
                  <input type="radio" checked={mode === "copia"} onChange={() => setMode("copia")} /> Criar uma cópia em <code>/{plan.copySlug}</code>, como rascunho
                </label>
                <label>
                  <input type="radio" checked={mode === "substituir"} onChange={() => setMode("substituir")} /> Substituir o atual
                </label>
              </div>
              {mode === "copia" && plan.registrations > 0 && (
                <p className="hint">Na cópia, os inscritos ganham links novos (os do original continuam no original).</p>
              )}
              {mode === "substituir" && (
                <label className="err choice">
                  <input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} /> Entendo que{" "}
                  {plan.existing.title} e as {plan.existing.registrations} inscrições dele serão apagados e trocados pelo arquivo.
                </label>
              )}
            </>
          ) : (
            <p className="hint">O endereço /{plan.slug} está livre: o webinário entra com o mesmo endereço e os mesmos links pessoais.</p>
          )}

          <button type="button" disabled={busy || (mode === "substituir" && !confirm) || !!result?.id} onClick={run}>
            {busy ? "Importando..." : "Importar"}
          </button>
          {result?.error && <p className="err">{result.error}</p>}
          {result?.id && (
            <p className="ok">
              Importado. <a href={`/admin/webinars/${result.id}`}>Abrir o webinário</a>
            </p>
          )}
        </fieldset>
      )}
    </div>
  );
}
