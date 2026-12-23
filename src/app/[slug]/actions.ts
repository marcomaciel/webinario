"use server";

import { safeTimeZone } from "@/lib/whatsapp";
import { headers } from "next/headers";
import { raiseAlert } from "@/lib/alerts";
import { checkFormToken } from "@/lib/formtoken";
import { composePhone } from "@/lib/phone";
import { allow, clientIp } from "@/lib/ratelimit";
import { isEmail, normalizeEmail, pickUtm, register, webinarBySlug } from "@/lib/registration";
import { isValidSlug } from "@/lib/slug";

export type SignupState = { error?: string; fields?: Record<string, string>; version: number; goTo?: string };

const GENERIC = "Não foi possível concluir agora. Confira os dados e tente de novo.";

/**
 * Inscrição pela nossa página. Grava no nosso banco primeiro (a aula abre mesmo que a Leadlovers atrase)
 * e enfileira o envio para a Leadlovers. Proteções: campo-isca, tempo mínimo assinado, limite por IP,
 * formato de e-mail e WhatsApp.
 */
export async function signup(prev: SignupState, fd: FormData): Promise<SignupState> {
  const get = (k: string) => String(fd.get(k) ?? "").trim();
  const fields = { nome: get("nome"), email: get("email"), whatsapp: get("whatsapp"), ddi: get("ddi") || "55" };
  const fail = (error: string) => ({ error, fields, version: prev.version + 1 });

  const slug = get("slug");
  if (!isValidSlug(slug)) return fail(GENERIC);
  const w = await webinarBySlug(slug);
  if (!w || w.status !== "ativo") return fail("As inscrições para esta aula estão fechadas.");

  const ip = clientIp(await headers());
  if (get("website")) {
    await raiseAlert(`robo:${slug}`, "Formulário de inscrição recebeu envio de robô (campo-isca)", `IP ${ip}`);
    return fail(GENERIC);
  }
  const t = checkFormToken(get("t"));
  if (t !== "ok") return fail(t === "rapido" ? "Confira os dados e envie de novo." : "A página ficou aberta muito tempo. Recarregue e tente de novo.");
  if (!allow(`ip:${ip}`, 5, 10 * 60_000)) {
    await raiseAlert(`limite-ip:${slug}`, "Muitas inscrições do mesmo IP no formulário", `IP ${ip}`);
    return fail("Muitas tentativas seguidas. Aguarde alguns minutos.");
  }

  if (fields.nome.length < 2) return fail("Informe seu nome.");
  const email = normalizeEmail(fields.email);
  if (!isEmail(email)) return fail("Confira o e-mail.");
  const phone = composePhone(fields.ddi, fields.whatsapp);
  if (!phone) return fail(fields.ddi === "55" ? "Confira o WhatsApp, com DDD. Ex.: (11) 99999-0000" : "Confira o país e o número do WhatsApp.");

  // "agora" ou um horário em ISO, calculado no fuso do aparelho da pessoa e enviado em UTC
  let reminderAt: Date | null = null;
  const when = get("when");
  if (when && when !== "agora" && w.remindersEnabled) {
    const d = new Date(when);
    const now = Date.now();
    if (Number.isNaN(d.getTime()) || d.getTime() < now - 5 * 60_000 || d.getTime() > now + 30 * 24 * 3600_000) {
      return fail("Escolha um horário a partir de agora, em até 30 dias.");
    }
    reminderAt = d;
  }

  const { registration } = await register(w, {
    email,
    name: fields.nome.slice(0, 120),
    phone,
    source: "pagina",
    // "caixa" (padrão, já vem marcada): só quem deixou marcada; "aviso": a frase junto do botão vale para todos. E-mail vai para todos.
    consent: w.consentMode === "caixa" ? !!fd.get("consent") : true,
    consentText: w.consentMode === "caixa" ? w.consentText : w.noticeText,
    reminderAt,
    timeZone: safeTimeZone(get("tz")) === get("tz") ? get("tz") : "",
    utm: pickUtm((k) => get(k)),
  });

  // navegação completa (não do React): os scripts do player e do rastreamento precisam rodar na página nova
  return {
    version: prev.version + 1,
    goTo: reminderAt ? `/${w.slug}/confirmado?id=${registration.code}` : `/${w.slug}?id=${registration.code}`,
  };
}
