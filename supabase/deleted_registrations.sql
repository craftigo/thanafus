-- THANAFUS 7.0 — deleted registrations tombstone
-- Run once in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- The 54 registrations below were deleted on the owner's instruction on 2026-12-21.
-- Two restore scripts had already brought them back once, and a clear timestamp alone
-- cannot stop a script or a manual SQL run. So the ids live in a table, and a trigger on
-- fest_state strips any registration whose id is listed here from every write:
-- app pushes through save_state(), clear_state(), a restore script, or the SQL editor.
--
-- To undo (only if the owner asks for these entries back):
--   delete from public.deleted_registrations where reg_id = '<id>';
--   then re-insert the registration.

create table if not exists public.deleted_registrations (
  reg_id text primary key,
  deleted_at timestamptz not null default now(),
  reason text
);

alter table public.deleted_registrations enable row level security;
revoke all on public.deleted_registrations from anon, authenticated;

insert into public.deleted_registrations (reg_id, reason) values
  ('reg-1797663348651'),
  ('reg-1797663364851'),
  ('reg-1797663375599'),
  ('reg-1797663384998'),
  ('reg-1797663397157'),
  ('reg-1797663412676'),
  ('reg-1797663424920'),
  ('reg-1797663460050'),
  ('reg-1797663469583'),
  ('reg-1797663482940'),
  ('reg-1797663498381'),
  ('reg-1797663920918'),
  ('reg-1797663943172'),
  ('reg-1797663954477'),
  ('reg-1797663972099'),
  ('reg-1797663985754'),
  ('reg-1797663999177'),
  ('reg-1797664036447'),
  ('reg-1797664047818'),
  ('reg-1797664067082'),
  ('reg-1797675938458'),
  ('reg-1797675979861'),
  ('reg-1797676031551'),
  ('reg-1797676162999'),
  ('reg-1797676183432'),
  ('reg-1797676207691'),
  ('reg-1797676223626'),
  ('reg-1797676241188'),
  ('reg-1797676257904'),
  ('reg-1797676276452'),
  ('reg-1797676296458'),
  ('reg-1797677941870'),
  ('reg-1797677975375'),
  ('reg-1797678038739'),
  ('reg-1797678060058'),
  ('reg-1797678085606'),
  ('reg-1797678112211'),
  ('reg-1797678140437'),
  ('reg-1797678159885'),
  ('reg-1797678180442'),
  ('reg-1797678198024'),
  ('reg-1797678251064'),
  ('reg-1797678280007'),
  ('reg-1797678321930'),
  ('reg-1797678369282'),
  ('reg-1797678395206'),
  ('reg-1797678428311'),
  ('reg-1797678447049'),
  ('reg-1797687140925'),
  ('reg-1797687709928'),
  ('reg-1797687767184'),
  ('reg-1797687817548'),
  ('reg-1797687897918'),
  ('reg-1797687918017')
on conflict (reg_id) do nothing;

-- Drops tombstoned registrations from a fest_state payload.
create or replace function public.strip_deleted_registrations(p_data jsonb)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case
    when jsonb_typeof(p_data -> 'registrations') is distinct from 'array' then p_data
    else jsonb_set(p_data, '{registrations}', coalesce((
      select jsonb_agg(r order by ord)
      from jsonb_array_elements(p_data -> 'registrations') with ordinality as t(r, ord)
      where not exists (select 1 from public.deleted_registrations d where d.reg_id = r ->> 'id')
    ), '[]'::jsonb), true)
  end;
$$;

-- Runs on every write to fest_state, whatever wrote it.
create or replace function public.fest_state_strip_deleted_registrations()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.data is not null then
    new.data := public.strip_deleted_registrations(new.data);
  end if;
  return new;
end;
$$;

drop trigger if exists fest_state_strip_deleted on public.fest_state;
create trigger fest_state_strip_deleted
  before insert or update on public.fest_state
  for each row execute function public.fest_state_strip_deleted_registrations();
