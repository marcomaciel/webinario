"use client";

import { useEffect, useState } from "react";
import { loadWaOptions } from "@/app/admin/actions";
import { prefixWarning, WA_SOURCES, type WaSource, type WaTemplateConfig, type WaTemplateInfo, type WaVar } from "@/lib/whatsapp";

type Props = { sender: string; welcome: string; reminder: string; appUrl: string; errors: Record<string, string | undefined> };

function parse(raw: string): WaTemplateConfig | null {
  try {
    return raw ? (JSON.parse(raw) as WaTemplateConfig) : null;
  } catch {
    return null;
  }
}

/** Sugestão de valor pela posição: 1 nome, 2 título, 3 horário (boas-vindas) ou link, 4 link. Ajustável no painel. */
function guess(kind: "welcome" | "reminder", key: string): WaSource {
  if (key.startsWith("button.")) return "link_final";
  const n = Number(key);
  const order: WaSource[] = kind === "welcome" ? ["primeiro_nome", "titulo", "horario", "link"] : ["primeiro_nome", "titulo", "link"];
  return order[n - 1] ?? "fixo";
}

function Message({
  kind,
  title,
  hint,
  templates,
  value,
  onChange,
  error,
  appUrl,
}: {
  appUrl: string;
  kind: "welcome" | "reminder";
  title: string;
  hint: string;
  templates: WaTemplateInfo[];
  value: WaTemplateConfig | null;
  onChange: (c: WaTemplateConfig | null) => void;
  error?: string;
}) {
  const tpl = templates.find((t) => t.id === value?.templateId);
  const missing = value && templates.length > 0 && !tpl;

  function pick(id: string) {
    const t = templates.find((x) => x.id === id);
    if (!t) return onChange(null);
    const vars: WaVar[] = t.vars.map((v) => {
      const old = value?.vars.find((o) => o.key === v.key);
      return old
        ? { ...old, label: v.label, prefix: v.prefix }
        : { key: v.key, label: v.label, source: guess(kind, v.key), ...(v.prefix ? { prefix: v.prefix } : {}) };
    });
    onChange({ templateId: t.id, name: t.name, language: t.language, vars });
  }
  function setVar(key: string, patch: Partial<WaVar>) {
    if (!value) return;
    onChange({ ...value, vars: value.vars.map((v) => (v.key === key ? { ...v, ...patch } : v)) });
  }

  return (
    <div className="wa-msg">
      <strong>{title}</strong>
      <span className="hint">{hint}</span>
      <label>
        Template
        <select value={value?.templateId ?? ""} onChange={(e) => pick(e.target.value)}>
          <option value="">Não enviar</option>
          {missing && <option value={value.templateId}>{value.name} (não aparece mais entre os aprovados)</option>}
          {templates.map((t) => (
            <option key={t.id} value={t.id} disabled={!!t.unsupported}>
              {`${t.name} (${t.language})${t.unsupported ? `: ${t.unsupported}` : ""}`}
            </option>
          ))}
        </select>
      </label>
      {tpl?.body && <pre className="small raw">{tpl.body}</pre>}
      {tpl && tpl.buttons.length > 0 && (
        <ul className="wa-buttons">
          {tpl.buttons.map((b, i) => (
            <li key={i}>
              <span className="wa-btn">{b.text}</span> {b.type === "URL" ? `abre ${b.url}` : b.type === "QUICK_REPLY" ? "resposta rápida" : b.type.toLowerCase()}
            </li>
          ))}
        </ul>
      )}
      {value?.vars.map((v) => (
        <div key={v.key} className="wa-var">
          <span>{v.label}</span>
          <select value={v.source} onChange={(e) => setVar(v.key, { source: e.target.value as WaSource })}>
            {Object.entries(WA_SOURCES).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </select>
          {v.source === "fixo" && <input value={v.text ?? ""} maxLength={250} onChange={(e) => setVar(v.key, { text: e.target.value })} />}
          {v.source === "link_final" && prefixWarning(v.prefix, appUrl) && <span className="err wa-var-note">{prefixWarning(v.prefix, appUrl)}</span>}
        </div>
      ))}
      {value && value.vars.length === 0 && <span className="hint">Este template não tem variáveis.</span>}
      {error && <span className="err">{error}</span>}
    </div>
  );
}

/**
 * Boas-vindas e lembrete no WhatsApp enviados pelo próprio app (template aprovado pela Meta, pela API da Leadlovers).
 * Grava em campos escondidos: waSender, waWelcome e waReminder (JSON).
 */
export function WhatsappTemplates({ sender: s0, welcome: w0, reminder: r0, appUrl, errors }: Props) {
  const [sender, setSender] = useState(s0);
  const [welcome, setWelcome] = useState(() => parse(w0));
  const [reminder, setReminder] = useState(() => parse(r0));
  const [numbers, setNumbers] = useState<string[]>([]);
  const [templates, setTemplates] = useState<WaTemplateInfo[]>([]);
  const [loading, setLoading] = useState("números");
  const [error, setError] = useState("");

  useEffect(() => {
    loadWaOptions().then((r) => {
      setLoading("");
      if (r.error) return setError(r.error);
      setNumbers(r.numbers ?? []);
      if (!s0 && r.numbers?.length === 1) setSender(r.numbers[0]);
    });
  }, [s0]);

  useEffect(() => {
    if (!sender) return setTemplates([]);
    setLoading("templates");
    loadWaOptions(sender).then((r) => {
      setLoading("");
      if (r.error) return setError(r.error);
      setError("");
      setTemplates(r.templates ?? []);
    });
  }, [sender]);

  return (
    <div className="wa-templates" style={{ gridColumn: "1 / -1" }}>
      <input type="hidden" name="waSender" value={sender} />
      <input type="hidden" name="waWelcome" value={welcome ? JSON.stringify(welcome) : ""} />
      <input type="hidden" name="waReminder" value={reminder ? JSON.stringify(reminder) : ""} />
      <label>
        Número que envia
        {numbers.length > 0 ? (
          <select value={sender} onChange={(e) => setSender(e.target.value)}>
            <option value="">Escolha</option>
            {numbers.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
            {sender && !numbers.includes(sender) && <option value={sender}>{sender}</option>}
          </select>
        ) : (
          <input value={sender} onChange={(e) => setSender(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
        )}
        {errors.waSender && <span className="err">{errors.waSender}</span>}
      </label>
      {loading && <p className="hint">Carregando {loading} da Leadlovers...</p>}
      {error && <p className="err">Não consegui ler a Leadlovers: {error}</p>}
      <Message
        kind="welcome"
        title="Boas-vindas"
        hint="Sai logo depois da inscrição, para quem aceitou o WhatsApp."
        templates={templates}
        value={welcome}
        onChange={setWelcome}
        error={errors.waWelcome}
        appUrl={appUrl}
      />
      <Message
        kind="reminder"
        title="Lembrete"
        hint="Sai 10 minutos antes do horário escolhido, para quem aceitou o WhatsApp e ainda não abriu a aula. Quem escolheu Agora não recebe."
        templates={templates}
        value={reminder}
        onChange={setReminder}
        error={errors.waReminder}
        appUrl={appUrl}
      />
    </div>
  );
}
