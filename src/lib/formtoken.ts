import { createHmac, timingSafeEqual } from "node:crypto";

/** Carimbo de tempo assinado no formulário: robô que envia em menos de 3s ou forja o campo é barrado. */
function sign(ts: string) {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "dev").update(`form:${ts}`).digest("hex").slice(0, 32);
}

export function formToken(now = Date.now()): string {
  const ts = String(now);
  return `${ts}.${sign(ts)}`;
}

export function checkFormToken(token: string, now = Date.now()): "ok" | "rapido" | "invalido" {
  const [ts, mac] = token.split(".");
  if (!ts || !mac || mac.length !== 32) return "invalido";
  const a = Buffer.from(mac);
  const b = Buffer.from(sign(ts));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "invalido";
  const age = now - Number(ts);
  if (!Number.isFinite(age) || age < 0 || age > 7 * 24 * 3600_000) return "invalido";
  if (age < 3000) return "rapido";
  return "ok";
}
