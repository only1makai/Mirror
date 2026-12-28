-- Mirror — 0012_routine_effort
-- Everyone starts with a gentle routine, and a setting adds steps.
--
-- What it does:
--   1. routine_settings: the user's own choice of Simple, Standard or Extra,
--      and the one thing they'd like help with. No row means Simple.
--   2. reference_routine_steps: which setting a step first shows at, and what
--      a treatment helps with.
--   3. reference_products.is_habit: quick fixes that wear off the same day, so
--      they never get a date to be judged on.
--   4. The extra steps: a cold cloth, a gua sha tool, tidying brows, and how
--      to start adapalene slowly.
--
-- Not a score: the setting says how many steps the user wants, never how much
-- help their face needs. It adds steps, never stronger products: the acne gel
-- is the same one at every setting, and Extra adds nothing with an active
-- ingredient. An edit that makes a setting harsher, or picks one for the user
-- from a photo, is wrong.
--
-- Run after 0007 and 0011. No rows are deleted and no user data changes. Code
-- from before this migration keeps working. Safe to re-run, and so is 0007
-- after it.

create table if not exists public.routine_settings (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  effort      text not null default 'simple'
              check (effort in ('simple', 'standard', 'extra')),
  -- What the user asked for help with. Picked by them, never from a photo.
  helps_with  text check (helps_with in ('shine', 'breakouts', 'dryness')),
  updated_at  timestamptz not null default now()
);

alter table public.routine_settings enable row level security;
drop policy if exists routine_settings_owner_all on public.routine_settings;
create policy routine_settings_owner_all on public.routine_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Which setting shows a step
-- ---------------------------------------------------------------------------

alter table public.reference_routine_steps
  add column if not exists shown_at text not null default 'simple'
    check (shown_at in ('simple', 'standard', 'extra')),
  add column if not exists helps_with text
    check (helps_with in ('shine', 'breakouts', 'dryness'));
comment on column public.reference_routine_steps.shown_at is
  'The first setting that shows this step. How many steps, never how strong.';
comment on column public.reference_routine_steps.helps_with is
  'Set on treatments. The user picks one, so only one is ever suggested.';

update public.reference_routine_steps s
set shown_at = v.shown_at, helps_with = v.helps_with
from (values
  ('skin_dry_serum',               'standard', 'dryness'),
  ('skin_oily_niacinamide',        'standard', 'shine'),
  ('skin_combination_niacinamide', 'standard', 'shine'),
  ('skin_oily_adapalene',          'standard', 'breakouts'),
  ('skin_combination_adapalene',   'standard', 'breakouts'),
  ('skin_normal_adapalene',        'standard', 'breakouts'),
  ('hair_straight_salt',           'extra',    null),
  ('hair_straight_clay',           'extra',    null),
  ('hair_wavy_cream',              'extra',    null),
  ('hair_wavy_clay',               'extra',    null),
  ('hair_curly_cream',             'extra',    null),
  ('hair_coily_oil',               'extra',    null),
  ('hair_coily_cream',             'extra',    null)
) as v(id, shown_at, helps_with)
where s.id = v.id;

alter table public.reference_routine_steps
  drop constraint if exists treatments_say_what_they_help;
alter table public.reference_routine_steps
  add constraint treatments_say_what_they_help
  check ((shown_at = 'standard') = (helps_with is not null));

-- ---------------------------------------------------------------------------
-- Habits, and the new steps
-- ---------------------------------------------------------------------------

alter table public.reference_products
  add column if not exists is_habit boolean not null default false;
comment on column public.reference_products.is_habit is
  'A quick fix that wears off the same day, so there is nothing to wait for '
  'or judge. area stays NULL, which keeps it out of the list of products.';

insert into public.reference_products
  (category, name, evidence_tier, safety_warning, notes, price_tier,
   source_note, is_habit, ok_before_event)
values
(
  'cold_cloth', 'Cold cloth', null, null,
  'Eases morning puffiness for a while. Changes nothing for good.', null,
  'https://www.mayoclinic.org/diseases-conditions/bags-under-eyes/diagnosis-treatment/drc-20369931?p=1',
  true, true
),
(
  'gua_sha', 'Gua sha', null, null,
  'Moves fluid for a short while. No lasting change to fat, bone or jawline. '
  'Can bruise, so it is not something to start right before an event.', null,
  'https://www.dermatologytimes.com/view/social-media-mythbusters-at-home-facial-gua-sha',
  true, false
)
on conflict (category) do update set
  name = excluded.name,
  notes = excluded.notes,
  source_note = excluded.source_note,
  is_habit = excluded.is_habit,
  ok_before_event = excluded.ok_before_event;

insert into public.reference_routine_steps
  (id, area, step_order, title, body, product_category, schedule, is_optional,
   skip_if_sensitive, basis, source_url, shown_at, helps_with)
select v.*
from (values
('skin_all_adapalene_slow', 'skin', 46, 'New to adapalene? Start slowly',
 'Use it every other night at first, then build up. Wear sunscreen every day, because it makes skin burn more easily.',
 null, null, true, true, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
 'standard', 'breakouts'),
('skin_all_cold_cloth', 'skin', 50, 'Cold cloth, for puffy mornings',
 'Wet a clean washcloth with cool water, sit up, and hold it lightly under and around your eyes for a few minutes. It wears off.',
 'cold_cloth', 'am', true, false, 'Quick fix, Mayo Clinic advice',
 'https://www.mayoclinic.org/diseases-conditions/bags-under-eyes/diagnosis-treatment/drc-20369931?p=1',
 'extra', null),
('skin_all_gua_sha', 'skin', 52, 'Gua sha',
 'Eases puffiness for a short while and won’t change your jawline. Use light pressure over moisturizer or oil. Skip it if you bruise easily, had filler or Botox recently, or have rosacea, eczema or broken blood vessels.',
 'gua_sha', 'am', true, true, 'Quick fix, per Dermatology Times',
 'https://www.dermatologytimes.com/view/social-media-mythbusters-at-home-facial-gua-sha',
 'extra', null),
('skin_all_brows', 'skin', 54, 'Tidy your brows',
 'Every few weeks, brush them up and snip only what sticks out. There’s more on the Brows and lashes card above.',
 null, null, true, false, 'Style advice',
 'https://melmagazine.com/en-us/story/men-eyebrow-grooming',
 'extra', null)
) as v(id, area, step_order, title, body, product_category, schedule,
       is_optional, skip_if_sensitive, basis, source_url, shown_at, helps_with)
on conflict (id) do update set
  step_order = excluded.step_order,
  title = excluded.title,
  body = excluded.body,
  product_category = excluded.product_category,
  schedule = excluded.schedule,
  is_optional = excluded.is_optional,
  skip_if_sensitive = excluded.skip_if_sensitive,
  basis = excluded.basis,
  source_url = excluded.source_url,
  shown_at = excluded.shown_at,
  helps_with = excluded.helps_with;
