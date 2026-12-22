-- THANAFUS 7.0 — password reset requests that actually reach the admin
--
-- A college that forgot its password asks from the login page. The ask is a row here,
-- so the Super Admin sees it in Admin → Password Vault from any device, not only in the
-- browser the request came from. The college never types a password: it only asks, and
-- the admin sets one with admin_set_leader_password (which writes Supabase Auth too).
--
-- Safe to run more than once.

-- ---------------------------------------------------------------- the old table
-- The project already had an unused password_reset_requests table from the first
-- backend (columns target_type / requested_password_hash / device_id, no rows, no
-- policies). It is kept under a new name rather than dropped, so nothing is lost.
do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'password_reset_requests'
      and column_name = 'target_type'
  ) then
    alter table public.password_reset_requests rename to password_reset_requests_legacy;
  end if;
end;
$$;

-- ---------------------------------------------------------------- the request
create table if not exists public.password_reset_requests (
  id text primary key default ('prr-' || gen_random_uuid()::text),
  college_id text not null,
  username text,
  display_name text,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  requested_at timestamptz not null default now(),
  resolved_at timestamptz,
  note text
);

-- Rate limit: a college has at most one open request, so repeated taps do not pile up.
create unique index if not exists password_reset_requests_one_pending
  on public.password_reset_requests (college_id)
  where status = 'pending';

create index if not exists password_reset_requests_status_idx
  on public.password_reset_requests (status, requested_at desc);

-- ---------------------------------------------------------------- who may touch it
-- Nobody reads or writes this table directly except an admin. A signed-out browser can
-- only call the function below, which names a college and nothing else.
alter table public.password_reset_requests enable row level security;
revoke all on public.password_reset_requests from anon, authenticated;
grant select, update on public.password_reset_requests to authenticated;

drop policy if exists "Admin reads reset requests" on public.password_reset_requests;
create policy "Admin reads reset requests"
  on public.password_reset_requests for select
  to authenticated
  using (public.is_app_admin());

drop policy if exists "Admin resolves reset requests" on public.password_reset_requests;
create policy "Admin resolves reset requests"
  on public.password_reset_requests for update
  to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

-- ---------------------------------------------------------------- the ask
-- Called from the signed-out login page. Takes the college the leader picked, looks the
-- username up itself (so a caller cannot invent one), and refuses unknown colleges.
create or replace function public.request_password_reset(p_college_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_name text;
  v_id text;
begin
  select c.username into v_username
  from public.college_credentials c
  where c.college_id = coalesce(p_college_id, '');

  if v_username is null then
    return jsonb_build_object('ok', false, 'error', 'unknown college');
  end if;

  select b ->> 'name' into v_name
  from public.fest_state f,
       jsonb_array_elements(coalesce(f.data -> 'colleges', '[]'::jsonb)) b
  where f.id = 'main'
    and b ->> 'id' = p_college_id
  limit 1;

  if exists (
    select 1 from public.password_reset_requests r
    where r.college_id = p_college_id
      and r.status = 'pending'
  ) then
    return jsonb_build_object('ok', true, 'already_pending', true);
  end if;

  insert into public.password_reset_requests (college_id, username, display_name)
  values (p_college_id, v_username, coalesce(v_name, v_username))
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'already_pending', false);
exception
  when unique_violation then
    return jsonb_build_object('ok', true, 'already_pending', true);
end;
$$;

revoke all on function public.request_password_reset(text) from public;
grant execute on function public.request_password_reset(text) to anon, authenticated;
