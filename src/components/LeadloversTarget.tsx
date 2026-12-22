"use client";

import { useEffect, useState } from "react";
import { loadLlOptions } from "@/app/admin/actions";
import type { LlOption } from "@/lib/leadlovers";

type Props = { machine: string; sequence: string; level: string; errors: Record<string, string | undefined> };
type List = { items: LlOption[]; loading: boolean };

/**
 * Máquina, sequência e nível da Leadlovers escolhidos pelo nome (listas vindas da API com o token do servidor).
 * Grava os mesmos códigos de antes. Se a API falhar, os campos viram texto para digitar o código.
 */
export function LeadloversTarget({ machine: m0, sequence: s0, level: l0, errors }: Props) {
  const [machine, setMachine] = useState(m0);
  const [sequence, setSequence] = useState(s0);
  const [level, setLevel] = useState(l0);
  const [machines, setMachines] = useState<List>({ items: [], loading: true });
  const [sequences, setSequences] = useState<List>({ items: [], loading: false });
  const [levels, setLevels] = useState<List>({ items: [], loading: false });
  const [error, setError] = useState("");
  const manual = !!error;

  useEffect(() => {
    loadLlOptions("machines").then((r) => {
      if (r.error) setError(r.error);
      setMachines({ items: r.items ?? [], loading: false });
    });
  }, []);

  useEffect(() => {
    if (manual || !machine) return setSequences({ items: [], loading: false });
    setSequences({ items: [], loading: true });
    loadLlOptions("sequences", machine).then((r) => {
      if (r.error) setError(r.error);
      setSequences({ items: r.items ?? [], loading: false });
    });
  }, [machine, manual]);

  useEffect(() => {
    if (manual || !machine || !sequence) return setLevels({ items: [], loading: false });
    setLevels({ items: [], loading: true });
    loadLlOptions("levels", machine, sequence).then((r) => {
      if (r.error) setError(r.error);
      setLevels({ items: r.items ?? [], loading: false });
    });
  }, [machine, sequence, manual]);

  const pick = (
    name: string,
    label: string,
    value: string,
    set: (v: string) => void,
    list: List,
    empty: string,
    onChange?: () => void,
  ) => (
    <label>
      {label}
      {manual ? (
        <input name={name} value={value} onChange={(e) => set(e.target.value.trim())} inputMode="numeric" placeholder="código" />
      ) : (
        <>
          <select
            value={value}
            disabled={list.loading}
            onChange={(e) => {
              set(e.target.value);
              onChange?.();
            }}
          >
            <option value="">{list.loading ? "Carregando..." : empty}</option>
            {value && !list.loading && !list.items.some((o) => o.code === value) && <option value={value}>Código {value}</option>}
            {list.items.map((o) => (
              <option key={o.code} value={o.code}>
                {o.name}
              </option>
            ))}
          </select>
          <input type="hidden" name={name} value={value} />
        </>
      )}
      {errors[name] && <span className="hint" style={{ color: "var(--bad)" }}>{errors[name]}</span>}
    </label>
  );

  return (
    <>
      {error && (
        <p className="hint" style={{ color: "var(--bad)", marginTop: 0 }}>
          Não consegui buscar as listas na Leadlovers ({error.slice(0, 160)}). Digite os códigos.
        </p>
      )}
      <div className="grid">
        {pick("llMachineCode", "Máquina", machine, setMachine, machines, "Nenhuma (não cria o lead)", () => {
          setSequence("");
          setLevel("");
        })}
        {pick("llSequenceCode", "Sequência de e-mail", sequence, setSequence, sequences, machine ? "Escolha a sequência" : "Escolha a máquina antes", () =>
          setLevel(""),
        )}
        {pick("llLevelCode", "Nível (e-mail em que o lead entra)", level, setLevel, levels, sequence ? "Escolha o nível" : "Escolha a sequência antes")}
      </div>
    </>
  );
}
