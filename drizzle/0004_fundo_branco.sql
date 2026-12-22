ALTER TABLE "webinars" ALTER COLUMN "color_background" SET DEFAULT '#ffffff';--> statement-breakpoint
UPDATE "webinars" SET "color_background" = '#ffffff' WHERE "color_background" = '#faf6fb';
