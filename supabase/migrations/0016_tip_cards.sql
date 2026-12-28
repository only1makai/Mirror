-- Mirror — 0016_tip_cards
-- A checked card behind every tip on Today, and one suggestion after each scan.
--
-- What it does:
--   1. reference_tip_cards: one row per tip. Each says what it claims, how good
--      the evidence is, how long it takes, what can go wrong, where it comes
--      from and the day someone last read that page. A card missing any of
--      those is refused, so a tip can't be shown without them.
--   2. weekly_answers: what the user did with the one thing suggested after a
--      scan: took it on, or asked for another.
--
-- The verdict is about the advice, never about the person:
--   works    good studies in people, or clear advice from dermatologists
--   small    a small or weak study, or advice with little behind it
--   quick    a real effect that wears off within hours or a day
--   skip     no effect, or the risk is bigger than the gain
--   doctor   not something to do without one
--
-- Not a score: card_order and week_order are reading order. What gets
-- suggested comes from the user's own list, setting and dates
-- (src/lib/one-thing.ts), never from a photo. An edit that adds a rating, or
-- a card that names a flaw or a thinner face as the goal, is wrong.
--
-- Read every source again twice a year. The overdue ones:
--   select id, source_url, evidence_url from reference_tip_cards
--   where checked_on < current_date - 182 and is_offered;
-- Change checked_on only after reading the page.
--
-- Run after 0013, whose sign-in rule and row limit it uses. It doesn't depend
-- on 0014 or 0015 and they don't depend on it. Adds tables only; no existing data changes. Safe to re-run: seed rows
-- use `do nothing`, so running this again never undoes the owner's edits.

create table if not exists public.reference_tip_cards (
  id               text primary key,
  topic            text not null check (
    topic in ('skin', 'hair', 'eyes', 'habits', 'popular')
  ),
  card_order       int not null,
  verdict          text not null check (
    verdict in ('works', 'small', 'quick', 'skip', 'doctor')
  ),
  title            text not null check (btrim(title) <> ''),
  tip              text not null check (btrim(tip) <> ''),
  claim            text not null check (btrim(claim) <> ''),
  evidence         text not null check (btrim(evidence) <> ''),
  timing           text not null check (btrim(timing) <> ''),
  risk             text not null check (btrim(risk) <> ''),
  -- Whose advice it is, shown as the text of the source link.
  basis            text not null check (btrim(basis) <> ''),
  source_url       text not null check (source_url like 'https://%'),
  -- A second page, when the evidence isn't on the first one.
  evidence_url     text check (evidence_url like 'https://%'),
  checked_on       date not null,

  -- Takes a turn as the tip on Today.
  is_daily         boolean not null default false,
  -- When it can be the one thing this week. NULL means never.
  offer_when       text check (
    offer_when in ('event_week', 'missing', 'few_check_ins', 'treatment', 'always')
  ),
  week_order       int,
  -- The kind of product it asks the user to start, if any, and the kinds that
  -- already cover it. Kinds from later migrations may be listed early.
  product_category text references public.reference_products (category),
  covered_by       text[] not null default '{}',

  -- Turn a card off here instead of deleting it: past answers point at it.
  is_offered       boolean not null default true,

  constraint tip_card_offer_has_an_order
    check ((offer_when is null) = (week_order is null)),
  constraint tip_card_product_rules_name_a_product check (
    (offer_when in ('missing', 'treatment')) is not true
    or product_category is not null
  ),
  constraint tip_card_never_suggests_a_skip check (
    verdict not in ('skip', 'doctor') or (not is_daily and offer_when is null)
  )
);

comment on table public.reference_tip_cards is
  'One checked card per tip. verdict is about the evidence for the advice, '
  'never about the user. checked_on is the day someone last read the source.';

insert into public.reference_tip_cards
  (id, topic, card_order, verdict, title, tip, claim, evidence, timing, risk,
   basis, source_url, evidence_url, checked_on, is_daily, offer_when,
   week_order, product_category, covered_by)
