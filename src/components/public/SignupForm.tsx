"use client";

import { useActionState, useEffect, useState } from "react";
import { signup, type SignupState } from "@/app/[slug]/actions";

type Props = {
  slug: string;
  token: string;
  utm: Record<string, string>;
  consentText: string;
  buttonLabel: string;
  remindersEnabled: boolean;
};

type Option = { value: string; label: string };

/** Horários calculados no fuso do aparelho e enviados em UTC (ISO). */
function reminderOptions(now = new Date()): Option[] {
  const at = (days: number, h: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(h, 0, 0, 0);
    return d;
  };
  const fmt = (d: Date) => d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const out: Option[] = [];
  const tonight = at(0, 20);
  if (tonight.getTime() - now.getTime() > 30 * 60_000) out.push({ value: tonight.toISOString(), label: `Hoje às ${fmt(tonight)}` });
  else out.push({ value: at(1, 20).toISOString(), label: `Amanhã às ${fmt(at(1, 20))}` });
  out.push({ value: at(1, 9).toISOString(), label: `Amanhã às ${fmt(at(1, 9))}` });
  return out;
}

export function SignupForm({ slug, token, utm, consentText, buttonLabel, remindersEnabled }: Props) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, { version: 0 });
  const [options, setOptions] = useState<Option[]>([]);
  const [when, setWhen] = useState("agora");
  const [custom, setCustom] = useState("");
  const f = state.fields ?? {};

  useEffect(() => {
    if (remindersEnabled) setOptions(reminderOptions());
  }, [remindersEnabled]);

  useEffect(() => {
    if (state.goTo) window.location.assign(state.goTo);
  }, [state.goTo]);

  const customIso = custom ? new Date(custom).toISOString() : "";
  const whenValue = when === "outro" ? customIso : when;

  return (
    <form action={action} className="signup" key={state.version}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="t" value={token} />
      {Object.entries(utm).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      {/* campo-isca: invisível para pessoas, robôs preenchem */}
      <div className="hp" aria-hidden="true">
        <label>
          Site <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.error && <div className="form-error" role="alert">{state.error}</div>}
      <label>
        Seu nome
        <input name="nome" required autoComplete="given-name" defaultValue={f.nome} />
      </label>
      <label>
        Seu melhor e-mail
        <input name="email" type="email" required autoComplete="email" defaultValue={f.email} />
      </label>
      <label>
        WhatsApp com DDD
        <input name="whatsapp" type="tel" required autoComplete="tel" placeholder="(11) 99999-0000" defaultValue={f.whatsapp} />
      </label>

      {options.length > 0 && (
        <fieldset className="when">
          <legend>Quando você quer assistir?</legend>
          <label className="radio">
            <input type="radio" name="whenChoice" checked={when === "agora"} onChange={() => setWhen("agora")} /> Agora, acesso imediato
          </label>
          {options.map((o) => (
            <label key={o.value} className="radio">
              <input type="radio" name="whenChoice" checked={when === o.value} onChange={() => setWhen(o.value)} /> Me lembre {o.label.toLowerCase()}
            </label>
          ))}
          <label className="radio">
            <input type="radio" name="whenChoice" checked={when === "outro"} onChange={() => setWhen("outro")} /> Escolher outro horário
          </label>
          {when === "outro" && (
            <input type="datetime-local" required value={custom} onChange={(e) => setCustom(e.target.value)} aria-label="Dia e hora do lembrete" />
          )}
        </fieldset>
      )}
      <input type="hidden" name="when" value={whenValue || "agora"} />

      <label className="consent">
        <input type="checkbox" name="consent" required /> {consentText}
      </label>
      <button type="submit" className="cta" disabled={pending || !!state.goTo}>
        {pending || state.goTo ? "Enviando..." : when === "agora" ? buttonLabel : "Quero receber o lembrete"}
      </button>
    </form>
  );
}
