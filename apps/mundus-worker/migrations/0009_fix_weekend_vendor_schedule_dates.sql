-- Migration: 0009_fix_weekend_vendor_schedule_dates.sql
-- Description: Repairs stored weekend vendor rotation timestamps to align with
-- ESO's actual Saturday 00:00 UTC - Monday 12:00 UTC schedule.

-- Shift Friday T00:00:00Z start_time values forward by +1 day to Saturday T00:00:00Z
UPDATE vendor_rotations
SET start_time = strftime('%Y-%m-%dT00:00:00Z', start_time, '+1 day')
WHERE vendor_id IN ('golden_vendor', 'golden_assistant', 'luxury_furnisher')
  AND strftime('%w', start_time) = '5';

-- Normalize weekend end_time values from T23:59:59Z to Monday T12:00:00Z
UPDATE vendor_rotations
SET end_time = replace(end_time, 'T23:59:59Z', 'T12:00:00Z')
WHERE vendor_id IN ('golden_vendor', 'golden_assistant', 'luxury_furnisher')
  AND end_time LIKE '%T23:59:59Z';
