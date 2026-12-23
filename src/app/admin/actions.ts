"use server";

import { eq, like } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { verify } from "@node-rs/argon2";
import { db, schema } from "@/db";
import { raiseAlert } from "@/lib/alerts";
import { retryJob } from "@/lib/jobs";
import { getSession, requireAdmin } from "@/lib/session";
import { getSetting, setSetting, SETTING_KEYS } from "@/lib/settings";
import { parseWebinar, valuesFromForm, type WebinarFormValues } from "@/lib/webinar-form";
import * as ll from "@/lib/leadlovers";
import { planImport, runImport, type ImportMode, type ImportPlan } from "@/lib/webinar-io";
import { parseTemplates, type WaButtonFormat, type WaTemplateInfo } from "@/lib/whatsapp";

export async function login(_: { error?: string; email?: string } | undefined, fd: FormData) {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  const [admin] = await db.select().from(schema.admins).where(eq(schema.admins.email, email));
  const ok = admin ? await verify(admin.passwordHash, password) : false;
  if (!admin || !ok) {
    await new Promise((r) => setTimeout(r, 600)); // freia tentativa de senha
    return { error: "E-mail ou senha inválidos.", email };
  }
  const s = await getSession();
  s.adminId = admin.id;
  s.email = admin.email;
  await s.save();
  redirect("/admin");
}

export async function logout() {
  const s = await getSession();
  s.destroy();
  redirect("/admin/login");
}

export type SaveState = { values: WebinarFormValues; errors: Record<string, string>; saved?: boolean; version: number };

export async function saveWebinar(prev: SaveState, fd: FormData): Promise<SaveState> {
  await requireAdmin();
  const id = Number(fd.get("id") ?? 0) || null;
  const values = valuesFromForm(fd);
  const { data, errors } = parseWebinar(values);
  if (!data) return { values, errors, version: prev.version + 1 };

  const [clash] = await db.select({ id: schema.webinars.id }).from(schema.webinars).where(eq(schema.webinars.slug, data.slug));
  if (clash && clash.id !== id) {
    return { values, errors: { slug: "Já existe um webinário com este endereço." }, version: prev.version + 1 };
  }
  if (id) {
    await db.update(schema.webinars).set({ ...data, updatedAt: new Date() }).where(eq(schema.webinars.id, id));
    revalidatePath("/admin");
    return { values: { ...values, slug: data.slug }, errors: {}, saved: true, version: prev.version + 1 };
  }
  const [created] = await db.insert(schema.webinars).values(data).returning({ id: schema.webinars.id });
  redirect(`/admin/webinars/${created.id}?criado=1`);
}

export async function duplicateWebinar(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const [w] = await db.select().from(schema.webinars).where(eq(schema.webinars.id, id));
  if (!w) redirect("/admin");
  const taken = new Set(
    (await db.select({ slug: schema.webinars.slug }).from(schema.webinars).where(like(schema.webinars.slug, `${w.slug}-copia%`))).map(
      (r) => r.slug,
    ),
  );
  let slug = `${w.slug}-copia`;
  for (let i = 2; taken.has(slug); i++) slug = `${w.slug}-copia-${i}`;
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = w;
  const [copy] = await db
    .insert(schema.webinars)
    .values({ ...rest, slug, title: `${w.title} (cópia)`, status: "rascunho" })
    .returning({ id: schema.webinars.id });
  redirect(`/admin/webinars/${copy.id}`);
}

export async function retryJobAction(fd: FormData) {
  await requireAdmin();
  await retryJob(Number(fd.get("id")));
  revalidatePath("/admin/integracoes");
}

export async function saveSettings(_: unknown, fd: FormData) {
  await requireAdmin();
  const fieldId = String(fd.get("linkFieldId") ?? "").trim();
  const url = String(fd.get("appUrl") ?? "").trim().replace(/\/+$/, "");
  const alertEmail = String(fd.get("alertEmail") ?? "").trim();
  if (fieldId && !/^\d+$/.test(fieldId)) return { error: "O id do campo dinâmico é um número." };
  if (url && !/^https?:\/\/[^/\s]+$/.test(url)) return { error: "Endereço da aula: só o domínio, ex. https://aula.universidadereiki.com" };
  await setSetting(SETTING_KEYS.linkFieldId, fieldId);
  await setSetting(SETTING_KEYS.appUrl, url);
  await setSetting(SETTING_KEYS.alertEmail, alertEmail);
  revalidatePath("/admin/configuracoes");
  return { ok: "Configurações salvas." };
}

