-- Mirror — 0007_routines
-- A care routine for every skin and hair type, and the date each product can
-- be judged.
--
-- What it does:
--   1. reference_routine_steps: the routines, as plain rows anyone can read
--      and edit. Fixed rules, no model involved. Every row must name whose
--      advice it is (basis) and link to it (source_url), so opinion is never
--      passed off as research.
--   2. reference_products: adds the missing cleansers and the missing wavy,
--      curly and coily products, plus how long each kind needs before it can
--      be judged.
--   3. stack_items: an optional link to a product kind, and a 'wash' schedule,
--      because shampoo is not a daily tick for most people.
--   4. Corrects reference text that disagreed with its sources. The main one:
--      straight hair was told not to wash daily, but the American Academy of
--      Dermatology (AAD) says oily, straight hair may need exactly that.
--
-- Not a score: step_order is the order you do things in, and
-- judge_after_weeks is a waiting time. Neither rates a product or a person.
--
-- Left out on purpose: anything a doctor should decide. Adapalene stays
-- because it is sold without a prescription for acne, and it carries its
-- label's warnings.
--
-- No rows are deleted and no user data changes. Code from before this
-- migration keeps working. 0006 is reserved for the hair and barber cards;
-- this file does not depend on it.
-- Safe to re-run. Re-running 0002 puts the old text back, so run this again
-- after it.

-- ---------------------------------------------------------------------------
-- 1. Products: area, examples, and when to judge
-- ---------------------------------------------------------------------------

alter table public.reference_products
  add column if not exists area text check (area in ('skin', 'hair')),
  add column if not exists examples text,
  add column if not exists judge_after_weeks int check (judge_after_weeks > 0),
  add column if not exists judge_by text,
  add column if not exists judge_basis text,
  add column if not exists never_wait boolean not null default false;

comment on column public.reference_products.area is
  'Set only on kinds a user can add to a routine. NULL keeps a row (lash '
  'serums, myths, whitening) out of that list.';
comment on column public.reference_products.judge_after_weeks is
  'Weeks of use before the user can tell anything. A waiting time, not a rating.';
comment on column public.reference_products.never_wait is
  'True only for sunscreen: protecting skin matters more than a clean comparison.';

-- Styling products have no trials behind them, so none of the three tiers is
-- true of them. NULL says that; sea salt spray and clay were 'established'.
alter table public.reference_products alter column evidence_tier drop not null;
comment on column public.reference_products.evidence_tier is
  'NULL = common practice with no trials behind it.';

insert into public.reference_products
  (category, name, examples, area, applies_to_skin_types, applies_to_hair_types,
   evidence_tier, safety_warning, notes, price_tier, source_note,
   judge_after_weeks, judge_by, judge_basis, never_wait)
