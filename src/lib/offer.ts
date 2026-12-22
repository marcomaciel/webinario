import type { Lead, Registration, Webinar } from "@/db/schema";
import { splitBrPhone } from "./phone";

/** Fim da condição especial para esta pessoa (null = sem prazo ou ainda não chegou na oferta). */
export function offerDeadline(w: Webinar, r: Pick<Registration, "offerReachedAt">): Date | null {
  if (!w.offerDeadlineHours || !r.offerReachedAt) return null;
  return new Date(r.offerReachedAt.getTime() + w.offerDeadlineHours * 3600_000);
}

export function offerExpired(w: Webinar, r: Pick<Registration, "offerReachedAt">, now = new Date()): boolean {
  const d = offerDeadline(w, r);
  return !!d && now.getTime() > d.getTime() && !!w.normalPriceUrl;
}

/**
 * Link do checkout com os dados da pessoa (Hotmart: name, email, phoneac, phonenumber)
 * e o código da inscrição no sck, para ligar a venda à pessoa.
 */
export function checkoutLink(base: string, lead?: Pick<Lead, "name" | "email" | "phone">, code?: string): string {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return base;
  }
  if (lead) {
    if (lead.name) url.searchParams.set("name", lead.name);
    url.searchParams.set("email", lead.email);
    const p = lead.phone ? splitBrPhone(lead.phone) : null;
    if (p) {
      url.searchParams.set("phoneac", p.ac);
      url.searchParams.set("phonenumber", p.number);
    }
  }
  if (code) url.searchParams.set("sck", code);
  return url.toString();
}
