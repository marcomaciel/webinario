ALTER TABLE "webinars" ALTER COLUMN "consent_mode" SET DEFAULT 'caixa';--> statement-breakpoint
UPDATE "webinars" SET "consent_mode" = 'caixa';
