-- THANAFUS 7.0 — a clear that sticks, even against a client that never heard of it
--
-- The stamp lives in its own column, so an app push can never erase it, and every write
-- goes through save_state(), which refuses anything older than the last clear.

alter table public.fest_state add column if not exists cleared_at timestamptz;

-- Writes no longer go straight at the table.
drop policy if exists "Admin insert fest_state" on public.fest_state;
drop policy if exists "Admin update fest_state" on public.fest_state;
revoke insert, update on public.fest_state from authenticated;

create or replace function public.save_state(p_payload jsonb, p_client_last_push timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cleared timestamptz;
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;

  select cleared_at into v_cleared from public.fest_state where id = 'main';

  -- One second of tolerance: the stamp carries microseconds, the client only milliseconds,
  -- and a client that did the clearing must not be locked out by its own stamp.
  if v_cleared is not null and (p_client_last_push is null or p_client_last_push < v_cleared - interval '1 second') then
    return jsonb_build_object('ok', false, 'reason', 'stale', 'clearedAt', v_cleared);
  end if;

  update public.fest_state
     set data = coalesce(p_payload, '{}'::jsonb),
         updated_at = now()
   where id = 'main';

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.save_state(jsonb, timestamptz) from public, anon;
grant execute on function public.save_state(jsonb, timestamptz) to authenticated;

create or replace function public.clear_state(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;

  update public.fest_state
     set data = coalesce(p_payload, '{}'::jsonb),
         cleared_at = v_now,
         updated_at = v_now
   where id = 'main';

  return jsonb_build_object('ok', true, 'clearedAt', v_now);
end;
$$;

revoke all on function public.clear_state(jsonb) from public, anon;
grant execute on function public.clear_state(jsonb) to authenticated;

-- The stamp is part of what the app reads back.
create or replace function public.state_cleared_at()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select cleared_at from public.fest_state where id = 'main';
$$;

revoke all on function public.state_cleared_at() from public, anon;
grant execute on function public.state_cleared_at() to authenticated;

-- Leaders get the same stamp inside their snapshot.
create or replace function public.leader_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_college text;
  v_data jsonb;
  v_cleared timestamptz;
  v_reg_ids jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;

  select f.data, f.cleared_at into v_data, v_cleared from public.fest_state f where f.id = 'main';

  select coalesce(jsonb_agg(r ->> 'id'), '[]'::jsonb)
    into v_reg_ids
  from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
  where r ->> 'collegeId' = v_college;

  return jsonb_build_object(
    'events', v_data -> 'events',
    'schedule', v_data -> 'schedule',
    'news', v_data -> 'news',
    'announcements', v_data -> 'announcements',
    'registrationOpen', v_data -> 'registrationOpen',
    'participationLimits', v_data -> 'participationLimits',
    'updatedAt', v_data -> 'updatedAt',
    'clearedAt', to_jsonb(v_cleared),
    'colleges', (
      select jsonb_agg(jsonb_build_object(
        'id', c -> 'id', 'name', c -> 'name', 'shortName', c -> 'shortName', 'code', c -> 'code',
        'district', c -> 'district', 'accentColor', c -> 'accentColor', 'crestColor', c -> 'crestColor',
        'totalPoints', c -> 'totalPoints', 'rank', c -> 'rank', 'previousRank', c -> 'previousRank',
        'goldMedals', c -> 'goldMedals', 'silverMedals', c -> 'silverMedals', 'bronzeMedals', c -> 'bronzeMedals'
      ))
      from jsonb_array_elements(coalesce(v_data -> 'colleges', '[]'::jsonb)) c
    ),
    'participants', (
      select jsonb_agg(p)
      from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) p
      where p ->> 'collegeId' = v_college
    ),
    'registrations', (
      select jsonb_agg(r)
      from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
      where r ->> 'collegeId' = v_college
    ),
    'scores', (
      select jsonb_agg(s)
      from jsonb_array_elements(coalesce(v_data -> 'scores', '[]'::jsonb)) s
      where s ->> 'registrationId' in (select jsonb_array_elements_text(v_reg_ids))
    ),
    'judges', (
      select jsonb_agg(jsonb_build_object(
        'id', j -> 'id', 'name', j -> 'name', 'expertise', j -> 'expertise', 'assignedEventIds', j -> 'assignedEventIds'
      ))
      from jsonb_array_elements(coalesce(v_data -> 'judges', '[]'::jsonb)) j
    )
  );
end;
$$;

revoke all on function public.leader_snapshot() from public, anon;
grant execute on function public.leader_snapshot() to authenticated;
