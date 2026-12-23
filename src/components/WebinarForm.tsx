"use client";

import { createContext, useActionState, useContext, useState } from "react";
import { saveWebinar, type SaveState } from "@/app/admin/actions";
import { LeadloversTarget } from "./LeadloversTarget";
import { WhatsappTemplates } from "./WhatsappTemplates";
import { slugify } from "@/lib/slug";
import { FONTS, type WebinarFormValues } from "@/lib/webinar-form";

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

function S({ name, label, options }: { name: string; label: string; options: Record<string, string> }) {
  const { v } = useContext(FormCtx);
  return (
    <label>
      {label}
      <select name={name} defaultValue={v[name]}>
        {Object.entries(options).map(([k, l]) => (
          <option key={k} value={k}>{l}</option>
        ))}
      </select>
      <Err name={name} />
    </label>
  );
}

function Color({ name, label }: { name: string; label: string }) {
  const { v } = useContext(FormCtx);
  const [val, setVal] = useState(v[name]);
  return (
    <label>
      {label}
      <span className="row">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(val) ? val : "#000000"} onChange={(e) => setVal(e.target.value)} style={{ width: 48, padding: 2 }} />
        <input name={name} value={val} onChange={(e) => setVal(e.target.value)} style={{ flex: 1 }} />
      </span>
      <Err name={name} />
    </label>
  );
}

