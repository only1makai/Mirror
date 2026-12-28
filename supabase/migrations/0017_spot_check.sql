-- Mirror — 0017_spot_check
-- Spot check: what to do tonight about one pimple, about how long it could
-- last, and how to avoid a mark. No photo and no model.
--
-- What it does:
--   1. reference_spot_advice: the advice, one row per tip, matched to what the
--      user says about the spot.
--   2. spot_checks: a spot the user asked to be reminded about, and how it
--      turned out.
--
-- The user says it is a pimple. Mirror never names a condition, so an edit
-- that does is wrong. So is one that adds a rating of the skin or a picture of
-- it healing.
--
-- Two promises the database keeps:
--   - a warning sign (fever, spreading, near the eye, won't heal) can only
--     ever send someone to a doctor. A home tip for one is refused.
--   - a row with no evidence, risk line, source or checked date is refused.
-- A third is kept in src/lib/spot.ts: a deep or painful spot always gets the
-- dermatologist first, and no answer at all if that row is missing.
--
-- The verdict words are about the advice, never the person: works, small
-- evidence, quick fix, or doctor first.
--
-- Read every source again twice a year, and change checked_on only after that:
--   select id, source_url, evidence_url from reference_spot_advice
--   where checked_on < current_date - 182;
--
-- Run after 0013, whose sign-in rule and row limit it uses. It doesn't depend
-- on 0014 to 0016. Adds tables only; no existing data changes. Safe to re-run:
-- seed rows use `do nothing`, so it never undoes the owner's edits.

-- ---------------------------------------------------------------------------
-- 1. The advice
-- ---------------------------------------------------------------------------

create table if not exists public.reference_spot_advice (
  id                text primary key,
  -- What the user said that brings this row up: kinds of spot, or warning
  -- signs, never both.
  shown_for         text[] not null check (cardinality(shown_for) > 0),
  part              text not null check (
    part in ('tonight', 'instead', 'mark', 'next')
  ),
  -- Reading order, not a ranking.
  part_order        int not null,
  verdict           text not null check (
    verdict in ('works', 'small', 'quick', 'doctor')
  ),
  title             text not null check (btrim(title) <> ''),
  body              text not null check (btrim(body) <> ''),
  -- A range, never a promise. NULL when there is none to give.
  how_long          text check (btrim(how_long) <> ''),
  evidence          text not null check (btrim(evidence) <> ''),
  risk              text not null check (btrim(risk) <> ''),
  -- Whose advice it is, shown as the text of the source link.
  basis             text not null check (btrim(basis) <> ''),
  source_url        text not null check (source_url like 'https://%'),
  -- A second page, when the first one doesn't say all of it.
  evidence_url      text check (evidence_url like 'https://%'),
  checked_on        date not null,

  -- When the 'instead' row takes this one's place: sensitive skin, or a
  -- product of one of these kinds already in use. Not a foreign key, so kinds
  -- from later migrations can be listed early.
  skip_if_sensitive boolean not null default false,
  not_with          text[] not null default '{}',

  constraint spot_advice_kinds_or_signs check (
    shown_for <@ array['red_bump', 'white_tip', 'deep']
    or shown_for <@ array['fever', 'spreading', 'near_eye', 'not_healing']
  ),
  constraint spot_advice_signs_need_a_doctor check (
    shown_for <@ array['red_bump', 'white_tip', 'deep']
    or (verdict = 'doctor' and part = 'tonight' and how_long is null)
  )
);

comment on table public.reference_spot_advice is
  'Advice for Spot check. verdict is about the evidence for the advice, never '
  'the user. A row for a warning sign must send them to a doctor.';

insert into public.reference_spot_advice
  (id, shown_for, part, part_order, verdict, title, body, how_long, evidence,
   risk, basis, source_url, evidence_url, checked_on, skip_if_sensitive,
   not_with)
values
-- Warning signs, most urgent first
('sign_fever', array['fever'], 'tonight', 10, 'doctor',
 'Get emergency care',
 'A fever with a swollen or painful spot can mean an infection that needs treatment now.',
 null,
 'Mayo Clinic advice on skin infections.',
 'A skin infection can spread quickly through the body. Don’t squeeze it or treat it at home.',
 'Doctor advice (Mayo Clinic)',
 'https://www.mayoclinic.org/diseases-conditions/cellulitis/symptoms-causes/syc-20370762',
 null, '2026-12-28', false, '{}'),
('sign_spreading', array['spreading'], 'tonight', 20, 'doctor',
 'See a doctor within 24 hours',
 'If the redness or swelling is changing fast, or you get a fever, go to emergency care instead.',
 null,
 'Mayo Clinic advice on skin infections.',
 'A skin infection can spread quickly through the body. Don’t squeeze it or treat it at home.',
 'Doctor advice (Mayo Clinic)',
 'https://www.mayoclinic.org/diseases-conditions/cellulitis/symptoms-causes/syc-20370762',
 null, '2026-12-28', false, '{}'),
('sign_near_eye', array['near_eye'], 'tonight', 30, 'doctor',
 'See a doctor right away',
 'A pimple near your eye needs a doctor, even a small one.',
 null,
 'Cleveland Clinic advice.',
 'An infection that reaches your eye can cost you your sight. Don’t squeeze it, and don’t put acne products near your eye.',
 'Doctor advice (Cleveland Clinic)',
 'https://my.clevelandclinic.org/health/diseases/22761-infected-pimple',
 null, '2026-12-28', false, '{}'),
('sign_not_healing', array['not_healing'], 'tonight', 40, 'doctor',
 'Have a dermatologist look at it',
 'Book a visit for any spot that grows, bleeds, doesn’t heal, or heals and comes back.',
 null,
 'Clear advice from dermatologists.',
 'A spot like this may not be a pimple, and Mirror can’t tell. Don’t wait to see if a home treatment works.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/diseases/skin-cancer/basal-cell-carcinoma-symptoms',
 null, '2026-12-28', false, '{}'),
-- Deep or painful: the dermatologist comes first
('deep_doctor', array['deep'], 'tonight', 10, 'doctor',
 'See a dermatologist',
 'They have stronger treatments than you can buy. For one very painful pimple, ask about a shot that brings it down.',
 null,
 'Clear advice from dermatologists.',
 'Don’t try to pop it. That raises the risk of an infection, a dark mark and a scar.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/diseases/acne/diy/treat-deep-painful-pimple',
 'https://www.aad.org/public/diseases/acne/skin-care/popping',
 '2026-12-28', false, '{}'),
('deep_warm_cloth', array['deep'], 'tonight', 20, 'works',
 'Until then, a warm cloth',
 'Soak a clean washcloth in hot water and hold it on the pimple for 10 to 15 minutes, three times a day. Use a fresh cloth each time.',
 'It can take a few weeks or longer, so Mirror won’t guess a date.',
 'Clear advice from dermatologists.',
 'Let the cloth cool until it’s comfortable, so you don’t burn your skin.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/diseases/acne/diy/treat-deep-painful-pimple',
 'https://my.clevelandclinic.org/health/diseases/22468-pimples',
 '2026-12-28', false, '{}'),
-- Red bump, no tip
('red_benzoyl', array['red_bump'], 'tonight', 10, 'works',
 'Dab on benzoyl peroxide, then hands off',
 'Put a thin layer on clean skin, once a day to start. 2.5% is the lowest usual strength.',
 'Usually 3 to 7 days. It can take up to several weeks.',
 'It’s sold in the US as an acne medicine, without a prescription, and Cleveland Clinic recommends it.',
 'It can dry or irritate your skin, and it bleaches towels, pillowcases and hair. Keep it off your eyes and lips. Don’t use it if your skin is very sensitive, or if benzoyl peroxide has bothered it before.',
 'Doctor advice (Cleveland Clinic) and drug label',
 'https://health.clevelandclinic.org/a-dermatologists-advice-on-how-to-get-rid-of-a-pimple/',
 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=454983d2-4b11-6268-e054-00144ff8d46c',
 '2026-12-28', true,
 array['retinoid_adapalene', 'retinol', 'exfoliating_acid',
  'salicylic_cleanser', 'benzoyl_peroxide_wash', 'prescription']),
('red_leave_it', array['red_bump'], 'instead', 10, 'works',
 'Leave it alone tonight',
 'Keep to your usual routine and your hands off it. It goes away on its own.',
 'Usually 3 to 7 days. It can take up to several weeks.',
 'Cleveland Clinic advice.',
 'Skip toothpaste, lemon juice and rubbing alcohol. They can irritate your skin.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/a-dermatologists-advice-on-how-to-get-rid-of-a-pimple/',
 'https://my.clevelandclinic.org/health/diseases/22905-acne-papules',
 '2026-12-28', false, '{}'),
-- White tip
('white_patch', array['white_tip'], 'tonight', 10, 'small',
 'Cover it with a plain pimple patch',
 'Stick it on clean, dry skin and leave it overnight. Don’t pop it first.',
 'Most pimples last 3 to 7 days. Mirror found no firm number for this kind alone.',
 'A few short trials. Patches helped most on spots that were already open or draining, and less on closed ones.',
 'Pick one with no added acids. Those can irritate, and nobody has shown they work better.',
 'Dermatology Times',
 'https://www.dermatologytimes.com/view/social-media-mythbusters-hydrocolloid-pimple-patches',
 'https://my.clevelandclinic.org/health/diseases/22468-pimples',
 '2026-12-28', false, '{}'),
-- After any of them
('after_mark', array['red_bump', 'white_tip', 'deep'], 'mark', 10, 'works',
 'If it leaves a mark',
 'Don’t pick, and wear sunscreen every day: SPF 30 or higher, ideally tinted with iron oxide. Azelaic acid, vitamin C or a retinoid can help a dark mark fade.',
 'A mark a few shades darker than your skin usually fades in 6 to 12 months. Deeper ones can take years.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Never use bleach. Some imported fading creams had hidden mercury or steroids. Don’t use a retinoid if you’re pregnant.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/routine/fade-dark-spots',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
 '2026-12-28', false, '{}'),
('after_next', array['red_bump', 'white_tip', 'deep'], 'next', 10, 'works',
 'Stopping the next one',
 'Keep up your usual routine. If you’ve treated your acne for 4 to 6 weeks and it hasn’t helped, see a dermatologist.',
 null,
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Touching, picking and popping can make acne worse.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/diseases/acne/skin-care/popping',
 null, '2026-12-28', false, '{}')
on conflict (id) do nothing;

alter table public.reference_spot_advice enable row level security;
drop policy if exists reference_spot_advice_public_read on public.reference_spot_advice;
create policy reference_spot_advice_public_read on public.reference_spot_advice
  for select using (true);

-- ---------------------------------------------------------------------------
-- 2. Spots the user asked to be reminded about
-- ---------------------------------------------------------------------------

-- Saved only when they tap for a reminder. Warning signs are never saved:
-- those go to a doctor now, not to a question next week.
create table if not exists public.spot_checks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  look        text not null check (look in ('red_bump', 'white_tip', 'deep')),
  seen_on     date not null,
  -- The day Today brings it up. Weeks apart on purpose: studying a spot every
  -- day makes people feel worse and invites picking.
  ask_on      date not null check (ask_on >= seen_on + 7),
  -- What the user said when asked. Not a scale.
  outcome     text check (outcome in ('gone', 'still_there', 'worse')),
  created_at  timestamptz not null default now()
);
create index if not exists spot_checks_user_seen_idx
  on public.spot_checks (user_id, seen_on desc);

alter table public.spot_checks enable row level security;
drop policy if exists spot_checks_owner_all on public.spot_checks;
create policy spot_checks_owner_all on public.spot_checks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- The same second barrier 0013 puts on every user table.
drop policy if exists spot_checks_code_only on public.spot_checks;
create policy spot_checks_code_only on public.spot_checks
  as restrictive for all
  using ((select public.signed_in_by_code()))
  with check ((select public.signed_in_by_code()));

drop trigger if exists limit_rows on public.spot_checks;
create trigger limit_rows before insert on public.spot_checks
  for each row execute function public.limit_rows('500');

-- ---------------------------------------------------------------------------
-- 3. Rights nobody uses, as in 0013
-- ---------------------------------------------------------------------------

revoke truncate, references, trigger
  on public.reference_spot_advice, public.spot_checks from anon, authenticated;
revoke insert, update, delete
  on public.reference_spot_advice, public.spot_checks from anon;
revoke insert, update, delete
  on public.reference_spot_advice from authenticated;

notify pgrst, 'reload schema';
