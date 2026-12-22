-- THANAFUS 7.0 — the public view carries published scores only
--
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- public_snapshot() used to hand back the whole scores array, so every score and every
-- judge remark was readable by any visitor before its result was published, and the
-- anonymous payload grew with each score on fest day.
--
-- What counts as published is exactly what the app itself treats as published: a score
-- marked 'published', or any score of an event whose resultsPublished flag is on (see
-- the admin results screen and the public results page, which gate on the event flag).
-- Nothing that is shown today stops being shown; the unpublished ones simply stop
-- leaving the database.
--
-- This is the same function as supabase/schedule_programs.sql with one line changed:
-- 'scores' is now the published rows instead of the whole array.
--
-- Safe to run more than once.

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
    'scores', (
      select coalesce(jsonb_agg(s), '[]'::jsonb)
      from jsonb_array_elements(coalesce(f.data -> 'scores', '[]'::jsonb)) s
      where s ->> 'status' = 'published'
         or exists (
           select 1
           from jsonb_array_elements(coalesce(f.data -> 'events', '[]'::jsonb)) e
           where e ->> 'id' = s ->> 'eventId'
             and coalesce((e ->> 'resultsPublished')::boolean, false)
         )
    ),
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
