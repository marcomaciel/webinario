ALTER TABLE "webinars" ALTER COLUMN "color_primary" SET DEFAULT '#6e2878';--> statement-breakpoint
ALTER TABLE "webinars" ALTER COLUMN "color_accent" SET DEFAULT '#a848b0';--> statement-breakpoint
ALTER TABLE "webinars" ALTER COLUMN "color_background" SET DEFAULT '#faf6fb';--> statement-breakpoint
ALTER TABLE "webinars" ALTER COLUMN "font_family" SET DEFAULT 'marca';--> statement-breakpoint
-- webinários ainda com as paletas provisórias passam para as cores e fontes da Universidade Reiki
UPDATE "webinars" SET "color_primary" = '#6e2878' WHERE "color_primary" IN ('#6b5b95', '#6b3fa0');--> statement-breakpoint
UPDATE "webinars" SET "color_accent" = '#a848b0' WHERE "color_accent" IN ('#c8a96a', '#e8a33d');--> statement-breakpoint
UPDATE "webinars" SET "color_background" = '#faf6fb' WHERE "color_background" IN ('#f8f5f0', '#faf8f5');--> statement-breakpoint
UPDATE "webinars" SET "font_family" = 'marca' WHERE "font_family" = 'system';
