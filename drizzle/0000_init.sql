CREATE TABLE "admins" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admins_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"message" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"emailed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"registration_id" integer NOT NULL,
	"kind" text NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" serial PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"run_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "leads_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "registrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"lead_id" integer NOT NULL,
	"webinar_id" integer NOT NULL,
	"code" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_open_at" timestamp with time zone,
	"last_seen_at" timestamp with time zone,
	"max_percent" integer DEFAULT 0 NOT NULL,
	"not_opened_tagged" boolean DEFAULT false NOT NULL,
	CONSTRAINT "registrations_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webinars" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'rascunho' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"cover_url" text DEFAULT '' NOT NULL,
	"lesson_vturb_account" text DEFAULT '' NOT NULL,
	"lesson_vturb_player" text DEFAULT '' NOT NULL,
	"lesson_duration_seconds" integer DEFAULT 0 NOT NULL,
	"offer_second" integer DEFAULT 0 NOT NULL,
	"percent_marks" jsonb DEFAULT '[25,50,75,100]'::jsonb NOT NULL,
	"lesson_sales_html" text DEFAULT '' NOT NULL,
	"reveal_sales_at_offer" boolean DEFAULT true NOT NULL,
	"replay_vturb_account" text DEFAULT '' NOT NULL,
	"replay_vturb_player" text DEFAULT '' NOT NULL,
	"replay_sales_html" text DEFAULT '' NOT NULL,
	"replay_show_offer" boolean DEFAULT true NOT NULL,
	"replay_hours" integer DEFAULT 0 NOT NULL,
	"product_name" text DEFAULT '' NOT NULL,
	"offer_text" text DEFAULT '' NOT NULL,
	"checkout_url" text DEFAULT '' NOT NULL,
	"hotmart_product_code" text DEFAULT '' NOT NULL,
	"button_label" text DEFAULT 'Quero garantir minha vaga' NOT NULL,
	"access_mode" text DEFAULT 'sem_prazo' NOT NULL,
	"access_hours" integer DEFAULT 48 NOT NULL,
	"access_until" timestamp with time zone,
	"not_opened_hours" integer DEFAULT 24 NOT NULL,
	"expired_redirect_url" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webinars_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_registration_id_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."registrations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registrations" ADD CONSTRAINT "registrations_webinar_id_webinars_id_fk" FOREIGN KEY ("webinar_id") REFERENCES "public"."webinars"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "events_unique_mark" ON "events" USING btree ("registration_id","kind");--> statement-breakpoint
CREATE INDEX "jobs_pending" ON "jobs" USING btree ("status","run_at");--> statement-breakpoint
CREATE INDEX "registrations_lead_webinar" ON "registrations" USING btree ("lead_id","webinar_id");