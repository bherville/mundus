-- Migration: 0006_vendor_item_details.sql
-- Description: Stores scraped and cached ESO-Hub tooltip details for weekly vendor items

CREATE TABLE IF NOT EXISTS vendor_item_details (
    item_url TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    quality TEXT,
    bind_type TEXT,
    category TEXT,
    set_name TEXT,
    slot TEXT,
    armor_type TEXT,
    description TEXT,
    bonuses_json TEXT,
    dimensions TEXT,
    source_info TEXT,
    icon_url TEXT,
    updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_vendor_item_details_name ON vendor_item_details (name);
