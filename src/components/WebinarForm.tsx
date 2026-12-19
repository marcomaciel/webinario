"use client";

import { createContext, useActionState, useContext, useState } from "react";
import { saveWebinar, type SaveState } from "@/app/admin/actions";
import { slugify } from "@/lib/slug";
import type { WebinarFormValues } from "@/lib/webinar-form";

type Ctx = { v: WebinarFormValues; err: Record<string, string> };
const FormCtx = createContext<Ctx>({ v: {}, err: {} });

function Err({ name }: { name: string }) {
  const { err } = useContext(FormCtx);
  return err[name] ? <span className="hint" style={{ color: "var(--bad)" }}>{err[name]}</span> : null;
}

function F({ name, label, hint, type = "text", ...rest }: { name: string; label: string; hint?: string; type?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const { v } = useContext(FormCtx);
  return (
    <label>
      {label}
      <input name={name} type={type} defaultValue={v[name]} {...rest} />
      {hint && <span className="hint">{hint}</span>}
      <Err name={name} />
    </label>
  );
}

function T({ name, label, hint, rows = 6 }: { name: string; label: string; hint?: string; rows?: number }) {
  const { v } = useContext(FormCtx);
  return (
    <label style={{ gridColumn: "1 / -1" }}>
      {label}
      <textarea name={name} defaultValue={v[name]} rows={rows} />
      {hint && <span className="hint">{hint}</span>}
      <Err name={name} />
    </label>
  );
}

function C({ name, label }: { name: string; label: string }) {
  const { v } = useContext(FormCtx);
  return (
    <label className="row" style={{ color: "var(--fg)" }}>
      <input type="checkbox" name={name} defaultChecked={!!v[name]} /> {label}
    </label>
  );
}

type Props = { id: number | null; initial: WebinarFormValues; hookUrl: string; appUrl: string; justCreated?: boolean };

export function WebinarForm({ id, initial, hookUrl, appUrl, justCreated }: Props) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveWebinar, {
    values: initial,
    errors: {},
    version: 0,
  });
  const v = state.values;
  const err = state.errors;
  const [slugTouched, setSlugTouched] = useState(!!initial.slug);
  const [slug, setSlug] = useState(v.slug);
  const [accessMode, setAccessMode] = useState(v.accessMode);

  return (
    <FormCtx.Provider value={{ v, err }}>
    <form action={action} key={state.version}>
      {id && <input type="hidden" name="id" value={id} />}
      {Object.keys(err).length > 0 && <div className="errors">Corrija os campos marcados. Nada foi salvo.</div>}
      {(state.saved || (justCreated && state.version === 0)) && <div className="ok">Salvo.</div>}

      <fieldset>
        <legend>Aula</legend>
        <div className="grid">
          <label>
            Título
            <input
              name="title"
              defaultValue={v.title}
              onChange={(e) => !slugTouched && setSlug(slugify(e.target.value))}
              required
            />
            {err.title && <span className="hint" style={{ color: "var(--bad)" }}>{err.title}</span>}
          </label>
          <label>
            Endereço (slug)
            <input
              name="slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase());
              }}
            />
            <span className="hint">{appUrl}/{slug || "..."}?id=código</span>
            {err.slug && <span className="hint" style={{ color: "var(--bad)" }}>{err.slug}</span>}
          </label>
          <label>
            Status
            <select name="status" defaultValue={v.status}>
              <option value="rascunho">Rascunho (não recebe inscrição)</option>
              <option value="ativo">Ativo</option>
              <option value="encerrado">Encerrado</option>
            </select>
          </label>
          <F name="coverUrl" label="Imagem de capa (https://, opcional)" />
          <T name="description" label="Descrição (aparece no compartilhamento do link)" rows={2} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Vídeo da aula (VTurb)</legend>
        <div className="grid">
          <T
            name="lessonEmbed"
            label="Embed do player (JavaScript v4)"
            hint="Cole o código de incorporação do VTurb. O sistema só extrai a conta e o ID do player; o HTML da página é gerado por ele."
            rows={4}
          />
          <F name="lessonDuration" label="Duração do vídeo (mm:ss)" placeholder="42:30" />
          <F name="offerAt" label="Minuto da oferta (mm:ss)" hint="Igual ao início do botão no VTurb. Marca 'chegou na oferta'." placeholder="35:10" />
          <F name="percentMarks" label="Marcos de % que viram tag" hint="Ex.: 25, 50, 75, 100" />
          <T
            name="lessonSalesHtml"
            label="Mini página de venda abaixo do vídeo (HTML)"
            hint="Depoimentos, bullets, garantia. Scripts e iframes são removidos. O botão de compra da aula é o do VTurb."
          />
          <C name="revealSalesAtOffer" label="Mostrar a mini página só a partir do minuto da oferta" />
        </div>
      </fieldset>

      <fieldset>
        <legend>Produto</legend>
        <div className="grid">
          <F name="productName" label="Nome do produto" />
          <F name="checkoutUrl" label="Link do checkout (Hotmart)" />
          <F name="hotmartProductCode" label="Código do produto na Hotmart" hint="Para a integração futura de compras." />
          <F name="buttonLabel" label="Texto do botão (replay)" />
          <T name="offerText" label="Texto da oferta (aparece no replay junto do botão)" rows={2} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Replay</legend>
        <div className="grid">
          <T name="replayEmbed" label="Embed do vídeo do replay (vazio = mesmo vídeo da aula)" rows={3} />
          <F name="replayHours" label="Replay disponível por (horas, 0 = sem prazo)" type="number" min={0} />
          <C name="replayShowOffer" label="Mostrar nosso botão de compra no replay" />
          <T name="replaySalesHtml" label="Mini página de venda do replay (HTML)" />
        </div>
      </fieldset>

      <fieldset>
        <legend>Acesso</legend>
        <div className="grid">
          <label>
            Prazo da aula
            <select name="accessMode" defaultValue={v.accessMode} onChange={(e) => setAccessMode(e.target.value)}>
              <option value="sem_prazo">Sem prazo</option>
              <option value="horas">X horas após a inscrição</option>
              <option value="data">Até uma data</option>
            </select>
          </label>
          {accessMode === "horas" ? (
            <F name="accessHours" label="Horas após a inscrição" type="number" min={1} />
          ) : (
            <input type="hidden" name="accessHours" value={v.accessHours} />
          )}
          {accessMode === "data" ? (
            <F name="accessUntil" label="Data limite (horário de Brasília)" type="datetime-local" />
          ) : (
            <input type="hidden" name="accessUntil" value={v.accessUntil} />
          )}
          <F name="notOpenedHours" label="Tag 'não abriu' após (horas)" type="number" min={1} />
          <F name="expiredRedirectUrl" label="Redirecionar quando expirar (https://, opcional)" />
        </div>
      </fieldset>

      {id && (
        <fieldset>
          <legend>Leadlovers</legend>
          <p className="hint">URL do HttpPost na automação de inscrição:</p>
          <code style={{ wordBreak: "break-all" }}>{hookUrl}?webinar={slug}</code>
          <p className="hint">
            Tags aplicadas: {slug}-link-pronto (dispara as boas-vindas), {slug}-abriu, {slug}-play, {slug}-25/50/75/100, {slug}-oferta,{" "}
            {slug}-nao-abriu, {slug}-replay-abriu.
          </p>
        </fieldset>
      )}

      <div className="row">
        <button disabled={pending}>{pending ? "Salvando..." : "Salvar"}</button>
        {id && (
          <a className="btn secondary" href={`/admin/preview/${id}`} target="_blank">
            Pré-visualizar aula
          </a>
        )}
        {id && (
          <a className="btn secondary" href={`/admin/preview/${id}?modo=replay`} target="_blank">
            Pré-visualizar replay
          </a>
        )}
      </div>
    </form>
    </FormCtx.Provider>
  );
}
