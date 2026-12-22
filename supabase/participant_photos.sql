-- THANAFUS 7.0 — student photos leave the public payload
--
-- Why: the public view of the database (public_snapshot) hands back the whole fest
-- payload in one jsonb document. Measured on the live project on 2026-12-22: 8,105,862
-- bytes, of which 8,034,117 (99.1%) are the base64 student photos. Without the photos
-- the same document is 71,745 bytes. The read rebuilds that document on every call and
-- regularly exceeds the statement timeout (57014), which is why a browser that cannot
-- read falls back to its own saved copy.
--
-- What this does: the photos move into their own table, one row per student. The shared
-- payload keeps every other field and loses only the photoUrl value. Nothing is deleted:
-- every photo is copied first, and only then removed from the payload. The app fetches
-- photos per college, on demand, from the new table.
--
-- NOT APPLIED. This file is the exact SQL to run once the owner says go.

begin;

-- 1. One row per photo. college_id is copied in so a college's photos are one index
--    lookup instead of a scan of the whole payload.
create table if not exists public.participant_photos (
  participant_id text primary key,
  college_id     text,
  photo          text not null,
  updated_at     timestamptz not null default now()
);

create index if not exists participant_photos_college_idx
  on public.participant_photos (college_id);

-- Only the functions below read this table. No policy means no direct client access.
alter table public.participant_photos enable row level security;

-- 2. Move the photos out of the payload, once. Idempotent: running it again copies
--    nothing new and leaves the payload as it is.
create or replace function public.move_photos_out_of_payload()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_data  jsonb;
  v_moved integer := 0;
begin
  select data into v_data from public.fest_state where id = 'main' for update;
  if v_data is null then
    return jsonb_build_object('moved', 0, 'note', 'no fest_state row');
  end if;

  insert into public.participant_photos (participant_id, college_id, photo, updated_at)
  select p ->> 'id', p ->> 'collegeId', p ->> 'photoUrl', now()
  from jsonb_array_elements(coalesce(v_data -> 'participants', '[]'::jsonb)) p
  where coalesce(p ->> 'photoUrl', '') <> ''
  on conflict (participant_id) do update
    set college_id = excluded.college_id,
        photo      = excluded.photo,
        updated_at = now();
  get diagnostics v_moved = row_count;

  update public.fest_state
     set data = jsonb_set(
       data,
       '{participants}',
       (select coalesce(jsonb_agg(
                 case when coalesce(p ->> 'photoUrl', '') <> '' then p - 'photoUrl' else p end
               ), '[]'::jsonb)
        from jsonb_array_elements(coalesce(data -> 'participants', '[]'::jsonb)) p)
     ),
     updated_at = now()
   where id = 'main';

  return jsonb_build_object(
    'moved', v_moved,
    'payload_bytes', pg_column_size((select data from public.fest_state where id = 'main'))
  );
end;
$$;

revoke all on function public.move_photos_out_of_payload() from public, anon, authenticated;

-- 3. Reading photos back: one college at a time (the leader panel and the admin roster
--    ask for the colleges on screen), and one student at a time.
create or replace function public.college_photos(p_college_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(ph.participant_id, ph.photo), '{}'::jsonb)
  from public.participant_photos ph
  where ph.college_id = p_college_id;
$$;

create or replace function public.participant_photo(p_participant_id text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select ph.photo from public.participant_photos ph where ph.participant_id = p_participant_id;
$$;

grant execute on function public.college_photos(text) to anon, authenticated;
grant execute on function public.participant_photo(text) to anon, authenticated;

-- 4. Saving a photo still goes through the app's normal path (the admin or the leader
--    writes the participant into the payload), so keep the two in step: whenever a
--    participant with a photoUrl is written back, copy it across and strip it again.
--    The app's own save_state function is left untouched; this trigger does the copy.
create or replace function public.participant_photos_capture()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  p jsonb;
begin
  for p in select * from jsonb_array_elements(coalesce(new.data -> 'participants', '[]'::jsonb))
  loop
    if coalesce(p ->> 'photoUrl', '') <> '' then
      insert into public.participant_photos (participant_id, college_id, photo, updated_at)
      values (p ->> 'id', p ->> 'collegeId', p ->> 'photoUrl', now())
      on conflict (participant_id) do update
        set college_id = excluded.college_id,
            photo      = excluded.photo,
            updated_at = now();
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists participant_photos_capture on public.fest_state;
create trigger participant_photos_capture
  after insert or update of data on public.fest_state
  for each row execute function public.participant_photos_capture();

-- 5. The payload is written back by the app with the photoUrl still on the participant.
--    save_state is the only writer, so strip the value there too: the photo is already
--    copied by the trigger, and the payload stays small from now on.
--    (Shown for review; save_state itself is not replaced here because its body is owned
--    by harden_save_state.sql. Apply the one-line change there instead: before writing
--    p_payload, drop photoUrl from each participant and rely on the trigger copy.)
--
--    Recommended edit inside public.save_state(p_payload jsonb, ...):
--      p_payload := jsonb_set(p_payload, '{participants}',
--        (select coalesce(jsonb_agg(case when coalesce(x ->> 'photoUrl','') <> ''
--                 then x - 'photoUrl' else x end), '[]'::jsonb)
--         from jsonb_array_elements(coalesce(p_payload -> 'participants','[]'::jsonb)) x));

commit;

-- After the commit, run once:
--   select public.move_photos_out_of_payload();
--   select count(*) from public.participant_photos;            -- expect 163 today
--   select pg_column_size(data) from public.fest_state where id = 'main';  -- expect ~72 kB
