ALTER TABLE "webinars" ALTER COLUMN "color_primary" SET DEFAULT '#6b5b95';--> statement-breakpoint
ALTER TABLE "webinars" ALTER COLUMN "color_accent" SET DEFAULT '#c8a96a';--> statement-breakpoint
ALTER TABLE "webinars" ALTER COLUMN "color_background" SET DEFAULT '#f8f5f0';--> statement-breakpoint
-- quem ainda usa a paleta provisória anterior passa para a nova
UPDATE "webinars" SET "color_primary" = '#6b5b95' WHERE "color_primary" = '#6b3fa0';--> statement-breakpoint
UPDATE "webinars" SET "color_accent" = '#c8a96a' WHERE "color_accent" = '#e8a33d';--> statement-breakpoint
UPDATE "webinars" SET "color_background" = '#f8f5f0' WHERE "color_background" = '#faf8f5';
