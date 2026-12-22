ALTER TABLE "webinars" ADD COLUMN "reminder_times" jsonb DEFAULT '["20:00"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "webinars" ADD COLUMN "reminder_options" integer DEFAULT 2 NOT NULL;