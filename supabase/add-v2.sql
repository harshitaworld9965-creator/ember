-- Run once in Supabase -> SQL Editor (after add-gym.sql).
-- Lets you change the 5 foods' names and calories from Settings.
alter table dl_settings add column if not exists food_overrides jsonb not null default '{}'::jsonb;
