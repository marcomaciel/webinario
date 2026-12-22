ALTER TABLE "webinars" ALTER COLUMN "reg_button_label" SET DEFAULT 'Quero assistir agora';--> statement-breakpoint
ALTER TABLE "webinars" ALTER COLUMN "consent_text" SET DEFAULT 'Sim, quero ser avisado(a) no WhatsApp e no e-mail para não correr o risco de perder esta aula.';--> statement-breakpoint
UPDATE "webinars" SET "reg_button_label" = 'Quero assistir agora' WHERE "reg_button_label" = 'Quero assistir à aula';--> statement-breakpoint
UPDATE "webinars" SET "consent_text" = 'Sim, quero ser avisado(a) no WhatsApp e no e-mail para não correr o risco de perder esta aula.' WHERE "consent_text" = 'Aceito receber mensagens por e-mail e WhatsApp sobre esta aula.';--> statement-breakpoint
-- um horário por dia: fica o primeiro
UPDATE "webinars" SET "reminder_times" = jsonb_build_array("reminder_times"->0) WHERE jsonb_array_length("reminder_times") > 1;