values
-- Skin
('sunscreen', 'skin', 10, 'works', 'Wear sunscreen every morning',
 'Water-resistant, SPF 30 or higher, on any skin your clothes don’t cover. Outside, put it on again every two hours.',
 'Slows the skin aging that sun causes.',
 'In a four-year trial of 903 adults, daily users showed 24% less skin aging than people who used it when they felt like it.',
 'It prevents damage, so there’s no change to look for.',
 'If your skin is oily, pick one marked non-comedogenic, so it doesn’t clog pores.',
 'Research and dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men',
 'https://www.acponline.org/acp-newsroom/daily-sunscreen-use-slows-skin-aging-even-in-middle-age',
 '2026-12-28', true, 'missing', 10, 'spf_daily', array['spf_moisturizer']),
('cleanser', 'skin', 20, 'works', 'Wash with a mild cleanser and lukewarm water',
 'Use your fingertips and don’t scrub. Twice a day at most, plus after you sweat.',
 'Cleans your face without drying or irritating it.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Your face shouldn’t feel irritated after a wash.',
 'Scrubbing, washcloths and cleansers with alcohol can irritate skin.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101',
 null, '2026-12-28', true, 'missing', 30, 'gentle_cleanser',
 array['foaming_cleanser', 'salicylic_cleanser', 'benzoyl_peroxide_wash']),
('moisturize_damp', 'skin', 30, 'works', 'Moisturize while your skin is damp',
 'Put it on right after you wash, shower or shave.',
 'Traps water in your skin, so it dries out less.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'It works from the moment it’s on. Make it a daily step.',
 'Too much can clog pores on oily skin, so use a light gel. Skip fragrance if your skin is dry.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/pick-moisturizer',
 null, '2026-12-28', true, 'missing', 40, 'light_moisturizer',
 array['ceramide_moisturizer', 'spf_moisturizer']),
('wash_after_sweat', 'skin', 40, 'works', 'Wash your face after you sweat',
 'Do it as soon as you can, especially if you wore a hat or a helmet.',
 'Gets sweat off before it irritates your skin.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Each time you work out.',
 'Be gentle. This wash is on top of morning and night, so don’t scrub.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101',
 null, '2026-12-28', true, 'always', 100, null, '{}'),
('shave_soft', 'skin', 50, 'works', 'Soften the hair before you shave',
 'Wet your skin first, shave the way the hair grows, and change the blade after five to seven shaves.',
 'Makes shaving less irritating.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'You can feel it from the first shave.',
 'Don’t pull your skin tight. If you often get bumps, try a razor with one or two blades.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men',
 null, '2026-12-28', true, 'always', 120, null, '{}'),
('hands_off', 'skin', 60, 'works', 'Leave pimples alone',
 'Keep your hands off your face. If one hurts, hold ice on it instead.',
 'Lowers the chance of a scar, an infection or a worse pimple.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'If treatment hasn’t helped in 4 to 6 weeks, see a dermatologist.',
 'Popping can leave a permanent scar.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/diseases/acne/skin-care/popping',
 null, '2026-12-28', true, 'always', 90, null, '{}'),
('dark_marks', 'skin', 70, 'works', 'Fade a dark mark',
 'Wear a tinted sunscreen with iron oxide every day. Azelaic acid, vitamin C or a retinoid can help it fade.',
 'Fades a mark and keeps it from getting darker.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Usually 6 to 12 months for a mark a few shades darker than your skin. Deeper ones can take years.',
 'Some imported fading creams had hidden mercury or steroids. Never use bleach. Don’t use a retinoid if you’re pregnant.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/routine/fade-dark-spots',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
 '2026-12-28', false, null, null, null, '{}'),
('pores', 'skin', 80, 'works', 'Make pores look smaller',
 'Try salicylic acid, retinol at night, and sunscreen every day. Add one at a time, and start retinol twice a week.',
 'Clears pores so they show less. Nothing shrinks them for good.',
 'Clear advice from Cleveland Clinic. The page doesn’t name a study.',
 'The page gives no date for results.',
 'Retinol can irritate skin and makes it burn faster. Don’t use it if you’re pregnant. Squeezing pores can scar.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/how-to-shrink-pores',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
 '2026-12-28', false, null, null, null, '{}'),
