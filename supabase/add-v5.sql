-- Run in Supabase -> SQL Editor (after add-v4.sql).
-- Adds "Things I'm Proud Of": a private diary. Unlimited entries, any number per day.
-- Safe to run again (e.g. if you ran an earlier version of this file): it only adds what's missing.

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
