-- Mirror — 0006_haircuts
-- The hair card and the barber card: which cuts suit this person's hair, the
-- words to say in the chair, and what they thought of each cut afterwards.
--
-- Two kinds of table:
--   reference_haircuts, reference_haircut_advice   the rules, one per row
--   hair_profiles, haircuts                        the user's own answers
--
-- The rules are data on purpose, so the owner can read and change them in the
-- Supabase table editor without touching code. src/lib/hair/pick.ts only
-- filters and orders these rows. No model is involved. After editing, run
-- `node scripts/verify-haircuts.mjs` to see which answers get few cuts.
--
-- Not a score: nothing here rates a cut or a face, and there is no rank, tier
-- or fit column. Wording describes what a cut does, never what is wrong with
-- the person wearing it. An edit that adds either is wrong.
--
-- The advice is barbers' practice, not research. No study found tests matching
-- cuts to face shapes, so the app labels it that way.
--
-- Adds tables only; existing data is untouched. Safe to re-run: seed rows use
-- `do nothing`, so running this again never undoes the owner's edits.

-- ----------------------------------------------------------------------------
-- 1. The cuts
-- ----------------------------------------------------------------------------

create table if not exists public.reference_haircuts (
  id              text primary key,
  display_name    text not null,

  -- Who it works on. A cut is offered only if the hair type and the thickness
  -- are both listed.
  hair_types      text[] not null check (
    cardinality(hair_types) > 0
    and hair_types <@ array['straight','wavy','curly','coily']
  ),
  thicknesses     text[] not null check (
    cardinality(thicknesses) > 0
    and thicknesses <@ array['fine','medium','thick']
  ),
  -- Minutes of styling on a normal morning.
  styling_minutes int not null check (styling_minutes in (2, 5, 10)),
  -- What the cut has. These are also the things a user can like or rule out.
  features        text[] not null default '{}' check (
    features <@ array['very_short_sides','fuller_sides','fringe','height',
                      'length','middle_part','side_part','natural_texture']
  ),

  -- One sentence on why this cut works on the hair listed above.
  hair_reason     text not null,
  -- Which answer that sentence leans on, so "that's not me" asks the right
  -- question again.
  reason_about    text not null check (reason_about in ('hair_type','thickness')),
  upkeep          text not null,

  -- The barber card.
  say_this        text not null,
  avoid           text not null,
  watch_for       text not null,

  source_note     text not null,
  -- Turn a cut off here instead of deleting it: past haircuts point at it.
  is_offered      boolean not null default true
);

comment on table public.reference_haircuts is
  'One row per haircut the hair card can offer. Barber practice, not research. '
  'Never add a rating, rank or tier column.';

insert into public.reference_haircuts
  (id, display_name, hair_types, thicknesses, styling_minutes, features,
   hair_reason, reason_about, upkeep, say_this, avoid, watch_for, source_note)
