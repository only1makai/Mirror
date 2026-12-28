-- Mirror — 0015_own_products
-- A routine that starts from the products someone already owns.
--
-- What it does:
--   1. stack_items: "owned but not started" (on_shelf), and whether a start
--      date is only a rough guess (started_roughly).
--   2. reference_products: when each kind is used, in what order, whether it
--      is rinsed off, which basic it covers, and the words that give it away
--      in a product's name.
--   3. New kinds people often own already: retinol, exfoliating acids, benzoyl
--      peroxide, vitamin C, scrubs, toner, moisturizer with SPF, and anything
--      a doctor prescribed.
--
-- Not a score: use_order is the order things go on, and is_strong says a kind
-- shouldn't be stacked with another. Neither rates a product or a person.
--
-- The new kinds are only for sorting out what someone has. None of them has a
-- routine step, so Mirror never suggests buying one.
--
-- 0014 is reserved for the face shape scan; this file does not depend on it.
-- Run after 0012. No rows are deleted and no user data changes. Code from
-- before this migration keeps working. Safe to re-run, and so are 0007 and
-- 0012 after it.

-- ---------------------------------------------------------------------------
-- 1. What the user owns
-- ---------------------------------------------------------------------------

alter table public.stack_items
  add column if not exists on_shelf boolean not null default false,
  add column if not exists started_roughly boolean not null default false;
comment on column public.stack_items.on_shelf is
  'Owned but not in use, so it is not ticked off, judged or counted as new.';
comment on column public.stack_items.started_roughly is
  'started_at was worked out from an answer like "1 to 3 months".';

-- ---------------------------------------------------------------------------
-- 2. How each kind is used
-- ---------------------------------------------------------------------------

alter table public.reference_products
  add column if not exists use_when text
    check (use_when in ('am', 'pm', 'both', 'wash')),
  add column if not exists use_order int,
  add column if not exists rinse_off boolean,
  add column if not exists fills text[] not null default '{}'
    check (fills <@ array['cleanser', 'moisturizer', 'sunscreen']),
  add column if not exists is_strong boolean not null default false,
  add column if not exists is_scrub boolean not null default false,
  add column if not exists night_only boolean not null default false,
  add column if not exists is_prescription boolean not null default false,
  add column if not exists name_words text[] not null default '{}';

comment on column public.reference_products.use_order is
  'The order products go on, within skin or hair. Never a ranking.';
comment on column public.reference_products.fills is
  'The basic steps this kind covers, so any cleanser counts as having one.';
comment on column public.reference_products.is_strong is
  'Can irritate, more so next to another one. One at a time.';
comment on column public.reference_products.is_prescription is
  'The doctor''s schedule stands. Mirror gives it no judging date and never '
  'says to move, stop or delay it.';
comment on column public.reference_products.name_words is
  'Each entry is a set of words that must all be in the product''s name. The '
  'most words wins, and a tie is no guess. The user can always change it.';
comment on column public.reference_products.never_wait is
  'True for sunscreen, because protecting skin matters more than a clean '
  'comparison, and for prescriptions, because that is the doctor''s call.';

-- ---------------------------------------------------------------------------
-- 3. New kinds
-- ---------------------------------------------------------------------------

insert into public.reference_products
  (category, name, examples, area, evidence_tier, safety_warning, notes,
   source_note, judge_after_weeks, judge_by, judge_basis, never_wait,
   ok_before_event, is_strong, is_scrub, night_only, is_prescription)
