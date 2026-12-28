-- THANAFUS 7.0 - registration opens and closes gateway by gateway
--
-- Run once in the Supabase SQL editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- Why it exists:
--   The three gateways run on three different days. Until now the whole fest shared one
--   switch, so closing registration for Gateway 1 on its fest day also closed it for
--   Gateways 2 and 3, whose entries were still coming in.
--
--   The admin screen now holds one window per gateway, stored in the shared row as
--   "registrationGateways": { "Gateway 1 · Azhiyur": false }. A gateway that is missing
--   from that map is open, and "registrationOpen" stays underneath as the whole fest's
--   switch, so this file changes nothing until the admin closes a gateway.
--
-- What changes here:
--   1. gateway_registration_open(gateway)      - the window of one gateway
--   2. college_gateway(college)                - the gateway a college competes in
--   3. registration_open_for_college(college)  - the two questions above, together
--   4. submit_registration()                   - a new entry is refused in a closed gateway
--   5. leader_update_registration()            - an edit is refused in a closed gateway
--   6. leader_delete_registration()            - a removal is refused in a closed gateway
--   7. leader_snapshot()                       - a leader's browser receives the map
--
-- Before this file, a closed window was checked only in the leader's browser: the
-- submit function never looked at it at all, so an entry could still be filed from a page
-- that was loaded before the window closed. Now the database itself refuses it.
--
-- Safe to run more than once, and it changes no fest data. Run it before or after the
-- app is deployed: with no map in the row every gateway reads as open.