values
(
  'buzz_cut', 'Buzz cut',
  array['straight','wavy','curly','coily'], array['fine','medium','thick'], 2,
  array['very_short_sides'],
  'One short length all over sits the same way on any hair type.', 'hair_type',
  'Every 2 to 4 weeks',
  'A buzz cut, number 3 on top and number 2 on the sides, blended, with a natural neckline.',
  'Going shorter than a number 2 the first time. You can always take more off.',
  'Ask to see the top at number 3 before the sides go shorter.',
  'Barber practice. Upkeep: luxe.digital/style/men-hairstyles'
),
(
  'crew_cut', 'Crew cut',
  array['straight','wavy'], array['fine','medium','thick'], 2,
  array['very_short_sides'],
  'The top is too short to flop, so straight or wavy hair holds without product.', 'hair_type',
  'Every 3 to 4 weeks',
  'A crew cut. About an inch on top, slightly longer at the front, with a low taper on the sides.',
  'A flat, boxy top.',
  'The front should stay a little longer than the crown.',
  'Barber practice. luxe.digital/style/men-hairstyles'
),
(
  'caesar_cut', 'Caesar cut',
  array['straight','wavy','curly','coily'], array['fine','medium','thick'], 2,
  array['very_short_sides','fringe'],
  'It is one short length worn forward, so there is nothing to train into place.', 'hair_type',
  'Every 2 to 4 weeks',
  'A Caesar cut. One short length on top, brushed forward, with a short straight fringe and tapered sides.',
  'A fringe cut high on the forehead.',
  'Have the fringe cut dry, since hair springs up as it dries.',
  'Barber practice. luxe.digital/style/black-men-haircuts'
),
(
  'blunt_crop', 'Blunt crop',
  array['straight','wavy'], array['fine'], 2,
  array['very_short_sides','fringe'],
  'Blunt ends make fine hair look fuller than thinned-out ones.', 'thickness',
  'Every 3 to 5 weeks',
  'A short crop with a blunt fringe. Keep the ends solid and taper the sides.',
  'Thinning shears and heavy layers.',
  'If they reach for thinning shears, ask for scissors instead.',
  'Barber practice. behindthechair.com on over-layering fine hair'
),
(
  'choppy_crop', 'Choppy crop',
  array['straight','wavy'], array['medium','thick'], 2,
  array['very_short_sides','fringe','natural_texture'],
  'Uneven lengths on top take bulk out of hair with some thickness to it.', 'thickness',
  'Every 3 to 5 weeks',
  'A textured crop. Point cut the top to take weight out, fringe forward, with a low fade.',
  'A top left as one solid length.',
  'Ask for texture through the top as well as the ends.',
  'Barber practice. fashionbeans.com/article/thick-hair-styles-men'
),
(
  'scissor_cut', 'Layered scissor cut',
  array['straight','wavy'], array['fine','medium','thick'], 2,
  array['fuller_sides'],
  'Sides cut with scissors grow out softly, with no hard line on straight or wavy hair.', 'hair_type',
  'Every 5 to 7 weeks',
  'A scissor cut all over. About two inches on top, sides over the comb, light layers, no clippers above the ear.',
  'Clippers on the sides.',
  'Say how much of your ear you want showing.',
  'Barber practice. manofmany.com on scissor-cut sides'
),
(
  'side_part', 'Side part with a taper',
  array['straight','wavy'], array['fine','medium','thick'], 5,
  array['side_part'],
  'Straight and wavy hair holds a clean part.', 'hair_type',
  'Every 4 to 6 weeks',
  'A side part with a low taper. Two to three inches on top, left long enough to comb over.',
  'A part shaved in with clippers.',
  'Have them find where your hair parts by itself before cutting.',
  'Barber practice. luxe.digital/style/men-hairstyles'
),
(
  'middle_part_weighted', 'Middle part with a low taper',
  array['straight'], array['thick'], 10,
  array['middle_part','length'],
  'Short, thick, straight hair sticks out. Length gives it the weight to fall.', 'thickness',
  'Every 5 to 7 weeks',
  'Keep the length in front, around the cheekbones. Low taper at the sides and take weight out underneath.',
  'Short layers on top. They stick straight out.',
  'Ask for weight out from underneath, not from the top layer.',
  'Barber practice'
),
(
  'curtains', 'Curtains',
  array['straight','wavy'], array['fine','medium'], 5,
  array['middle_part','length'],
  'Lighter hair falls to each side by itself once it has some length.', 'thickness',
  'Every 6 to 8 weeks',
  'Curtains. A middle part, front at cheekbone length, light layers, with the sides left to tuck.',
  'Lots of short layers.',
  'Check that both sides of the front match when it is dry.',
  'Barber practice. fashionbeans.com/hair/asian-men-hairstyles'
),
(
  'textured_quiff', 'Textured quiff',
  array['straight','wavy'], array['medium','thick'], 10,
  array['height','natural_texture'],
  'Hair with some thickness holds itself up at the front once it is blow-dried.', 'thickness',
  'Every 3 to 5 weeks',
  'A textured quiff. Three inches at the front, getting shorter toward the crown, with tapered sides.',
  'A front cut to the same length as the crown.',
  'Ask them to show you how they dry the front.',
  'Barber practice. luxe.digital/style/men-hairstyles'
),
(
  'swept_back', 'Mid-length, swept back',
  array['straight','wavy'], array['fine','medium','thick'], 10,
  array['length','fuller_sides'],
  'Straight or wavy hair stays back once it is long enough to reach the crown.', 'hair_type',
  'Every 6 to 8 weeks',
  'Mid-length, worn swept back. Four to five inches on top, scissor-cut sides blended into it.',
  'A hard line between the top and the sides.',
  'It has to grow in first, so ask for a tidy-up that keeps the length.',
  'Barber practice. fashionbeans.com/hair/asian-men-hairstyles'
),
(
  'wavy_top', 'Short sides, wavy top',
  array['wavy'], array['fine','medium','thick'], 2,
  array['very_short_sides','natural_texture'],
  'Shorter sides and a longer top give waves room to move.', 'hair_type',
  'Every 3 to 5 weeks',
  'Short on the back and sides, two to three inches on top. Leave the wave in and point cut the ends.',
  'Straight, blunt lines across the top.',
  'Ask for the top to be checked dry, when the wave is back.',
  'Barber practice. fashionbeans.com/hair/asian-men-hairstyles'
),
(
  'wavy_flow', 'Grown-out waves',
  array['wavy'], array['medium','thick'], 5,
  array['length','fuller_sides','natural_texture'],
  'Longer waves hang under their own weight instead of puffing out.', 'hair_type',
  'Every 8 to 10 weeks',
  'Long layers down to the jaw, feathered ends, sides left over the ears.',
  'Short layers near the crown.',
  'Ask for the edges to be left soft, not lined up.',
  'Barber practice. manofmany.com/style/hairstyles-grooming/curly-hairstyles-for-men'
),
(
  'short_curls_fade', 'Short curls with a fade',
  array['curly','coily'], array['fine','medium','thick'], 2,
  array['very_short_sides','natural_texture'],
  'An inch of curl keeps its shape by itself, and short sides stop it spreading.', 'hair_type',
  'Every 2 to 3 weeks',
  'A low fade with about an inch left on top. Follow the curl and don''t comb it straight to cut it.',
  'Cutting the top wet and stretched. It dries shorter than it looks.',
  'Say how long you want it when it is dry.',
  'Barber practice. luxe.digital/style/men-hairstyles'
),
(
  'curly_scissor_cut', 'Rounded curly cut',
  array['curly'], array['fine','medium','thick'], 2,
  array['fuller_sides','natural_texture'],
  'Curls cut with scissors, a few at a time, keep their pattern at the ends.', 'hair_type',
  'Every 6 to 8 weeks',
  'A scissor cut on dry curls. Two inches all round, shaped to follow my head, no clippers on the sides.',
  'Thinning shears. They can leave curls frizzy.',
  'Ask whether they cut curls dry before you sit down.',
  'Barber practice. luxe.digital/style/men-hairstyles'
),
(
  'curly_taper', 'Curly top with a low taper',
  array['curly'], array['fine','medium','thick'], 5,
  array['natural_texture'],
  'The taper tidies the edges and leaves the curls to do the rest.', 'hair_type',
  'Every 4 to 6 weeks',
  'A low taper that stays below the temple. Two to three inches of curl on top, point cut and shaped dry.',
  'A straight line cut across the ends.',
  'Watch how high the taper goes. Below the temple keeps the shape.',
  'Barber practice. manofmany.com/style/hairstyles-grooming/curly-hairstyles-for-men'
),
(
  'curly_fringe', 'Curly fringe',
  array['curly'], array['medium','thick'], 5,
  array['fringe','natural_texture'],
  'Curls with some thickness fall forward and hold as a fringe.', 'thickness',
  'Every 4 to 6 weeks',
  'A curly fringe with a low taper. Leave the front long enough to sit above my eyebrows when dry.',
  'A fringe cut wet.',
  'The front should be the last thing they cut, and dry.',
  'Barber practice. manofmany.com/style/hairstyles-grooming/curly-hairstyles-for-men'
),
(
  'long_curls', 'Long layered curls',
  array['curly'], array['fine','medium','thick'], 10,
  array['length','fuller_sides','natural_texture'],
  'Length pulls curls down, and layers stop them stacking up at the bottom.', 'hair_type',
  'Every 8 to 12 weeks',
  'Long layers, cut dry and curl by curl. Keep the length and shape the ends.',
  'One length all round, which spreads out at the bottom.',
  'It may be a job for a curl specialist more than a barber.',
  'Barber practice. manofmany.com/style/hairstyles-grooming/curly-hairstyles-for-men'
),
(
  'low_cut_line_up', 'Low cut with a line-up',
  array['coily'], array['fine','medium','thick'], 2,
  array['very_short_sides'],
  'Coily hair cut low, with the grain, looks even all over.', 'hair_type',
  'Every 2 to 3 weeks',
  'A low, even cut, number 1 or 2 with the grain, and a line-up at the front and temples.',
  'Pushing the hairline back to get it straight.',
  'Ask them to follow your own hairline for the line-up.',
  'Barber practice. luxe.digital/style/black-men-haircuts'
),
(
  'short_afro_taper', 'Short afro with a low taper',
  array['coily'], array['fine','medium','thick'], 5,
  array['fuller_sides','natural_texture'],
  'Coily hair holds a rounded shape by itself.', 'hair_type',
  'Every 3 to 4 weeks',
  'A short afro, picked out and shaped round, with a low taper at the temples and neck.',
  'A high fade, which takes the round shape away.',
  'Have it picked out fully before they shape it.',
  'Barber practice. luxe.digital/style/black-men-haircuts'
),
(
  'sponge_twists', 'Sponge twists with a taper',
  array['coily'], array['fine','medium','thick'], 5,
  array['very_short_sides','natural_texture'],
  'An inch or two of coily hair twists up with a sponge.', 'hair_type',
  'Every 3 to 4 weeks',
  'A low taper at the temples and neck. Leave an inch to two inches on top for sponge twists.',
  'Taking the top under an inch.',
  'Ask them to sponge it before you leave, so you see the shape.',
  'Barber practice. luxe.digital/style/black-men-haircuts'
),
(
  'high_top_fade', 'High top fade',
  array['coily'], array['medium','thick'], 10,
  array['height','very_short_sides'],
  'Coily hair with some thickness stands up without product.', 'thickness',
  'Every 2 to 3 weeks',
  'A high top fade. Keep the height on top, squared off, with the sides faded and a line-up at the front.',
  'Rounded corners, if you want the square shape.',
  'Check that the top is level from the front and from the side.',
  'Barber practice. luxe.digital/style/black-men-haircuts'
),
(
  'two_strand_twists', 'Two-strand twists',
  array['coily'], array['medium','thick'], 2,
  array['length','natural_texture'],
  'Twists hold coily hair in place, so mornings take almost nothing.', 'hair_type',
  'Redone about every 2 weeks',
  'Medium two-strand twists with neat parts, and a line-up at the front.',
  'Twists pulled tight at the hairline. Constant pulling can thin the hair there.',
  'If your scalp stings, ask for them looser.',
  'Barber practice. luxe.digital/style/black-men-haircuts'
)
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. What a face shape or a cowlick changes
-- ----------------------------------------------------------------------------

