-- Migration 0010: Better Auth core tables + Device Authorization + Mundus Account bridge
-- Tables are prefixed with `ba_` to avoid colliding with the legacy social `users` table.

CREATE TABLE IF NOT EXISTS ba_user (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  emailVerified INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ba_session (
  id TEXT PRIMARY KEY NOT NULL,
  expiresAt INTEGER NOT NULL,
  token TEXT NOT NULL UNIQUE,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL,
  ipAddress TEXT,
  userAgent TEXT,
  userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_ba_session_user_id ON ba_session(userId);
CREATE INDEX IF NOT EXISTS idx_ba_session_token ON ba_session(token);

CREATE TABLE IF NOT EXISTS ba_account (
  id TEXT PRIMARY KEY NOT NULL,
  accountId TEXT NOT NULL,
  providerId TEXT NOT NULL,
  userId TEXT NOT NULL REFERENCES ba_user(id) ON DELETE CASCADE,
  accessToken TEXT,
  refreshToken TEXT,
  idToken TEXT,
  accessTokenExpiresAt INTEGER,
  refreshTokenExpiresAt INTEGER,
  scope TEXT,
  password TEXT,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ba_account_user_id ON ba_account(userId);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ba_account_provider_account ON ba_account(providerId, accountId);

CREATE TABLE IF NOT EXISTS ba_verification (
  id TEXT PRIMARY KEY NOT NULL,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expiresAt INTEGER NOT NULL,
  createdAt INTEGER NOT NULL,
  updatedAt INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ba_verification_identifier ON ba_verification(identifier);

CREATE TABLE IF NOT EXISTS ba_device_code (
  id TEXT PRIMARY KEY NOT NULL,
  deviceCode TEXT NOT NULL UNIQUE,
  userCode TEXT NOT NULL UNIQUE,
  userId TEXT,
  expiresAt INTEGER NOT NULL,
  status TEXT NOT NULL,
  lastPolledAt INTEGER,
  pollingInterval INTEGER,
  clientId TEXT,
  scope TEXT
);
CREATE INDEX IF NOT EXISTS idx_ba_device_code_device_code ON ba_device_code(deviceCode);
CREATE INDEX IF NOT EXISTS idx_ba_device_code_user_code ON ba_device_code(userCode);

-- Bridge existing social `users` rows to Better Auth users
ALTER TABLE users ADD COLUMN auth_user_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_auth_user_id ON users(auth_user_id) WHERE auth_user_id IS NOT NULL;
