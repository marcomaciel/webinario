"use client";
import { useActionState, useState, useTransition } from "react";
import { loadDynamicFields, saveSettings } from "../../actions";

type V = { linkFieldId: string; appUrl: string; alertEmail: string };

export function SettingsForm({ values }: { values: V }) {
  const [state, action, pending] = useActionState(saveSettings, undefined);
  const [fields, setFields] = useState("");
  const [loading, start] = useTransition();
  return (
    <form action={action}>
      {state && "error" in state && <div className="errors">{state.error}</div>}
      {state && "ok" in state && <div className="ok">{state.ok}</div>}
      <fieldset>
        <legend>Geral</legend>
        <div className="grid">
          <label>
            Endereço da aula
            <input name="appUrl" defaultValue={values.appUrl} placeholder="https://aula.universidadereiki.com" />
            <span className="hint">Usado para montar o link pessoal. Vazio = APP_URL do servidor.</span>
          </label>
          <label>
            E-mail que recebe os alertas
            <input name="alertEmail" type="email" defaultValue={values.alertEmail} />
          </label>
          <label>
            Id do campo dinâmico do link (Leadlovers)
            <input name="linkFieldId" defaultValue={values.linkFieldId} inputMode="numeric" />
            <span className="hint">Crie na Leadlovers um campo dinâmico (ex.: link_aula) e informe o id dele.</span>
          </label>
        </div>
        <p>
          <button type="button" className="secondary" disabled={loading} onClick={() => start(async () => setFields((await loadDynamicFields()).text))}>
            {loading ? "Buscando..." : "Buscar campos dinâmicos na Leadlovers"}
          </button>
        </p>
        {fields && <pre className="small" style={{ maxHeight: 300 }}>{fields}</pre>}
      </fieldset>
      <button disabled={pending}>{pending ? "Salvando..." : "Salvar"}</button>
    </form>
  );
}
