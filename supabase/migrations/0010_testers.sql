-- Mirror — 0010_testers
-- A list of testers, who skip the weekly limit on automatic photo readings.
--
-- Why: friends who test the app run out of readings after 4 in 7 days (0009).
-- The owner can now let one person past that without changing it for everyone.
--
-- To mark a friend: Supabase dashboard, Table Editor, testers, insert a row
-- with the email they sign in with. It works before or after they sign up.
-- To unmark them: delete that row. Both apply to their next reading.
--
-- Testers skip the 'person' limit only. Their readings still count, and still
-- stop at 2 per set of photos and at the total for everyone, because that
-- total is what bounds the bill.
--
-- No RLS policy and no grants, like reading_attempts: the app has no way to
-- read or change this list, so nobody can add themselves. Only the dashboard,
-- or SQL run by the owner, can. All the app can ask is is_tester(): whether the
-- person signed in is on it.
--
-- Needs 0009 first. It can be applied before or after 0004 to 0008.
-- Changes no existing table. Safe to re-run. Re-running 0009 later would put
-- its function back and drop the testers check, so run this again after it.

create table if not exists public.testers (
  email    text primary key check (email like '%_@_%'),
  note     text,
  added_at timestamptz not null default now()
);

alter table public.testers enable row level security;
revoke all on public.testers from anon, authenticated;

-- Whether the person signed in is a tester. It takes no input, so it can't be
-- used to look up anyone else. The email comes from the account and must be
-- confirmed. Spaces and capitals typed into the dashboard don't matter.
create or replace function public.is_tester()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join public.testers t on lower(btrim(t.email)) = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_tester() from public, anon;
grant execute on function public.is_tester() to authenticated;

-- Counts and records in one step. Returns 'ok' when the caller may make one
-- Claude call, otherwise which limit was reached:
--   'photos'    2 per set of photos: the first try and one more
--   'person'    4 per person in 7 days, unless they are in testers
--   'everyone'  100 across all accounts in 30 days, which bounds the bill even
--               if someone signs up over and over
--   'session'   not the caller's session
-- Same as 0009 apart from the testers check. To change a limit, replace this
-- function in a new migration.
create or replace function public.claim_reading_attempt(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not exists (
    select 1 from public.sessions s
    where s.id = p_session_id and s.user_id = v_user
  ) then
    return 'session';
  end if;

  -- One claim at a time. Without this, requests sent together would all count
  -- the same rows and all be let through.
  perform pg_advisory_xact_lock(hashtext('public.reading_attempts'));

  if (select count(*) from public.reading_attempts a
      where a.session_id = p_session_id) >= 2 then
    return 'photos';
  end if;
  if (select count(*) from public.reading_attempts a
      where a.user_id = v_user
        and a.created_at > now() - interval '7 days') >= 4
     and not public.is_tester() then
    return 'person';
  end if;
  if (select count(*) from public.reading_attempts a
      where a.created_at > now() - interval '30 days') >= 100 then
    return 'everyone';
  end if;

  insert into public.reading_attempts (user_id, session_id)
  values (v_user, p_session_id);
  return 'ok';
end;
$$;

revoke all on function public.claim_reading_attempt(uuid) from public, anon;
grant execute on function public.claim_reading_attempt(uuid) to authenticated;

-- The API caches the list of functions; without this the app may not see the
-- new one straight away.
notify pgrst, 'reload schema';
