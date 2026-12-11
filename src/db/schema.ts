import { boolean, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
});

/** Session rows store sha256(token); the raw token only lives in the httpOnly cookie. */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** Workspace job history for signed-in users (the audio itself stays on the worker). */
export const userJobs = pgTable(
  "user_jobs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id").notNull(),
    name: text("name").notNull(),
    model: text("model").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("user_jobs_unique").on(t.userId, t.jobId)],
);

/**
 * Personal API keys for the deployed Lyrista API. Only sha256(key) is stored;
 * the raw key is shown once at creation. Keys authenticate /api/worker when
 * REQUIRE_API_KEY=true is set on the web app.
 */
export const apiKeys = pgTable(
  "api_keys",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(), // first 8 chars, for listing
    hash: text("hash").notNull().unique(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("api_keys_user_idx").on(t.userId)],
);

/**
 * Anonymous job ownership. The guest id is an opaque cookie value; the mapping lives server-side
 * so a guessed job id can never be read by another visitor.
 */
export const guestJobs = pgTable(
  "guest_jobs",
  {
    id: serial("id").primaryKey(),
    guestId: text("guest_id").notNull(),
    jobId: text("job_id").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("guest_jobs_unique").on(t.guestId, t.jobId), index("guest_jobs_guest_idx").on(t.guestId)],
);

export const subscribers = pgTable("subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  source: text("source").notNull().default("footer"),
  createdAt: createdAt(),
});

export const contactMessages = pgTable("contact_messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  createdAt: createdAt(),
});

export const docFeedback = pgTable("doc_feedback", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull(),
  helpful: boolean("helpful").notNull(),
  createdAt: createdAt(),
});

export const oauthAccounts = pgTable("oauth_accounts", {
  provider: text("provider").notNull(),
  subject: text("subject").notNull(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.provider, t.subject] })]);

export const studioProjects = pgTable("studio_projects", {
  id: text("id").notNull(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  document: jsonb("document").notNull(),
  revision: integer("revision").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.userId, t.id] })]);

export const studioAssets = pgTable("studio_assets", {
  id: text("id").notNull(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  pathname: text("pathname").notNull().unique(),
  mime: text("mime").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: createdAt(),
}, t => [primaryKey({ columns: [t.userId, t.id] })]);
