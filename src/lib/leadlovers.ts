/**
 * Cliente mínimo da API da Leadlovers (https://llapi.leadlovers.com).
 * O token é pessoal e vai como query string em todas as chamadas.
 */
// LEADLOVERS_API_URL só existe para testes locais com um servidor falso.
const BASE = process.env.LEADLOVERS_API_URL || "https://llapi.leadlovers.com/webapi";

function token(): string {
  const t = process.env.LEADLOVERS_TOKEN;
  if (!t) throw new Error("LEADLOVERS_TOKEN não configurado");
  return t;
}

async function call(method: string, path: string, query: Record<string, string> = {}, body?: unknown) {
  const params = new URLSearchParams({ token: token(), ...query });
  const res = await fetch(`${BASE}${path}?${params}`, {
    method,
    headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Leadlovers ${method} ${path} -> HTTP ${res.status}: ${text.slice(0, 500)}`);
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
}

/** Atualiza o lead (cria se não existir): tags por nome e campos dinâmicos. */
export async function upsertLead(input: {
  email: string;
  name?: string;
  phone?: string;
  tags?: string[];
  dynamicFields?: { id: number; value: string }[];
}) {
  return call("PUT", "/Lead", {}, {
    Email: input.email,
    ...(input.name ? { Name: input.name } : {}),
    ...(input.phone ? { Phone: input.phone } : {}),
    ...(input.tags?.length ? { Tags: input.tags } : {}),
    ...(input.dynamicFields?.length
      ? { DynamicFields: input.dynamicFields.map((f) => ({ Id: f.id, Value: f.value })) }
      : {}),
  });
}

/**
 * Cria o lead já na máquina/sequência (lead que veio da nossa página de inscrição).
 * Se ele já existe na conta, a Leadlovers recusa; tratamos como sucesso e seguimos com o PUT.
 */
export async function createLead(input: {
  email: string;
  name?: string;
  phone?: string;
  machineCode?: string;
  sequenceCode?: string;
  levelCode?: string;
}) {
  const body: Record<string, unknown> = { Email: input.email };
  if (input.name) body.Name = input.name;
  if (input.phone) body.Phone = input.phone;
  if (input.machineCode) body.MachineCode = Number(input.machineCode);
  if (input.sequenceCode) body.EmailSequenceCode = Number(input.sequenceCode);
  if (input.levelCode) body.SequenceLevelCode = Number(input.levelCode);
  try {
    return await call("POST", "/Lead", {}, body);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/exist|cadastrad|duplic/i.test(msg)) return null;
    throw err;
  }
}

export async function getLead(email: string) {
  return call("GET", "/Lead", { email });
}

/** Lista as tags da conta (nome -> id), usada para remover tags por id. */
export async function listTags(): Promise<{ id: number; title: string }[]> {
  const data = await call("GET", "/Tags");
  const items: unknown[] = Array.isArray(data) ? data : (data?.Tags ?? data?.Items ?? []);
  return items
    .map((t) => {
      const o = t as Record<string, unknown>;
      return { id: Number(o.Id ?? o.id ?? o.Code), title: String(o.Title ?? o.title ?? o.Name ?? "") };
    })
    .filter((t) => Number.isFinite(t.id) && t.title);
}

export async function removeTag(email: string, tagId: number) {
  return call("DELETE", "/Tag", { email, tag: String(tagId) });
}

/** Campos dinâmicos da conta, para descobrir o id do campo "link_aula". */
export async function listDynamicFields() {
  return call("GET", "/DynamicFields");
}

export type LlOption = { code: string; name: string };

const items = (data: unknown): Record<string, unknown>[] => {
  const d = data as { Items?: unknown } | unknown[] | null;
  const arr = Array.isArray(d) ? d : (d as { Items?: unknown })?.Items;
  return Array.isArray(arr) ? (arr as Record<string, unknown>[]) : [];
};

/** Máquinas da conta (GET /Machines, paginado). */
export async function listMachines(): Promise<LlOption[]> {
  const out: LlOption[] = [];
  for (let page = 1; page <= 20; page++) {
    const rows = items(await call("GET", "/Machines", { page: String(page), registers: "100" }));
    out.push(...rows.map((m) => ({ code: String(m.MachineCode), name: String(m.MachineName ?? m.MachineCode) })));
    if (rows.length < 100) break;
  }
  return out;
}

/** Sequências de e-mail de uma máquina (GET /EmailSequences). */
export async function listSequences(machineCode: string): Promise<LlOption[]> {
  return items(await call("GET", "/EmailSequences", { machineCode })).map((s) => ({
    code: String(s.SequenceCode),
    name: String(s.SequenceName ?? s.SequenceCode),
  }));
}

/** Níveis (passos) de uma sequência (GET /Levels). O código do nível é o campo Sequence (1, 2, 3...). */
export async function listLevels(machineCode: string, sequenceCode: string): Promise<LlOption[]> {
  return items(await call("GET", "/Levels", { machineCode, sequenceCode })).map((l) => ({
    code: String(l.Sequence),
    name: `#${l.Sequence}${l.Subject ? ` - ${l.Subject}` : ""}`,
  }));
}

/**
 * Chamada crua para a tela de teste: devolve status e corpo como vieram, sem lançar erro.
 * O token nunca aparece no retorno.
 */
export async function rawCall(method: string, path: string, query: Record<string, string> = {}, body?: unknown) {
  const t = token();
  const params = new URLSearchParams({ token: t, ...query });
  try {
    const res = await fetch(`${BASE}${path}?${params}`, {
      method,
      headers: body ? { "Content-Type": "application/json", Accept: "application/json" } : { Accept: "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    const text = (await res.text()).split(t).join("***");
    return { status: res.status, text };
  } catch (err) {
    return { status: 0, text: (err instanceof Error ? err.message : String(err)).split(t).join("***") };
  }
}

// ---- API nova (https://api.leadlovers.com, OpenAPI em /docs/json): token no cabeçalho x-api-token ----
// LEADLOVERS_API_TOKEN só se a API nova pedir um token diferente; senão usa o mesmo LEADLOVERS_TOKEN.
const NEW_BASE = process.env.LEADLOVERS_NEW_API_URL || "https://api.leadlovers.com";

export async function rawCallNew(method: string, path: string, body?: unknown) {
  const t = process.env.LEADLOVERS_API_TOKEN || token();
  try {
    const res = await fetch(`${NEW_BASE}${path}`, {
      method,
      headers: { "x-api-token": t, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    return { status: res.status, text: (await res.text()).split(t).join("***") };
  } catch (err) {
    return { status: 0, text: (err instanceof Error ? err.message : String(err)).split(t).join("***") };
  }
}
