-- THANAFUS 7.0 — leaders see only their own college, and logins lock after repeated failures

-- 1. The shared row becomes admin-only for reading. Leaders read through leader_snapshot().
drop policy if exists "Signed-in read fest_state" on public.fest_state;
drop policy if exists "Admin read fest_state" on public.fest_state;
create policy "Admin read fest_state"
  on public.fest_state for select
  to authenticated
  using (public.is_app_admin());

-- 2. What a signed-in leader may see: the fest, plus only their own college's people,
--    entries and scores. Other colleges appear as names and points only.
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
  v_reg_ids jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;

  select f.data into v_data from public.fest_state f where f.id = 'main';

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
    'clearedAt', v_data -> 'clearedAt',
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

-- 3. Five wrong attempts locks the account for a cool-down.
create table if not exists public.login_attempts (
  account_key text primary key,
  failures integer not null default 0,
  first_failure_at timestamptz not null default now(),
  locked_until timestamptz
);

alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

create or replace function public.login_blocked(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select locked_until > now() from public.login_attempts where account_key = p_key),
    false
  );
$$;

revoke all on function public.login_blocked(text) from public, anon, authenticated;

create or replace function public.record_login_failure(p_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_failures integer;
begin
  insert into public.login_attempts (account_key, failures, first_failure_at)
  values (p_key, 1, now())
  on conflict (account_key) do update
    set failures = case
          when public.login_attempts.first_failure_at < now() - interval '15 minutes' then 1
          else public.login_attempts.failures + 1
        end,
        first_failure_at = case
          when public.login_attempts.first_failure_at < now() - interval '15 minutes' then now()
          else public.login_attempts.first_failure_at
        end
  returning failures into v_failures;

  if v_failures >= 5 then
    update public.login_attempts
       set failures = 0,
           first_failure_at = now(),
           locked_until = now() + interval '15 minutes'
     where account_key = p_key;
  end if;
end;
$$;

revoke all on function public.record_login_failure(text) from public, anon, authenticated;

create or replace function public.clear_login_failures(p_key text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.login_attempts where account_key = p_key;
end;
$$;

revoke all on function public.clear_login_failures(text) from public, anon, authenticated;
