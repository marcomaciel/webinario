ALTER TABLE "registrations" ADD COLUMN "consent_text" text;--> statement-breakpoint
ALTER TABLE "webinars" ADD COLUMN "consent_mode" text DEFAULT 'aviso' NOT NULL;--> statement-breakpoint
ALTER TABLE "webinars" ADD COLUMN "notice_text" text DEFAULT 'Ao se inscrever, você aceita receber da Universidade Reiki o link e os avisos desta aula por WhatsApp e e-mail.' NOT NULL;--> statement-breakpoint
ALTER TABLE "webinars" ADD COLUMN "support_whatsapp" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "webinars" ADD COLUMN "support_button_label" text DEFAULT 'Tirar dúvida no WhatsApp' NOT NULL;--> statement-breakpoint
ALTER TABLE "webinars" ADD COLUMN "support_message" text DEFAULT '' NOT NULL;