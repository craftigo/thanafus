-- THANAFUS 7.0 — Restore all 54 saved registrations into public.fest_state (id = 'main')
-- Safe merge: keeps any existing registrations in Supabase that are not in this backup.
-- Also stamps updated_at = now() so localhost:5174 and cdicnandi.com both load all 54 entries immediately.
--
-- Run in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new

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
  select coalesce(data->'registrations', '[]'::jsonb)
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
      updated_at = now()
  where id = 'main';
end $$;

select
  id,
  updated_at,
  jsonb_array_length(coalesce(data->'registrations', '[]'::jsonb)) as registrations_count,
  jsonb_array_length(coalesce(data->'participants', '[]'::jsonb)) as participants_count,
  jsonb_array_length(coalesce(data->'scores', '[]'::jsonb)) as scores_count
from public.fest_state
where id = 'main';
