-- Daily Log tables. Run once in Supabase -> SQL Editor -> New query -> Run.
-- Only creates new dl_ tables + policies. Touches nothing else in the shared project.

create table if not exists dl_settings (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  calorie_cap int not null default 1000,
  step_goal int not null default 3000,
  theme text not null default 'sunrise',
  updated_at timestamptz not null default now()
);

create table if not exists dl_food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  food_key text not null,          -- 'daal', 'oats', ... or 'other'
  name text not null,
  kcal int not null check (kcal >= 0),
  created_at timestamptz not null default now()
);
create index if not exists dl_food_logs_user_date on dl_food_logs (user_id, log_date);

create table if not exists dl_weights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  logged_at timestamptz not null default now(),
  kg numeric(5,2) not null check (kg > 0)
);
create index if not exists dl_weights_user_date on dl_weights (user_id, log_date);

create table if not exists dl_steps (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  steps int not null default 0 check (steps >= 0),
  primary key (user_id, log_date)
);

create table if not exists dl_alcohol (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  alcohol_free boolean not null,
  primary key (user_id, log_date)
);

-- Row level security: each person only sees and changes their own rows
alter table dl_settings  enable row level security;
alter table dl_food_logs enable row level security;
alter table dl_weights   enable row level security;
alter table dl_steps     enable row level security;
alter table dl_alcohol   enable row level security;

create policy "dl_settings_own_rows"  on dl_settings  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "dl_food_logs_own_rows" on dl_food_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "dl_weights_own_rows"   on dl_weights   for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "dl_steps_own_rows"     on dl_steps     for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "dl_alcohol_own_rows"   on dl_alcohol   for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Gym sessions (added later) ----------
-- If you already ran the tables above, run ONLY this part.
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

-- ---------- Editable foods (added later) ----------
alter table dl_settings add column if not exists food_overrides jsonb not null default '{}'::jsonb;

-- ---------- Day check-ins + plans (added later) ----------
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

-- ---------- Gym rest days (added later) ----------
alter table dl_settings add column if not exists gym_rest_days int[] not null default '{0}';

-- ---------- Things I'm Proud Of (added later) ----------
create table if not exists dl_proud (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  log_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  prompt text,
  body text not null check (length(trim(body)) > 0),
  kept boolean not null default false
);

-- "Keep close" hearts (for anyone who ran the first version of this file)
alter table dl_proud add column if not exists kept boolean not null default false;

create index if not exists dl_proud_user_created on dl_proud (user_id, created_at desc);

alter table dl_proud enable row level security;
drop policy if exists "dl_proud_own_rows" on dl_proud;
create policy "dl_proud_own_rows" on dl_proud for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- Weight plan in settings (added later) ----------
alter table dl_settings add column if not exists plan jsonb;

-- ---------- Care page: Lumi & Mimi tables (added later, see add-v7.sql) ----------
create table if not exists routine_items (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  name text not null,
  emoji text not null default '✨',
  level int not null check (level between 1 and 3),
  position int not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists day_entries (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  day date not null,
  energy text check (energy in ('low', 'medium', 'high')),
  mood int check (mood between 1 and 5),
  done uuid[] not null default '{}',
  no_sleep boolean,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table day_entries add column if not exists no_sleep boolean;

create table if not exists sleep_chunks (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  start_at timestamptz not null,
  end_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table routine_items enable row level security;
alter table day_entries enable row level security;
alter table sleep_chunks enable row level security;

drop policy if exists "own routine items" on routine_items;
create policy "own routine items" on routine_items for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own day entries" on day_entries;
create policy "own day entries" on day_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own sleep chunks" on sleep_chunks;
create policy "own sleep chunks" on sleep_chunks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- v8: meal plan mode
alter table dl_food_logs add column if not exists protein_g numeric;
alter table dl_settings add column if not exists meal_plan jsonb;