values
-- Skin
(
  'gentle_cleanser', 'Gentle cleanser',
  'CeraVe Hydrating Facial Cleanser, Vanicream Gentle Facial Cleanser',
  'skin', array['dry','normal'], null, 'established', null,
  'Mild, alcohol-free and not a scrub.', 'budget',
  'https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101',
  6, 'whether your face feels clean without feeling tight.',
  'Mirror’s rule of thumb', false
),
(
  'foaming_cleanser', 'Gentle foaming cleanser',
  'CeraVe Foaming Facial Cleanser, La Roche-Posay Toleriane Purifying Foaming Cleanser',
  'skin', array['oily','combination'], null, 'established', null,
  'Foaming but still mild. Harsh washing can irritate skin and trigger more oil.',
  'budget',
  'https://www.aad.org/public/everyday-care/skin-care-basics/dry/oily-skin',
  6, 'whether you’re less oily by midday without feeling tight.',
  'Mirror’s rule of thumb', false
),
(
  'ceramide_moisturizer', 'Moisturizing cream',
  'CeraVe Moisturizing Cream',
  'skin', array['dry'], null, 'established', null,
  'Creams and ointments hold more moisture than lotions. Ceramides and '
  'hyaluronic acid are the ingredients the AAD says to look for.',
  'budget',
  'https://www.aad.org/public/everyday-care/skin-care-basics/dry/pick-moisturizer',
  6, 'less flaking and tightness.',
  'Mirror’s rule of thumb', false
),
(
  'light_moisturizer', 'Light moisturizer',
  'CeraVe Oil Control Moisturizing Gel-Cream, Neutrogena Hydro Boost Gel-Cream (fragrance-free)',
  'skin', array['oily','combination','normal'], null, 'established', null,
  'A gel or light lotion, oil-free or non-comedogenic if you break out.',
  'budget',
  'https://www.aad.org/public/everyday-care/skin-care-basics/dry/pick-moisturizer',
  6, 'whether your skin feels comfortable without looking greasy.',
  'Mirror’s rule of thumb', false
),
(
  'spf_daily', 'Sunscreen, SPF 30 or higher',
  'any broad-spectrum, water-resistant sunscreen you’ll wear every day',
  'skin', array['dry','oily','combination','normal'], null, 'established', null,
  'In a trial of 903 adults, daily users showed 24% less skin aging over four '
  'years than people who used it when they felt like it.',
  'budget',
  'https://www.acponline.org/acp-newsroom/daily-sunscreen-use-slows-skin-aging-even-in-middle-age',
  6, 'comfort only: no stinging, no breakouts. It prevents damage, so there’s no change to look for.',
  'Mirror’s rule of thumb', true
),
(
  'hydrating_serum', 'Hyaluronic acid serum',
  'The Ordinary Hyaluronic Acid 2% + B5',
  'skin', array['dry'], null, 'promising', null,
  'One six-week study of 40 women found better hydration, but it had no '
  'comparison group and the maker paid for it.',
  'budget', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8322246',
  6, 'less tightness than with your moisturizer alone.',
  'the length of the study', false
),
(
  'niacinamide_serum', 'Niacinamide serum',
  'The Ordinary Niacinamide 10% + Zinc 1%',
  'skin', array['oily','combination'], null, 'promising', null,
  'Two small trials of a 2% moisturizer measured less oil after 4 to 6 weeks. '
  'Most serums sold are stronger than what was tested.',
  'budget', 'https://dermnetnz.org/topics/nicotinamide',
  6, 'less shine by midday.',
  'the length of the trials', false
),
(
  'retinoid_adapalene', 'Adapalene 0.1% gel',
  'Differin Gel',
  'skin', array['oily','combination','normal'], null, 'established',
  'For acne, ages 12 and up. Don’t use it on cut, sunburned or eczema skin. '
  'Ask a doctor first if you’re pregnant, planning to be, or breastfeeding. '
  'Wear sunscreen while you use it, and stop if the irritation gets severe.',
  'Approved without a prescription for acne only, not for texture or tone.',
  'budget',
  'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2c1cdc03-087d-43b0-b0b3-503a35398a53',
  12, 'fewer breakouts. If nothing has changed by now, ask a doctor.',
  'the product label', false
),
-- Hair
(
  'everyday_shampoo', 'Shampoo',
  'any shampoo labeled for your hair type',
  'hair', null, array['straight','wavy'], 'established', null,
  'Goes on the scalp, not the full length.', 'budget',
  'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips',
  4, 'how your scalp and hair feel the day after washing.',
  'Mirror’s rule of thumb', false
),
(
  'moisturizing_shampoo', 'Moisturizing shampoo for curls',
  'SheaMoisture Coconut & Hibiscus Curl & Shine Shampoo',
  'hair', null, array['curly','coily'], 'established', null,
  'A moisturizing shampoo made for curly hair.', 'budget',
  'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care',
  4, 'less dryness between washes.',
  'Mirror’s rule of thumb', false
),
(
  'light_conditioner', 'Light conditioner',
  'any conditioner labeled for fine, straight or wavy hair',
  'hair', null, array['straight','wavy'], 'established', null,
  'On the ends for fine or straight hair, so it doesn’t go flat.', 'budget',
  'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips',
  4, 'easier combing without going flat.',
  'Mirror’s rule of thumb', false
),
(
  'rich_conditioner', 'Thick conditioner',
  'SheaMoisture Coconut & Hibiscus Curl & Shine Conditioner',
  'hair', null, array['curly','coily'], 'established', null,
  'Look for argan oil, glycerin, or cetyl or stearyl alcohol.', 'budget',
  'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care',
  4, 'easier detangling and less breakage.',
  'Mirror’s rule of thumb', false
),
(
  'leave_in_conditioner', 'Leave-in conditioner',
  'Carol’s Daughter Goddess Strength Leave-In Milk, Mizani 25 Miracle Milk',
  'hair', null, array['curly','coily'], 'established', null,
  'Keeps moisture in after washing, and helps with detangling.', 'mid',
  'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care',
  4, 'less dryness and frizz a few days after washing.',
  'Mirror’s rule of thumb', false
),
(
  'hair_oil', 'Hair oil',
  'argan oil',
  'hair', null, array['coily'], 'established', null,
  'The AAD suggests an oil or a leave-in after conditioning.', 'budget',
  'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care',
  4, 'whether your hair stays soft longer between washes.',
  'Mirror’s rule of thumb', false
),
(
  'light_styling_cream', 'Light styling cream',
  'Verb Curl Cream, or any light, non-sticky wave cream',
  'hair', null, array['wavy'], null, null,
  'Light products, because heavy ones weigh waves down.', 'mid',
  'https://whowhatwear.com/wavy-hair-routine',
  4, 'more shape without crunch or grease.',
  'Mirror’s rule of thumb', false
),
(
  'curl_cream', 'Curl cream',
  'Derma E 2-in-1 Defining Curl Cream + Leave-In, Mizani True Textures Coil Stretch Cream',
  'hair', null, array['curly','coily'], null, null,
  'Goes on wet hair, away from the roots.', 'mid',
  'https://www.aol.com/lifestyle/style-curly-hair-according-professional-154339822.html',
  4, 'more definition and less frizz once dry.',
  'Mirror’s rule of thumb', false
),
(
  'sea_salt_spray', 'Sea salt spray',
  'any sea salt spray',
  'hair', null, array['straight'], null, null,
  'Adds texture and volume, but salt can dry hair out. No published studies.',
  'budget', 'https://www.healthline.com/health/sea-salt-spray-for-hair',
  4, 'texture that lasts the day without drying your hair out.',
  'Mirror’s rule of thumb', false
),
(
  'matte_clay', 'Matte clay',
  'any clay labeled low shine or matte',
  'hair', null, array['straight','wavy'], null, null,
  'Low shine, and you can restyle it through the day.', 'budget',
  'https://www.artofmanliness.com/style/hair/hair-products-for-men/',
  4, 'hold that lasts without looking greasy.',
  'Mirror’s rule of thumb', false
)
on conflict (category) do update set
  name = excluded.name,
  examples = excluded.examples,
  area = excluded.area,
  applies_to_skin_types = excluded.applies_to_skin_types,
  applies_to_hair_types = excluded.applies_to_hair_types,
  evidence_tier = excluded.evidence_tier,
  safety_warning = excluded.safety_warning,
  notes = excluded.notes,
  price_tier = excluded.price_tier,
  source_note = excluded.source_note,
  judge_after_weeks = excluded.judge_after_weeks,
  judge_by = excluded.judge_by,
  judge_basis = excluded.judge_basis,
  never_wait = excluded.never_wait;

