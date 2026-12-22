-- THANAFUS 7.0 — the two password writes that could leave a college locked out
--
-- Run this on the live database when the branch is merged. Safe to run more than once.
--
-- Why it exists:
--   1. leader_change_password (a college changing its own password) used to write only
--      public.college_credentials, never Supabase Auth, so the college could not sign in
--      again with its new password.
--   2. admin_set_leader_password could return true while the credentials row was not
--      updated, so the admin was told the password was set when it was not. It now raises
--      instead, and the admin panel shows that error.

-- ---------------------------------------------------------------- 1. leader self-service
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

-- ---------------------------------------------------------------- 2. admin set password
create or replace function public.admin_set_leader_password(p_college_id text, p_password text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.is_app_admin() then
    raise exception 'admin only';
  end if;
  if coalesce(p_password, '') = '' then
    return false;
  end if;

  select user_id into v_user from public.college_auth_users where college_id = p_college_id;
  if v_user is null then
    return false;
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = v_user;

  update public.college_credentials
     set password = p_password, updated_at = now()
   where college_id = p_college_id;

  -- Both halves must land, or the college is locked out while the admin is told it worked.
  if not found then
    raise exception 'no credentials row for college %', p_college_id;
  end if;

  return true;
end;
$$;

revoke all on function public.admin_set_leader_password(text, text) from public, anon;
grant execute on function public.admin_set_leader_password(text, text) to authenticated;
