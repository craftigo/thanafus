-- THANAFUS 7.0 — the public schedule carries only what the admin published
--
-- The schedule manager keeps every program in the shared row, draft and published.
-- The public page is anonymous, so it reads through public_snapshot(), which now
-- hands back published programs only. A draft program never leaves the admin. The
-- gateway dates, slot times and venue names the page prints come with it.

create or replace function public.public_snapshot()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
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
        'goldMedals', c -> 'goldMedals', 'silverMedals', c -> 'silverMedals', 'bronzeMedals', c -> 'bronzeMedals'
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
$$;

revoke all on function public.public_snapshot() from public;
grant execute on function public.public_snapshot() to anon, authenticated;