-- A kind the user can add must come with a date and something to look for.
alter table public.reference_products
  drop constraint if exists addable_products_have_a_date;
alter table public.reference_products
  add constraint addable_products_have_a_date check (
    area is null
    or (judge_after_weeks is not null and judge_by is not null
        and judge_basis is not null and examples is not null)
  );

-- ---------------------------------------------------------------------------
-- 2. Corrected care text
-- ---------------------------------------------------------------------------

update public.reference_hair_types h
set care_notes = v.care_notes, product_category_ids = v.categories
from (values
  (
    'straight',
    'Wash when it gets oily, as often as daily. If it feels dry, wash less. '
    'Conditioner after every wash, on the ends only.',
    array['everyday_shampoo','light_conditioner','sea_salt_spray','matte_clay']
  ),
  (
    'wavy',
    'Go by how oily or dry it feels, not by a schedule. Conditioner after '
    'every wash. Keep styling products light so they don’t weigh waves down.',
    array['everyday_shampoo','light_conditioner','light_styling_cream','matte_clay']
  ),
  (
    'curly',
    'Wash when it needs it, at least every 2 to 3 weeks. Conditioner on the '
    'full length every time, then a leave-in. Detangle wet, never dry.',
    array['moisturizing_shampoo','rich_conditioner','leave_in_conditioner','curl_cream']
  ),
  (
    'coily',
    'Every week or two suits many people, and at least every 2 to 3 weeks. '
    'Conditioner on the full length every time, then a leave-in or an oil. '
    'Detangle wet, in sections.',
    array['moisturizing_shampoo','rich_conditioner','leave_in_conditioner','hair_oil','curl_cream']
  )
) as v(id, care_notes, categories)
where h.id = v.id;

