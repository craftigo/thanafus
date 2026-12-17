-- THANAFUS 7.0 — Live Shared State Sync Table
-- Run this in Supabase SQL Editor (https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new)

create table if not exists public.fest_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.fest_state enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.fest_state to anon, authenticated;

drop policy if exists "Allow public read fest_state" on public.fest_state;
create policy "Allow public read fest_state"
  on public.fest_state for select
  using (true);

drop policy if exists "Allow public insert fest_state" on public.fest_state;
create policy "Allow public insert fest_state"
  on public.fest_state for insert
  with check (true);

drop policy if exists "Allow public update fest_state" on public.fest_state;
create policy "Allow public update fest_state"
  on public.fest_state for update
  using (true);

insert into public.fest_state (id, data)
values ('main', '{}'::jsonb)
on conflict (id) do nothing;

