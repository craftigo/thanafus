-- THANAFUS 7.0 — lock the shared row down
-- Run in the Supabase SQL editor, or through the management API:
--   POST https://api.supabase.com/v1/projects/iksgtgbxboyokssevdez/database/query
-- Safe to run more than once.
--
-- What this does:
--   1. Anonymous visitors lose every right on public.fest_state.
--   2. Signed-in users may read it (a leader portal needs events and registrations to work).
--   3. Only an allow-listed admin may insert or update it.
--   4. Leader passwords move out of the shared row into public.college_credentials, which
--      nobody can read directly; only the security-definer login function touches it.
--
-- Order matters: the credentials table is filled from the row before the passwords are
-- scrubbed out of it, and the login function exists before the app stops reading passwords
-- from the bundle.

-- ---------------------------------------------------------------- admin allow list
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  note text,
  created_at timestamptz not null default now()
);

alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.app_admins a where a.user_id = auth.uid());
$$;

revoke all on function public.is_app_admin() from public;
grant execute on function public.is_app_admin() to authenticated;

-- ---------------------------------------------------------------- leader credentials
create table if not exists public.college_credentials (
  college_id text primary key,
  username text not null,
  password text not null,
  updated_at timestamptz not null default now()
);

create unique index if not exists college_credentials_username_key
  on public.college_credentials (lower(username));

alter table public.college_credentials enable row level security;
revoke all on public.college_credentials from anon, authenticated;

-- Copy usernames and passwords out of the shared row (which is still readable at this point).
insert into public.college_credentials (college_id, username, password)
select c->>'id', c->>'username', c->>'password'
from public.fest_state f,
     jsonb_array_elements(f.data -> 'colleges') c
where f.id = 'main'
  and coalesce(c->>'id', '') <> ''
  and coalesce(c->>'username', '') <> ''
  and coalesce(c->>'password', '') <> ''
on conflict (college_id) do update
  set username = excluded.username,
      password = excluded.password,
      updated_at = now();

-- Leader sign-in without ever exposing the password list.
-- Returns nothing on a wrong username and on a wrong password, with the same shape, so the
-- caller cannot tell a valid username from an invalid one. The failure path sleeps briefly
-- to blunt scripted guessing.
create or replace function public.leader_login(p_username text, p_password text)
returns table (college_id text, college_code text, college_name text, college_username text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college_id text;
  v_username text;
  v_code text;
  v_name text;
begin
  select c.college_id, c.username
    into v_college_id, v_username
  from public.college_credentials c
  where lower(trim(c.username)) = lower(trim(coalesce(p_username, '')))
    and c.password = coalesce(p_password, '')
  limit 1;

  if v_college_id is null then
    perform pg_sleep(0.35);
    return;
  end if;

  select b->>'code', b->>'name'
    into v_code, v_name
  from public.fest_state f,
       jsonb_array_elements(f.data -> 'colleges') b
  where f.id = 'main'
    and b->>'id' = v_college_id
  limit 1;

  return query select v_college_id, v_code, v_name, v_username;
end;
$$;

revoke all on function public.leader_login(text, text) from public;
grant execute on function public.leader_login(text, text) to anon, authenticated;

-- ---------------------------------------------------------------- the shared row
alter table public.fest_state enable row level security;
alter table public.fest_state force row level security;

revoke all on public.fest_state from anon;
grant select, insert, update on public.fest_state to authenticated;
grant select on public.fest_state to service_role;

drop policy if exists "Allow public read fest_state" on public.fest_state;
drop policy if exists "Allow public insert fest_state" on public.fest_state;
drop policy if exists "Allow public update fest_state" on public.fest_state;
drop policy if exists "Signed-in read fest_state" on public.fest_state;
drop policy if exists "Admin insert fest_state" on public.fest_state;
drop policy if exists "Admin update fest_state" on public.fest_state;

create policy "Signed-in read fest_state"
  on public.fest_state for select
  to authenticated
  using (true);

create policy "Admin insert fest_state"
  on public.fest_state for insert
  to authenticated
  with check (public.is_app_admin());

create policy "Admin update fest_state"
  on public.fest_state for update
  to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

-- ---------------------------------------------------------------- scrub the passwords
-- Removes the password field from every college in the shared row. Run after the copy above.
-- Kept as a function so it can be re-run if a client ever writes them back.
create or replace function public.scrub_college_passwords()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_colleges jsonb;
  v_scrubbed jsonb;
begin
  select jsonb_agg((c - 'password'))
    into v_scrubbed
  from public.fest_state f,
       jsonb_array_elements(f.data -> 'colleges') c
  where f.id = 'main';

  select data -> 'colleges' into v_colleges from public.fest_state where id = 'main';

  if v_scrubbed is null or v_scrubbed = v_colleges then
    return 0;
  end if;

  update public.fest_state
     set data = jsonb_set(data, '{colleges}', v_scrubbed),
         updated_at = now()
   where id = 'main';

  return 1;
end;
$$;

revoke all on function public.scrub_college_passwords() from public, anon, authenticated;

-- Run the scrub once, now that the credentials are copied.
select public.scrub_college_passwords();

-- ---------------------------------------------------------------- college accounts
-- Maps a Supabase auth user to the college it belongs to. No policies: only the
-- security-definer functions below read it.
create table if not exists public.college_auth_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  college_id text not null unique references public.college_credentials (college_id) on delete cascade
);

