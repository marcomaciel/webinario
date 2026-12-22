/**
 * WhatsApp: aceita "(11) 99999-0000", "11999990000", "+55 11 99999-0000" ou número estrangeiro com "+".
 * Guarda só dígitos, com DDI (ex.: 5511999990000).
 */
export function normalizePhone(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") && !digits.startsWith("55")) {
    return digits.length >= 8 && digits.length <= 15 ? digits : null; // estrangeiro
  }
  const br = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  // DDD (2) + 8 ou 9 dígitos; celular começa com 9
  if (!/^[1-9][1-9]\d{8,9}$/.test(br)) return null;
  if (br.length === 11 && br[2] !== "9") return null;
  return `55${br}`;
}

/** Para o checkout da Hotmart: DDD e número separados (só Brasil). */
export function splitBrPhone(phone: string): { ac: string; number: string } | null {
  const d = phone.replace(/\D/g, "");
  if (!d.startsWith("55") || d.length < 12) return null;
  return { ac: d.slice(2, 4), number: d.slice(4) };
}

export function whatsappLink(phone: string): string {
  return phone ? `https://wa.me/${phone.replace(/\D/g, "")}` : "";
}
