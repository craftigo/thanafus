-- THANAFUS 7.0 — student photos leave the public payload
--
-- Why: the shared row is one jsonb document that every screen reads (public_snapshot,
-- leader_snapshot, fest_state). Measured on the live project on 2026-12-22: 8,105,862
-- bytes, of which 8,034,117 (99.1%) are the base64 student photos. Without them the
-- same document is 71,745 bytes. Rebuilding that document on every read regularly
-- exceeds the statement timeout (57014), which is why a browser that cannot read falls
-- back to its own saved copy, and why a save that rewrites the row is slow as well.
--
-- What this does: the photos move into their own table, one row per student. The shared
-- payload keeps every other field and loses only the photoUrl value. Nothing is deleted:
-- every photo is copied first, and only then removed from the payload. A trigger does the
-- same copy-and-strip on every later write, so a browser still running the old build can
-- never put the photos back into the payload. The app fetches photos per college, on
-- demand, from the new table.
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
revoke all on public.participant_photos from anon, authenticated;

-- 2. Copy every photo out of the payload, then remove it from the payload. Idempotent:
--    running it again copies nothing new and leaves the payload as it is. Run this once
--    after the commit below (see the end of the file).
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

-- 3. Every later write keeps the two in step. The app is not the only writer: a college
--    still running the old build sends its roster with photoUrl on each student, and an
--    admin browser sends the whole payload the same way. A BEFORE trigger copies each
--    photo into its row and hands the row back without photoUrl, so one old save can
--    never re-inflate the payload that was just shrunk.
create or replace function public.participant_photos_capture()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  p jsonb;
begin
  if new.data is null then
    return new;
  end if;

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

  new.data := jsonb_set(
    new.data,
    '{participants}',
    (select coalesce(jsonb_agg(
              case when coalesce(x ->> 'photoUrl', '') <> '' then x - 'photoUrl' else x end
            ), '[]'::jsonb)
     from jsonb_array_elements(coalesce(new.data -> 'participants', '[]'::jsonb)) x)
  );

  return new;
end;
$$;

drop trigger if exists participant_photos_capture on public.fest_state;
create trigger participant_photos_capture
  before insert or update of data on public.fest_state
  for each row execute function public.participant_photos_capture();

-- 4. Reading photos back: one college at a time (the leader panel and the admin roster
--    ask for the colleges on screen), and one student at a time (the public candidate
--    page and the ID card).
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

revoke all on function public.college_photos(text) from public;
revoke all on function public.participant_photo(text) from public;
grant execute on function public.college_photos(text) to anon, authenticated;
grant execute on function public.participant_photo(text) to anon, authenticated;

-- 5. Saving a photo is its own small write: one row, not the 8 MB document. A college
--    may save a photo for a student of its own college; the admin may save any.
--    (The draft called a helper named is_staff_or_college, which does not exist in this
--    database. The helpers the other write functions use are public.is_app_admin() and
--    public.current_college_id(), so those are used here.)
create or replace function public.save_participant_photo(
  p_participant_id text,
  p_college_id     text,
  p_photo          text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
begin
  if coalesce(p_participant_id, '') = '' then
    raise exception 'participant id is required';
  end if;
  if coalesce(p_photo, '') = '' then
    raise exception 'photo is required';
  end if;
  if length(p_photo) > 4000000 then
    raise exception 'photo is too large';
  end if;
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;

  if not public.is_app_admin() then
    v_college := public.current_college_id();
    if v_college is null then
      raise exception 'not a college account';
    end if;
    if coalesce(p_college_id, '') <> v_college then
      raise exception 'photo does not belong to your college';
    end if;
  end if;

  insert into public.participant_photos (participant_id, college_id, photo, updated_at)
  values (p_participant_id, p_college_id, p_photo, now())
  on conflict (participant_id) do update
    set college_id = excluded.college_id,
        photo      = excluded.photo,
        updated_at = now();

  return jsonb_build_object('ok', true, 'bytes', length(p_photo));
end;
$$;

revoke all on function public.save_participant_photo(text, text, text) from public, anon;
grant execute on function public.save_participant_photo(text, text, text) to authenticated;

commit;

-- ---------------------------------------------------------------- after the commit
--
-- Run these once, in this order, in the SQL editor:
--
--   select public.move_photos_out_of_payload();                -- copies, then strips
--   select count(*) from public.participant_photos;            -- every student with a photo
--   select pg_column_size(data) from public.fest_state where id = 'main';   -- ~72 kB now
--   select public.college_photos('<one college id>') is not null;           -- reads back
--
-- Expected today: about 163 photo rows and a payload of roughly 72 kB, down from 8.1 MB.
--
-- Deploy order matters. Apply this file first, then merge and deploy the app build that
-- reads photos through college_photos and writes them through save_participant_photo.
-- Applied first, the row is small immediately, so reads and saves stop timing out; a
-- browser still on the old build keeps working (its photos are captured and stripped),
-- but its list views show initials instead of faces until the new build reaches it.
