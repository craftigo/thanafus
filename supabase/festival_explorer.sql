-- Install after the base festival migrations. Only the two reader functions change.
begin;

-- A book needs the registration ids which connect one person to published scores.
-- Do not return teammates, uploads, internal comments or contact details.
create or replace function public.festival_candidate(p_id text)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('registrations', coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id',r->'id','eventId',r->'eventId','status',r->'status','gateway',r->'gateway'
    )))
    from jsonb_array_elements(f.data->'registrations') r
    where r->>'status' = 'approved'
      and r->>'collegeId' = p->>'collegeId'
      and (r->'participantIds') @> jsonb_build_array(p_id)
  ), '[]'::jsonb))
  from public.fest_state f
  cross join lateral jsonb_array_elements(f.data->'participants') p
  where f.id = 'main' and p->>'id' = p_id and nullif(trim(p_id),'') is not null
  limit 1;
$$;

-- The public projection is independent of staff views. All data is read-only.
create or replace function public.public_snapshot()
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'events', coalesce(f.data->'events','[]'::jsonb),
    'schedule', coalesce(f.data->'schedule','[]'::jsonb),
    'scheduleSettings', f.data->'scheduleSettings',
    'programs', coalesce((
      select jsonb_agg(p - 'notes' - 'registeredParticipants')
      from jsonb_array_elements(f.data->'programs') p
      where p->>'status' = 'Published' and jsonb_typeof(p->'placement') = 'object'
    ), '[]'::jsonb),
    'registrationOpen', f.data->'registrationOpen',
    'updatedAt', f.data->'updatedAt',
    'news', coalesce((
      select jsonb_agg(n) from jsonb_array_elements(f.data->'news') n
      where n->>'status' = 'published'
    ), '[]'::jsonb),
    'announcements', coalesce((
      select jsonb_agg(n) from jsonb_array_elements(f.data->'announcements') n
      where n->>'audience' = 'all'
    ), '[]'::jsonb),
    'albums', coalesce((
      select jsonb_agg(a) from jsonb_array_elements(f.data->'albums') a
      where a->>'status' = 'published'
    ), '[]'::jsonb),
    'committeeMembers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',m->'id','slug',m->'slug','fullName',m->'fullName','role',m->'role',
        'category',m->'category','displayOrder',m->'displayOrder','photoUrl',m->'photoUrl',
        'isPublic',true,
        'socials',coalesce((
          select jsonb_object_agg(s.key,s.value) from jsonb_each(m->'socials') s
          where s.value->>'isPublic' = 'true'
        ),'{}'::jsonb),
        'customFields',coalesce((
          select jsonb_agg(field) from jsonb_array_elements(m->'customFields') field
          where field->>'isPublic' = 'true'
        ),'[]'::jsonb)
      )) from jsonb_array_elements(f.data->'committeeMembers') m
      where m->>'isPublic' = 'true'
    ),'[]'::jsonb),
    'colleges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',c->'id','code',c->'code','name',c->'name','shortName',c->'shortName',
        'city',c->'city','district',c->'district','status',c->'status','entryLimit',c->'entryLimit',
        'crestColor',c->'crestColor','accentColor',c->'accentColor',
        'earnedPoints',c->'earnedPoints','penaltyPoints',c->'penaltyPoints','totalPoints',c->'totalPoints',
        'rank',c->'rank','previousRank',c->'previousRank','goldMedals',c->'goldMedals',
        'silverMedals',c->'silverMedals','bronzeMedals',c->'bronzeMedals'
      )) from jsonb_array_elements(f.data->'colleges') c
    ), '[]'::jsonb),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',p->'id','fullName',p->'fullName','chestNumber',p->'chestNumber','collegeId',p->'collegeId',
        'ageCategory',p->'ageCategory','avatarSeed',p->'avatarSeed','individualPoints',p->'individualPoints'
      )) from jsonb_array_elements(f.data->'participants') p
    ), '[]'::jsonb),
    'scores', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',s->'id','registrationId',s->'registrationId','eventId',s->'eventId','collegeId',s->'collegeId',
        'gateway',s->'gateway','codeLetter',s->'codeLetter','criteriaScores',s->'criteriaScores',
        'totalScore',s->'totalScore','pointsAwarded',s->'pointsAwarded','grade',s->'grade',
        'position',s->'position','status',s->'status'
      )) from jsonb_array_elements(f.data->'scores') s
      where s->>'status' = 'published' and exists (
        select 1 from jsonb_array_elements(f.data->'events') e
        where e->>'id' = s->>'eventId' and e->>'resultsPublished' = 'true'
      )
    ), '[]'::jsonb),
    'judges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',j->'id','name',j->'name','expertise',j->'expertise','assignedEventIds',j->'assignedEventIds'
      )) from jsonb_array_elements(f.data->'judges') j
    ), '[]'::jsonb)
  )
  from public.fest_state f where f.id = 'main';
$$;
revoke all on function public.festival_candidate(text) from public;
revoke all on function public.public_snapshot() from public;
grant execute on function public.festival_candidate(text) to anon, authenticated;
grant execute on function public.public_snapshot() to anon, authenticated;
commit;
