-- THANAFUS 7.0 — Fix 403 / 42501 ("permission denied for table fest_state") for signed-in Admin
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/iksgtgbxboyokssevdez/sql/new
--
-- Security preserved:
--   - anon still has NO access to public.fest_state
--   - authenticated can SELECT only when RLS policy public.is_app_admin() is true
--   - direct INSERT / UPDATE stays revoked (admin writes go through save_state / clear_state RPCs)

grant usage on schema public to authenticated;
grant select on public.fest_state to authenticated;

alter table public.fest_state enable row level security;

drop policy if exists "Signed-in read fest_state" on public.fest_state;
drop policy if exists "Admin read fest_state" on public.fest_state;

create policy "Admin read fest_state"
  on public.fest_state for select
  to authenticated
  using (public.is_app_admin());

-- Optional quick check: verify current admin row exists and row count in fest_state
select id, updated_at, jsonb_array_length(coalesce(data->'registrations', '[]'::jsonb)) as registrations_count
from public.fest_state
where id = 'main';
