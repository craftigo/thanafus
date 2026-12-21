-- THANAFUS 7.0 — HARDENED save_state (stale-push guard + bulk-shrink guard)
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- This is supabase/permanent_data_protection.sql with the hard-coded restore of the 54 old
-- registrations removed. Those registrations were deleted on the owner's instruction on
-- 2026-12-21 and must not come back; see supabase/deleted_registrations.sql.
--
-- What it keeps:
--   1. save_state() refuses any push made before the row's last clear (cleared_at).
--   2. save_state() refuses replacing non-empty registrations/participants/scores with []
--      or with a bulk shrink (2+ rows at once).
--   3. Authenticated admin can SELECT fest_state via public.is_app_admin().
grant usage on schema public to authenticated;
grant select on public.fest_state to authenticated;
alter table public.fest_state enable row level security;

drop policy if exists "Signed-in read fest_state" on public.fest_state;
drop policy if exists "Admin read fest_state" on public.fest_state;
create policy "Admin read fest_state"
  on public.fest_state for select
  to authenticated
  using (public.is_app_admin());

create or replace function public.save_state(
  p_payload jsonb,
  p_client_last_push timestamptz,
  p_client_cleared_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_data jsonb;
  v_cleared timestamptz;
  v_old_regs int;
  v_new_regs int;
  v_old_parts int;
  v_new_parts int;
  v_old_scores int;
  v_new_scores int;
begin
  if not public.is_app_admin() then
    return jsonb_build_object('ok', false, 'reason', 'admin_only');
  end if;

  select data, cleared_at
    into v_data, v_cleared
  from public.fest_state
  where id = 'main'
  for update;

  if v_cleared is not null
     and (p_client_cleared_at is null or p_client_cleared_at < v_cleared - interval '1 second') then
    return jsonb_build_object('ok', false, 'reason', 'cleared', 'clearedAt', v_cleared);
  end if;

  v_old_regs := case when jsonb_typeof(v_data -> 'registrations') = 'array' then jsonb_array_length(v_data -> 'registrations') else 0 end;
  v_new_regs := case when jsonb_typeof(p_payload -> 'registrations') = 'array' then jsonb_array_length(p_payload -> 'registrations') else 0 end;
  v_old_parts := case when jsonb_typeof(v_data -> 'participants') = 'array' then jsonb_array_length(v_data -> 'participants') else 0 end;
  v_new_parts := case when jsonb_typeof(p_payload -> 'participants') = 'array' then jsonb_array_length(p_payload -> 'participants') else 0 end;
  v_old_scores := case when jsonb_typeof(v_data -> 'scores') = 'array' then jsonb_array_length(v_data -> 'scores') else 0 end;
  v_new_scores := case when jsonb_typeof(p_payload -> 'scores') = 'array' then jsonb_array_length(p_payload -> 'scores') else 0 end;

  if (v_old_regs > 0 and v_new_regs = 0) or (v_old_regs >= 2 and v_new_regs < v_old_regs - 1) then
    return jsonb_build_object('ok', false, 'reason', 'refused_bulk_shrink_registrations');
  end if;
  if (v_old_parts > 0 and v_new_parts = 0) or (v_old_parts >= 2 and v_new_parts < v_old_parts - 1) then
    return jsonb_build_object('ok', false, 'reason', 'refused_bulk_shrink_participants');
  end if;
  if (v_old_scores > 0 and v_new_scores = 0) or (v_old_scores >= 2 and v_new_scores < v_old_scores - 1) then
    return jsonb_build_object('ok', false, 'reason', 'refused_bulk_shrink_scores');
  end if;

  update public.fest_state
     set data = coalesce(p_payload, '{}'::jsonb),
         updated_at = now()
   where id = 'main';

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.save_state(jsonb, timestamptz, timestamptz) from public, anon;
grant execute on function public.save_state(jsonb, timestamptz, timestamptz) to authenticated;


select
  f.id,
  f.updated_at,
  f.cleared_at,
  jsonb_array_length(case when jsonb_typeof(f.data -> 'registrations') = 'array' then f.data -> 'registrations' else '[]'::jsonb end) as registrations_count,
  jsonb_array_length(case when jsonb_typeof(f.data -> 'participants') = 'array' then f.data -> 'participants' else '[]'::jsonb end) as participants_count,
  jsonb_array_length(case when jsonb_typeof(f.data -> 'scores') = 'array' then f.data -> 'scores' else '[]'::jsonb end) as scores_count,
  (select count(*) from public.app_admins) as app_admins_count
from public.fest_state f
where f.id = 'main';
