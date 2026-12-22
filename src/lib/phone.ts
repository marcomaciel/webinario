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

/** Países oferecidos no campo de WhatsApp da inscrição (DDI). Brasil e Portugal primeiro. */
export const COUNTRIES: { code: string; ddi: string; name: string; flag: string; placeholder: string }[] = [
  { code: "BR", ddi: "55", name: "Brasil", flag: "🇧🇷", placeholder: "(11) 99999-0000" },
  { code: "PT", ddi: "351", name: "Portugal", flag: "🇵🇹", placeholder: "912 345 678" },
  { code: "US", ddi: "1", name: "Estados Unidos / Canadá", flag: "🇺🇸", placeholder: "(555) 123-4567" },
  { code: "GB", ddi: "44", name: "Reino Unido", flag: "🇬🇧", placeholder: "7400 123456" },
  { code: "ES", ddi: "34", name: "Espanha", flag: "🇪🇸", placeholder: "612 34 56 78" },
  { code: "FR", ddi: "33", name: "França", flag: "🇫🇷", placeholder: "6 12 34 56 78" },
  { code: "IT", ddi: "39", name: "Itália", flag: "🇮🇹", placeholder: "312 345 6789" },
  { code: "DE", ddi: "49", name: "Alemanha", flag: "🇩🇪", placeholder: "1512 3456789" },
  { code: "CH", ddi: "41", name: "Suíça", flag: "🇨🇭", placeholder: "78 123 45 67" },
  { code: "NL", ddi: "31", name: "Holanda", flag: "🇳🇱", placeholder: "6 12345678" },
  { code: "IE", ddi: "353", name: "Irlanda", flag: "🇮🇪", placeholder: "85 123 4567" },
  { code: "JP", ddi: "81", name: "Japão", flag: "🇯🇵", placeholder: "90 1234 5678" },
  { code: "AR", ddi: "54", name: "Argentina", flag: "🇦🇷", placeholder: "9 11 2345 6789" },
  { code: "UY", ddi: "598", name: "Uruguai", flag: "🇺🇾", placeholder: "94 123 456" },
  { code: "PY", ddi: "595", name: "Paraguai", flag: "🇵🇾", placeholder: "961 456789" },
  { code: "CL", ddi: "56", name: "Chile", flag: "🇨🇱", placeholder: "9 6123 4567" },
  { code: "MX", ddi: "52", name: "México", flag: "🇲🇽", placeholder: "55 1234 5678" },
  { code: "AO", ddi: "244", name: "Angola", flag: "🇦🇴", placeholder: "923 123 456" },
  { code: "MZ", ddi: "258", name: "Moçambique", flag: "🇲🇿", placeholder: "82 123 4567" },
];

/**
 * Junta DDI e número digitado. Brasil passa pela validação de DDD/celular; outros países aceitam de 6 a 13 dígitos
 * locais (sem o 0 inicial de alguns países). Se a pessoa digitou o número já com "+", vale o que ela digitou.
 */
export function composePhone(ddi: string, local: string): string | null {
  const raw = local.trim();
  if (!raw) return null;
  if (raw.startsWith("+")) return normalizePhone(raw);
  const d = ddi.replace(/\D/g, "") || "55";
  if (d === "55") return normalizePhone(raw);
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith(d) && digits.length > d.length + 6) digits = digits.slice(d.length); // digitou o DDI de novo
  if (d !== "39") digits = digits.replace(/^0+/, ""); // 07400... (Reino Unido) etc.; na Itália o 0 faz parte
  if (d === "351" && !/^9\d{8}$/.test(digits)) return null; // celular em Portugal: 9 dígitos começando por 9
  if (digits.length < 6 || digits.length > 13) return null;
  return d + digits;
}

/** País provável pelo fuso do aparelho (para pré-selecionar o DDI). */
export function guessCountry(timeZone: string): string {
  if (/^Europe\/(Lisbon)|^Atlantic\/(Madeira|Azores)/.test(timeZone)) return "PT";
  const map: Record<string, string> = {
    "Europe/London": "GB", "Europe/Madrid": "ES", "Europe/Paris": "FR", "Europe/Rome": "IT", "Europe/Berlin": "DE",
    "Europe/Zurich": "CH", "Europe/Amsterdam": "NL", "Europe/Dublin": "IE", "Asia/Tokyo": "JP", "America/Montevideo": "UY",
    "America/Asuncion": "PY", "America/Santiago": "CL", "America/Mexico_City": "MX", "Africa/Luanda": "AO", "Africa/Maputo": "MZ",
  };
  if (map[timeZone]) return map[timeZone];
  if (timeZone.startsWith("America/Argentina")) return "AR";
  if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Toronto|Vancouver)/.test(timeZone)) return "US";
  return "BR";
}
