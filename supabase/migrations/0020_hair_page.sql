-- Mirror — 0020_hair_page
-- What the hair page needs to fill in more by itself and to give styling tips.
--
-- What it does:
--   1. readings.hair_thickness: how thick the user's hair looks in their photos.
--      The hair card asks this, and a reading only ever filled in the hair type.
--      The same three words as hair_profiles.thickness (0006): a description,
--      never a score. NULL = the photos didn't show it and the user didn't say.
--   2. reference_routine_steps.how_to: how to put a styling product in, with its
--      own source. The step itself only says what the product is for.
--
-- Cowlicks are left out of readings on purpose. No photo shows the crown, and
-- styled or pushed-back hair hides which way the front grows.
--
-- Run after 0012. No rows are deleted and no user data changes. Code from before
-- this migration keeps working. RLS: the policies already on both tables cover
-- the new columns. Safe to re-run.

-- ---------------------------------------------------------------------------
-- 1. Hair thickness on a reading
-- ---------------------------------------------------------------------------

alter table public.readings
  add column if not exists hair_thickness text;

alter table public.readings
  drop constraint if exists readings_hair_thickness_check;
alter table public.readings
  add constraint readings_hair_thickness_check
  check (hair_thickness in ('fine', 'medium', 'thick'));

comment on column public.readings.hair_thickness is
  'How full the hair looks: fine, medium or thick. NULL = not known. '
  'hair_profiles.thickness is the user''s own answer and wins over this.';

-- ---------------------------------------------------------------------------
-- 2. How to use a styling product
-- ---------------------------------------------------------------------------

alter table public.reference_routine_steps
  add column if not exists how_to text,
  add column if not exists how_to_basis text,
  add column if not exists how_to_url text;

alter table public.reference_routine_steps
  drop constraint if exists how_to_has_a_source;
alter table public.reference_routine_steps
  add constraint how_to_has_a_source
  check (
    (how_to is null) = (how_to_url is null)
    and (how_to is null) = (how_to_basis is null)
  );

comment on column public.reference_routine_steps.how_to is
  'How to put the product in. Shown with the styling tips on the hair page. '
  'how_to_basis says whose advice it is, including when that is a brand.';

update public.reference_routine_steps s
set how_to = v.how_to, how_to_basis = v.basis, how_to_url = v.url
from (values
('hair_straight_salt',
 'Spray it on damp or dry hair and scrunch with your fingers. If your hair is fine, use less and keep it off the roots.',
 'How to, per Healthline',
 'https://www.healthline.com/health/sea-salt-spray-for-hair'),
('hair_straight_clay',
 'Start with a pea-sized amount on damp hair. Warm it between your palms until there are no lumps, then work it from the scalp to the tips. Add more only if you need it.',
 'How to, brand advice (Head & Shoulders)',
 'https://headandshoulders.com/en-us/healthy-hair-and-scalp/hair-care/how-to-use-hair-clay'),
('hair_wavy_clay',
 'Start with a pea-sized amount on damp hair. Warm it between your palms until there are no lumps, then work it from the scalp to the tips. Add more only if you need it.',
 'How to, brand advice (Head & Shoulders)',
 'https://headandshoulders.com/en-us/healthy-hair-and-scalp/hair-care/how-to-use-hair-clay'),
('hair_wavy_cream',
 'Right after a shower, massage it in and press your hair between your hands instead of scrunching. Then let it air-dry.',
 'How to, stylist advice (Who What Wear)',
 'https://whowhatwear.com/wavy-hair-routine'),
('hair_curly_cream',
 'Rub a coin-sized amount between your palms, smooth it through in sections, then scrunch upward. Leave it alone until it’s dry. Long or thick hair needs a little more.',
 'How to, brand advice (L’Oréal Professionnel)',
 'https://www.lorealprofessionnel.in/hair-mag-how-to-use-curl-cream'),
('hair_coily_cream',
 'Right after your leave-in, while your hair is still soaking wet. Split it into 4 to 6 sections, rub the cream between your hands and smooth it through each one.',
 'How to, brand advice (Pattern)',
 'https://patternbeauty.com/blogs/news/how-to-use-curl-cream')
) as v(id, how_to, basis, url)
where s.id = v.id;