alter table public.college_auth_users enable row level security;
revoke all on public.college_auth_users from anon, authenticated;

create or replace function public.current_college_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select college_id from public.college_auth_users where user_id = auth.uid();
$$;

revoke all on function public.current_college_id() from public, anon;
grant execute on function public.current_college_id() to authenticated;

-- A leader submits one registration. It can only ever add a row for its own college,
-- so leaders never get write access to the shared row itself.
create or replace function public.submit_registration(p_registration jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
  v_registration jsonb;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;
  if coalesce(p_registration ->> 'collegeId', '') <> v_college then
    raise exception 'registration does not belong to your college';
  end if;

  v_registration := p_registration || jsonb_build_object(
    'id', coalesce(nullif(p_registration ->> 'id', ''), 'reg-' || gen_random_uuid()::text)
  );

  update public.fest_state
     set data = jsonb_set(
           data,
           '{registrations}',
           coalesce(data -> 'registrations', '[]'::jsonb) || jsonb_build_array(v_registration)
         ),
         updated_at = now()
   where id = 'main';

  return v_registration;
end;
$$;

revoke all on function public.submit_registration(jsonb) from public, anon;
grant execute on function public.submit_registration(jsonb) to authenticated;

-- A leader changes their own password. No rotation, just the path that used to compare
-- against a password held in the browser.
--
-- A leader signs in twice: leader_login() checks public.college_credentials, then the app
-- exchanges the same password for a Supabase Auth session. Writing only one of them locks
-- the college out on its next sign-in, so this writes both, exactly as
-- admin_set_leader_password does.
create or replace function public.leader_change_password(p_current text, p_new text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_college text;
  v_user uuid;
begin
  v_college := public.current_college_id();
  if v_college is null then
    raise exception 'not a college account';
  end if;
  if coalesce(p_new, '') = '' then
    return false;
  end if;

  -- The credentials row decides whether the current password was right.
  update public.college_credentials
     set password = p_new, updated_at = now()
   where college_id = v_college
     and password = coalesce(p_current, '');

  if not found then
    return false;
  end if;

  -- Supabase Auth has to accept the same new password, or the next sign-in fails.
  select user_id into v_user
  from public.college_auth_users
  where college_id = v_college;

  if v_user is not null then
    update auth.users
       set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf')),
           updated_at = now()
     where id = v_user;
  end if;

  return true;
end;
$$;

revoke all on function public.leader_change_password(text, text) from public, anon;
grant execute on function public.leader_change_password(text, text) to authenticated;

-- The admin password vault reads and writes the credentials table through these two,
-- so the table itself stays unreadable to every role.
create or replace function public.admin_list_credentials()
returns table (college_id text, username text, password text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  return query select c.college_id, c.username, c.password from public.college_credentials c order by c.college_id;
end;
$$;

create or replace function public.admin_set_credential(p_college_id text, p_username text, p_password text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  -- An empty password means "username only": keep the stored password.
  insert into public.college_credentials (college_id, username, password)
  values (p_college_id, p_username, coalesce(p_password, ''))
  on conflict (college_id) do update
    set username = excluded.username,
        password = case when coalesce(p_password, '') = '' then public.college_credentials.password else excluded.password end,
        updated_at = now();
  return true;
end;
$$;

revoke all on function public.admin_list_credentials() from public, anon;
revoke all on function public.admin_set_credential(text, text, text) from public, anon;
grant execute on function public.admin_list_credentials() to authenticated;
grant execute on function public.admin_set_credential(text, text, text) to authenticated;

-- ---------------------------------------------------------------- public pages
-- What a visitor who is not signed in may read: the fest as the public sees it.
-- No colleges' credentials, no users, no participants' date of birth, phone or email.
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

-- ---------------------------------------------------------------- judge accounts
create table if not exists public.judge_credentials (
  judge_id text primary key,
  email text not null,
  password text not null,
  updated_at timestamptz not null default now()
);

create unique index if not exists judge_credentials_email_key
  on public.judge_credentials (lower(email));

alter table public.judge_credentials enable row level security;
revoke all on public.judge_credentials from anon, authenticated;

insert into public.judge_credentials (judge_id, email, password)
select j->>'id', j->>'email', j->>'password'
from public.fest_state f,
     jsonb_array_elements(f.data -> 'judges') j
where f.id = 'main'
  and coalesce(j->>'id', '') <> ''
  and coalesce(j->>'email', '') <> ''
  and coalesce(j->>'password', '') <> ''
on conflict (judge_id) do update
  set email = excluded.email,
      password = excluded.password,
      updated_at = now();

create table if not exists public.judge_auth_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  judge_id text not null unique references public.judge_credentials (judge_id) on delete cascade
);

alter table public.judge_auth_users enable row level security;
revoke all on public.judge_auth_users from anon, authenticated;

create or replace function public.current_judge_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select judge_id from public.judge_auth_users where user_id = auth.uid();
$$;

revoke all on function public.current_judge_id() from public, anon;
grant execute on function public.current_judge_id() to authenticated;

create or replace function public.judge_login(p_email text, p_password text)
returns table (judge_id text, judge_name text, judge_email text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_judge_id text;
  v_email text;
  v_name text;
begin
  select c.judge_id, c.email
    into v_judge_id, v_email
  from public.judge_credentials c
  where lower(trim(c.email)) = lower(trim(coalesce(p_email, '')))
    and c.password = coalesce(p_password, '')
  limit 1;

  if v_judge_id is null then
    perform pg_sleep(0.35);
    return;
  end if;

  select j->>'name'
    into v_name
  from public.fest_state f,
       jsonb_array_elements(f.data -> 'judges') j
  where f.id = 'main'
    and j->>'id' = v_judge_id
  limit 1;

  return query select v_judge_id, v_name, v_email;
end;
$$;

revoke all on function public.judge_login(text, text) from public;
grant execute on function public.judge_login(text, text) to anon, authenticated;

-- A judge submits one score, only for an event assigned to them.
create or replace function public.submit_score(p_score jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_judge text;
  v_event text;
  v_assigned jsonb;
  v_score jsonb;
begin
  v_judge := public.current_judge_id();
  if v_judge is null then
    raise exception 'not a judge account';
  end if;

  v_event := coalesce(p_score ->> 'eventId', '');
  if v_event = '' then
    raise exception 'score has no event';
  end if;

  select j -> 'assignedEventIds'
    into v_assigned
  from public.fest_state f,
       jsonb_array_elements(f.data -> 'judges') j
  where f.id = 'main'
    and j->>'id' = v_judge
  limit 1;

  if v_assigned is null or not (v_assigned ? v_event) then
    raise exception 'event is not assigned to you';
  end if;

  v_score := p_score || jsonb_build_object(
    'id', coalesce(nullif(p_score ->> 'id', ''), 'scr-' || gen_random_uuid()::text),
    'judgeId', v_judge
  );

  update public.fest_state
     set data = jsonb_set(
           data,
           '{scores}',
           coalesce(data -> 'scores', '[]'::jsonb) || jsonb_build_array(v_score)
         ),
         updated_at = now()
   where id = 'main';

  return v_score;
end;
$$;

revoke all on function public.submit_score(jsonb) from public, anon;
grant execute on function public.submit_score(jsonb) to authenticated;

create or replace function public.judge_change_password(p_current text, p_new text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_judge text;
begin
  v_judge := public.current_judge_id();
  if v_judge is null then
    raise exception 'not a judge account';
  end if;
  if coalesce(p_new, '') = '' then
    return false;
  end if;

  update public.judge_credentials
     set password = p_new, updated_at = now()
   where judge_id = v_judge
     and password = coalesce(p_current, '');

  return found;
end;
$$;

revoke all on function public.judge_change_password(text, text) from public, anon;
grant execute on function public.judge_change_password(text, text) to authenticated;

-- Judges' passwords leave the shared row as well.
create or replace function public.scrub_college_passwords()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_colleges jsonb;
  v_judges jsonb;
  v_colleges_now jsonb;
  v_judges_now jsonb;
begin
  select jsonb_agg(c - 'password') into v_colleges
  from public.fest_state f, jsonb_array_elements(f.data -> 'colleges') c
  where f.id = 'main';

  select jsonb_agg(j - 'password') into v_judges
  from public.fest_state f, jsonb_array_elements(f.data -> 'judges') j
  where f.id = 'main';

  select data -> 'colleges', data -> 'judges' into v_colleges_now, v_judges_now
  from public.fest_state where id = 'main';

  if v_colleges is null and v_judges is null then
    return 0;
  end if;
  if v_colleges = v_colleges_now and v_judges = v_judges_now then
    return 0;
  end if;

  update public.fest_state
     set data = jsonb_set(
                  jsonb_set(data, '{colleges}', coalesce(v_colleges, '[]'::jsonb)),
                  '{judges}', coalesce(v_judges, '[]'::jsonb)
                ),
         updated_at = now()
   where id = 'main';

  return 1;
end;
$$;

revoke all on function public.scrub_college_passwords() from public, anon, authenticated;

select public.scrub_college_passwords();

-- Judges' credentials, admin side.
create or replace function public.admin_set_judge_credential(p_judge_id text, p_email text, p_password text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  insert into public.judge_credentials (judge_id, email, password)
  values (p_judge_id, p_email, p_password)
  on conflict (judge_id) do update
    set email = excluded.email,
        password = excluded.password,
        updated_at = now();
  return true;
end;
$$;

revoke all on function public.admin_set_judge_credential(text, text, text) from public, anon;
grant execute on function public.admin_set_judge_credential(text, text, text) to authenticated;
