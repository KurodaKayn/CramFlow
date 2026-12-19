import type { Practice, Snapshot } from "../../types/practice";
import {
  char,
  index,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
  datetime,
} from "drizzle-orm/mysql-core";

export const preferences = mysqlTable("preferences", {
  userId: varchar("user_id", { length: 36 }).primaryKey(),
  wrongThreshold: int("wrong_threshold").notNull().default(2),
});

export const modelConfigs = mysqlTable(
  "model_configs",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    provider: varchar("provider", { length: 32 }).notNull(),
    model: varchar("model", { length: 128 }).notNull(),
    baseUrl: varchar("base_url", { length: 500 }).notNull(),
    apiKey: text("api_key").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("model_configs_user_id_idx").on(table.userId)],
);

export const users = mysqlTable("users", {
  id: varchar("id", { length: 36 }).primaryKey(),
  email: varchar("email", { length: 254 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  passwordHash: varchar("password_hash", { length: 256 }).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sessions = mysqlTable(
  "sessions",
  {
    tokenHash: char("token_hash", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    expiresAt: datetime("expires_at").notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const projects = mysqlTable(
  "projects",
  {
    id: varchar("id", { length: 64 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    data: json("data")
      .notNull()
      .$type<{ id: string; [key: string]: unknown }>(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [index("projects_user_id_idx").on(table.userId)],
);

export const questions = mysqlTable(
  "questions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    bankId: varchar("bank_id", { length: 64 }).notNull(),
    fingerprint: char("fingerprint", { length: 64 }).notNull(),
    data: json("data").notNull().$type<Snapshot>(),
  },
  (table) => [
    uniqueIndex("exact_question").on(table.bankId, table.fingerprint),
    index("questions_user_id_idx").on(table.userId),
  ],
);

export const practiceSessions = mysqlTable(
  "practice_sessions",
  {
    id: varchar("id", { length: 36 }).primaryKey(),
    userId: varchar("user_id", { length: 36 }).notNull(),
    data: json("data").notNull().$type<Practice>(),
  },
  (table) => [index("practice_sessions_user_id_idx").on(table.userId)],
);

export const schema = {
  preferences,
  modelConfigs,
  users,
  sessions,
  projects,
  questions,
  practiceSessions,
};
