-- Mirror — 0009_reading_attempts
-- Counts automatic photo readings, so the app can stop paying for more.
--
-- Why: every automatic reading is a paid Claude call on the owner's account,
-- anyone can sign up, and nothing limited how often one person could ask.
--
-- One row per paid attempt, holding who, which photos and when. Nothing about
-- the photos or what Claude said about them is stored here.
--
-- Three things differ from the other user tables, on purpose:
--   * No RLS policy. The browser holds a key that can write to any table its
--     owner may write to, so an owner policy would let people delete their own
--     count. claim_reading_attempt() is the only way in.
--   * session_id is not a foreign key, and does not cascade. Deleting photos
--     must not hand back the money already spent reading them.
--   * user_id is kept here, not derived from the session, for the same reason.
--     If an account is ever deleted it becomes NULL and the row still counts
--     towards the total.
--
-- Depends only on 0001. It can be applied before or after 0004 to 0008.
-- Changes no existing table. Safe to re-run.

create table if not exists public.reading_attempts (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete set null,
  session_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists reading_attempts_created_idx
  on public.reading_attempts (created_at);

alter table public.reading_attempts enable row level security;
revoke all on public.reading_attempts from anon, authenticated;

-- Counts and records in one step. Returns 'ok' when the caller may make one
-- Claude call, otherwise which limit was reached:
--   'photos'    2 per set of photos: the first try and one more
--   'person'    4 per person in 7 days
--   'everyone'  100 across all accounts in 30 days, which bounds the bill even
--               if someone signs up over and over
--   'session'   not the caller's session
-- To change a limit, replace this function in a new migration.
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
        and a.created_at > now() - interval '7 days') >= 4 then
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