create table if not exists public.reference_haircut_advice (
  id            text primary key,
  -- Exactly one of these two: who the advice is for.
  face_shape_id text references public.reference_face_shapes (id),
  cowlick       text check (cowlick in ('front','crown')),
  -- 'helps' moves cuts with the feature up and 'avoid' moves them down.
  -- Neither removes a cut. 'tell_barber' only adds a line to the barber card.
  effect        text not null check (effect in ('helps','avoid','tell_barber')),
  feature       text check (
    feature in ('very_short_sides','fuller_sides','fringe','height','length',
                'middle_part','side_part','natural_texture')
  ),
  -- Shown to the user. Say what the hair does, never what a face lacks.
  advice        text not null,
  source_note   text not null,
  check ((face_shape_id is null) <> (cowlick is null)),
  check ((effect = 'tell_barber') = (feature is null))
);

comment on table public.reference_haircut_advice is
  'Barber practice for each face shape and cowlick. Oval has no rows because '
  'barbers treat it as open to most cuts. It is not a better shape.';

insert into public.reference_haircut_advice
  (id, face_shape_id, cowlick, effect, feature, advice, source_note)
values
('round_height', 'round', null, 'helps', 'height',
 'Height on top adds length, which barbers like with a round shape.',
 'reference_face_shapes.styling_notes'),
