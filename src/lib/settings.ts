import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Configurações editáveis no painel (o token da API fica só em variável de ambiente). */
export const SETTING_KEYS = {
  linkFieldId: "leadlovers_link_field_id", // id do campo dinâmico que recebe o link pessoal
  appUrl: "app_url", // ex.: https://aula.seudominio.com.br
  alertEmail: "alert_email", // quem recebe os alertas
  waButtonFormat: "wa_button_format", // "lista" (ButtonFields) ou "campos" (Fields["button.n"]); ver lib/whatsapp
} as const;

export async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select().from(schema.settings).where(eq(schema.settings.key, key));
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

export async function appUrl(): Promise<string> {
  return ((await getSetting(SETTING_KEYS.appUrl)) || process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}
