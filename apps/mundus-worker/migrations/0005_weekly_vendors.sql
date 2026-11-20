-- Migration: 0005_weekly_vendors.sql
-- Description: Stores scraped and cached weekly rotating vendor inventories

CREATE TABLE IF NOT EXISTS vendor_rotations (
    vendor_id TEXT NOT NULL,
    rotation_id TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    items_json TEXT NOT NULL,
    source_url TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (vendor_id, rotation_id)
);

CREATE INDEX IF NOT EXISTS idx_vendor_rotations_vendor ON vendor_rotations (vendor_id, start_time DESC);
