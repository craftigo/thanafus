-- THANAFUS 7.0 — the public view carries a college's entry quota
--
-- A signed-out staff browser reads this view, and the leader dashboard prints
-- "entries / quota" from it. Without the quota the page showed "26/undefined".
-- The quota is not sensitive: it is the same 45 entries every college gets.

CREATE OR REPLACE FUNCTION public.public_snapshot()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'events', f.data -> 'events',
    'schedule', f.data -> 'schedule',
    'programs', (
      select coalesce(jsonb_agg(p), '[]'::jsonb)
      from jsonb_array_elements(coalesce(f.data -> 'programs', '[]'::jsonb)) p
      where p ->> 'status' = 'Published'
        and jsonb_typeof(p -> 'placement') = 'object'
    ),
    'scheduleSettings', f.data -> 'scheduleSettings',
    'resultVersions', f.data -> 'resultVersions',
    'news', f.data -> 'news',
    'announcements', f.data -> 'announcements',
    'registrationOpen', f.data -> 'registrationOpen',
    'updatedAt', f.data -> 'updatedAt',
    'colleges', (
      select jsonb_agg(jsonb_build_object(
        'id', c -> 'id', 'name', c -> 'name', 'shortName', c -> 'shortName', 'code', c -> 'code',
        'district', c -> 'district', 'accentColor', c -> 'accentColor', 'crestColor', c -> 'crestColor',
        'totalPoints', c -> 'totalPoints', 'rank', c -> 'rank', 'previousRank', c -> 'previousRank',
        'goldMedals', c -> 'goldMedals', 'silverMedals', c -> 'silverMedals', 'bronzeMedals', c -> 'bronzeMedals',
        'entryLimit', c -> 'entryLimit'
      ))
      from jsonb_array_elements(coalesce(f.data -> 'colleges', '[]'::jsonb)) c
    ),
    'participants', (
      select jsonb_agg(jsonb_build_object(
        'id', p -> 'id', 'fullName', p -> 'fullName', 'chestNumber', p -> 'chestNumber',
        'collegeId', p -> 'collegeId', 'photoUrl', p -> 'photoUrl', 'avatarSeed', p -> 'avatarSeed',
        'individualPoints', p -> 'individualPoints'
      ))
      from jsonb_array_elements(coalesce(f.data -> 'participants', '[]'::jsonb)) p
    ),
    'scores', f.data -> 'scores',
    'judges', (
      select jsonb_agg(jsonb_build_object(
        'id', j -> 'id', 'name', j -> 'name', 'expertise', j -> 'expertise', 'assignedEventIds', j -> 'assignedEventIds'
      ))
      from jsonb_array_elements(coalesce(f.data -> 'judges', '[]'::jsonb)) j
    )
  )
  from public.fest_state f
  where f.id = 'main';
$function$