('niacinamide', 'skin', 90, 'small', 'Try a niacinamide serum for shine',
 'Make it the only new thing you start.',
 'Less oil and shine.',
 'In one controlled trial, women who used a 2% moisturizer had less oil. Most serums are stronger than that.',
 '4 to 6 weeks in the trial.',
 'It can dry your skin. If it does, use it every other day.',
 'Research, one trial (DermNet)',
 'https://dermnetnz.org/topics/nicotinamide',
 null, '2026-12-28', false, 'treatment', 50, 'niacinamide_serum',
 array['retinoid_adapalene', 'hydrating_serum', 'retinol',
  'exfoliating_acid', 'salicylic_cleanser', 'benzoyl_peroxide',
  'benzoyl_peroxide_wash', 'vitamin_c_serum', 'prescription']),
('adapalene', 'skin', 100, 'works', 'Start adapalene gel for breakouts',
 'Every other night at first, then build up. Wear sunscreen every day.',
 'Treats acne.',
 'It’s sold in the US as an acne medicine, without a prescription. Its label gives no trial numbers.',
 'Up to 3 months. Acne can look worse in the first weeks, and the label says that’s normal.',
 'Ages 12 and up. Not while you’re pregnant, and ask a doctor if you’re breastfeeding. Keep it off cut, sunburned or eczema skin.',
 'Drug label and dermatologist advice (AAD)',
 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2c1cdc03-087d-43b0-b0b3-503a35398a53',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
 '2026-12-28', false, 'treatment', 50, 'retinoid_adapalene',
 array['niacinamide_serum', 'hydrating_serum', 'retinol',
  'exfoliating_acid', 'salicylic_cleanser', 'benzoyl_peroxide',
  'benzoyl_peroxide_wash', 'vitamin_c_serum', 'prescription']),
('hyaluronic', 'skin', 110, 'small', 'Try a hyaluronic acid serum for dryness',
 'Check your moisturizer’s label first. It may already have it.',
 'More water in your skin.',
 'One study of 40 women found better hydration. Nobody used a dummy serum to compare with, and the maker paid for it.',
 '2 to 6 weeks in the study.',
 'No one in the study reported real stinging. Stop if yours stings.',
 'Research, one small study the maker paid for',
 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8322246',
 null, '2026-12-28', false, 'treatment', 50, 'hydrating_serum',
 array['niacinamide_serum', 'retinoid_adapalene', 'retinol',
  'exfoliating_acid', 'salicylic_cleanser', 'benzoyl_peroxide',
  'benzoyl_peroxide_wash', 'vitamin_c_serum', 'prescription']),
-- Hair
('shampoo_scalp', 'hair', 10, 'works', 'Shampoo your scalp, not the length',
 'Work it in at the roots and skip the rest.',
 'Cleans off oil and buildup without drying out your hair.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Every wash.',
 'Washing too much can dry hair out. Go by how oily your scalp gets.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips',
 null, '2026-12-28', true, 'always', 110, null, '{}'),
('conditioner', 'hair', 20, 'works', 'Put conditioner where your hair needs it',
 'On the ends if your hair is fine or straight. On the full length if it’s dry or curly.',
 'Conditions the hair that needs it.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Every wash.',
 'Flakes can mean it’s the wrong conditioner for you.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips',
 null, '2026-12-28', true, 'always', 140, null, '{}'),
('towel', 'hair', 30, 'works', 'Wrap wet hair, don’t rub it',
 'Let a towel or a T-shirt soak up the water.',
 'Less damage to your hair.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Every wash.',
 'Wet hair is delicate, and rough rubbing can damage it.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips',
 null, '2026-12-28', true, 'always', 130, null, '{}'),
('low_heat', 'hair', 40, 'works', 'Turn the heat down on your dryer',
 'Use low or medium heat, and put a heat protection product on first.',
 'Less damage to your hair.',
 'Clear advice from dermatologists. The page doesn’t name a study.',
 'Every time you use heat.',
 'High heat can damage any type of hair.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips',
 null, '2026-12-28', true, 'always', 150, null, '{}'),
