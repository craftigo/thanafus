-- A locked account says so. The lock is only reachable after five failures on an
-- account that exists, so this reveals no more than the lock itself.
drop function if exists public.leader_login(text, text);
create function public.leader_login(p_username text, p_password text)
returns table (college_id text, college_code text, college_name text, college_username text, locked boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := 'leader:' || lower(trim(coalesce(p_username, '')));
  v_college_id text;
  v_username text;
  v_code text;
  v_name text;
begin
  if public.login_blocked(v_key) then
    perform pg_sleep(0.35);
    return query select null::text, null::text, null::text, null::text, true;
    return;
  end if;

  select c.college_id, c.username
    into v_college_id, v_username
  from public.college_credentials c
  where lower(trim(c.username)) = lower(trim(coalesce(p_username, '')))
    and c.password = coalesce(p_password, '')
  limit 1;

  if v_college_id is null then
    perform public.record_login_failure(v_key);
    perform pg_sleep(0.35);
    return;
  end if;

  perform public.clear_login_failures(v_key);

  select b->>'code', b->>'name'
    into v_code, v_name
  from public.fest_state f,
       jsonb_array_elements(f.data -> 'colleges') b
  where f.id = 'main'
    and b->>'id' = v_college_id
  limit 1;

  return query select v_college_id, v_code, v_name, v_username, false;
end;
$$;

revoke all on function public.leader_login(text, text) from public;
grant execute on function public.leader_login(text, text) to anon, authenticated;

drop function if exists public.judge_login(text, text);
create function public.judge_login(p_email text, p_password text)
returns table (judge_id text, judge_name text, judge_email text, locked boolean)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text := 'judge:' || lower(trim(coalesce(p_email, '')));
  v_judge_id text;
  v_email text;
  v_name text;
begin
  if public.login_blocked(v_key) then
    perform pg_sleep(0.35);
    return query select null::text, null::text, null::text, true;
    return;
  end if;

  select c.judge_id, c.email
    into v_judge_id, v_email
  from public.judge_credentials c
  where lower(trim(c.email)) = lower(trim(coalesce(p_email, '')))
    and c.password = coalesce(p_password, '')
  limit 1;

  if v_judge_id is null then
    perform public.record_login_failure(v_key);
    perform pg_sleep(0.35);
    return;
  end if;

  perform public.clear_login_failures(v_key);

  select j->>'name'
    into v_name
  from public.fest_state f,
       jsonb_array_elements(f.data -> 'judges') j
  where f.id = 'main'
    and j->>'id' = v_judge_id
  limit 1;

  return query select v_judge_id, v_name, v_email, false;
end;
$$;

revoke all on function public.judge_login(text, text) from public;
grant execute on function public.judge_login(text, text) to anon, authenticated;