('round_side_part', 'round', null, 'helps', 'side_part',
 'A side part adds a straight line, which barbers like with a round shape.',
 'Barber practice'),
('round_fringe', 'round', null, 'avoid', 'fringe',
 'A rounded fringe. It repeats the outline.',
 'reference_face_shapes.styling_notes'),
('round_fuller_sides', 'round', null, 'avoid', 'fuller_sides',
 'Extra width at the sides.',
 'reference_face_shapes.styling_notes'),
('square_texture', 'square', null, 'helps', 'natural_texture',
 'Loose texture on top softens straight lines, which barbers like with a square shape.',
 'reference_face_shapes.styling_notes'),
('heart_fuller_sides', 'heart', null, 'helps', 'fuller_sides',
 'Fuller sides add width lower down, which barbers like with a heart shape.',
 'luxe.digital/style/men-hairstyles'),
('heart_height', 'heart', null, 'avoid', 'height',
 'Volume piled on top.',
 'reference_face_shapes.styling_notes'),
('heart_fringe', 'heart', null, 'avoid', 'fringe',
 'A heavy fringe.',
 'reference_face_shapes.styling_notes'),
('diamond_fringe', 'diamond', null, 'helps', 'fringe',
 'A fringe adds width up top, which barbers like with a diamond shape.',
 'reference_face_shapes.styling_notes'),
