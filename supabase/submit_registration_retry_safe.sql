-- THANAFUS 7.0 — a retried entry can never become two entries
--
-- Why it exists:
--   The app keeps an entry on the phone when the database refuses it, and offers
--   "Retry save" once the college is signed in properly. It also offers the held entry
--   again on every load. If a first attempt actually landed but its reply was lost
--   (a timeout on a slow phone), the retry must not file the same entry a second time.
--
--   So the row is written as "drop the entry with this id, then append this one", inside
--   one statement and one row lock. An entry with a new id still just appends.
--
-- Run this once in the SQL editor. Safe to run more than once, and it changes no data.

create or replace function public.submit_registration(
  p_registration jsonb,
  p_client_cleared_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
  v_registration jsonb;
  v_data jsonb;
  v_kept jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;
  if public.client_is_pre_clear(p_client_cleared_at) then
    raise exception 'this page is from before the last clear; reload before registering';
  end if;
  if coalesce(p_registration ->> 'collegeId', '') <> v_college then
    raise exception 'registration does not belong to your college';
  end if;

  v_registration := p_registration || jsonb_build_object(
    'id', coalesce(nullif(p_registration ->> 'id', ''), 'reg-' || gen_random_uuid()::text)
  );

  -- The row lock keeps two submissions from the same college from overwriting each other.
  select data into v_data from public.fest_state where id = 'main' for update;

  select coalesce(jsonb_agg(r), '[]'::jsonb)
    into v_kept
  from jsonb_array_elements(coalesce(v_data -> 'registrations', '[]'::jsonb)) r
  where r ->> 'id' <> v_registration ->> 'id';

  update public.fest_state
     set data = jsonb_set(v_data, '{registrations}', v_kept || jsonb_build_array(v_registration)),
         updated_at = now()
   where id = 'main';

  return v_registration;
end;
$$;

revoke all on function public.submit_registration(jsonb, timestamptz) from public, anon;
grant execute on function public.submit_registration(jsonb, timestamptz) to authenticated;
