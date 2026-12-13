-- Run once in Supabase -> SQL Editor.
-- Gym rest days (0 = Sunday, 1 = Monday … 6 = Saturday). Sunday by default.
alter table dl_settings add column if not exists gym_rest_days int[] not null default '{0}';
