"use client";

import { useState } from "react";
import { llWhatsappNumbers, llWhatsappSend, llWhatsappTemplates, type RawResult } from "@/app/admin/actions";

type Tpl = { id: string; name: string; status: string; language: string };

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

function findTemplates(text: string): Tpl[] {
  try {
    const d = JSON.parse(text);
    const arr: unknown[] = Array.isArray(d) ? d : (d?.templates ?? d?.Templates ?? []);
    return arr.map((t) => {
      const o = t as Record<string, unknown>;
      return { id: String(o.id ?? o.Id ?? ""), name: String(o.name ?? o.Name ?? ""), status: String(o.status ?? o.Status ?? ""), language: String(o.language ?? o.Language ?? "") };
    }).filter((t) => t.id);
  } catch {
    return [];
  }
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
  const templates = tplRes ? findTemplates(tplRes.text) : [];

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
                    <option key={t.id} value={t.id}>{`${t.name} (${t.language}, ${t.status})`}</option>
                  ))}
                </select>
              ) : (
                <input value={templateId} onChange={(e) => setTemplateId(e.target.value)} placeholder="id do template (liste no passo 2)" />
              )}
            </label>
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
      </fieldset>
    </div>
  );
}
