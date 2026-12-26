-- THANAFUS 7.0 — a judge reads the live row
--
-- Why: the client's sync returns before any judge branch (syncOnce only reads for
-- super_admin and college_leader), and there was no judge function to read with. A judge
-- on a fresh device therefore saw zero entries and would have graded from nothing on fest
-- day; the page only ever showed whatever that browser had saved earlier.
--
-- What this does: one read-only function that returns exactly what the judge pages use -
-- the programs assigned to this judge, the entries in them by code letter, the scores
-- already recorded for those entries, the colleges those entries belong to, and this
-- judge's own row. No student names: an entry's copied participant list and its team name
-- are dropped, and the entry keeps only its id, code letter, college and participant count.
-- Nothing is written and no other judge's row is exposed.
--
-- Run this file in the Supabase SQL editor. It is safe to run more than once.

create or replace function public.judge_snapshot()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_judge text;
  v_data jsonb;
  v_cleared timestamptz;
  v_assigned jsonb;
  v_event_ids text[];
  v_events jsonb;
begin
  v_judge := public.current_judge_id();
  if v_judge is null and public.is_app_admin() then
    v_judge := 'jdg-1';
  end if;
  if v_judge is null then
    raise exception 'not a judge account';
  end if;

  select f.data, f.cleared_at
    into v_data, v_cleared
  from public.fest_state f
  where f.id = 'main';

  select j -> 'assignedEventIds'
    into v_assigned
  from jsonb_array_elements(coalesce(v_data -> 'judges', '[]'::jsonb)) j
  where j ->> 'id' = v_judge
  limit 1;

  select coalesce(array_agg(value), '{}'::text[])
    into v_event_ids
  from jsonb_array_elements_text(coalesce(v_assigned, '[]'::jsonb));

  -- The programs this judge may grade. submit_score() refuses any other event, so the
  -- page never offers one it would then reject.
  select coalesce(jsonb_agg(e), '[]'::jsonb)
    into v_events
  from jsonb_array_elements(coalesce(v_data -> 'events', '[]'::jsonb)) e
  where (e ->> 'id') = any (v_event_ids);

  return jsonb_build_object(
    'events', v_events,
    'judgeScoringOpen', coalesce(v_data -> 'judgeScoringOpen', 'true'::jsonb),
    'updatedAt', v_data -> 'updatedAt',
    'clearedAt', to_jsonb(v_cleared),
    'judges', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', j -> 'id',
        'name', j -> 'name',
        'expertise', j -> 'expertise',
        'assignedEventIds', j -> 'assignedEventIds'
      )), '[]'::jsonb)
      from jsonb_array_elements(coalesce(v_data -> 'judges', '[]'::jsonb)) j
      where j ->> 'id' = v_judge
    ),
    'colleges', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', c -> 'id',
        'name', c -> 'name',
        'shortName', c -> 'shortName',
        'code', c -> 'code',
        'district', c -> 'district',
        'accentColor', c -> 'accentColor'
      )), '[]'::jsonb)
      from jsonb_array_elements(coalesce(v_data -> 'colleges', '[]'::jsonb)) c
    ),
    -- An entry by its code letter only. The copied participant names and the team name
    -- stay in the row; a judge grades the letter, never the student.
    'registrations', (
      select coalesce(jsonb_agg(r - 'participants' - 'teamName'), '[]'::jsonb)
      from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
      where (r ->> 'eventId') = any (v_event_ids)
        and (r ->> 'status') is distinct from 'rejected'
    ),
    'scores', (
      select coalesce(jsonb_agg(s), '[]'::jsonb)
      from jsonb_array_elements(coalesce(v_data -> 'scores', '[]'::jsonb)) s
      where (s ->> 'eventId') = any (v_event_ids)
    )
  );
end;
$function$;

revoke all on function public.judge_snapshot() from public, anon;
grant execute on function public.judge_snapshot() to authenticated;
