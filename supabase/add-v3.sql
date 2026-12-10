-- Run once in Supabase -> SQL Editor (after add-gym.sql and add-v2.sql).
-- Adds: rough-day mode, water, meds tick, day tags (one row per day),
-- plus a water goal and your "if this, then that" plans in settings.

create table if not exists dl_day_meta (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  rough boolean not null default false,
  water_ml int not null default 0 check (water_ml >= 0),
  meds_taken boolean not null default false,
  tags text[] not null default '{}',
  primary key (user_id, log_date)
);

alter table dl_day_meta enable row level security;
create policy "dl_day_meta_own_rows" on dl_day_meta for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table dl_settings add column if not exists water_goal int not null default 3000;
alter table dl_settings add column if not exists if_then jsonb not null default '[]'::jsonb;