update public.reference_skin_types s
set product_category_ids = v.categories
from (values
  ('dry', array['gentle_cleanser','ceramide_moisturizer','spf_daily','hydrating_serum']),
  ('oily', array['foaming_cleanser','light_moisturizer','spf_daily','niacinamide_serum','retinoid_adapalene']),
  ('combination', array['foaming_cleanser','light_moisturizer','spf_daily','niacinamide_serum','retinoid_adapalene']),
  ('normal', array['gentle_cleanser','light_moisturizer','spf_daily','retinoid_adapalene'])
) as v(id, categories)
where s.id = v.id;

-- ---------------------------------------------------------------------------
-- 3. Routine steps
-- ---------------------------------------------------------------------------

create table if not exists public.reference_routine_steps (
  id                text primary key,
  area              text not null check (area in ('skin', 'hair')),
  -- At most one of these is set. Neither means the step is for everyone.
  skin_type_id      text references public.reference_skin_types (id),
  hair_type_id      text references public.reference_hair_types (id),
  step_order        int not null,
  title             text not null,
  body              text not null,
  -- NULL product = general advice, with nothing to add or tick off.
  product_category  text references public.reference_products (category),
  schedule          text check (schedule in ('am', 'pm', 'both', 'wash')),
  is_optional       boolean not null default false,
  skip_if_sensitive boolean not null default false,
  basis             text not null,
  source_url        text not null,
  constraint routine_step_type_matches_area check (
    (area = 'skin' and hair_type_id is null)
    or (area = 'hair' and skin_type_id is null)
  ),
  constraint routine_step_product_has_schedule check (
    (product_category is null) = (schedule is null)
  )
);

comment on table public.reference_routine_steps is
  'Care routines by skin and hair type. step_order is the order of use, never '
  'a ranking. basis says whose advice it is and is shown to the user.';

insert into public.reference_routine_steps
  (id, area, skin_type_id, hair_type_id, step_order, title, body,
   product_category, schedule, is_optional, skip_if_sensitive, basis, source_url)