export async function testAlert() {
  await requireAdmin();
  await raiseAlert(`teste:${Date.now()}`, "Alerta de teste", "Se você recebeu este e-mail, os alertas estão funcionando.");
  revalidatePath("/admin/alertas");
}

export async function loadDynamicFields(): Promise<{ text: string }> {
  await requireAdmin();
  try {
    return { text: JSON.stringify(await ll.listDynamicFields(), null, 2) };
  } catch (err) {
    return { text: `Erro: ${err instanceof Error ? err.message : String(err)}` };
  }
}

export async function toggleAnswered(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id"));
  const answered = fd.get("answered") === "1";
  await db
    .update(schema.questions)
    .set({ answeredAt: answered ? new Date() : null })
    .where(eq(schema.questions.id, id));
  revalidatePath("/admin/perguntas");
}

/** Listas da Leadlovers para escolher máquina, sequência e nível pelo nome no cadastro do webinário. */
export async function loadLlOptions(
  what: "machines" | "sequences" | "levels",
  machine = "",
  sequence = "",
): Promise<{ items?: ll.LlOption[]; error?: string }> {
  await requireAdmin();
  const num = /^\d+$/;
  try {
    if (what === "machines") return { items: await ll.listMachines() };
    if (!num.test(machine)) return { items: [] };
    if (what === "sequences") return { items: await ll.listSequences(machine) };
    if (!num.test(sequence)) return { items: [] };
    return { items: await ll.listLevels(machine, sequence) };
  } catch (err) {
    return { error: err instanceof Error ? err.message.replace(/token=[^&\s]+/g, "token=***") : String(err) };
  }
}

// ---- Teste de WhatsApp da Leadlovers (zaplovers). Só roda quando o admin clica; nada é automático. ----

export type RawResult = { status: number; text: string; request?: string };
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

export async function llWhatsappNumbers(): Promise<RawResult> {
  await requireAdmin();
  return ll.rawCall("GET", "/zaplovers/numbers");
}

export async function llWhatsappTemplates(senderPhone: string): Promise<RawResult> {
  await requireAdmin();
  const p = digits(senderPhone);
  if (p.length < 10 || p.length > 15) return { status: 0, text: "Informe o número remetente com DDI e DDD, só dígitos (ex.: 5511999990000)." };
  return ll.rawCall("GET", "/zaplovers/templates", { senderPhone: p });
}

export async function llWhatsappSend(input: {
  from: string;
  to: string;
  type: string;
  text: string;
  templateId: string;
  fields: string;
  buttonFields: string;
}): Promise<RawResult> {
  await requireAdmin();
  const from = digits(input.from);
  const to = digits(input.to);
  if (from.length < 10 || from.length > 15) return { status: 0, text: "Número remetente inválido (DDI + DDD + número, só dígitos)." };
  if (to.length < 10 || to.length > 15) return { status: 0, text: "Número de destino inválido (DDI + DDD + número, só dígitos)." };
  const type = input.type === "Template" ? "Template" : "Text";
  const body: Record<string, unknown> = { From: from, To: to, Type: type };
  if (type === "Text") {
    if (!input.text.trim()) return { status: 0, text: "Escreva o texto da mensagem." };
    body.Text = input.text;
  } else {
    if (!input.templateId.trim()) return { status: 0, text: "Escolha o template." };
    body.TemplateId = input.templateId.trim();
    try {
      if (input.fields.trim()) body.Fields = JSON.parse(input.fields);
      if (input.buttonFields.trim()) body.ButtonFields = JSON.parse(input.buttonFields);
    } catch {
      return { status: 0, text: "Fields e ButtonFields precisam ser JSON válido." };
    }
    if (input.text.trim()) body.Text = input.text;
  }
  const r = await ll.rawCall("POST", "/zaplovers/sendmessage", {}, body);
  return { ...r, request: JSON.stringify(body, null, 2) };
}

/** Números e templates aprovados para o cadastro do webinário (WhatsApp direto). */
export async function loadWaOptions(sender = ""): Promise<{ numbers?: string[]; templates?: WaTemplateInfo[]; error?: string }> {
  await requireAdmin();
  const p = digits(sender);
  const r = p ? await ll.rawCall("GET", "/zaplovers/templates", { senderPhone: p }) : await ll.rawCall("GET", "/zaplovers/numbers");
  if (r.status !== 200) return { error: `Leadlovers respondeu ${r.status ? `HTTP ${r.status}` : "sem conexão"}: ${r.text.slice(0, 300)}` };
  let data: unknown;
  try {
    data = JSON.parse(r.text);
  } catch {
    return { error: `Resposta inesperada: ${r.text.slice(0, 300)}` };
  }
  if (p) return { templates: parseTemplates(data).filter((t) => t.status.toUpperCase() === "APPROVED") };
  const list = ((data as { Numbers?: unknown[] })?.Numbers ?? []) as unknown[];
  const numbers = list
    .map((n) => digits(typeof n === "object" && n ? ((n as Record<string, unknown>).Phone ?? (n as Record<string, unknown>).phone ?? "") : n))
    .filter((n) => n.length >= 10);
  return { numbers };
}