values
(
  'spf_moisturizer', 'Moisturizer with SPF 30 or higher',
  'CeraVe AM Facial Moisturizing Lotion',
  'skin', 'established', null,
  'Counts as sunscreen if it is broad-spectrum too.',
  'https://www.aad.org/public/everyday-care/skin-care-basics/care/skin-care-for-men',
  6, 'comfort only: no stinging, no breakouts. It prevents damage, so there’s no change to look for.',
  'Mirror’s rule of thumb', true, true, false, false, false, false
),
(
  'retinol', 'Retinol',
  'any over-the-counter retinol cream or serum',
  'skin', 'established',
  'Don’t use it if you’re pregnant. Start every other night, use moisturizer, and wear sunscreen every day.',
  'A milder relative of prescription retinoids.',
  'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
  6, 'smoother skin without peeling or stinging.',
  'Mirror’s rule of thumb', false, false, true, false, true, false
),
(
  'exfoliating_acid', 'Exfoliating acid (toner, serum or pads)',
  'any leave-on product that lists glycolic, lactic or salicylic acid',
  'skin', 'established',
  'Acids like glycolic and lactic make skin burn more easily, for up to a week after you stop. Wear sunscreen. If your skin is darker, avoid strong ones, because they can leave marks.',
  'Leave-on only. A wash with salicylic acid is its own kind.',
  'https://www.fda.gov/cosmetics/ingredients/alpha-hydroxy-acids',
  6, 'smoother skin without peeling or stinging.',
  'Mirror’s rule of thumb', false, false, true, false, false, false
),
(
  'salicylic_cleanser', 'Acne wash with salicylic acid',
  'any face wash that lists salicylic acid',
  'skin', 'established',
  'Its label says irritation is more likely next to another acne product.',
  'Works best on blackheads and whiteheads.',
  'https://www.aad.org/public/diseases/acne/diy/adult-acne-treatment',
  8, 'fewer blackheads and whiteheads.',
  'dermatologist advice (AAD)', false, false, true, false, false, false
),
(
  'benzoyl_peroxide', 'Benzoyl peroxide gel or cream',
  'any 2.5% benzoyl peroxide gel or cream',
  'skin', 'established',
  'It bleaches towels, pillowcases and hair. Don’t use it on cut or sunburned skin.',
  'Dermatologists suggest starting at 2.5%.',
  'https://www.aad.org/public/diseases/acne/diy/adult-acne-treatment',
  8, 'fewer breakouts.',
  'dermatologist advice (AAD)', false, false, true, false, false, false
),
(
  'benzoyl_peroxide_wash', 'Acne wash with benzoyl peroxide',
  'any face wash that lists benzoyl peroxide',
  'skin', 'established',
  'It bleaches towels, pillowcases and hair. Don’t use it on cut or sunburned skin.',
  'Dermatologists suggest starting at a low strength.',
  'https://www.aad.org/public/diseases/acne/diy/adult-acne-treatment',
  8, 'fewer breakouts.',
  'dermatologist advice (AAD)', false, false, true, false, false, false
),
(
  'vitamin_c_serum', 'Vitamin C serum',
  'any vitamin C or L-ascorbic acid serum',
  'skin', 'promising', null,
  'Goes on in the morning, under sunscreen. Above 20% it can irritate.',
  'https://health.clevelandclinic.org/vitamin-c-serum/',
  12, 'more even color.',
  'a Cleveland Clinic dermatologist', false, false, false, false, false, false
),
(
  'toner', 'Toner without acids',
  'any hydrating toner or face mist',
  'skin', null, null,
  'Optional. If the label lists glycolic, lactic or salicylic acid, it is an exfoliating acid instead.',
  'https://health.clevelandclinic.org/vitamin-c-serum/',
  6, 'less tightness after washing.',
  'Mirror’s rule of thumb', false, false, false, false, false, false
),
(
  'face_scrub', 'Face scrub',
  'any scrub with grains or beads, or a cleansing brush',
  'skin', null,
  'Never use it on cuts, open spots or sunburn. If your skin is darker, avoid strong scrubs, because they can leave marks.',
  'A washcloth is enough for dry, sensitive or acne-prone skin.',
  'https://www.aad.org/public/everyday-care/skin-care-secrets/routine/safely-exfoliate-at-home',
  6, 'smoother skin without redness.',
  'Mirror’s rule of thumb', false, false, false, true, false, false
),
(
  'prescription', 'Prescription from your doctor',
  'anything a doctor or dermatologist prescribed for your face',
  'skin', null, null,
  'Mirror keeps the schedule the doctor gave.',
  'https://www.aad.org/public/diseases/acne/diy/wont-clear',
  -- The app shows no date for this kind. These three are only here because
  -- every kind a user can add must have them.
  12, 'what your doctor told you to look for.',
  'your doctor', true, true, false, false, false, true
)
on conflict (category) do update set
  name = excluded.name,
  examples = excluded.examples,
  area = excluded.area,
  evidence_tier = excluded.evidence_tier,
  safety_warning = excluded.safety_warning,
  notes = excluded.notes,
  source_note = excluded.source_note,
  judge_after_weeks = excluded.judge_after_weeks,
  judge_by = excluded.judge_by,
  judge_basis = excluded.judge_basis,
  never_wait = excluded.never_wait,
  ok_before_event = excluded.ok_before_event,
  is_strong = excluded.is_strong,
  is_scrub = excluded.is_scrub,
  night_only = excluded.night_only,
  is_prescription = excluded.is_prescription;

update public.reference_products
set is_strong = true, night_only = true
where category = 'retinoid_adapalene';

-- Order for skin: wash, treat, moisturize, then sunscreen (AAD).
-- https://www.aad.org/public/everyday-care/skin-care-basics/care/apply-skin-care-certain-order
update public.reference_products p
set use_when = v.use_when,
    use_order = v.use_order,
    rinse_off = v.rinse_off,
    fills = v.fills::text[],
    name_words = v.name_words
