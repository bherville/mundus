-- 0002_scale_indexes.sql
-- Scale D1 indexes for high-throughput queries, auth lookups, and reverse block checks

-- 1. O(1) point lookup for bearer token authentication (prevents full table scans on every request)
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_token_hash ON users(token_hash);

-- 2. Reverse block lookup index for (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
CREATE INDEX IF NOT EXISTS idx_blocks_blocked ON blocks(blocked_id);

-- 3. Sender index on shares for immediate purge on user block or account deletion
CREATE INDEX IF NOT EXISTS idx_shares_sender ON shares(sender_id, recipient_id);

-- 4. Expiration index on shares for scheduled cron cleanup (DELETE FROM shares WHERE expires_at < ?)
CREATE INDEX IF NOT EXISTS idx_shares_expires ON shares(expires_at);

-- 5. Display name index for user discovery search
CREATE INDEX IF NOT EXISTS idx_users_display_name ON users(display_name COLLATE NOCASE);
