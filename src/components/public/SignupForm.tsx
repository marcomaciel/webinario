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

type Option = { value: string; day: string; time: string; label: string };

/**
 * No máximo três opções: agora, hoje às 20h (ou amanhã às 20h, se faltar menos de 30 min) e amanhã às 9h.
 * Calculadas no fuso do aparelho e enviadas em UTC (ISO).
 */
function slotOptions(now = new Date()): Option[] {
  const at = (days: number, h: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + days);
    d.setHours(h, 0, 0, 0);
    return d;
  };
  const hour = (d: Date) => `${d.getHours()}h`;
  const slot = (d: Date, day: string): Option => ({ value: d.toISOString(), day, time: hour(d), label: `${day.toLowerCase()} às ${hour(d)}` });
  const tonight = at(0, 20);
  const evening = tonight.getTime() - now.getTime() > 30 * 60_000 ? slot(tonight, "Hoje") : slot(at(1, 20), "Amanhã");
  return [{ value: "agora", day: "Assistir", time: "Agora", label: "agora" }, evening, slot(at(1, 9), "Amanhã")];
}

export function SignupForm({ slug, token, utm, consentText, buttonLabel, remindersEnabled }: Props) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, { version: 0 });
  const [options, setOptions] = useState<Option[]>([]);
  const [when, setWhen] = useState("agora");
  const f = state.fields ?? {};

  useEffect(() => {
    if (remindersEnabled) setOptions(slotOptions());
  }, [remindersEnabled]);

  useEffect(() => {
    if (state.goTo) window.location.assign(state.goTo);
  }, [state.goTo]);

  const chosen = options.find((o) => o.value === when);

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
          <div className="slots">
            {options.map((o) => (
              <label key={o.value} className={when === o.value ? "slot on" : "slot"}>
                <input type="radio" name="whenChoice" checked={when === o.value} onChange={() => setWhen(o.value)} />
                <span className="slot-day">{o.day}</span>
                <span className="slot-time">{o.time}</span>
              </label>
            ))}
          </div>
          {when !== "agora" && <p className="when-hint">Avisamos no WhatsApp e no e-mail na hora marcada.</p>}
        </fieldset>
      )}
      <input type="hidden" name="when" value={when} />

      <label className="consent">
        <input type="checkbox" name="consent" required /> {consentText}
      </label>
      <button type="submit" className="cta" disabled={pending || !!state.goTo}>
        {pending || state.goTo ? "Enviando..." : when === "agora" || !chosen ? buttonLabel : `Garantir minha aula de ${chosen.label}`}
      </button>
    </form>
  );
}
