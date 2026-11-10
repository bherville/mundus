-- 0004_separate_discoverability_sharing.sql
-- Separate discoverability and sharing privacy controls

-- 1. Add discoverability_mode and sharing_mode columns to users table
ALTER TABLE users ADD COLUMN discoverability_mode TEXT NOT NULL DEFAULT 'public';
ALTER TABLE users ADD COLUMN sharing_mode TEXT NOT NULL DEFAULT 'public';

-- 2. Backfill existing users with their current privacy_mode
UPDATE users SET discoverability_mode = privacy_mode, sharing_mode = privacy_mode;

-- 3. Add index for user search discoverability filtering
CREATE INDEX IF NOT EXISTS idx_users_discoverability ON users(discoverability_mode);
