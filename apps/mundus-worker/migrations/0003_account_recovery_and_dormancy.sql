-- 0003_account_recovery_and_dormancy.sql
-- Add lifecycle tracking, email verification, and OTP recovery table

-- 1. Add verification and activity lifecycle columns to users
ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_active_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN dormancy_warned_at INTEGER;

-- 2. Backfill last_active_at for existing users using updated_at
UPDATE users SET last_active_at = updated_at WHERE last_active_at = 0;

-- 3. Index for efficient cron dormancy sweeps
CREATE INDEX IF NOT EXISTS idx_users_last_active ON users(last_active_at);

-- 4. Short-lived, attempt-limited recovery and email verification codes
CREATE TABLE IF NOT EXISTS recovery_codes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  purpose TEXT NOT NULL, -- 'recover' | 'verify_email'
  code_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_recovery_codes_user ON recovery_codes(user_id, purpose, expires_at);
