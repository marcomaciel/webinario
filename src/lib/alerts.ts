import { and, eq, gt } from "drizzle-orm";
import nodemailer from "nodemailer";
import { db, schema } from "@/db";
import { getSetting, SETTING_KEYS } from "./settings";

const DEDUP_WINDOW_MS = 60 * 60_000; // alertas iguais dentro de 1h são agrupados

/**
 * Registra um alerta e avisa o admin por e-mail.
 * Alertas com a mesma chave na última hora só incrementam o contador (sem spam).
 * Nunca lança erro: alerta não pode derrubar o fluxo principal.
 */
export async function raiseAlert(key: string, message: string, detail = ""): Promise<void> {
  try {
    console.error(`[alerta] ${key}: ${message}${detail ? `\n${detail}` : ""}`);
    const since = new Date(Date.now() - DEDUP_WINDOW_MS);
    const [recent] = await db
      .select()
      .from(schema.alerts)
      .where(and(eq(schema.alerts.key, key), gt(schema.alerts.lastAt, since)))
      .limit(1);
    if (recent) {
      await db
        .update(schema.alerts)
        .set({ count: recent.count + 1, lastAt: new Date(), detail: detail.slice(0, 4000) })
        .where(eq(schema.alerts.id, recent.id));
      return;
    }
    const [created] = await db
      .insert(schema.alerts)
      .values({ key, message, detail: detail.slice(0, 4000) })
      .returning();
    if (await sendAlertEmail(message, detail)) {
      await db.update(schema.alerts).set({ emailedAt: new Date() }).where(eq(schema.alerts.id, created.id));
    }
  } catch (err) {
    console.error("[alerta] falha ao registrar alerta", err);
  }
}

async function sendAlertEmail(message: string, detail: string): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const to = (await getSetting(SETTING_KEYS.alertEmail)) || process.env.ALERT_EMAIL;
  if (!host || !to) return false;
  const transport = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: Number(process.env.SMTP_PORT ?? 587) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: `[Webinário] ${message}`.slice(0, 200),
    text: `${message}\n\n${detail}\n\nVeja todos os alertas no painel: /admin/alertas`,
  });
  return true;
}

export function errorText(err: unknown): string {
  if (err instanceof Error) return `${err.message}\n${err.stack ?? ""}`;
  return String(err);
}
