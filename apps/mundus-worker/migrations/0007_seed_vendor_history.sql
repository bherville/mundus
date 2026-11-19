-- Migration: 0007_seed_vendor_history.sql
-- Description: Seeds historical rotation cycles for weekly vendors so recurring inventory
-- items are recognized with prior appearance history and only true debuts receive debut badges.

INSERT OR IGNORE INTO vendor_rotations (
    vendor_id, rotation_id, start_time, end_time, items_json, source_url, updated_at
) VALUES
-- Golden Vendor historical cycles
(
    'golden_vendor',
    '2026-W45',
    '2026-11-06T00:00:00Z',
    '2026-11-09T12:00:00Z',
    '[{"id":"valkyn-skoria-helm","name":"Valkyn Skoria''s Helm","category":"Monster Set","set_name":"Valkyn Skoria","slot":"Head","prices":[{"amount":100000,"currency":"gold"},{"amount":200000,"currency":"alliance_points"}]},{"id":"briarheart-necklace","name":"Briarheart Necklace","category":"Overland Jewelry","set_name":"Briarheart","slot":"Necklace","prices":[{"amount":150000,"currency":"gold"},{"amount":250000,"currency":"alliance_points"}]},{"id":"deadly-strike-ring","name":"Deadly Strike Ring (Robust)","category":"PvP Jewelry","set_name":"Deadly Strike","slot":"Ring","prices":[{"amount":250000,"currency":"gold"},{"amount":375000,"currency":"alliance_points"}]}]',
    'https://benevolentbowd.ca/',
    '2026-11-07T00:00:00Z'
),
(
    'golden_vendor',
    '2026-W40',
    '2026-10-02T00:00:00Z',
    '2026-10-05T12:00:00Z',
    '[{"id":"zaan-helm","name":"Zaan''s Helm","category":"Monster Set","set_name":"Zaan","slot":"Head","prices":[{"amount":100000,"currency":"gold"},{"amount":200000,"currency":"alliance_points"}]},{"id":"iceheart-shoulders","name":"Iceheart''s Epaulets","category":"Monster Set","set_name":"Iceheart","slot":"Shoulders","prices":[{"amount":100000,"currency":"gold"},{"amount":200000,"currency":"alliance_points"}]},{"id":"plaguebreak-ring","name":"Plaguebreak Ring (Robust)","category":"PvP Jewelry","set_name":"Plaguebreak","slot":"Ring","prices":[{"amount":250000,"currency":"gold"},{"amount":375000,"currency":"alliance_points"}]},{"id":"rallying-cry-ring","name":"Rallying Cry Ring (Arcane)","category":"PvP Jewelry","set_name":"Rallying Cry","slot":"Ring","prices":[{"amount":250000,"currency":"gold"},{"amount":375000,"currency":"alliance_points"}]}]',
    'https://benevolentbowd.ca/',
    '2026-10-03T00:00:00Z'
),

-- Luxury Furnisher historical cycles
(
    'luxury_furnisher',
    '2026-W45',
    '2026-11-06T00:00:00Z',
    '2026-11-09T12:00:00Z',
    '[{"id":"vampiric-container-liquid","name":"Vampiric Container, Yellow Liquid","category":"Furnishing","slot":"Lighting","prices":[{"amount":40000,"currency":"gold"}]},{"id":"candelabra-vampire","name":"Candelabra, Vampire","category":"Furnishing","slot":"Lighting","prices":[{"amount":5000,"currency":"gold"}]}]',
    'https://benevolentbowd.ca/',
    '2026-11-07T00:00:00Z'
),
(
    'luxury_furnisher',
    '2025-W46',
    '2025-11-14T00:00:00Z',
    '2025-11-17T12:00:00Z',
    '[{"id":"azure-plasm-cage","name":"Azure Plasm Cage, Hanging","category":"Furnishing","slot":"Lighting","prices":[{"amount":100000,"currency":"gold"}]},{"id":"breton-monument-mossy","name":"Breton Monument, Tall Mossy","category":"Furnishing","slot":"Structures","prices":[{"amount":5000,"currency":"gold"}]},{"id":"coldharbour-column-skulls","name":"Coldharbour Column, Skulls","category":"Furnishing","slot":"Structures","prices":[{"amount":15000,"currency":"gold"}]},{"id":"column-ossuary","name":"Column, Ossuary","category":"Furnishing","slot":"Structures","prices":[{"amount":20000,"currency":"gold"}]},{"id":"mad-architect-medallion","name":"Mad Architect''s Medallion, Diamond","category":"Furnishing","slot":"Ornamental","prices":[{"amount":2500,"currency":"gold"}]},{"id":"coffin-granite","name":"Coffin, Granite","category":"Furnishing","slot":"Crypt","prices":[{"amount":300,"currency":"gold"}]}]',
    'https://benevolentbowd.ca/',
    '2025-11-15T00:00:00Z'
),

-- Filer Ool historical cycles
(
    'filer_ool',
    '2026-W45',
    '2026-11-03T10:00:00Z',
    '2026-11-10T10:00:00Z',
    '[{"id":"lead-ring-of-wild-hunt","name":"Lead: Band of Water","category":"Antiquity Lead","prices":[{"amount":5000,"currency":"archival_fortunes"}]},{"id":"companion-gear-box","name":"Mystery Companion Equipment","category":"Equipment Box","prices":[{"amount":2500,"currency":"archival_fortunes"}]},{"id":"vision-voucher","name":"Archive Challenge Vision Voucher","category":"Consumable","prices":[{"amount":1000,"currency":"archival_fortunes"}]}]',
    'https://eso-hub.com/',
    '2026-11-04T00:00:00Z'
),
(
    'filer_ool',
    '2026-W44',
    '2026-10-27T10:00:00Z',
    '2026-11-03T10:00:00Z',
    '[{"id":"lead-thrassian","name":"Lead: Thrassian Stranglers","category":"Antiquity Lead","prices":[{"amount":5000,"currency":"archival_fortunes"}]},{"id":"style-malacath","name":"Bound Style Page: Malacath''s Band","category":"Style Page","prices":[{"amount":15000,"currency":"archival_fortunes"}]},{"id":"companion-gear-box","name":"Mystery Companion Equipment","category":"Equipment Box","prices":[{"amount":2500,"currency":"archival_fortunes"}]},{"id":"vision-voucher","name":"Archive Challenge Vision Voucher","category":"Consumable","prices":[{"amount":1000,"currency":"archival_fortunes"}]}]',
    'https://eso-hub.com/',
    '2026-10-28T00:00:00Z'
);
