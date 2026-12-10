-- Run this once in Supabase -> SQL Editor if you already created the other dl_ tables.
alter table dl_settings add column if not exists gym_goal int not null default 4;

create table if not exists dl_gym (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  logged_at timestamptz not null default now(),
  kcal_burned int check (kcal_burned >= 0)   -- optional; never affects the food calorie ring
);
create index if not exists dl_gym_user_date on dl_gym (user_id, log_date);

alter table dl_gym enable row level security;
create policy "dl_gym_own_rows" on dl_gym for all using (user_id = auth.uid()) with check (user_id = auth.uid());
