import nodemailer from "nodemailer";
import { getSetting, SETTING_KEYS } from "./settings";

/** Envia e-mail para o admin (alertas e perguntas). Retorna false se o SMTP não estiver configurado. */
export async function mailAdmin(subject: string, text: string): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const to = (await getSetting(SETTING_KEYS.alertEmail)) || process.env.ALERT_EMAIL;
  if (!host || !to) return false;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: subject.slice(0, 200),
    text,
  });
  return true;
}