/**
 * Copia texto. navigator.clipboard só existe em HTTPS ou localhost; no teste local por
 * http://aula...:3000 cai no método antigo (textarea + execCommand).
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {}
  ta.remove();
  return ok;
}

/** Link com botão de copiar e de abrir. */
function CopyLink({ label, url, hint }: { label: string; url: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copy-link">
      <strong>{label}</strong>
      <div className="row">
        <code style={{ wordBreak: "break-all", flex: "1 1 320px" }}>{url}</code>
        <button
          type="button"
          className="secondary"
          onClick={async () => {
            if (await copyText(url)) {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }
          }}
        >
          {copied ? "Copiado" : "Copiar"}
        </button>
        <a className="btn secondary" href={url} target="_blank" rel="noopener">
          Abrir
        </a>
      </div>
      {hint && <p className="hint" style={{ margin: "4px 0 0" }}>{hint}</p>}
    </div>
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

      {id && (
        <fieldset>
          <legend>Links deste webinário</legend>
          {v.status !== "ativo" && (
            <p className="hint" style={{ color: "var(--bad)", marginTop: 0 }}>A inscrição só aceita cadastros com o status Ativo.</p>
          )}
          <CopyLink
            label="Página de inscrição"
            url={`${appUrl}/${slug}`}
            hint="Para anúncios, posts, e-mails e WhatsApp para quem ainda não está inscrito. Quem abre o link da aula sem estar inscrito também cai aqui."
          />
        </fieldset>
      )}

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
          <T name="description" label="Descrição (aparece no compartilhamento do link)" rows={2} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Página de inscrição</legend>
        <p className="hint" style={{ marginTop: 0 }}>
          Endereço para os anúncios: {appUrl}/{slug || "..."} (os utm_* do link são guardados com a inscrição).
        </p>
        <div className="grid">
          <T name="regSubtitle" label="Subtítulo (promessa da aula)" rows={2} />
          <T name="regEmbed" label="Vídeo de apresentação do VTurb (opcional; vazio = imagem de capa)" rows={3} />
          <T name="learnItems" label="O que você vai aprender (um item por linha, de 3 a 5)" rows={5} />
          <F name="regButtonLabel" label="Texto do botão de inscrição" />
          <S
            name="consentMode"
            label="Aceite do WhatsApp"
            options={{ caixa: "Caixa já marcada (quem não quiser desmarca)", aviso: "Só aviso no formulário (vale para todos os inscritos)" }}
          />
          <T
            name="noticeText"
            label="Texto do aviso (modo aviso, aparece abaixo do botão)"
            hint={`Todos os inscritos pela página recebem a tag ${slug || "{slug}"}-aceita-whatsapp. A data e o texto ficam gravados na inscrição.`}
            rows={2}
          />
          <T
            name="consentText"
            label="Texto da caixa (modo caixa, já vem marcada)"
            hint={`Quem deixar marcada recebe a tag ${slug || "{slug}"}-aceita-whatsapp (e ${slug || "{slug}"}-lembrete-whatsapp 10 minutos antes do horário escolhido). O e-mail vai para todos.`}
            rows={2}
          />
          <C name="remindersEnabled" label="Oferecer horários para assistir depois (além de assistir agora)" />
          <C name="waitingRoom" label="Sala de espera: quem abre o link antes do horário escolhido vê a contagem até a hora" />
          <F name="reminderTimes" label="Horário diário (ex.: 20:00)" />
          <S name="reminderOptions" label="Quantos dias mostrar além de Agora" options={{ "1": "1", "2": "2", "3": "3" }} />
          <p className="hint" style={{ gridColumn: "1 / -1", margin: 0 }}>
            A pessoa vê sempre "Agora" e esse horário nos próximos dias, no fuso do aparelho dela. Se o horário de hoje já
            passou ou começa em menos de 1 hora, ele some e entra o do dia seguinte (ex.: às 19h30 com 20:00 e 2 dias:
            Agora, Amanhã 20h, Qui 20h).
          </p>
        </div>
      </fieldset>

      <fieldset>
        <legend>Apresentadora</legend>
        <div className="grid">
          <F name="presenterName" label="Nome" />
          <F name="presenterPhotoUrl" label="Foto (https://)" />
          <T name="presenterBio" label="Bio curta" rows={3} />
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
          <F name="offerAt" label="Minuto da oferta (mm:ss)" hint="A partir daqui aparecem a oferta e o botão de compra, e a pessoa ganha a tag 'chegou na oferta'." placeholder="35:10" />
          <F name="percentMarks" label="Marcos de % que viram tag" hint="Ex.: 25, 50, 75, 100" />
        </div>
      </fieldset>

      <fieldset>
        <legend>Produto</legend>
        <div className="grid">
          <F name="productName" label="Nome do produto" />
          <F name="checkoutUrl" label="Link do checkout (Hotmart)" />
          <F name="hotmartProductCode" label="Código do produto na Hotmart" hint="Para a integração futura de compras." />
          <F name="buttonLabel" label="Texto do botão de compra" hint="Desligue o botão (CTA) no player do VTurb: o botão agora é o nosso, que registra quem clicou." />
          <T name="offerText" label="Texto da oferta (aparece junto do botão)" rows={2} />
          <F
            name="supportWhatsapp"
            label="WhatsApp para tirar dúvida (com DDI)"
            hint="Aparece um botão de WhatsApp junto da oferta, abaixo do botão de compra. Vazio = sem botão. Quem clica ganha a tag {slug}-chamou-whatsapp."
            placeholder="55 11 99999-0000"
          />
          <F name="supportButtonLabel" label="Texto do botão de WhatsApp" />
          <T name="supportMessage" label="Mensagem inicial no WhatsApp (vazio = padrão com o nome da aula)" rows={2} />
          <F name="offerDeadlineHours" label="Prazo da condição especial (horas após chegar na oferta, 0 = sem prazo)" type="number" min={0} />
          <F name="normalPriceUrl" label="Link do preço normal (depois do prazo)" />
        </div>
      </fieldset>

      <fieldset>
        <legend>Blocos de venda (abaixo do vídeo da aula)</legend>
        <p className="hint" style={{ marginTop: 0 }}>
          Só na aula e no replay; a página de inscrição não mostra nada disso. Campo vazio não aparece. Use o caractere | para
          separar as partes de cada linha.
        </p>
        <div className="grid">
          <C name="revealSalesAtOffer" label="Mostrar os blocos só a partir do minuto da oferta (vale para todos os blocos e o HTML)" />
          <T name="offerBullets" label="O que a pessoa recebe (um item por linha)" rows={5} />
          <T name="bonuses" label="Bônus (Título | descrição, um por linha)" rows={4} />
          <T name="guaranteeText" label="Garantia" rows={2} />
          <T name="testimonials" label="Depoimentos (Nome | depoimento | foto https opcional, um por linha)" rows={5} />
          <T name="faq" label="Perguntas frequentes (Pergunta | resposta, uma por linha)" rows={5} />
        </div>
        <details style={{ marginTop: 12 }} open={!!v.lessonSalesHtml}>
          <summary>Avançado: HTML próprio</summary>
          <div className="grid" style={{ marginTop: 8 }}>
            <T
              name="lessonSalesHtml"
              label="HTML abaixo dos blocos"
              hint="Só para o que os blocos não fazem (tabela, imagens no meio do texto). Scripts, iframes e estilos são removidos. Se usar os blocos, deixe vazio para não repetir conteúdo."
            />
          </div>
        </details>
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

      <fieldset>
        <legend>Visual</legend>
        <div className="grid">
          <F name="logoUrl" label="Logo (https://)" />
          <F name="coverUrl" label="Imagem de capa (https://)" hint="Aparece na inscrição sem vídeo e ao compartilhar o link no WhatsApp." />
          <Color name="colorPrimary" label="Cor principal" />
          <Color name="colorAccent" label="Cor do botão" />
          <Color name="colorBackground" label="Cor de fundo" />
          <S name="fontFamily" label="Fonte" options={Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f.label]))} />
        </div>
      </fieldset>

      <fieldset>
        <legend>Leadlovers: onde entra quem se inscreve pela nossa página</legend>
        <p className="hint" style={{ marginTop: 0 }}>
          Lead novo entra nesta máquina, sequência e nível. Quem já existe na sua conta (aluno, comprador, lista) não é movido:
          só recebe o link da aula e as tags.
        </p>
        <LeadloversTarget machine={v.llMachineCode ?? ""} sequence={v.llSequenceCode ?? ""} level={v.llLevelCode ?? ""} errors={err} />
      </fieldset>

      <fieldset>
        <legend>WhatsApp enviado pelo app (template aprovado)</legend>
        <p className="hint" style={{ marginTop: 0, gridColumn: "1 / -1" }}>
          Boas-vindas e lembrete saem na hora exata pela API da Leadlovers, sem depender de automação. Sem template escolhido, nada é
          enviado. As tags {slug || "{slug}"}-aceita-whatsapp e {slug || "{slug}"}-lembrete-whatsapp continuam sendo aplicadas: se usar
          estes envios, não ligue automação de WhatsApp nessas tags, senão a pessoa recebe duas vezes. Falhas aparecem em Integrações.
        </p>
        <WhatsappTemplates appUrl={appUrl} sender={v.waSender ?? ""} welcome={v.waWelcome ?? ""} reminder={v.waReminder ?? ""} errors={err} />
      </fieldset>

      {id && (
        <fieldset>
          <legend>Leadlovers</legend>
          <p className="hint">URL do HttpPost na automação de inscrição:</p>
          <code style={{ wordBreak: "break-all" }}>{hookUrl}?webinar={slug}</code>
          <p className="hint">
            Tags aplicadas: {slug}-link-pronto (todos: boas-vindas por e-mail), {slug}-aceita-whatsapp (quem aceitou o
            WhatsApp: boas-vindas no WhatsApp), {slug}-lembrete (todos, 10 minutos antes do horário escolhido: lembrete por e-mail),{" "}
            {slug}-lembrete-whatsapp (quem aceitou, junto com o lembrete: lembrete no WhatsApp), {slug}-abriu, {slug}-play,{" "}
            {slug}-25/50/75/100, {slug}-oferta, {slug}-clicou, {slug}-chamou-whatsapp, {slug}-nao-abriu, {slug}-replay-abriu.
          </p>
        </fieldset>
      )}

      <div className="row">
        <button disabled={pending}>{pending ? "Salvando..." : "Salvar"}</button>
        {id && (
          <a className="btn secondary" href={`/admin/preview/${id}?modo=inscricao`} target="_blank">
            Pré-visualizar inscrição
          </a>
        )}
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
