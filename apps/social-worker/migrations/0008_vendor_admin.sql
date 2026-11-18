-- Migration: 0008_vendor_admin.sql
-- Description: Pluggable vendor source state, admin audit log, and purge hold state

CREATE TABLE IF NOT EXISTS vendor_sources (
    source_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_run_at TEXT,
    last_status TEXT,
    last_error TEXT,
    last_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS vendor_admin_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    scope TEXT,
    detail_json TEXT,
    actor TEXT,
    created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vendor_admin_audit_created ON vendor_admin_audit (created_at DESC);

CREATE TABLE IF NOT EXISTS vendor_admin_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
);
