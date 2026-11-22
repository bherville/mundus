import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const ba_user = sqliteTable("ba_user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("emailVerified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});

export const ba_session = sqliteTable("ba_session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ipAddress"),
  userAgent: text("userAgent"),
  userId: text("userId")
    .notNull()
    .references(() => ba_user.id, { onDelete: "cascade" }),
});

export const ba_account = sqliteTable("ba_account", {
  id: text("id").primaryKey(),
  accountId: text("accountId").notNull(),
  providerId: text("providerId").notNull(),
  userId: text("userId")
    .notNull()
    .references(() => ba_user.id, { onDelete: "cascade" }),
  accessToken: text("accessToken"),
  refreshToken: text("refreshToken"),
  idToken: text("idToken"),
  accessTokenExpiresAt: integer("accessTokenExpiresAt", {
    mode: "timestamp_ms",
  }),
  refreshTokenExpiresAt: integer("refreshTokenExpiresAt", {
    mode: "timestamp_ms",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});

export const ba_verification = sqliteTable("ba_verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("createdAt", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updatedAt", { mode: "timestamp_ms" }).notNull(),
});

export const ba_device_code = sqliteTable("ba_device_code", {
  id: text("id").primaryKey(),
  deviceCode: text("deviceCode").notNull().unique(),
  userCode: text("userCode").notNull().unique(),
  userId: text("userId"),
  expiresAt: integer("expiresAt", { mode: "timestamp_ms" }).notNull(),
  status: text("status").notNull(),
  lastPolledAt: integer("lastPolledAt", { mode: "timestamp_ms" }),
  pollingInterval: integer("pollingInterval"),
  clientId: text("clientId"),
  scope: text("scope"),
});

export const user_sessions = sqliteTable("user_sessions", {
  token_hash: text("token_hash").primaryKey(),
  user_id: text("user_id").notNull(),
  device_label: text("device_label"),
  created_at: integer("created_at").notNull(),
  last_active_at: integer("last_active_at").notNull(),
});

export const user_preferences = sqliteTable("user_preferences", {
  user_id: text("user_id").primaryKey(),
  timezone: text("timezone").notNull().default("UTC"),
  preferences_json: text("preferences_json").notNull().default("{}"),
  updated_at: integer("updated_at").notNull(),
});
