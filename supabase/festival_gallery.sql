-- Festival Gallery. Run in the same Supabase project as the festival.
-- First create a dedicated, confirmed media@thanafus.local account with Auth > Users.
-- The media code is its password. Do not reuse a demo code or another staff account.
-- Only the mapped UUID and existing app admins can publish. No fest_state changes.
begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('festival-gallery', 'festival-gallery', true, 8388608, array['image/jpeg'])
on conflict (id) do nothing;

create table if not exists public.gallery_team (
  singleton boolean primary key default true check (singleton),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  enabled boolean not null default true,
  changed_at timestamptz not null default now()
);
alter table public.gallery_team enable row level security;
revoke all on public.gallery_team from public, anon, authenticated;

-- A later rerun cannot grant another account access or undo a disabled account.
insert into public.gallery_team(user_id)
select id from auth.users
where email = 'media@thanafus.local' and email_confirmed_at is not null and deleted_at is null
on conflict do nothing;

create or replace function public.gallery_access()
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce((select case when enabled then 'enabled' else 'disabled' end
    from public.gallery_team where singleton), 'unconfigured');
$$;
revoke all on function public.gallery_access() from public;
grant execute on function public.gallery_access() to anon, authenticated;

create or replace function public.gallery_can_publish()
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.is_app_admin() or exists (
    select 1 from public.gallery_team t
    join auth.sessions s on s.user_id = t.user_id
    where t.enabled and t.user_id = auth.uid()
      and s.id::text = auth.jwt()->>'session_id' and s.created_at >= t.changed_at
  );
$$;
revoke all on function public.gallery_can_publish() from public, anon;
grant execute on function public.gallery_can_publish() to authenticated;

-- Same admin-only password update pattern as password_write_fixes.sql.
-- No media password is stored in the shared festival snapshot.
create or replace function public.admin_set_gallery_code(p_code text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  team_id uuid;
  value text := btrim(coalesce(p_code, ''));
begin
  if not public.is_app_admin() then raise exception 'Admin only'; end if;
  select user_id into team_id from public.gallery_team where singleton for update;
  if team_id is null then raise exception 'Gallery team account not configured'; end if;
  if value <> '' and (length(value) < 10 or octet_length(value) > 72) then
    raise exception 'Use at least 10 characters and at most 72 bytes';
  end if;
  update auth.users set encrypted_password = extensions.crypt(
    case when value = '' then gen_random_uuid()::text else value end, extensions.gen_salt('bf', 10)
  ), updated_at = now()
  where id = team_id and email = 'media@thanafus.local'
    and not exists (select 1 from public.app_admins a where a.user_id = team_id);
  if not found then raise exception 'Invalid media account'; end if;
  update public.gallery_team set enabled = (value <> ''), changed_at = now() where singleton;
  return true;
end;
$$;
revoke all on function public.admin_set_gallery_code(text) from public, anon;
grant execute on function public.admin_set_gallery_code(text) to authenticated;

drop policy if exists "Festival gallery read" on storage.objects;
create policy "Festival gallery read" on storage.objects for select to anon, authenticated
  using (bucket_id = 'festival-gallery');
drop policy if exists "Festival gallery publish" on storage.objects;
create policy "Festival gallery publish" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'festival-gallery'
    and name ~ '^(gateway-[123]|hifz-finale|dawa-finale)/(full|thumb)/[a-f0-9-]{36}\.jpg$'
    and (select public.gallery_can_publish())
  );
drop policy if exists "Festival gallery remove" on storage.objects;
create policy "Festival gallery remove" on storage.objects for delete to authenticated
  using (bucket_id = 'festival-gallery' and (select public.gallery_can_publish()));

notify pgrst, 'reload schema';
commit;