values
-- Skin: dry
('skin_dry_cleanse', 'skin', 'dry', null, 10, 'Gentle cleanser',
 'Lukewarm water, fingertips, no scrubbing. Twice a day at most, plus after a sweaty workout.',
 'gentle_cleanser', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101'),
('skin_dry_moisturize', 'skin', 'dry', null, 20, 'Moisturizing cream',
 'A cream or ointment, not a lotion. Put it on right after you wash.',
 'ceramide_moisturizer', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/pick-moisturizer'),
('skin_dry_serum', 'skin', 'dry', null, 40, 'Hyaluronic acid serum',
 'Only if the cream isn’t enough. Your cream may already have it, so check the label first.',
 'hydrating_serum', 'pm', true, false, 'Research, one small study the maker paid for',
 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8322246'),
-- Skin: oily
('skin_oily_cleanse', 'skin', 'oily', null, 10, 'Gentle foaming cleanser',
 'Twice a day at most, plus after a sweaty workout. Washing harder can make skin oilier.',
 'foaming_cleanser', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/oily-skin'),
('skin_oily_moisturize', 'skin', 'oily', null, 20, 'Light moisturizer',
 'Oily skin still needs it. Pick an oil-free gel, and use less if it feels greasy.',
 'light_moisturizer', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/oily-skin'),
('skin_oily_niacinamide', 'skin', 'oily', null, 40, 'Niacinamide serum',
 'May cut shine a little. Use it less often if it dries you out.',
 'niacinamide_serum', 'pm', true, true, 'Research, small trials',
 'https://dermnetnz.org/topics/nicotinamide'),
('skin_oily_adapalene', 'skin', 'oily', null, 45, 'Adapalene, if you get acne',
 'A thin layer once a day over the whole area that breaks out, not just the spots.',
 'retinoid_adapalene', 'pm', true, true, 'Product label',
 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2c1cdc03-087d-43b0-b0b3-503a35398a53'),
-- Skin: combination
('skin_combination_cleanse', 'skin', 'combination', null, 10, 'Gentle foaming cleanser',
 'Twice a day at most, plus after a sweaty workout. Fingertips, no scrubbing.',
 'foaming_cleanser', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101'),
('skin_combination_moisturize', 'skin', 'combination', null, 20, 'Light moisturizer',
 'On the dry parts, usually your cheeks. Skip your forehead, nose and chin if they’re oily.',
 'light_moisturizer', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/pick-moisturizer'),
('skin_combination_niacinamide', 'skin', 'combination', null, 40, 'Niacinamide serum',
 'May cut shine a little where you’re oily.',
 'niacinamide_serum', 'pm', true, true, 'Research, small trials',
 'https://dermnetnz.org/topics/nicotinamide'),
('skin_combination_adapalene', 'skin', 'combination', null, 45, 'Adapalene, if you get acne',
 'A thin layer once a day over the whole area that breaks out, not just the spots.',
 'retinoid_adapalene', 'pm', true, true, 'Product label',
 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2c1cdc03-087d-43b0-b0b3-503a35398a53'),
-- Skin: normal
('skin_normal_cleanse', 'skin', 'normal', null, 10, 'Gentle cleanser',
 'Lukewarm water, fingertips, no scrubbing. Twice a day at most, plus after a sweaty workout.',
 'gentle_cleanser', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101'),
('skin_normal_moisturize', 'skin', 'normal', null, 20, 'Light moisturizer',
 'A lotion is enough for most younger people.',
 'light_moisturizer', 'both', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/dry/pick-moisturizer'),
('skin_normal_adapalene', 'skin', 'normal', null, 45, 'Adapalene, if you get acne',
 'A thin layer once a day over the whole area that breaks out, not just the spots.',
 'retinoid_adapalene', 'pm', true, true, 'Product label',
 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=2c1cdc03-087d-43b0-b0b3-503a35398a53'),
-- Skin: everyone
('skin_all_sunscreen', 'skin', null, null, 30, 'Sunscreen, SPF 30 or higher',
 'On your face, ears and neck before you go out, and again every two hours outside.',
 'spf_daily', 'am', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men'),
('skin_all_breakouts', 'skin', null, null, 60, 'If you break out easily',
 'Look for “oil-free” or “non-comedogenic” on everything you put on your face.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men'),
('skin_all_sensitive', 'skin', null, null, 70, 'If your skin is sensitive',
 'Choose “fragrance-free”. “Unscented” isn’t the same thing.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men'),
('skin_all_test_first', 'skin', null, null, 80, 'Before a new product goes on your face',
 'Try it on a small patch inside your elbow twice a day for 7 to 10 days. Stop if it turns red, itches or swells.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/prevent-skin-problems/test-skin-care-products'),
('skin_all_razor_bumps', 'skin', null, null, 90, 'If shaving gives you bumps',
 'Use a single or double blade, soften the hair with water first, and shave with the grain.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men'),
('skin_all_doctor_acne', 'skin', null, null, 100, 'Deep or stubborn acne',
 'If it leaves deep, painful lumps, or store-bought treatment doesn’t clear it, see a dermatologist.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/diseases/acne/skin-care/clearer-skin/acne-how-to-clear'),
('skin_all_doctor_spots', 'skin', null, null, 110, 'A spot that itches, bleeds or changes color',
 'That needs a dermatologist, not a product.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men'),
-- Hair: straight
('hair_straight_wash', 'hair', null, 'straight', 10, 'Shampoo',
 'Wash when it gets oily, as often as daily. If it feels dry, wash less.',
 'everyday_shampoo', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_straight_condition', 'hair', null, 'straight', 20, 'Light conditioner',
 'After every wash, on the ends only.',
 'light_conditioner', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_straight_salt', 'hair', null, 'straight', 40, 'Sea salt spray',
 'For texture and volume. Two or three times a week at most, because salt dries hair out.',
 'sea_salt_spray', 'am', true, false, 'Style advice, no studies',
 'https://www.healthline.com/health/sea-salt-spray-for-hair'),
('hair_straight_clay', 'hair', null, 'straight', 50, 'Matte clay',
 'For a natural look with some hold and little shine.',
 'matte_clay', 'am', true, false, 'Barber advice',
 'https://www.artofmanliness.com/style/hair/hair-products-for-men/'),
-- Hair: wavy
('hair_wavy_wash', 'hair', null, 'wavy', 10, 'Shampoo',
 'Go by feel: wash when it’s oily, wait when it’s dry.',
 'everyday_shampoo', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_wavy_condition', 'hair', null, 'wavy', 20, 'Light conditioner',
 'After every wash. On the ends if your hair is fine, on the full length if it’s dry.',
 'light_conditioner', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_wavy_cream', 'hair', null, 'wavy', 40, 'Light styling cream',
 'On damp hair, away from the roots. Heavy creams and butters weigh waves down.',
 'light_styling_cream', 'wash', true, false, 'Stylist advice',
 'https://whowhatwear.com/wavy-hair-routine'),
('hair_wavy_clay', 'hair', null, 'wavy', 50, 'Matte clay',
 'Brings out the texture in wavy hair, with little shine.',
 'matte_clay', 'am', true, false, 'Barber advice',
 'https://www.artofmanliness.com/style/hair/hair-products-for-men/'),
-- Hair: curly
('hair_curly_wash', 'hair', null, 'curly', 10, 'Moisturizing shampoo',
 'Wash when it needs it, at least every 2 to 3 weeks. Pick one made for curly hair.',
 'moisturizing_shampoo', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care'),
('hair_curly_condition', 'hair', null, 'curly', 20, 'Thick conditioner',
 'After every wash, on the full length. Comb it through with a wide-tooth comb before you rinse.',
 'rich_conditioner', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_curly_leave_in', 'hair', null, 'curly', 30, 'Leave-in conditioner',
 'After you rinse, to keep moisture in. Use it to detangle too: wet, never dry.',
 'leave_in_conditioner', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care'),
('hair_curly_cream', 'hair', null, 'curly', 40, 'Curl cream',
 'On wet hair, away from the roots, then let it dry without pulling.',
 'curl_cream', 'wash', true, false, 'Stylist advice',
 'https://www.aol.com/lifestyle/style-curly-hair-according-professional-154339822.html'),
-- Hair: coily
('hair_coily_wash', 'hair', null, 'coily', 10, 'Moisturizing shampoo',
 'Every week or two suits many people. Go no longer than 2 to 3 weeks.',
 'moisturizing_shampoo', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care'),
('hair_coily_condition', 'hair', null, 'coily', 20, 'Thick conditioner',
 'After every wash, on the full length, with extra on the ends. They’re the most fragile part.',
 'rich_conditioner', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/care-african-american'),
('hair_coily_leave_in', 'hair', null, 'coily', 30, 'Leave-in conditioner',
 'After you rinse. Work in sections and detangle wet, with your fingers or a wide-tooth comb.',
 'leave_in_conditioner', 'wash', false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care'),
('hair_coily_oil', 'hair', null, 'coily', 40, 'Hair oil',
 'Instead of the leave-in, if you like it better.',
 'hair_oil', 'wash', true, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/curly-hair-care'),
('hair_coily_cream', 'hair', null, 'coily', 50, 'Curl cream',
 'For definition. On wet hair, away from the roots.',
 'curl_cream', 'wash', true, false, 'Stylist advice',
 'https://www.aol.com/lifestyle/style-curly-hair-according-professional-154339822.html'),
-- Hair: everyone
('hair_all_scalp', 'hair', null, null, 60, 'Where shampoo goes',
 'On your scalp, not the full length. That clears oil without drying out the rest.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_all_drying', 'hair', null, null, 70, 'Drying',
 'Pat it with a towel or a T-shirt instead of rubbing. If you use heat, keep it low and put a heat protectant on first.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips'),
('hair_all_doctor', 'hair', null, null, 100, 'Hair that’s thinning or changing texture',
 'See a dermatologist, even if it’s slight. Hair loss is easier to treat early.',
 null, null, false, false, 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/care-african-american')
on conflict (id) do update set
  area = excluded.area,
  skin_type_id = excluded.skin_type_id,
  hair_type_id = excluded.hair_type_id,
  step_order = excluded.step_order,
  title = excluded.title,
  body = excluded.body,
  product_category = excluded.product_category,
  schedule = excluded.schedule,
  is_optional = excluded.is_optional,
  skip_if_sensitive = excluded.skip_if_sensitive,
  basis = excluded.basis,
  source_url = excluded.source_url;

-- Same posture as the other reference tables: anyone can read, nobody can
-- write through the app.
alter table public.reference_routine_steps enable row level security;
drop policy if exists reference_routine_steps_public_read
  on public.reference_routine_steps;
create policy reference_routine_steps_public_read
  on public.reference_routine_steps for select using (true);

-- ---------------------------------------------------------------------------
-- 4. The user's products
-- ---------------------------------------------------------------------------

-- NULL = the user typed something that isn't one of our kinds. The free-text
-- category column from 0001 stays as it is, with everything already in it.
alter table public.stack_items
  add column if not exists product_category text
  references public.reference_products (category);

alter table public.stack_items
  drop constraint if exists stack_items_schedule_check;
alter table public.stack_items
  add constraint stack_items_schedule_check
  check (schedule in ('am', 'pm', 'both', 'wash'));
