"use client";

import { useActionState, useEffect, useState } from "react";
import { signup, type SignupState } from "@/app/[slug]/actions";
import { nextSlots, type Slot } from "@/lib/slots";
import { COUNTRIES, guessCountry } from "@/lib/phone";

type Props = {
  slug: string;
  token: string;
  utm: Record<string, string>;
  consentText: string;
  consentMode: string;
  noticeText: string;
  buttonLabel: string;
  remindersEnabled: boolean;
  reminderTimes: string[];
  reminderOptions: number;
};

type Option = Slot;

export function SignupForm({ slug, token, utm, consentText, consentMode, noticeText, buttonLabel, remindersEnabled, reminderTimes, reminderOptions }: Props) {
  const [state, action, pending] = useActionState<SignupState, FormData>(signup, { version: 0 });
  const [options, setOptions] = useState<Option[]>([]);
  const [when, setWhen] = useState("agora");
  const f = state.fields ?? {};
  const [country, setCountry] = useState(() => COUNTRIES.find((c) => c.ddi === f.ddi)?.code ?? "BR");
  const [tz, setTz] = useState("");
  const c = COUNTRIES.find((x) => x.code === country) ?? COUNTRIES[0];

  useEffect(() => {
    try {
      setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "");
    } catch {}
  }, []);

  useEffect(() => {
    if (f.ddi) return;
    try {
      setCountry(guessCountry(Intl.DateTimeFormat().resolvedOptions().timeZone));
    } catch {}
  }, [f.ddi]);

  useEffect(() => {
    if (!remindersEnabled) return;
    const later = nextSlots(reminderTimes, reminderOptions);
    if (later.length) setOptions([{ value: "agora", day: "Assistir", time: "Agora", label: "agora" }, ...later]);
  }, [remindersEnabled, reminderTimes, reminderOptions]);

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
        {c.ddi === "55" ? "WhatsApp com DDD" : "WhatsApp"}
        <span className="phone">
          <select name="ddi" value={c.ddi} onChange={(e) => setCountry(COUNTRIES.find((x) => x.ddi === e.target.value)?.code ?? "BR")} aria-label="País">
            {COUNTRIES.map((x) => (
              <option key={x.code} value={x.ddi}>
                {x.flag} +{x.ddi} {x.name}
              </option>
            ))}
          </select>
          <span className="phone-ddi" aria-hidden="true">
            {c.flag} +{c.ddi}
          </span>
          <input name="whatsapp" type="tel" required autoComplete="tel-national" placeholder={c.placeholder} defaultValue={f.whatsapp} />
        </span>
      </label>

      {options.length > 0 && (
        <fieldset className="when">
          <legend>Escolha seu horário</legend>
          <div className="slots" data-n={options.length}>
            {options.map((o) => (
              <label key={o.value} className={when === o.value ? "slot on" : "slot"}>
                <input type="radio" name="whenChoice" checked={when === o.value} onChange={() => setWhen(o.value)} />
                <span className="slot-day">{o.day}</span>
                <span className="slot-time">{o.time}</span>
              </label>
            ))}
          </div>
          {when !== "agora" && <p className="when-hint">Enviamos o link 10 minutos antes do horário. Reserve esse momento.</p>}
        </fieldset>
      )}
      <input type="hidden" name="when" value={when} />
      <input type="hidden" name="tz" value={tz} />

      {consentMode === "caixa" && (
        <label className="consent">
          <input type="checkbox" name="consent" defaultChecked /> {consentText}
        </label>
      )}
      <button type="submit" className="cta" disabled={pending || !!state.goTo}>
        {pending || state.goTo ? "Enviando..." : when === "agora" || !chosen ? buttonLabel : `Garantir minha aula de ${chosen.label}`}
      </button>
      {consentMode !== "caixa" && <p className="consent-notice">{noticeText}</p>}
    </form>
  );
}
