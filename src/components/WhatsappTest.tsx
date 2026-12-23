"use client";

import { useEffect, useState } from "react";
import { getWaButtonFormat, llWhatsappNumbers, llWhatsappSend, llWhatsappTemplates, setWaButtonFormat, type RawResult } from "@/app/admin/actions";
import { messageVars, parseTemplates, WA_BUTTON_FORMATS, type WaButtonFormat } from "@/lib/whatsapp";


function pretty(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Procura números (strings de 10 a 15 dígitos) em qualquer formato de resposta. */
function findNumbers(text: string): string[] {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string" || typeof v === "number") {
      const d = String(v).replace(/\D/g, "");
      if (d.length >= 10 && d.length <= 15 && /^\+?[\d\s()-]+$/.test(String(v))) out.add(d);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  try {
    walk(JSON.parse(text));
  } catch {}
  return [...out];
}

function Raw({ r, label }: { r: RawResult | null; label: string }) {
  if (!r) return null;
  return (
    <div style={{ marginTop: 10 }}>
      {r.request && (
        <>
          <p className="hint">Enviado:</p>
          <pre className="small raw">{r.request}</pre>
        </>
      )}
      <p className="hint">
        {label}: {r.status ? `HTTP ${r.status}` : "não chegou à Leadlovers"}
      </p>
      <pre className="small raw">{pretty(r.text) || "(resposta vazia)"}</pre>
    </div>
  );
}

export function WhatsappTest() {
  const [busy, setBusy] = useState("");
  const [numbersRes, setNumbersRes] = useState<RawResult | null>(null);
  const [tplRes, setTplRes] = useState<RawResult | null>(null);
  const [sendRes, setSendRes] = useState<RawResult | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [type, setType] = useState<"Text" | "Template">("Text");
  const [text, setText] = useState("Teste do sistema de aulas. Pode ignorar esta mensagem.");
  const [templateId, setTemplateId] = useState("");
  const [fields, setFields] = useState("");
  const [buttonFields, setButtonFields] = useState("");

  const numbers = numbersRes ? findNumbers(numbersRes.text) : [];
  const templates = (() => {
    try {
      return tplRes ? parseTemplates(JSON.parse(tplRes.text)).filter((t) => t.status.toUpperCase() === "APPROVED") : [];
    } catch {
      return [];
    }
  })();
  const tpl = templates.find((t) => t.id === templateId);
  const [format, setFormat] = useState<WaButtonFormat>("lista");
  const [appFormat, setAppFormat] = useState<WaButtonFormat | null>(null);
  const [link, setLink] = useState("");
  useEffect(() => {
    getWaButtonFormat().then((f) => {
      setAppFormat(f);
      setFormat(f);
    });
  }, []);

  /** Monta Fields e ButtonFields do template escolhido no formato escolhido (texto de teste no corpo, link no botão). */
  function fill(f: WaButtonFormat = format) {
    if (!tpl) return;
    const values: Record<string, string> = {};
    for (const v of tpl.vars) {
      if (v.key.startsWith("button.")) {
        const tail = link && v.prefix && link.startsWith(v.prefix) ? link.slice(v.prefix.length) : link.replace(/^https?:\/\/[^/]+\//, "");
        values[v.key] = tail || "teste";
      } else values[v.key] = `Teste ${v.key}`;
    }
    const out = messageVars(values, f);
    setFields(out.Fields ? JSON.stringify(out.Fields) : "");
    setButtonFields(out.ButtonFields ? JSON.stringify(out.ButtonFields) : "");
  }
  const sentOk = (() => {
    try {
      return !!sendRes && sendRes.status === 200 && !!JSON.parse(sendRes.text)?.Messages?.[0]?.success;
    } catch {
      return false;
    }
  })();

  async function run<T>(key: string, fn: () => Promise<T>) {
    setBusy(key);
    try {
      return await fn();
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="wa-test">
      <fieldset>
        <legend>1. Números da conta</legend>
        <button type="button" disabled={!!busy} onClick={() => run("n", async () => setNumbersRes(await llWhatsappNumbers()))}>
          {busy === "n" ? "Consultando..." : "Listar números (GET zaplovers/numbers)"}
        </button>
        <Raw r={numbersRes} label="Resposta" />
      </fieldset>

      <fieldset>
        <legend>2. Número remetente e templates</legend>
        <label>
          Número remetente (DDI + DDD + número)
          {numbers.length > 0 ? (
            <select value={from} onChange={(e) => setFrom(e.target.value)}>
              <option value="">Escolha</option>
              {numbers.map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          ) : (
            <input value={from} onChange={(e) => setFrom(e.target.value)} inputMode="numeric" placeholder="5511999990000" />
          )}
        </label>
        <button type="button" disabled={!!busy || !from} onClick={() => run("t", async () => setTplRes(await llWhatsappTemplates(from)))}>
          {busy === "t" ? "Consultando..." : "Listar templates aprovados deste número"}
        </button>
        <Raw r={tplRes} label="Resposta" />
      </fieldset>

      <fieldset>
        <legend>3. Enviar mensagem de teste</legend>
        <label>
          Enviar para (DDI + DDD + número)
          <input value={to} onChange={(e) => setTo(e.target.value)} inputMode="numeric" placeholder="5511999990000" />
        </label>
        <div className="row">
          <label><input type="radio" checked={type === "Text"} onChange={() => setType("Text")} /> Texto</label>
          <label><input type="radio" checked={type === "Template"} onChange={() => setType("Template")} /> Template</label>
        </div>
        {type === "Template" && (
          <>
            <label>
              Template
              {templates.length > 0 ? (
                <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
                  <option value="">Escolha</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>{`${t.name} (${t.language})${t.buttons.length ? `, ${t.buttons.length} botão(ões)` : ""}`}</option>
                  ))}
                </select>
              ) : (
                <input value={templateId} onChange={(e) => setTemplateId(e.target.value)} placeholder="id do template (liste no passo 2)" />
              )}
            </label>
            {tpl && (
              <div className="wa-helper">
                {tpl.body && <pre className="small raw">{tpl.body}</pre>}
                {tpl.buttons.map((b, i) => (
                  <p key={i} className="hint">
                    Botão "{b.text}" {b.url ? `abre ${b.url}` : `(${b.type.toLowerCase()})`}
                  </p>
                ))}
                {tpl.vars.some((v) => v.key.startsWith("button.")) && (
                  <>
                    <label>
                      Link completo para o botão (o final dele vai na variável)
                      <input value={link} onChange={(e) => setLink(e.target.value)} />
                    </label>
                    <label>
                      Formato das variáveis de botão
                      <select value={format} onChange={(e) => { const f = e.target.value as WaButtonFormat; setFormat(f); fill(f); }}>
                        {Object.entries(WA_BUTTON_FORMATS).map(([k, l]) => (
                          <option key={k} value={k}>{l}</option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                <button type="button" className="secondary" onClick={() => fill()}>
                  Preencher Fields e ButtonFields com este template
                </button>
              </div>
            )}
            <label>
              Fields (JSON, opcional: variáveis do template)
              <textarea rows={3} value={fields} onChange={(e) => setFields(e.target.value)} placeholder='{"1": "Maria"}' />
            </label>
            <label>
              ButtonFields (JSON, opcional: variáveis dos botões)
              <textarea rows={2} value={buttonFields} onChange={(e) => setButtonFields(e.target.value)} placeholder='[{"1": "abc123"}]' />
            </label>
          </>
        )}
        {type === "Text" && (
          <label>
            Texto
            <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
        )}
        <button
          type="button"
          disabled={!!busy || !from || !to}
          onClick={() => run("s", async () => setSendRes(await llWhatsappSend({ from, to, type, text: type === "Text" ? text : "", templateId, fields, buttonFields })))}
        >
          {busy === "s" ? "Enviando..." : "Enviar mensagem de teste"}
        </button>
        <p className="hint">Envia uma mensagem de verdade para o número acima, uma vez por clique.</p>
        <Raw r={sendRes} label="Resposta" />
        {sentOk && type === "Template" && tpl?.vars.some((v) => v.key.startsWith("button.")) && (
          <p className="hint">
            Chegou com o link certo no botão?{" "}
            <button type="button" className="secondary" onClick={async () => setAppFormat(await setWaButtonFormat(format))}>
              Usar o formato {WA_BUTTON_FORMATS[format]} no app
            </button>
          </p>
        )}
        {appFormat && <p className="hint">Formato de botão usado pelo app hoje: {WA_BUTTON_FORMATS[appFormat]}</p>}
      </fieldset>
    </div>
  );
}
