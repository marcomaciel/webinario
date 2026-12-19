import { randomInt } from "node:crypto";

// Sem caracteres ambíguos (0/o, 1/l/i) para o código ser fácil de ler no WhatsApp.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Código pessoal de 8 caracteres (31^8 ≈ 8,5 × 10^11 combinações). */
export function newCode(length = 8): string {
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

export function isValidCode(code: string | null | undefined): code is string {
  return !!code && /^[a-z0-9]{6,16}$/.test(code);
}
