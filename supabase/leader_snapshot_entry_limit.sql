-- THANAFUS 7.0 — a leader's own view carries the entry quota
--
-- The leader dashboard prints "entries / quota". Without the quota in this view the
-- card fell back to the standard number; the real per-college quota belongs here.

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

