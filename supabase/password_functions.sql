-- THANAFUS 7.0 — password changes that also change what Supabase Auth accepts
--
-- A leader signs in twice: leader_login() checks the credentials table, then the app
-- exchanges the same password for a Supabase Auth session. Setting only one of them
-- locks the account out, so every password change goes through these functions, which
-- write both. Security definer, admin only.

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

create or replace function public.admin_set_judge_password(p_judge_id text, p_password text)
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

  select user_id into v_user from public.judge_auth_users where judge_id = p_judge_id;
  if v_user is null then
    return false;
  end if;

  update auth.users
     set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
         updated_at = now()
   where id = v_user;

  update public.judge_credentials
     set password = p_password, updated_at = now()
   where judge_id = p_judge_id;

  return true;
end;
$$;

revoke all on function public.admin_set_judge_password(text, text) from public, anon;
grant execute on function public.admin_set_judge_password(text, text) to authenticated;
