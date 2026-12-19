import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

/** Modo de acesso à aula: sem prazo, X horas após a inscrição, ou até uma data fixa. */
export type AccessMode = "sem_prazo" | "horas" | "data";
export type WebinarStatus = "rascunho" | "ativo" | "encerrado";

export const webinars = pgTable("webinars", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  status: text("status").$type<WebinarStatus>().notNull().default("rascunho"),
  description: text("description").notNull().default(""),
  coverUrl: text("cover_url").notNull().default(""),

  // Vídeo da aula (VTurb): extraído do embed colado no painel
  lessonVturbAccount: text("lesson_vturb_account").notNull().default(""),
  lessonVturbPlayer: text("lesson_vturb_player").notNull().default(""),
  lessonDurationSeconds: integer("lesson_duration_seconds").notNull().default(0),
  offerSecond: integer("offer_second").notNull().default(0),
  percentMarks: jsonb("percent_marks").$type<number[]>().notNull().default([25, 50, 75, 100]),
  lessonSalesHtml: text("lesson_sales_html").notNull().default(""),
  revealSalesAtOffer: boolean("reveal_sales_at_offer").notNull().default(true),

  // Replay: vídeo opcional (vazio = mesmo vídeo da aula)
  replayVturbAccount: text("replay_vturb_account").notNull().default(""),
  replayVturbPlayer: text("replay_vturb_player").notNull().default(""),
  replaySalesHtml: text("replay_sales_html").notNull().default(""),
  replayShowOffer: boolean("replay_show_offer").notNull().default(true),
  replayHours: integer("replay_hours").notNull().default(0), // 0 = sem prazo

  // Produto vendido
  productName: text("product_name").notNull().default(""),
  offerText: text("offer_text").notNull().default(""),
  checkoutUrl: text("checkout_url").notNull().default(""),
  hotmartProductCode: text("hotmart_product_code").notNull().default(""),
  buttonLabel: text("button_label").notNull().default("Quero garantir minha vaga"),

  // Acesso
  accessMode: text("access_mode").$type<AccessMode>().notNull().default("sem_prazo"),
  accessHours: integer("access_hours").notNull().default(48),
  accessUntil: timestamp("access_until", { withTimezone: true }),
  notOpenedHours: integer("not_opened_hours").notNull().default(24),
  expiredRedirectUrl: text("expired_redirect_url").notNull().default(""),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const leads = pgTable("leads", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull().default(""),
  phone: text("phone").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const registrations = pgTable(
  "registrations",
  {
    id: serial("id").primaryKey(),
    leadId: integer("lead_id").notNull().references(() => leads.id, { onDelete: "cascade" }),
    webinarId: integer("webinar_id").notNull().references(() => webinars.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(),
    active: boolean("active").notNull().default(true),
    registeredAt: timestamp("registered_at", { withTimezone: true }).notNull().defaultNow(),
    firstOpenAt: timestamp("first_open_at", { withTimezone: true }),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    maxPercent: integer("max_percent").notNull().default(0),
    notOpenedTagged: boolean("not_opened_tagged").notNull().default(false),
  },
  (t) => [index("registrations_lead_webinar").on(t.leadId, t.webinarId)],
);

/**
 * Marcos atingidos por inscrição. Cada marco conta uma vez (índice único).
 * kind: abriu | play | pct-25 | pct-50 | ... | oferta | nao-abriu | replay-abriu
 */
export const events = pgTable(
  "events",
  {
    id: serial("id").primaryKey(),
    registrationId: integer("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("events_unique_mark").on(t.registrationId, t.kind)],
);

export type JobStatus = "pendente" | "ok" | "falhou";

/** Fila de integrações (Leadlovers) e registro do que foi enviado. */
export const jobs = pgTable(
  "jobs",
  {
    id: serial("id").primaryKey(),
    type: text("type").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: text("status").$type<JobStatus>().notNull().default("pendente"),
    attempts: integer("attempts").notNull().default(0),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("jobs_pending").on(t.status, t.runAt)],
);

export const alerts = pgTable("alerts", {
  id: serial("id").primaryKey(),
  key: text("key").notNull(),
  message: text("message").notNull(),
  detail: text("detail").notNull().default(""),
  count: integer("count").notNull().default(1),
  emailedAt: timestamp("emailed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
});

export const admins = pgTable("admins", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Webinar = typeof webinars.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type Registration = typeof registrations.$inferSelect;
export type Job = typeof jobs.$inferSelect;
