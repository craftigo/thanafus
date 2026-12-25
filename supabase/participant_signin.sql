-- THANAFUS 7.0 — a student signs in with either number the desk printed
--
-- The ID card and the printed forms carry the code letter (HFZ113), while the roster
-- and the college's own records keep the chest number (25956). A student at the door
-- may type either one, and both must open the same person. The college code they type
-- still has to be their own college's, so one college's student cannot open another
-- college's card.
--
-- Run this once in the Supabase SQL editor. It adds one function and changes nothing
-- else. Until it is run the sign-in still works on the chest number alone, because the
-- page falls back to the numbers in its own copy of the fest.

begin;

create or replace function public.participant_signin(p_identifier text, p_college_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', p->>'id',
    'fullName', coalesce(p->>'fullName',''),
    'chestNumber', coalesce(p->>'chestNumber',''),
    'codeLetter', coalesce(p->>'codeLetter',''),
    'collegeId', p->>'collegeId'
  )
  from public.fest_state f
  cross join lateral jsonb_array_elements(coalesce(f.data->'participants','[]'::jsonb)) p
  where f.id = 'main'
    and coalesce(trim(p_identifier),'') <> ''
    and coalesce(trim(p_college_code),'') <> ''
    and (
      upper(trim(coalesce(p->>'chestNumber',''))) = upper(trim(p_identifier))
      or upper(trim(coalesce(p->>'codeLetter',''))) = upper(trim(p_identifier))
    )
    and exists (
      select 1
      from jsonb_array_elements(coalesce(f.data->'colleges','[]'::jsonb)) c
      where c->>'id' = p->>'collegeId'
        and upper(trim(coalesce(c->>'code',''))) = upper(trim(p_college_code))
    )
  -- A number that matches one student's chest number and another's code letter resolves
  -- to the chest number: that is the one the desk has always used. If two students share a
  -- letter (a team entry that carried the captain's letter), the lower chest number wins,
  -- so the answer is the same on every attempt instead of whichever row came first.
  order by case when upper(trim(coalesce(p->>'chestNumber',''))) = upper(trim(p_identifier)) then 0 else 1 end,
           nullif(regexp_replace(coalesce(p->>'chestNumber',''), '\D', '', 'g'), '')::numeric nulls last,
           p->>'id'
  limit 1;
$$;

revoke all on function public.participant_signin(text, text) from public;
grant execute on function public.participant_signin(text, text) to anon, authenticated;

commit;
