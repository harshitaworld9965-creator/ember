-- Run once in Supabase -> SQL Editor (after add-v5.sql).
-- Your weight plan moves from code into settings, so a plan check-in can redraw it.
-- Empty = the original plan (start 11 Dec 2026 at 76.5 kg, goal 68 kg, 712 kcal/day).
alter table dl_settings add column if not exists plan jsonb;
