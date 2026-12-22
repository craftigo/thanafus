-- THANAFUS 7.0 — a version number instead of the whole fest
--
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- Every page used to re-download the shared payload on every 12-second tick to find out
-- whether anything had changed. The payload is 72 KB before the fest and grows with
-- registrations and scores, so a handful of open tabs can spend the free plan's 5 GB
-- egress quota in a single day.
--
-- state_version() answers the only question a poll needs: has the row changed? It
-- returns the row's updated_at as epoch milliseconds, plus cleared_at. A few dozen
-- bytes. Every write bumps updated_at — save_state, submit_registration, submit_score,
-- sync_college_participants, clear_state — so the number moves whenever anything does.
--
-- The page still reads the full payload, but only when this number moves.
-- Safe to run more than once. Read-only function: it never writes.

create or replace function public.state_version()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'updatedAt', (extract(epoch from updated_at) * 1000)::bigint,
    'clearedAt', (extract(epoch from cleared_at) * 1000)::bigint
  )
  from public.fest_state
  where id = 'main';
$$;

revoke all on function public.state_version() from public;
grant execute on function public.state_version() to anon, authenticated;
