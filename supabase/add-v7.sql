-- Run in Supabase -> SQL Editor (after add-v6.sql).
-- The Care page uses Lumi & Mimi's own tables, so both apps share the same records.
-- If Lumi & Mimi is already on this Supabase project, these tables exist and nothing changes:
-- every line below only adds what's missing. Safe to run again.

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
