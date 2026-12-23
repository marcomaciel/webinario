import type { WaTemplateConfig } from "../lib/whatsapp";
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

  // Oferta com prazo por pessoa (0 = sem prazo). Vencido, o botão leva ao preço normal.
  offerDeadlineHours: integer("offer_deadline_hours").notNull().default(0),
  normalPriceUrl: text("normal_price_url").notNull().default(""),

  // Página de inscrição (tudo por campos)
  regSubtitle: text("reg_subtitle").notNull().default(""),
  regVturbAccount: text("reg_vturb_account").notNull().default(""), // vídeo teaser opcional
  regVturbPlayer: text("reg_vturb_player").notNull().default(""),
  learnItems: jsonb("learn_items").$type<string[]>().notNull().default([]),
  regButtonLabel: text("reg_button_label").notNull().default("Quero assistir agora"),
  consentText: text("consent_text")
    .notNull()
    .default("Sim, quero ser avisado(a) no WhatsApp para não correr o risco de perder esta aula."),
  // aceite do WhatsApp: "caixa" = caixa já marcada, quem não quiser desmarca; "aviso" = frase junto do botão, vale para todos
  consentMode: text("consent_mode").notNull().default("caixa"),
  noticeText: text("notice_text").notNull().default("Ao se inscrever, você aceita receber da Universidade Reiki o link e os avisos desta aula por WhatsApp e e-mail."),
  // botão de WhatsApp para tirar dúvida na hora da oferta (sem número, não aparece)
  supportWhatsapp: text("support_whatsapp").notNull().default(""),
  supportButtonLabel: text("support_button_label").notNull().default("Tirar dúvida no WhatsApp"),
  supportMessage: text("support_message").notNull().default(""),
  remindersEnabled: boolean("reminders_enabled").notNull().default(true),
  waitingRoom: boolean("waiting_room").notNull().default(true),
  // WhatsApp direto (template aprovado, POST /zaplovers/sendmessage). Sem template: não envia.
  waSender: text("wa_sender").notNull().default(""),
  waWelcome: jsonb("wa_welcome").$type<WaTemplateConfig | null>(),
  waReminder: jsonb("wa_reminder").$type<WaTemplateConfig | null>(), // quem abre o link antes do horário escolhido vê a contagem
  reminderTimes: jsonb("reminder_times").$type<string[]>().notNull().default(["20:00"]), // horários diários oferecidos na inscrição
  reminderOptions: integer("reminder_options").notNull().default(2), // quantos horários mostrar além de "Agora"

  // Apresentadora
  presenterName: text("presenter_name").notNull().default(""),
  presenterBio: text("presenter_bio").notNull().default(""),
  presenterPhotoUrl: text("presenter_photo_url").notNull().default(""),

  // Blocos de venda (no lugar do HTML; o HTML continua como opção avançada)
  offerBullets: jsonb("offer_bullets").$type<string[]>().notNull().default([]),
  bonuses: jsonb("bonuses").$type<{ title: string; text: string }[]>().notNull().default([]),
  guaranteeText: text("guarantee_text").notNull().default(""),
  testimonials: jsonb("testimonials").$type<{ name: string; text: string; photoUrl: string }[]>().notNull().default([]),
  faq: jsonb("faq").$type<{ q: string; a: string }[]>().notNull().default([]),

  // Visual
  logoUrl: text("logo_url").notNull().default(""),
  colorPrimary: text("color_primary").notNull().default("#6e2878"),
  colorAccent: text("color_accent").notNull().default("#a848b0"),
  colorBackground: text("color_background").notNull().default("#ffffff"),
  fontFamily: text("font_family").notNull().default("marca"),

  // Leadlovers: máquina e sequência para leads que chegam pela nossa página
  llMachineCode: text("ll_machine_code").notNull().default(""),
  llSequenceCode: text("ll_sequence_code").notNull().default(""),
  llLevelCode: text("ll_level_code").notNull().default(""),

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
    source: text("source").notNull().default("leadlovers"), // leadlovers | pagina
    consentAt: timestamp("consent_at", { withTimezone: true }), // aceitou WhatsApp (aviso ou caixa)
    consentText: text("consent_text"), // texto que a pessoa viu ao aceitar
    reminderAt: timestamp("reminder_at", { withTimezone: true }), // em UTC; escolhido no fuso do aparelho
    reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
    timeZone: text("time_zone").notNull().default(""), // fuso do aparelho na inscrição (para escrever o horário)
    waWelcomeAt: timestamp("wa_welcome_at", { withTimezone: true }), // WhatsApp de boas-vindas enviado
    waReminderAt: timestamp("wa_reminder_at", { withTimezone: true }), // WhatsApp de lembrete enviado
    offerReachedAt: timestamp("offer_reached_at", { withTimezone: true }),
    utmSource: text("utm_source").notNull().default(""),
    utmMedium: text("utm_medium").notNull().default(""),
    utmCampaign: text("utm_campaign").notNull().default(""),
    utmContent: text("utm_content").notNull().default(""),
    utmTerm: text("utm_term").notNull().default(""),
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

/** Perguntas feitas abaixo do vídeo. Respondidas por WhatsApp ou e-mail, fora do sistema. */
export const questions = pgTable(
  "questions",
  {
    id: serial("id").primaryKey(),
    registrationId: integer("registration_id")
      .notNull()
      .references(() => registrations.id, { onDelete: "cascade" }),
    webinarId: integer("webinar_id").notNull().references(() => webinars.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    videoSecond: integer("video_second").notNull().default(0),
    mode: text("mode").notNull().default("aula"),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("questions_webinar").on(t.webinarId, t.createdAt)],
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
export type Question = typeof questions.$inferSelect;