// ---- Teste de e-mail por sequência (API nova). Só roda no clique. ----

export type NewApiResult = RawResult & { at: string };

export async function llSeqTest(
  op: "token" | "lead" | "sequences" | "copy" | "move" | "action" | "where",
  p: { email?: string; machineId?: string; sequenceId?: string; level?: string; leadId?: string; actionId?: string } = {},
): Promise<NewApiResult> {
  await requireAdmin();
  const at = new Date().toISOString();
  const n = (v: unknown) => (/^\d+$/.test(String(v ?? "")) ? Number(v) : NaN);
  const done = async (method: string, path: string, body?: unknown): Promise<NewApiResult> => ({
    ...(await ll.rawCallNew(method, path, body)),
    at,
    request: `${method} ${path}${body ? `\n${JSON.stringify(body, null, 2)}` : ""}`,
  });
  switch (op) {
    case "token":
      return done("GET", "/machines/");
    case "lead": {
      const email = String(p.email ?? "").trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return { status: 0, text: "Informe um e-mail válido.", at };
      return done("POST", "/leads/search", { page: 1, pageSize: 10, filters: { staticFields: { email: [email] } }, fields: { include: ["machines"] } });
    }
    case "sequences":
      if (Number.isNaN(n(p.machineId))) return { status: 0, text: "Escolha a máquina.", at };
      return done("GET", `/machines/${n(p.machineId)}/sequences/`);
    case "copy":
    case "move": {
      const machineId = n(p.machineId), sequenceId = n(p.sequenceId), leadId = n(p.leadId);
      const level = Number(p.level ?? 1);
      if ([machineId, sequenceId, leadId].some(Number.isNaN) || !Number.isInteger(level)) {
        return { status: 0, text: "Busque o lead e escolha máquina, sequência e nível.", at };
      }
      // copiar: machineFrom null = pega o lead na conta, sem tirar de lugar nenhum.
      // mover: machineFrom = a própria máquina de destino = troca sequência/nível ali dentro, sem remover da máquina.
      return done("POST", op === "copy" ? "/leads/machine" : "/leads/move", {
        machineFrom: op === "copy" ? null : machineId,
        machineId,
        sequenceId,
        level,
        leadIds: [leadId],
      });
    }
    case "action":
      if (Number.isNaN(n(p.actionId))) return { status: 0, text: "Sem id da ação.", at };
      return done("GET", `/bulk-actions/${n(p.actionId)}`);
    case "where":
      if (Number.isNaN(n(p.leadId))) return { status: 0, text: "Busque o lead primeiro.", at };
      return done("GET", `/leads/${n(p.leadId)}/machines`);
  }
}

export async function getWaButtonFormat(): Promise<WaButtonFormat> {
  await requireAdmin();
  return (await getSetting(SETTING_KEYS.waButtonFormat)) === "campos" ? "campos" : "lista";
}

/** Grava o formato dos botões que funcionou no teste; vale para todos os envios do app. */
export async function setWaButtonFormat(format: WaButtonFormat): Promise<WaButtonFormat> {
  await requireAdmin();
  const f: WaButtonFormat = format === "campos" ? "campos" : "lista";
  await setSetting(SETTING_KEYS.waButtonFormat, f);
  return f;
}

// ---- Importar webinário (JSON exportado por este sistema) ----

export async function previewImportAction(text: string): Promise<ImportPlan> {
  await requireAdmin();
  return planImport(text);
}

export async function runImportAction(text: string, mode: ImportMode, confirmReplace: boolean): Promise<{ id?: number; error?: string }> {
  await requireAdmin();
  if (mode === "substituir" && !confirmReplace) return { error: "Confirme que o webinário atual e os inscritos dele serão apagados." };
  try {
    const r = await runImport(text, mode);
    if (r.id) revalidatePath("/admin");
    return r;
  } catch (err) {
    return { error: `Nada foi gravado: ${err instanceof Error ? err.message : String(err)}` };
  }
}