-- Under the eyes: titled by what the user sees, because the cause decides
('eyes_puffy', 'eyes', 10, 'quick', 'Puffy in the morning? Use a cold cloth',
 'Wet a clean washcloth with cool water, sit up, and hold it lightly under and around your eyes for a few minutes. An extra pillow and less salty food can help too.',
 'Less puffiness for a while.',
 'Mayo Clinic and Cleveland Clinic advice. Neither page names a study.',
 'It wears off. Morning puffiness usually fades within a day.',
 'Press lightly. Swelling that lasts more than a day or two needs an eye doctor.',
 'Doctor advice (Mayo Clinic)',
 'https://www.mayoclinic.org/diseases-conditions/bags-under-eyes/diagnosis-treatment/drc-20369931?p=1',
 'https://health.clevelandclinic.org/how-to-get-rid-of-bags-under-your-eyes',
 '2026-12-28', false, 'event_week', 5, null, '{}'),
('eyes_brown', 'eyes', 20, 'small', 'Brown, or runs in the family',
 'Wear sunscreen every day. Vitamin C is the thing to try if you want more.',
 'Keeps the color from getting darker, and may brighten it.',
 'Dermatologists’ opinions in a news article. It doesn’t name a study.',
 'No date given. Getting rid of dark circles completely is rare.',
 'Try not to rub your eyes. Rubbing can darken the skin.',
 'Dermatologists quoted by NBC',
 'https://www.nbcnews.com/select/shopping/best-treatment-undereye-circles-rcna343497',
 null, '2026-12-28', false, null, null, null, '{}'),
('eyes_blue', 'eyes', 30, 'small', 'Blue or purple',
 'Sleep comes first. An eye product with caffeine is the thing to try after that.',
 'May make circles look lighter.',
 '11 women used a caffeine and vitamin K pad for a month, and their circles looked lighter. For puffiness, 34 people did no better overall with a caffeine gel than with the same gel without it.',
 'A month in the first study.',
 'Keep it out of your eyes. In a test on rabbits, the gel made eyes red for a day.',
 'Research, two small studies',
 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11175953/',
 'https://www.japsonline.com/admin/php/uploads/20_pdf.pdf',
 '2026-12-28', false, null, null, null, '{}'),
('eyes_hollow', 'eyes', 40, 'quick', 'A hollow or a shadow',
 'Concealer covers it for the day.',
 'Hides the shadow. It doesn’t fill the hollow.',
 'Mayo Clinic says makeup can mask circles. The page doesn’t name a study.',
 'Until you take it off.',
 'Take it off gently. Rubbing can irritate the skin and darken it.',
 'Doctor advice (Mayo Clinic)',
 'https://www.mayoclinic.org/diseases-conditions/bags-under-eyes/diagnosis-treatment/drc-20369931?p=1',
 'https://www.nbcnews.com/select/shopping/best-treatment-undereye-circles-rcna343497',
 '2026-12-28', false, null, null, null, '{}'),
('eyes_swelling', 'eyes', 50, 'doctor', 'Swelling that stays',
 'If it lasts more than a day or two, see an eye doctor.',
 'Finds a cause that home care can’t fix.',
 'Cleveland Clinic advice. The page doesn’t name a study.',
 'Normal swelling usually fades within a day.',
 'Some causes can cost you your sight.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/how-to-get-rid-of-bags-under-your-eyes',
 null, '2026-12-28', false, null, null, null, '{}'),
-- Habits
('sleep', 'habits', 10, 'small', 'Sleep 7 to 9 hours',
 'That’s a good amount for most adults.',
 'Less redness, swelling and darkness around your eyes.',
 '10 people were photographed after a normal night and after 31 hours awake. 40 others rated the tired photos as having redder, more swollen eyes and darker circles. It didn’t test a slightly short night.',
 'One night without sleep was enough to show.',
 'If you often can’t sleep, ask a doctor.',
 'Doctor advice (Mayo Clinic) and one small study',
 'https://www.mayoclinic.org/diseases-conditions/bags-under-eyes/diagnosis-treatment/drc-20369931?p=1',
 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3738045',
 '2026-12-28', true, 'always', 80, null, '{}'),
