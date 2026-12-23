"use client";

import { useState } from "react";
import { llSeqTest, type NewApiResult } from "@/app/admin/actions";

type Machine = { id: number; name: string; type?: number };
type Seq = { id: number; name: string };
type LeadHit = { id: number; leadId?: number | null; email?: string; name?: string };

const TYPES: Record<number, string> = { 1: "e-mail", 3: "SMS", 5: "WhatsApp", 6: "Instagram", 7: "Telegram", 8: "voz" };

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
function pretty(text: string) {
  const j = json(text);
  return j === null ? text : JSON.stringify(j, null, 2);
}
const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

function Raw({ r, since }: { r: NewApiResult | null; since?: string }) {
  if (!r) return null;
  const elapsed = since ? Math.round((new Date(r.at).getTime() - new Date(since).getTime()) / 1000) : null;
  return (
    <div style={{ marginTop: 8 }}>
      <p className="hint">
        Pedido às {time(r.at)}
        {elapsed !== null && elapsed > 0 ? ` (${elapsed}s depois de mover/copiar)` : ""}: {r.status ? `HTTP ${r.status}` : "não chegou à Leadlovers"}
      </p>
      {r.request && <pre className="small raw">{r.request}</pre>}
      <pre className="small raw">{pretty(r.text) || "(resposta vazia)"}</pre>
    </div>
  );
}

export function SequenceTest() {
  const [busy, setBusy] = useState("");
  const [tokenRes, setTokenRes] = useState<NewApiResult | null>(null);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [email, setEmail] = useState("");
  const [leadRes, setLeadRes] = useState<NewApiResult | null>(null);
  const [lead, setLead] = useState<LeadHit | null>(null);
  const [machineId, setMachineId] = useState("");
  const [seqs, setSeqs] = useState<Seq[]>([]);
  const [sequenceId, setSequenceId] = useState("");
  const [level, setLevel] = useState("1");
  const [op, setOp] = useState<"copy" | "move">("copy");
  const [actRes, setActRes] = useState<NewApiResult | null>(null);
  const [checks, setChecks] = useState<NewApiResult[]>([]);

  const actionId = (json(actRes?.text ?? "") as { actionId?: number } | null)?.actionId;

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="wa-test">
      <fieldset>
        <legend>1. Token na API nova</legend>
        <button
          type="button"
          disabled={!!busy}
          onClick={() =>
            run("t", async () => {
              const r = await llSeqTest("token");
              setTokenRes(r);
              const list = json(r.text);
              if (r.status === 200 && Array.isArray(list)) setMachines(list as Machine[]);
            })
          }
        >
          {busy === "t" ? "Consultando..." : "Verificar token (GET /machines)"}
        </button>
        {tokenRes && (
          <p className={tokenRes.status === 200 ? "ok" : "err"}>
            {tokenRes.status === 200
              ? `O token atual funciona na API nova (${machines.length} máquinas).`
              : tokenRes.status === 401 || tokenRes.status === 403
                ? "O token atual não vale na API nova. Pegue o token da API nova na Leadlovers e coloque em LEADLOVERS_API_TOKEN no .env.local (não mande por aqui)."
                : "A chamada não deu certo: veja a resposta abaixo."}
          </p>
        )}
        <Raw r={tokenRes} />
      </fieldset>

      <fieldset>
        <legend>2. Lead</legend>
        <label>
          E-mail do lead (use o seu)
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <button
          type="button"
          disabled={!!busy || !email}
          onClick={() =>
            run("l", async () => {
              const r = await llSeqTest("lead", { email });
              setLeadRes(r);
              const recs = (json(r.text) as { records?: LeadHit[] } | null)?.records ?? [];
              setLead(recs[0] ?? null);
            })
          }
        >
          {busy === "l" ? "Buscando..." : "Buscar lead (POST /leads/search)"}
        </button>
        {leadRes && <p className={lead ? "ok" : "err"}>{lead ? `Lead encontrado: id ${lead.id}.` : "Nenhum lead com esse e-mail na conta."}</p>}
        <Raw r={leadRes} />
      </fieldset>

      <fieldset>
        <legend>3. Destino</legend>
        <label>
          Máquina
          <select
            value={machineId}
            disabled={!machines.length}
            onChange={(e) => {
              const id = e.target.value;
              setMachineId(id);
              setSequenceId("");
              setSeqs([]);
              if (id)
                run("s", async () => {
                  const r = await llSeqTest("sequences", { machineId: id });
                  const list = json(r.text);
                  setSeqs(r.status === 200 && Array.isArray(list) ? (list as Seq[]) : []);
                });
            }}
          >
            <option value="">{machines.length ? "Escolha" : "Verifique o token no passo 1"}</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>{`${m.name}${m.type ? ` (${TYPES[m.type] ?? m.type})` : ""}`}</option>
            ))}
          </select>
        </label>
        <label>
          Sequência
          <select value={sequenceId} disabled={!seqs.length} onChange={(e) => setSequenceId(e.target.value)}>
            <option value="">{busy === "s" ? "Carregando..." : "Escolha"}</option>
            {seqs.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
        <label>
          Nível
          <input type="number" min={1} value={level} onChange={(e) => setLevel(e.target.value)} style={{ maxWidth: 100 }} />
        </label>
      </fieldset>

      <fieldset>
        <legend>4. Mover ou copiar</legend>
        <div className="row">
          <label><input type="radio" checked={op === "copy"} onChange={() => setOp("copy")} /> Copiar para a máquina (POST /leads/machine)</label>
          <label><input type="radio" checked={op === "move"} onChange={() => setOp("move")} /> Mover dentro da máquina (POST /leads/move)</label>
        </div>
        <p className="hint">
          {op === "copy"
            ? "Copiar coloca o lead nesta máquina sem tirar de nenhuma outra. Se ele já estiver nesta máquina, a Leadlovers ignora."
            : "Atenção: mover tira o lead da sequência em que ele está agora neste projeto e coloca na sequência e no nível escolhidos. Ele continua nas outras máquinas."}
        </p>
        <button
          type="button"
          disabled={!!busy || !lead || !machineId || !sequenceId}
          onClick={() =>
            run("a", async () => {
              setChecks([]);
              setActRes(await llSeqTest(op, { machineId, sequenceId, level, leadId: String(lead?.id ?? "") }));
            })
          }
        >
          {busy === "a" ? "Enviando..." : op === "copy" ? "Copiar lead agora" : "Mover lead agora"}
        </button>
        <Raw r={actRes} />
        {actRes && (
          <div className="row" style={{ marginTop: 6 }}>
            <button
              type="button"
              className="secondary"
              disabled={!!busy || !actionId}
              onClick={() => run("c", async () => { const r = await llSeqTest("action", { actionId: String(actionId) }); setChecks((c) => [...c, r]); })}
            >
              Ver estado da ação (/bulk-actions/{actionId ?? "?"})
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!!busy || !lead}
              onClick={() => run("w", async () => { const r = await llSeqTest("where", { leadId: String(lead?.id ?? "") }); setChecks((c) => [...c, r]); })}
            >
              Ver onde o lead está agora
            </button>
          </div>
        )}
        {checks.map((c, i) => (
          <Raw key={i} r={c} since={actRes?.at} />
        ))}
      </fieldset>
    </div>
  );
}