-- 1. One gateway's window. Missing from the map means open, which is what a fresh fest is.
create or replace function public.gateway_registration_open(p_gateway text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((f.data ->> 'registrationOpen')::boolean, true)
     and coalesce(
           case
             when jsonb_typeof(f.data -> 'registrationGateways') = 'object'
               then (f.data -> 'registrationGateways' ->> p_gateway)::boolean
             else null
           end,
           true
         )
  from public.fest_state f
  where f.id = 'main';
$$;

revoke all on function public.gateway_registration_open(text) from public, anon;
grant execute on function public.gateway_registration_open(text) to authenticated;


-- 2. The gateway a college competes in (College.district holds it, e.g. "Gateway 1 · Azhiyur").
create or replace function public.college_gateway(p_college text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(nullif(c ->> 'district', ''), 'Gateway 1')
  from public.fest_state f,
       jsonb_array_elements(coalesce(f.data -> 'colleges', '[]'::jsonb)) c
  where f.id = 'main'
    and c ->> 'id' = p_college
  limit 1;
$$;

revoke all on function public.college_gateway(text) from public, anon;
grant execute on function public.college_gateway(text) to authenticated;


-- 3. Is this college's gateway open? The one question every write asks.
create or replace function public.registration_open_for_college(p_college text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.gateway_registration_open(public.college_gateway(p_college)), true);
$$;

revoke all on function public.registration_open_for_college(text) from public, anon;
grant execute on function public.registration_open_for_college(text) to authenticated;


-- 4. A new entry: refused in a closed gateway, with the gateway named in the refusal.
create or replace function public.submit_registration(
  p_registration jsonb,
  p_client_cleared_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
  v_registration jsonb;
  v_data jsonb;
  v_kept jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;
  if public.client_is_pre_clear(p_client_cleared_at) then
    raise exception 'this page is from before the last clear; reload before registering';
  end if;
  if coalesce(p_registration ->> 'collegeId', '') <> v_college then
    raise exception 'registration does not belong to your college';
  end if;

  -- The gateway's own window. Each gateway closes on its own day, so a college in
  -- Gateway 2 keeps registering while Gateway 1 has already closed.
  if not public.registration_open_for_college(v_college) then
    raise exception 'registration is closed for %', public.college_gateway(v_college);
  end if;

  v_registration := p_registration || jsonb_build_object(
    'id', coalesce(nullif(p_registration ->> 'id', ''), 'reg-' || gen_random_uuid()::text)
  );

  -- The row lock keeps two submissions from the same college from overwriting each other.
  select data into v_data from public.fest_state where id = 'main' for update;

  select coalesce(jsonb_agg(r), '[]'::jsonb)
    into v_kept
  from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
  where r ->> 'id' <> v_registration ->> 'id';

  update public.fest_state
     set data = jsonb_set(v_data, '{registrations}', v_kept || jsonb_build_array(v_registration)),
         updated_at = now()
   where id = 'main';

  return v_registration;
end;
$$;

revoke all on function public.submit_registration(jsonb, timestamptz) from public, anon;
grant execute on function public.submit_registration(jsonb, timestamptz) to authenticated;


-- 5. A leader's edit, refused in a closed gateway.
create or replace function public.leader_update_registration(
  p_registration_id text,
  p_patch jsonb,
  p_client_cleared_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
  v_data jsonb;
  v_reg jsonb;
  v_event jsonb;
  v_ids text[];
  v_captain text;
  v_captain_row jsonb;
  v_code_letter text;
  v_min integer;
  v_max integer;
  v_event_id text;
  v_same_event boolean;
  v_team jsonb;
  v_updated jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    return jsonb_build_object('ok', false, 'error', 'Sign in as a college leader to change an entry.');
  end if;
  if public.client_is_pre_clear(p_client_cleared_at) then
    return jsonb_build_object('ok', false, 'error', 'This page is from before the last reset. Reload before changing an entry.');
  end if;
  if not public.registration_open_for_college(v_college) then
    return jsonb_build_object(
      'ok', false,
      'error', format('Registration is closed for %s, so entries are locked. Ask the admin to change this one.',
                      public.college_gateway(v_college))
    );
  end if;

  select f.data into v_data from public.fest_state f where f.id = 'main' for update;
  if v_data is null then
    return jsonb_build_object('ok', false, 'error', 'The fest data could not be read. Try again.');
  end if;

  select r into v_reg
  from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
  where r ->> 'id' = p_registration_id;

  if v_reg is null then
    return jsonb_build_object('ok', false, 'error', 'That entry is no longer there. Refresh the page.');
  end if;
  if coalesce(v_reg ->> 'collegeId', '') <> v_college then
    return jsonb_build_object('ok', false, 'error', 'That entry belongs to another college.');
  end if;

  if jsonb_typeof(p_patch -> 'participantIds') = 'array' then
    select coalesce(array_agg(value), array[]::text[]) into v_ids
    from jsonb_array_elements_text(p_patch -> 'participantIds');
  else
    select coalesce(array_agg(value), array[]::text[]) into v_ids
    from jsonb_array_elements_text(coalesce(v_reg -> 'participantIds', '[]'::jsonb));
  end if;

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    return jsonb_build_object('ok', false, 'error', 'An entry needs at least one artist.');
  end if;

  -- A student who is on another college's roster can never be put on this entry.
  if exists (
    select 1
    from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) p
    where p ->> 'id' = any (v_ids)
      and coalesce(p ->> 'collegeId', '') <> v_college
  ) then
    return jsonb_build_object('ok', false, 'error', 'One of those students belongs to another college.');
  end if;

  -- The event may move, but only to one that exists and still accepts this team.
  v_event_id := coalesce(nullif(p_patch ->> 'eventId', ''), v_reg ->> 'eventId');
  v_same_event := v_event_id = (v_reg ->> 'eventId');

  select e into v_event
  from jsonb_array_elements(coalesce(v_data -> 'events', '[]'::jsonb)) e
  where e ->> 'id' = v_event_id;

  if v_event is null then
    return jsonb_build_object('ok', false, 'error', 'That event is not on the fest list.');
  end if;

  if not v_same_event then
    -- One entry per college per event, unless the fest set a higher allowance.
    if coalesce(nullif(v_data #>> '{participationLimits,maxEntriesPerCollegePerItem}', '')::int, 1) <= (
      select count(*)
      from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
      where r ->> 'eventId' = v_event_id
        and r ->> 'collegeId' = v_college
        and r ->> 'id' <> p_registration_id
        and coalesce(r ->> 'status', '') <> 'rejected'
    ) then
      return jsonb_build_object(
        'ok', false,
        'error', format('Your college already has an entry in %s.', coalesce(v_event ->> 'title', 'that event'))
      );
    end if;

    -- Every artist has to be in the age group the new event runs.
    if not (v_event -> 'ageCategories') @> to_jsonb('general'::text) then
      if exists (
        select 1
        from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) p
        where p ->> 'id' = any (v_ids)
          and not ((v_event -> 'ageCategories') ? (p ->> 'ageCategory'))
      ) then
        return jsonb_build_object(
          'ok', false,
          'error', format('%s is open to %s only.', coalesce(v_event ->> 'title', 'That event'),
            (select string_agg(value, '/') from jsonb_array_elements_text(v_event -> 'ageCategories')))
        );
      end if;
    end if;
  end if;

  if v_event is not null then
    v_min := coalesce(nullif(v_event ->> 'minMembers', '')::int, 1);
    v_max := coalesce(nullif(v_event ->> 'maxMembers', '')::int, 99);
    if coalesce(array_length(v_ids, 1), 0) < v_min then
      return jsonb_build_object(
        'ok', false,
        'error', format('%s needs at least %s artist(s).', coalesce(v_event ->> 'title', 'This event'), v_min)
      );
    end if;
    if coalesce(array_length(v_ids, 1), 0) > v_max then
      return jsonb_build_object(
        'ok', false,
        'error', format('%s allows at most %s artist(s).', coalesce(v_event ->> 'title', 'This event'), v_max)
      );
    end if;
  end if;

  -- The captain has to be on the entry; an entry with no captain takes its first artist.
  v_captain := coalesce(nullif(p_patch ->> 'captainId', ''), nullif(v_reg ->> 'captainId', ''), v_ids[1]);
  if not (v_captain = any (v_ids)) then
    v_captain := v_ids[1];
  end if;

  -- The code letter on an entry is the captain's own code, exactly as at submission.
  select p into v_captain_row
  from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) p
  where p ->> 'id' = v_captain
  limit 1;
  v_code_letter := nullif(upper(trim(coalesce(v_captain_row ->> 'codeLetter', ''))), '');

  if jsonb_typeof(p_patch -> 'teamName') = 'string' then
    v_team := to_jsonb(nullif(trim(p_patch ->> 'teamName'), ''));
  else
    v_team := coalesce(v_reg -> 'teamName', 'null'::jsonb);
  end if;

  v_updated := v_reg
    || jsonb_build_object(
         'eventId', v_event_id,
         'participantIds', to_jsonb(v_ids),
         'captainId', v_captain,
         'teamName', v_team,
         'codeLetter', coalesce(v_code_letter, v_reg ->> 'codeLetter', ''),
         'editedAt', to_jsonb(now())
       );

  -- The names travel with the entry, so the admin can read them from a device that has
  -- never held this college's roster.
  if jsonb_typeof(p_patch -> 'participants') = 'array' then
    v_updated := v_updated || jsonb_build_object('participants', p_patch -> 'participants');
  end if;

  update public.fest_state
     set data = jsonb_set(
           v_data,
           '{registrations}',
           coalesce((
             select jsonb_agg(case when r ->> 'id' = p_registration_id then v_updated else r end order by ord)
             from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) with ordinality as t(r, ord)
           ), '[]'::jsonb),
           true
         ),
         updated_at = now()
   where id = 'main';

  return jsonb_build_object('ok', true, 'registration', v_updated);
end;
$$;

revoke all on function public.leader_update_registration(text, jsonb, timestamptz) from public, anon;
grant execute on function public.leader_update_registration(text, jsonb, timestamptz) to authenticated;


-- 6. A leader's removal, refused in a closed gateway.
-- Remove one of the caller's own entries for good.
--
-- The id also goes into deleted_registrations, the same tombstone the owner's Dec 21
-- deletions use: without it, an admin browser still holding the old row could push the
-- entry back. Nothing else on the entry is touched, and every other entry stays.
create or replace function public.leader_delete_registration(
  p_registration_id text,
  p_client_cleared_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
  v_data jsonb;
  v_reg jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    return jsonb_build_object('ok', false, 'error', 'Sign in as a college leader to remove an entry.');
  end if;
  if public.client_is_pre_clear(p_client_cleared_at) then
    return jsonb_build_object('ok', false, 'error', 'This page is from before the last reset. Reload before removing an entry.');
  end if;
  if not public.registration_open_for_college(v_college) then
    return jsonb_build_object(
      'ok', false,
      'error', format('Registration is closed for %s, so entries are locked. Ask the admin to remove this one.',
                      public.college_gateway(v_college))
    );
  end if;

  select f.data into v_data from public.fest_state f where f.id = 'main' for update;
  if v_data is null then
    return jsonb_build_object('ok', false, 'error', 'The fest data could not be read. Try again.');
  end if;

  select r into v_reg
  from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
  where r ->> 'id' = p_registration_id;

  if v_reg is null then
    return jsonb_build_object('ok', false, 'error', 'That entry is no longer there. Refresh the page.');
  end if;
  if coalesce(v_reg ->> 'collegeId', '') <> v_college then
    return jsonb_build_object('ok', false, 'error', 'That entry belongs to another college.');
  end if;

  insert into public.deleted_registrations (reg_id, reason)
  values (p_registration_id, 'removed by the college leader while registration was open')
  on conflict (reg_id) do nothing;

  update public.fest_state
     set data = jsonb_set(
           v_data,
           '{registrations}',
           coalesce((
             select jsonb_agg(r order by ord)
             from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) with ordinality as t(r, ord)
             where r ->> 'id' <> p_registration_id
           ), '[]'::jsonb),
           true
         ),
         updated_at = now()
   where id = 'main';

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.leader_delete_registration(text, timestamptz) from public, anon;
grant execute on function public.leader_delete_registration(text, timestamptz) to authenticated;


-- 7. The leader's view carries the per-gateway map, so their browser draws the closed
--    state instead of guessing from the fest-wide switch alone.
CREATE OR REPLACE FUNCTION public.leader_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    'registrationGateways', v_data -> 'registrationGateways',
    'participationLimits', v_data -> 'participationLimits',
    'updatedAt', v_data -> 'updatedAt',
    'clearedAt', to_jsonb(v_cleared),
    'colleges', (
      select jsonb_agg(jsonb_build_object(
        'id', c -> 'id', 'name', c -> 'name', 'shortName', c -> 'shortName', 'code', c -> 'code',
        'district', c -> 'district', 'accentColor', c -> 'accentColor', 'crestColor', c -> 'crestColor',
        'totalPoints', c -> 'totalPoints', 'rank', c -> 'rank', 'previousRank', c -> 'previousRank',
        'goldMedals', c -> 'goldMedals', 'silverMedals', c -> 'silverMedals', 'bronzeMedals', c -> 'bronzeMedals',
        'entryLimit', c -> 'entryLimit'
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
$function$