('same_time', 'habits', 20, 'small', 'Do your steps at the same time every morning',
 'Pick a moment that suits you, like right after you brush your teeth.',
 'Makes a routine easier to keep.',
 'In a review of 20 studies with 2,601 people, morning habits and ones people picked themselves tended to be stronger. Most were about flossing and food, not skin, and 11 were at high risk of bias.',
 'About two months is typical. It ranged from 4 days to 335.',
 'Missing a day is fine. Do the next one.',
 'Research, one review',
 'https://pubmed.ncbi.nlm.nih.gov/39685110/',
 null, '2026-12-28', true, 'few_check_ins', 20, null, '{}'),
-- Popular online
('ice_water', 'popular', 10, 'quick', 'Ice water on your face',
 '10 to 20 seconds at a time, and a minute at most in total. A cold cloth is gentler.',
 'Less puffiness and redness for a while.',
 'Dermatologists’ opinions in a news article. They say there’s no strong evidence it changes anything for good.',
 'A few hours.',
 'Stop if it hurts, burns or goes numb. Skip it with rosacea, eczema, broken blood vessels or sensitive skin, or after a skin procedure.',
 'Dermatologists quoted by NBC',
 'https://www.nbcnews.com/select/shopping/ice-bath-facials-rcna257430',
 null, '2026-12-28', false, null, null, null, '{}'),
('gua_sha', 'popular', 20, 'quick', 'Gua sha',
 'Light pressure, with oil or a serum so it glides.',
 'Less puffiness for a short while. It can’t reshape your face.',
 'Dermatology Times found support for a short drop in puffiness, and none for lasting changes to wrinkles, fat or bone.',
 'It shows within minutes and doesn’t last.',
 'Pressing hard can bruise. Skip it with rosacea or broken blood vessels, if you bruise easily, or after recent filler or Botox.',
 'Dermatology Times',
 'https://www.dermatologytimes.com/view/social-media-mythbusters-at-home-facial-gua-sha',
 null, '2026-12-28', false, null, null, null, '{}'),
('hard_gum', 'popular', 30, 'skip', 'Hard gum for your jaw',
 'Skip it. It didn’t change jawlines when it was tested.',
 'Sold as a way to sharpen your jawline.',
 'In a study in Korea, people chewed ordinary gum three times a day. Their jawlines looked the same.',
 'No change after six months.',
 'Hard gum can overwork your jaw muscles and cause pain.',
 'Research, reported by Science News',
 'https://www.sciencenews.org/article/mastic-gum-benefits-jaw-antibacterial',
 null, '2026-12-28', false, null, null, null, '{}')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- What the user did with a week's suggestion
-- ----------------------------------------------------------------------------

create table if not exists public.weekly_answers (
  -- The scan it came after. Deleting those photos deletes this too.
  session_id  uuid not null references public.sessions (id) on delete cascade,
  card_id     text not null references public.reference_tip_cards (id),
  -- 'taken' is the week's one thing. 'passed' asked for another.
  answer      text not null check (answer in ('taken', 'passed')),
  created_at  timestamptz not null default now(),
  primary key (session_id, card_id)
);
create unique index if not exists weekly_answers_one_taken_per_scan
  on public.weekly_answers (session_id) where answer = 'taken';

alter table public.reference_tip_cards enable row level security;
alter table public.weekly_answers      enable row level security;

drop policy if exists reference_tip_cards_public_read on public.reference_tip_cards;
create policy reference_tip_cards_public_read on public.reference_tip_cards
  for select using (true);

drop policy if exists weekly_answers_owner_all on public.weekly_answers;
create policy weekly_answers_owner_all on public.weekly_answers
  for all
  using (exists (
    select 1 from public.sessions s
    where s.id = session_id and s.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.sessions s
    where s.id = session_id and s.user_id = auth.uid()
  ));

-- The same two guards every user table gets; see 0013_limits.sql.
drop policy if exists weekly_answers_code_only on public.weekly_answers;
create policy weekly_answers_code_only on public.weekly_answers
  as restrictive for all
  using ((select public.signed_in_by_code()))
  with check ((select public.signed_in_by_code()));

drop trigger if exists limit_rows on public.weekly_answers;
create trigger limit_rows before insert on public.weekly_answers
  for each row execute function public.limit_rows('5000');
