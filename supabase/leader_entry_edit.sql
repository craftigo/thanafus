-- THANAFUS 7.0 — a college leader fixes or removes their own entry while registration is open
--
-- Run once in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- Until now a leader could only add an entry. A wrong artist, a missing captain or a
-- team entered twice meant a message to the admin, who deleted it and asked them to
-- type it again. These two functions let a leader change or remove an entry that
-- belongs to their own college, and nothing else:
--
--   * the caller must be a signed-in college leader (current_college_id()),
--   * the entry must carry the caller's own collegeId,
--   * the registration window must still be open in fest_state,
--   * a student on the entry may not belong to another college,
--   * the team size must still fit the event.
--
-- The admin path is untouched: the super-admin browser still writes the whole row
-- through save_state(), so the admin can change any entry at any time.

-- The one switch both functions read. A row that never stored the flag counts as open,
-- which is what a fresh fest is.
create or replace function public.registration_window_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((f.data ->> 'registrationOpen')::boolean, true)
  from public.fest_state f
  where f.id = 'main';
$$;

revoke all on function public.registration_window_open() from public, anon;
grant execute on function public.registration_window_open() to authenticated;


-- Change the event, the artists, the captain or the team name on one of the caller's
-- own entries. Moving an entry to another event is checked like a fresh submission:
-- the team has to fit the new event, every artist has to be eligible for it, and the
-- college may not end up over that event's per-college limit.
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
  if not public.registration_window_open() then
    return jsonb_build_object('ok', false, 'error', 'Registration is closed, so entries are locked. Ask the admin to change this one.');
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
  if not public.registration_window_open() then
    return jsonb_build_object('ok', false, 'error', 'Registration is closed, so entries are locked. Ask the admin to remove this one.');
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
