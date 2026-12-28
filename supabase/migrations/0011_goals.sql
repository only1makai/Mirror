-- Mirror — 0011_goals
-- What the user is getting ready for: an event with a date, or Stay Ready,
-- which has none.
--
-- What it does:
--   1. goals: one row per goal picked. The newest row is the current goal, so
--      switching is one insert and can't half-fail. ended_on means the user
--      put it away without picking another.
--   2. reference_products.ok_before_event: the kinds that are still fine to
--      start in the last weeks before a date.
--
-- Not a score: a goal names an event, never something to fix about a face or a
-- body, and nothing here measures progress towards looking a certain way. An
-- edit that adds a target weight, a rating or a "percent ready" is wrong. The
-- plan for a goal comes from its date only (src/lib/goal.ts). A name the user
-- types is shown back to them and never read for meaning.
--
-- Run after 0007, which adds the product rows marked below. No rows are
-- deleted and no user data changes. Code from before this migration keeps
-- working. Safe to re-run.

create table if not exists public.goals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in (
                'spring_break','summer','formal','date','interview','custom',
                'stay_ready')),
  -- The user's own word for the event. Only 'custom' has one.
  name        text check (char_length(btrim(name)) between 1 and 40),
  target_on   date,
  started_on  date not null,
  ended_on    date,
  created_at  timestamptz not null default now(),
  constraint goals_only_stay_ready_has_no_date
    check ((kind = 'stay_ready') = (target_on is null)),
  constraint goals_only_custom_has_a_name
    check ((kind = 'custom') = (name is not null)),
  constraint goals_date_not_before_start check (target_on >= started_on)
);
create index if not exists goals_user_created_idx
  on public.goals (user_id, created_at desc);

alter table public.goals enable row level security;
drop policy if exists goals_owner_all on public.goals;
create policy goals_owner_all on public.goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.reference_products
  add column if not exists ok_before_event boolean not null default false;
comment on column public.reference_products.ok_before_event is
  'True for kinds that are still fine to start in the last four weeks before '
  'an event. Everything else for skin gets a warning. Never blocks an add.';
update public.reference_products
set ok_before_event = true
where category in ('spf_daily', 'ceramide_moisturizer', 'light_moisturizer');
