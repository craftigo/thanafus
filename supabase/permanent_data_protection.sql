-- THANAFUS 7.0 — PERMANENT DATA PROTECTION + SAFE RESTORE OF ALL 54 REGISTRATIONS
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- What this permanently fixes:
--   1. Restores all 54 real registrations AND preserves any newer registrations already in Supabase (e.g. the 1 new entry).
--   2. Resets cleared_at = NULL so old clear timestamps STOP triggering adoptRemoteClear() wipes!
--   3. Upgrades save_state() with a HARD SERVER-SIDE ANTI-WIPE GUARD:
--      save_state() REFUSES replacing non-empty registrations/participants/scores with []!
--   4. Ensures authenticated admin can SELECT fest_state via public.is_app_admin().

grant usage on schema public to authenticated;
grant select on public.fest_state to authenticated;
alter table public.fest_state enable row level security;

drop policy if exists "Signed-in read fest_state" on public.fest_state;
drop policy if exists "Admin read fest_state" on public.fest_state;
create policy "Admin read fest_state"
  on public.fest_state for select
  to authenticated
  using (public.is_app_admin());

create or replace function public.save_state(
  p_payload jsonb,
  p_client_last_push timestamptz,
  p_client_cleared_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_data jsonb;
  v_cleared timestamptz;
  v_old_regs int;
  v_new_regs int;
  v_old_parts int;
  v_new_parts int;
  v_old_scores int;
  v_new_scores int;
begin
  if not public.is_app_admin() then
    return jsonb_build_object('ok', false, 'reason', 'admin_only');
  end if;

  select data, cleared_at
    into v_data, v_cleared
  from public.fest_state
  where id = 'main'
  for update;

  if v_cleared is not null
     and (p_client_cleared_at is null or p_client_cleared_at < v_cleared - interval '1 second') then
    return jsonb_build_object('ok', false, 'reason', 'cleared', 'clearedAt', v_cleared);
  end if;

  v_old_regs := case when jsonb_typeof(v_data -> 'registrations') = 'array' then jsonb_array_length(v_data -> 'registrations') else 0 end;
  v_new_regs := case when jsonb_typeof(p_payload -> 'registrations') = 'array' then jsonb_array_length(p_payload -> 'registrations') else 0 end;
  v_old_parts := case when jsonb_typeof(v_data -> 'participants') = 'array' then jsonb_array_length(v_data -> 'participants') else 0 end;
  v_new_parts := case when jsonb_typeof(p_payload -> 'participants') = 'array' then jsonb_array_length(p_payload -> 'participants') else 0 end;
  v_old_scores := case when jsonb_typeof(v_data -> 'scores') = 'array' then jsonb_array_length(v_data -> 'scores') else 0 end;
  v_new_scores := case when jsonb_typeof(p_payload -> 'scores') = 'array' then jsonb_array_length(p_payload -> 'scores') else 0 end;

  if (v_old_regs > 0 and v_new_regs = 0) or (v_old_regs >= 2 and v_new_regs < v_old_regs - 1) then
    return jsonb_build_object('ok', false, 'reason', 'refused_bulk_shrink_registrations');
  end if;
  if (v_old_parts > 0 and v_new_parts = 0) or (v_old_parts >= 2 and v_new_parts < v_old_parts - 1) then
    return jsonb_build_object('ok', false, 'reason', 'refused_bulk_shrink_participants');
  end if;
  if (v_old_scores > 0 and v_new_scores = 0) or (v_old_scores >= 2 and v_new_scores < v_old_scores - 1) then
    return jsonb_build_object('ok', false, 'reason', 'refused_bulk_shrink_scores');
  end if;

  update public.fest_state
     set data = coalesce(p_payload, '{}'::jsonb),
         updated_at = now()
   where id = 'main';

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.save_state(jsonb, timestamptz, timestamptz) from public, anon;
grant execute on function public.save_state(jsonb, timestamptz, timestamptz) to authenticated;

do $$
declare
  v_backup jsonb := $json$
[
  {"id":"reg-1797663348651","status":"approved","eventId":"ev-1","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T11","submittedAt":"19/12/2026, 12:25:48 pm","uploadedFiles":[],"participantIds":["part-1797662991616"],"accompanistsCount":0},
  {"id":"reg-1797663364851","status":"approved","eventId":"ev-2","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T11","submittedAt":"19/12/2026, 12:26:04 pm","uploadedFiles":[],"participantIds":["part-1797662991616"],"accompanistsCount":0},
  {"id":"reg-1797663375599","status":"approved","eventId":"ev-3","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T13","submittedAt":"19/12/2026, 12:26:15 pm","uploadedFiles":[],"participantIds":["part-1797662876662"],"accompanistsCount":0},
  {"id":"reg-1797663384998","status":"approved","eventId":"ev-4","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T13","submittedAt":"19/12/2026, 12:26:24 pm","uploadedFiles":[],"participantIds":["part-1797662876662"],"accompanistsCount":0},
  {"id":"reg-1797663397157","status":"approved","eventId":"ev-5","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T11","submittedAt":"19/12/2026, 12:26:37 pm","uploadedFiles":[],"participantIds":["part-1797662991616"],"accompanistsCount":0},
  {"id":"reg-1797663412676","status":"approved","eventId":"ev-6","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T11","submittedAt":"19/12/2026, 12:26:52 pm","uploadedFiles":[],"participantIds":["part-1797662991616"],"accompanistsCount":0},
  {"id":"reg-1797663424920","status":"approved","eventId":"ev-7","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T17","submittedAt":"19/12/2026, 12:27:04 pm","uploadedFiles":[],"participantIds":["part-1797663117560"],"accompanistsCount":0},
  {"id":"reg-1797663460050","status":"approved","eventId":"ev-8","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T13","submittedAt":"19/12/2026, 12:27:40 pm","uploadedFiles":[],"participantIds":["part-1797662876662"],"accompanistsCount":0},
  {"id":"reg-1797663469583","status":"approved","eventId":"ev-9","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T19","submittedAt":"19/12/2026, 12:27:49 pm","uploadedFiles":[],"participantIds":["part-1797663190163"],"accompanistsCount":0},
  {"id":"reg-1797663482940","status":"approved","eventId":"ev-10","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T19","submittedAt":"19/12/2026, 12:28:02 pm","uploadedFiles":[],"participantIds":["part-1797663190163"],"accompanistsCount":0},
  {"id":"reg-1797663498381","status":"approved","eventId":"ev-11","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T17","submittedAt":"19/12/2026, 12:28:18 pm","uploadedFiles":[],"participantIds":["part-1797663117560"],"accompanistsCount":0},
  {"id":"reg-1797663920918","status":"approved","eventId":"ev-12","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T22","submittedAt":"19/12/2026, 12:35:20 pm","uploadedFiles":[],"participantIds":["part-1797652819529"],"accompanistsCount":0},
  {"id":"reg-1797663943172","status":"approved","eventId":"ev-13","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T23","submittedAt":"19/12/2026, 12:35:43 pm","uploadedFiles":[],"participantIds":["part-1797662745730"],"accompanistsCount":0},
  {"id":"reg-1797663954477","status":"approved","eventId":"ev-14","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T24","submittedAt":"19/12/2026, 12:35:54 pm","uploadedFiles":[],"participantIds":["part-1797662361142"],"accompanistsCount":0},
  {"id":"reg-1797663972099","status":"approved","eventId":"ev-15","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T25","submittedAt":"19/12/2026, 12:36:12 pm","uploadedFiles":[],"participantIds":["part-1797662278295"],"accompanistsCount":0},
  {"id":"reg-1797663985754","status":"approved","eventId":"ev-16","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T25","submittedAt":"19/12/2026, 12:36:25 pm","uploadedFiles":[],"participantIds":["part-1797662278295"],"accompanistsCount":0},
  {"id":"reg-1797663999177","status":"approved","eventId":"ev-17","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T27","submittedAt":"19/12/2026, 12:36:39 pm","uploadedFiles":[],"participantIds":["part-1797662452956"],"accompanistsCount":0},
  {"id":"reg-1797664036447","status":"approved","eventId":"ev-19","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T28","submittedAt":"19/12/2026, 12:37:16 pm","uploadedFiles":[],"participantIds":["part-1797662543722"],"accompanistsCount":0},
  {"id":"reg-1797664047818","status":"approved","eventId":"ev-20","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T24","submittedAt":"19/12/2026, 12:37:27 pm","uploadedFiles":[],"participantIds":["part-1797662361142"],"accompanistsCount":0},
  {"id":"reg-1797664067082","status":"approved","eventId":"ev-21","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T27","submittedAt":"19/12/2026, 12:37:47 pm","uploadedFiles":[],"participantIds":["part-1797662452956"],"accompanistsCount":0},
  {"id":"reg-1797675938458","status":"approved","eventId":"ev-1","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T11","submittedAt":"12/19/2026, 3:55:38 PM","uploadedFiles":[],"participantIds":["part-1797675818847"],"accompanistsCount":0},
  {"id":"reg-1797675979861","status":"approved","eventId":"ev-2","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T12","submittedAt":"12/19/2026, 3:56:19 PM","uploadedFiles":[],"participantIds":["part-1797674626671"],"accompanistsCount":0},
  {"id":"reg-1797676031551","status":"approved","eventId":"ev-3","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T13","submittedAt":"12/19/2026, 3:57:11 PM","uploadedFiles":[],"participantIds":["part-1797673158745"],"accompanistsCount":0},
  {"id":"reg-1797676162999","status":"approved","eventId":"ev-4","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T12","submittedAt":"12/19/2026, 3:59:22 PM","uploadedFiles":[],"participantIds":["part-1797674626671"],"accompanistsCount":0},
  {"id":"reg-1797676183432","status":"approved","eventId":"ev-5","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T12","submittedAt":"12/19/2026, 3:59:43 PM","uploadedFiles":[],"participantIds":["part-1797674626671"],"accompanistsCount":0},
  {"id":"reg-1797676207691","status":"approved","eventId":"ev-6","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T11","submittedAt":"12/19/2026, 4:00:07 PM","uploadedFiles":[],"participantIds":["part-1797675818847"],"accompanistsCount":0},
  {"id":"reg-1797676223626","status":"approved","eventId":"ev-7","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T17","submittedAt":"12/19/2026, 4:00:23 PM","uploadedFiles":[],"participantIds":["part-1797674407797"],"accompanistsCount":0},
  {"id":"reg-1797676241188","status":"approved","eventId":"ev-8","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T13","submittedAt":"12/19/2026, 4:00:41 PM","uploadedFiles":[],"participantIds":["part-1797673158745"],"accompanistsCount":0},
  {"id":"reg-1797676257904","status":"approved","eventId":"ev-9","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T13","submittedAt":"12/19/2026, 4:00:57 PM","uploadedFiles":[],"participantIds":["part-1797673158745"],"accompanistsCount":0},
  {"id":"reg-1797676276452","status":"approved","eventId":"ev-10","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T17","submittedAt":"12/19/2026, 4:01:16 PM","uploadedFiles":[],"participantIds":["part-1797674407797"],"accompanistsCount":0},
  {"id":"reg-1797676296458","status":"approved","eventId":"ev-11","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T13","submittedAt":"12/19/2026, 4:01:36 PM","uploadedFiles":[],"participantIds":["part-1797673158745"],"accompanistsCount":0},
  {"id":"reg-1797677941870","status":"approved","eventId":"ev-12","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:29:01 PM","uploadedFiles":[],"participantIds":["part-1797671876479"],"accompanistsCount":0},
  {"id":"reg-1797677975375","status":"approved","eventId":"ev-13","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T23","submittedAt":"12/19/2026, 4:29:35 PM","uploadedFiles":[],"participantIds":["part-1797672269176"],"accompanistsCount":0},
  {"id":"reg-1797678038739","status":"approved","eventId":"ev-14","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T24","submittedAt":"12/19/2026, 4:30:38 PM","uploadedFiles":[],"participantIds":["part-1797672047551"],"accompanistsCount":0},
  {"id":"reg-1797678060058","status":"approved","eventId":"ev-15","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:31:00 PM","uploadedFiles":[],"participantIds":["part-1797671876479"],"accompanistsCount":0},
  {"id":"reg-1797678085606","status":"approved","eventId":"ev-16","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:31:25 PM","uploadedFiles":[],"participantIds":["part-1797671876479"],"accompanistsCount":0},
  {"id":"reg-1797678112211","status":"approved","eventId":"ev-17","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:31:52 PM","uploadedFiles":[],"participantIds":["part-1797671876479"],"accompanistsCount":0},
  {"id":"reg-1797678140437","status":"approved","eventId":"ev-18","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T28","submittedAt":"12/19/2026, 4:32:20 PM","uploadedFiles":[],"participantIds":["part-1797675187791"],"accompanistsCount":0},
  {"id":"reg-1797678159885","status":"approved","eventId":"ev-19","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T29","submittedAt":"12/19/2026, 4:32:39 PM","uploadedFiles":[],"participantIds":["part-1797675655184"],"accompanistsCount":0},
  {"id":"reg-1797678180442","status":"approved","eventId":"ev-20","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T23","submittedAt":"12/19/2026, 4:33:00 PM","uploadedFiles":[],"participantIds":["part-1797672269176"],"accompanistsCount":0},
  {"id":"reg-1797678198024","status":"approved","eventId":"ev-21","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T31","submittedAt":"12/19/2026, 4:33:18 PM","uploadedFiles":[],"participantIds":["part-1797673806805"],"accompanistsCount":0},
  {"id":"reg-1797678251064","status":"approved","eventId":"ev-22","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:34:11 PM","uploadedFiles":[],"participantIds":["part-1797671876479","part-1797675818847","part-1797674931552"],"accompanistsCount":0},
  {"id":"reg-1797678280007","status":"approved","eventId":"ev-23","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:34:40 PM","uploadedFiles":[],"participantIds":["part-1797671876479","part-1797675818847"],"accompanistsCount":0},
  {"id":"reg-1797678321930","status":"approved","eventId":"ev-24","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-5","codeLetter":"T22","submittedAt":"12/19/2026, 4:35:21 PM","uploadedFiles":[],"participantIds":["part-1797671876479","part-1797674931552","part-1797674626671","part-1797675536698","part-1797675818847"],"accompanistsCount":0},
  {"id":"reg-1797678369282","status":"approved","eventId":"ev-25","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-5","codeLetter":"T24","submittedAt":"12/19/2026, 4:36:09 PM","uploadedFiles":[],"participantIds":["part-1797672047551","part-1797672269176","part-1797673158745"],"accompanistsCount":0},
  {"id":"reg-1797678395206","status":"approved","eventId":"ev-26","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-5","codeLetter":"T23","submittedAt":"12/19/2026, 4:36:35 PM","uploadedFiles":[],"participantIds":["part-1797672269176","part-1797672569054","part-1797674626671"],"accompanistsCount":0},
  {"id":"reg-1797678428311","status":"approved","eventId":"ev-27","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-5","codeLetter":"T24","submittedAt":"12/19/2026, 4:37:08 PM","uploadedFiles":[],"participantIds":["part-1797672047551","part-1797672269176","part-1797672990324"],"accompanistsCount":0},
  {"id":"reg-1797678447049","status":"approved","eventId":"ev-28","gateway":"Gateway 1 · Azhiyur","collegeId":"col-5","codeLetter":"T38","submittedAt":"12/19/2026, 4:37:27 PM","uploadedFiles":[],"participantIds":["part-1797672730457"],"accompanistsCount":0},
  {"id":"reg-1797687140925","status":"approved","eventId":"ev-22","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-2","codeLetter":"T22","submittedAt":"19/12/2026, 7:02:20 pm","uploadedFiles":[],"participantIds":["part-1797652819529","part-1797662278295","part-1797662452956"],"accompanistsCount":0},
  {"id":"reg-1797687709928","status":"approved","eventId":"ev-24","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-2","codeLetter":"T25","submittedAt":"19/12/2026, 7:11:49 pm","uploadedFiles":[],"participantIds":["part-1797662278295","part-1797662452956","part-1797662991616","part-1797663117560","part-1797662664820"],"accompanistsCount":0},
  {"id":"reg-1797687767184","status":"approved","eventId":"ev-25","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-2","codeLetter":"T24","submittedAt":"19/12/2026, 7:12:47 pm","uploadedFiles":[],"participantIds":["part-1797662361142","part-1797662876662","part-1797662745730"],"accompanistsCount":0},
  {"id":"reg-1797687817548","status":"approved","eventId":"ev-26","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-2","codeLetter":"T22","submittedAt":"19/12/2026, 7:13:37 pm","uploadedFiles":[],"participantIds":["part-1797652819529","part-1797662278295","part-1797662452956"],"accompanistsCount":0},
  {"id":"reg-1797687897918","status":"approved","eventId":"ev-27","gateway":"Gateway 1 · Azhiyur","teamName":"Campus Ensemble","collegeId":"col-2","codeLetter":"T22","submittedAt":"19/12/2026, 7:14:57 pm","uploadedFiles":[],"participantIds":["part-1797652819529","part-1797662361142","part-1797662745730"],"accompanistsCount":0},
  {"id":"reg-1797687918017","status":"approved","eventId":"ev-18","gateway":"Gateway 1 · Azhiyur","collegeId":"col-2","codeLetter":"T36","submittedAt":"19/12/2026, 7:15:18 pm","uploadedFiles":[],"participantIds":["part-1797662664820"],"accompanistsCount":0}
]
$json$::jsonb;
  v_existing jsonb;
  v_merged jsonb;
begin
  select case when jsonb_typeof(data -> 'registrations') = 'array' then data -> 'registrations' else '[]'::jsonb end
    into v_existing
  from public.fest_state
  where id = 'main'
  for update;

  select coalesce(jsonb_agg(item), '[]'::jsonb)
    into v_merged
  from (
    select item
    from jsonb_array_elements(v_backup) item
    union all
    select item
    from jsonb_array_elements(v_existing) item
    where not exists (
      select 1
      from jsonb_array_elements(v_backup) b
      where b->>'id' = item->>'id'
    )
  ) merged;

  update public.fest_state
  set data = jsonb_set(
        jsonb_set(data, '{registrations}', v_merged, true),
        '{updatedAt}',
        to_jsonb((extract(epoch from now()) * 1000)::bigint),
        true
      ),
      cleared_at = null,
      updated_at = now()
  where id = 'main';
end $$;

select
  f.id,
  f.updated_at,
  f.cleared_at,
  jsonb_array_length(case when jsonb_typeof(f.data -> 'registrations') = 'array' then f.data -> 'registrations' else '[]'::jsonb end) as registrations_count,
  jsonb_array_length(case when jsonb_typeof(f.data -> 'participants') = 'array' then f.data -> 'participants' else '[]'::jsonb end) as participants_count,
  jsonb_array_length(case when jsonb_typeof(f.data -> 'scores') = 'array' then f.data -> 'scores' else '[]'::jsonb end) as scores_count,
  (select count(*) from public.app_admins) as app_admins_count
from public.fest_state f
where f.id = 'main';
