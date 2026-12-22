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