('diamond_fuller_sides', 'diamond', null, 'avoid', 'fuller_sides',
 'Extra volume at the cheekbones.',
 'reference_face_shapes.styling_notes'),
('oblong_fuller_sides', 'oblong', null, 'helps', 'fuller_sides',
 'Fuller sides add width, which barbers like with an oblong shape.',
 'reference_face_shapes.styling_notes'),
('oblong_fringe', 'oblong', null, 'helps', 'fringe',
 'A fringe takes up some height, which barbers like with an oblong shape.',
 'luxe.digital/style/men-hairstyles'),
('oblong_height', 'oblong', null, 'avoid', 'height',
 'A lot of height on top.',
 'reference_face_shapes.styling_notes'),
('cowlick_front_fringe', null, 'front', 'avoid', 'fringe',
 'A straight fringe. A cowlick at the front splits it.',
 'modernbarber.co.uk/best-and-worst-mens-hairstyles-for-cowlicks'),
('cowlick_front', null, 'front', 'tell_barber', null,
 'There’s a cowlick at the front. Check which way it grows before cutting.',
 'opentextbc.ca/barberingtechniquesforhairstylists'),
('cowlick_crown', null, 'crown', 'tell_barber', null,
 'There’s a cowlick at the crown. Leave enough length for it to lie down, or go very short there.',
 'Barber practice')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. The user's answers: one row per person
-- ----------------------------------------------------------------------------

create table if not exists public.hair_profiles (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  hair_type_id      text not null references public.reference_hair_types (id),
  thickness         text not null check (thickness in ('fine','medium','thick')),
  styling_minutes   int not null check (styling_minutes in (2, 5, 10)),
  cowlicks          text[] not null default '{}' check (
    cowlicks <@ array['front','crown']
  ),
  likes             text[] not null default '{}' check (
    likes <@ array['very_short_sides','fuller_sides','fringe','height',
                   'length','middle_part','side_part','natural_texture']
  ),
  nevers            text[] not null default '{}' check (
    nevers <@ array['very_short_sides','fuller_sides','fringe','height',
                    'length','middle_part','side_part','natural_texture']
  ),

  -- A face shape corrected on the hair card. face_shape_set_at says whether
  -- there is a correction at all, because a null shape is an answer too: "not
  -- sure". With no correction the latest reading's shape is used.
  face_shape_id     text references public.reference_face_shapes (id),
  face_shape_set_at timestamptz,

  -- The photos the user chose to show their barber.
  barber_session_id uuid references public.sessions (id) on delete set null,
  updated_at        timestamptz not null default now(),

  check (not (likes && nevers)),
  check (face_shape_id is null or face_shape_set_at is not null)
);

-- ----------------------------------------------------------------------------
-- 4. Cuts the user has had, and what they thought two weeks later
-- ----------------------------------------------------------------------------

create table if not exists public.haircuts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  haircut_id  text not null references public.reference_haircuts (id),
  cut_on      date not null,
  -- The user's verdict on the cut. NULL = not answered yet. Three plain
  -- words, never a scale.
  verdict     text check (verdict in ('keep','change','not_again')),
  -- What they'd tell the barber next time, in their own words.
  note        text check (char_length(note) <= 200),
  created_at  timestamptz not null default now()
);
create index if not exists haircuts_user_cut_idx
  on public.haircuts (user_id, cut_on desc);

-- ----------------------------------------------------------------------------
-- 5. RLS: rules readable by everyone and writable by nobody through the app;
--    answers owner-only
-- ----------------------------------------------------------------------------

alter table public.reference_haircuts       enable row level security;
alter table public.reference_haircut_advice enable row level security;
alter table public.hair_profiles            enable row level security;
alter table public.haircuts                 enable row level security;

drop policy if exists reference_haircuts_public_read on public.reference_haircuts;
create policy reference_haircuts_public_read on public.reference_haircuts
  for select using (true);

drop policy if exists reference_haircut_advice_public_read on public.reference_haircut_advice;
create policy reference_haircut_advice_public_read on public.reference_haircut_advice
  for select using (true);

-- A foreign key check ignores RLS, so the policy itself has to refuse a
-- session that belongs to someone else.
drop policy if exists hair_profiles_owner_all on public.hair_profiles;
create policy hair_profiles_owner_all on public.hair_profiles
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and (
      barber_session_id is null
      or exists (
        select 1 from public.sessions s
        where s.id = hair_profiles.barber_session_id and s.user_id = auth.uid()
      )
    )
  );

drop policy if exists haircuts_owner_all on public.haircuts;
create policy haircuts_owner_all on public.haircuts
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