from (values
  ('cold_cloth',           'am',   5,  null,  '{}', array[]::text[]),
  ('gentle_cleanser',      'both', 10, true,  '{cleanser}',
    array['cleanser', 'face wash', 'facial cleanser', 'hydrating cleanser', 'hydrating facial cleanser', 'gentle cleanser']),
  ('foaming_cleanser',     'both', 10, true,  '{cleanser}',
    array['foaming cleanser', 'foaming facial cleanser', 'purifying cleanser', 'gel cleanser', 'foaming face wash']),
  ('salicylic_cleanser',   'pm',   10, true,  '{cleanser}',
    array['sa cleanser', 'salicylic cleanser', 'salicylic wash', 'salicylic acid cleanser', 'salicylic acid face wash', 'acne wash', 'acne face wash']),
  ('benzoyl_peroxide_wash','pm',   10, true,  '{cleanser}',
    array['benzoyl peroxide wash', 'benzoyl peroxide cleanser', 'benzoyl peroxide face wash', 'panoxyl wash', 'panoxyl foaming wash']),
  ('face_scrub',           'pm',   12, true,  '{}',
    array['scrub', 'face scrub', 'facial scrub', 'exfoliating scrub', 'apricot scrub']),
  ('toner',                'both', 15, false, '{}', array['toner', 'face mist']),
  ('vitamin_c_serum',      'am',   20, false, '{}',
    array['vitamin c', 'vitamin c serum', 'ascorbic', 'ascorbic acid']),
  ('niacinamide_serum',    'pm',   20, false, '{}',
    array['niacinamide', 'niacinamide serum']),
  ('hydrating_serum',      'pm',   20, false, '{}',
    array['hyaluronic', 'hyaluronic acid', 'hyaluronic acid serum', 'hydrating serum']),
  ('exfoliating_acid',     'pm',   22, false, '{}',
    array['glycolic', 'glycolic acid', 'glycolic toner', 'glycolic acid toner', 'lactic', 'lactic acid', 'salicylic', 'salicylic acid', 'bha', 'aha', 'aha bha', 'bha liquid exfoliant', 'exfoliant', 'peeling solution']),
  ('benzoyl_peroxide',     'pm',   24, false, '{}',
    array['benzoyl', 'benzoyl peroxide', 'acne spot treatment']),
  ('retinol',              'pm',   24, false, '{}',
    array['retinol', 'retinol serum', 'retinol cream', 'retinal', 'retinaldehyde']),
  ('retinoid_adapalene',   'pm',   24, false, '{}',
    array['adapalene', 'adapalene gel', 'differin', 'differin gel', 'differin adapalene gel']),
  ('prescription',         'pm',   26, null,  '{}',
    array['prescription', 'tretinoin', 'tretinoin cream', 'retin', 'clindamycin', 'tazarotene', 'epiduo', 'metronidazole']),
  ('ceramide_moisturizer', 'both', 30, false, '{moisturizer}',
    array['moisturizing cream', 'ceramide cream', 'face cream', 'healing ointment']),
  ('light_moisturizer',    'both', 30, false, '{moisturizer}',
    array['moisturizer', 'moisturiser', 'lotion', 'moisturizing lotion', 'facial moisturizing lotion', 'gel cream', 'hydro boost', 'water gel', 'oil free moisturizer']),
  ('gua_sha',              'am',   35, null,  '{}', array[]::text[]),
  ('spf_moisturizer',      'am',   38, false, '{moisturizer,sunscreen}',
    array['moisturizer spf', 'moisturiser spf', 'lotion spf', 'moisturizing lotion spf', 'facial moisturizing lotion spf', 'am facial moisturizing lotion', 'moisturizer sunscreen']),
  ('spf_daily',            'am',   40, false, '{sunscreen}',
    array['sunscreen', 'sunscreen spf', 'sunblock', 'spf', 'uv clear', 'uv clear spf', 'broad spectrum spf', 'broad spectrum sunscreen spf']),
  ('everyday_shampoo',     'wash', 10, true,  '{}', array['shampoo']),
  ('moisturizing_shampoo', 'wash', 10, true,  '{}',
    array['curl shampoo', 'curly shampoo', 'moisturizing shampoo', 'moisture shampoo']),
  ('light_conditioner',    'wash', 20, true,  '{}', array['conditioner']),
  ('rich_conditioner',     'wash', 20, true,  '{}',
    array['curl conditioner', 'curly conditioner', 'moisturizing conditioner', 'moisture conditioner', 'deep conditioner']),
  ('leave_in_conditioner', 'wash', 30, false, '{}',
    array['leave in', 'leave in conditioner', 'leave in cream', 'leave in milk']),
  ('hair_oil',             'wash', 40, false, '{}', array['hair oil', 'argan oil']),
  ('light_styling_cream',  'wash', 45, false, '{}', array['styling cream', 'wave cream']),
  ('curl_cream',           'wash', 45, false, '{}', array['curl cream', 'curling cream', 'defining cream']),
  ('sea_salt_spray',       'am',   50, false, '{}', array['salt spray', 'sea salt spray', 'texture spray']),
  ('matte_clay',           'am',   55, false, '{}', array['matte clay', 'hair clay', 'matte paste', 'pomade'])
) as v(category, use_when, use_order, rinse_off, fills, name_words)
where p.category = v.category;
