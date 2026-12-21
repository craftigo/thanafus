-- THANAFUS 7.0 — a college's roster reaches the shared row
--
-- A college's students are created in that college's browser. Until now only the
-- entry (a list of participant ids) was written to the shared row, so the admin
-- could see that an entry existed but never who was on it. save_state() stays
-- admin-only; this adds one narrow door for a college to copy its own roster in.
--
-- Merge rules, so nothing is ever lost:
--   * rows of other colleges are left exactly as they are;
--   * a row this college sends replaces the stored row with the same id;
--   * a row the college did not send stays, unless the college names its id in
--     p_removed (a deletion the college itself made);
--   * the college id is forced to the caller's own, so a leader cannot write into
--     another college's roster;
--   * the member's photo (photoUrl) is carried through, so the admin sees the same face
--     the college uploaded. It was missing from this list, which is why no photo ever
--     reached the shared row.

drop function if exists public.sync_college_participants(jsonb, jsonb);

create or replace function public.sync_college_participants(
  p_participants jsonb,
  p_removed jsonb default '[]'::jsonb,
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
  v_incoming jsonb;
  v_removed text[];
  v_others jsonb;
  v_own jsonb;
  v_merged jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;
  if jsonb_typeof(coalesce(p_participants, '[]'::jsonb)) <> 'array' then
    raise exception 'participants must be an array';
  end if;
  -- A roster built before the last clear is never written back.
  if public.client_is_pre_clear(p_client_cleared_at) then
    return jsonb_build_object('ok', false, 'reason', 'cleared');
  end if;

  select data into v_data from public.fest_state where id = 'main' for update;
  if v_data is null then
    return jsonb_build_object('ok', false, 'reason', 'no-row');
  end if;

  v_removed := array(select jsonb_array_elements_text(coalesce(p_removed, '[]'::jsonb)));

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', p ->> 'id',
           'chestNumber', p ->> 'chestNumber',
           'fullName', p ->> 'fullName',
           'gender', p ->> 'gender',
           'dob', p ->> 'dob',
           'phone', p ->> 'phone',
           'email', p ->> 'email',
           'collegeId', v_college,
           'course', p ->> 'course',
           'academicYear', p ->> 'academicYear',
           'ageCategory', p ->> 'ageCategory',
           'verified', coalesce((p ->> 'verified')::boolean, false),
           'idCardUploaded', coalesce((p ->> 'idCardUploaded')::boolean, false),
           'bonafideUploaded', coalesce((p ->> 'bonafideUploaded')::boolean, false),
           'checkedIn', coalesce((p ->> 'checkedIn')::boolean, false),
           'avatarSeed', p ->> 'avatarSeed',
           'photoUrl', p ->> 'photoUrl',
           'codeLetter', p ->> 'codeLetter',
           'individualPoints', coalesce((p ->> 'individualPoints')::numeric, 0)
         )), '[]'::jsonb)
    into v_incoming
    from jsonb_array_elements(coalesce(p_participants, '[]'::jsonb)) p
   where coalesce(p ->> 'id', '') <> ''
     and coalesce(p ->> 'collegeId', v_college) = v_college;

  select coalesce(jsonb_agg(x), '[]'::jsonb)
    into v_others
    from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) x
   where coalesce(x ->> 'collegeId', '') <> v_college;

  select coalesce(jsonb_agg(y), '[]'::jsonb)
    into v_own
    from (
      select y
        from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) y
       where coalesce(y ->> 'collegeId', '') = v_college
         and not ((y ->> 'id') = any(v_removed))
         and not exists (
           select 1 from jsonb_array_elements(v_incoming) i where i ->> 'id' = y ->> 'id'
         )
      union all
      select i from jsonb_array_elements(v_incoming) i
    ) t(y);

  v_merged := v_others || v_own;

  update public.fest_state
     set data = jsonb_set(data, '{participants}', v_merged),
         updated_at = now()
   where id = 'main';

  return jsonb_build_object(
    'ok', true,
    'college', v_college,
    'sent', jsonb_array_length(v_incoming),
    'total', jsonb_array_length(v_merged)
  );
end;
$$;

revoke all on function public.sync_college_participants(jsonb, jsonb, timestamptz) from public, anon;
grant execute on function public.sync_college_participants(jsonb, jsonb, timestamptz) to authenticated;
