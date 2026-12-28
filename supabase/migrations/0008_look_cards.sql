-- Mirror — 0008_look_cards
-- The rest of Your look: facial hair, brows and lashes, glasses, and one
-- optional note about height.
--
-- Two kinds of table, as in 0006:
--   reference_beard_styles, reference_beard_advice, reference_look_tips
--                                          the rules and tips, one per row
--   look_profiles, beard_trials            the user's own answers
--
-- The rules are data on purpose, so the owner can read and change them in the
-- Supabase table editor. src/lib/look/beard.ts only filters and orders these
-- rows. No model is involved and nothing is read from a photo.
--
-- Not a score: no rank, tier or fit column, and no measurement of a face.
-- Wording says what hair or a frame does, never what is wrong with the person.
-- An edit that adds either is wrong.
--
-- Every tip names whose advice it is and links to it. Every lash tip must
-- also carry an eye warning; a constraint refuses one without it. Medicines
-- are never a suggestion here: those rows send the user to a doctor.
--
-- Adds tables only; existing data is untouched. Safe to re-run: seed rows use
-- `do nothing`, so running this again never undoes the owner's edits.

-- ----------------------------------------------------------------------------
-- 1. Facial hair styles
--
-- Millimeters are Mirror's starting points for a trimmer, set near the ranges
-- the linked guides give. They aren't research, and the card says so.
-- ----------------------------------------------------------------------------

create table if not exists public.reference_beard_styles (
  id              text primary key,
  display_name    text not null,

  -- The growth it works with. A style is offered only if the user's is listed.
  coverages       text[] not null check (
    cardinality(coverages) > 0
    and coverages <@ array['even','patchy_cheeks','chin_moustache','thin']
  ),
  -- Times a week it needs a trim or a shave. 7 means most days.
  weekly_trims    int not null check (weekly_trims in (1, 3, 7)),
  -- What the style has. Three of these are also things a user can rule out.
  features        text[] not null default '{}' check (
    features <@ array['clean_shaven','moustache','longer_chin','fuller_cheeks']
  ),

  reason          text not null,
  how             text not null,
  upkeep          text not null,
  basis           text not null,
  source_url      text not null,
  -- Turn a style off here instead of deleting it: past trials point at it.
  is_offered      boolean not null default true
);

comment on table public.reference_beard_styles is
  'One row per style the facial hair card can offer. Barber practice, not '
  'research. Never add a rating, rank or tier column.';

insert into public.reference_beard_styles
  (id, display_name, coverages, weekly_trims, features, reason, how, upkeep,
   basis, source_url)
values
(
  'clean_shave', 'Clean shave',
  array['even','patchy_cheeks','chin_moustache','thin'], 7, array['clean_shaven'],
  'It doesn’t depend on how your beard grows.',
  'Shave at the end of a shower, in the direction the hair grows. Moisturize right after.',
  'Most days', 'Dermatologist advice (AAD)',
  'https://aad.org/public/everyday-care/skin-care-secrets/face/healthy-beard'
),
(
  'light_stubble', 'Light stubble',
  array['even','patchy_cheeks','thin'], 3, array[]::text[],
  'Barbers keep uneven growth short, because length makes gaps stand out.',
  'One length all over, 1 to 2 mm on the trimmer. Clean up the neck.',
  'Two or three trims a week', 'Barber practice',
  'https://www.artofmanliness.com/style/facial-hair/your-no-nonsense-guide-to-choosing-the-right-beard-style/'
),
(
  'heavy_stubble', 'Heavy stubble',
  array['even','patchy_cheeks'], 3, array[]::text[],
  'Long enough to look on purpose, short enough that small gaps don’t stand out.',
  'About 3 mm all over. Go one setting shorter on any thin area.',
  'Two or three trims a week', 'Barber practice',
  'https://www.fashionbeans.com/article/how-to-pick-the-right-beard-length/'
),
(
  'short_beard', 'Short beard',
  array['even'], 1, array['moustache','fuller_cheeks'],
  'Even growth can hold one short length without gaps.',
  'About 5 mm all over, with a clean line at the neck and high on the cheeks.',
  'Once a week', 'Barber practice',
  'https://www.apetogentleman.com/top-short-beard-styles/'
),
(
  'medium_beard', 'Medium beard',
  array['even'], 1, array['moustache','longer_chin','fuller_cheeks'],
  'This much length needs even growth, and yours has it.',
  'Let it grow past 10 mm, then keep only the edges tidy. Wash it, and use a little beard oil.',
  'Tidy once a week, with a barber about every two weeks', 'Barber practice',
  'https://www.fashionbeans.com/article/how-to-pick-the-right-beard-length/'
),
(
  'short_cheeks_long_chin', 'Short cheeks, longer chin',
  array['even','patchy_cheeks'], 1, array['moustache','longer_chin'],
  'Thinner areas stay short, and the length goes on the chin.',
  'About 3 mm on the cheeks, blending to 8 to 10 mm at the chin.',
  'Once a week', 'Barber practice',
  'https://www.primermagazine.com/2023/learn/patchy-beard'
),
(
  'beardstache', 'Moustache with stubble',
  array['even','patchy_cheeks'], 3, array['moustache'],
  'The moustache carries the look, so the cheeks only need stubble.',
  'About 3 mm of stubble everywhere, with the moustache left to grow. Trim it off your lip.',
  'Two or three trims a week, moustache once a week', 'Barber practice',
  'https://www.apetogentleman.com/top-short-beard-styles/'
),
(
  'circle_beard', 'Circle beard',
  array['chin_moustache','patchy_cheeks'], 3, array['moustache'],
  'It only uses the hair around your mouth, so your cheeks don’t matter.',
  'A short moustache joined to a short beard on the chin, with the cheeks shaved.',
  'Shave around it two or three times a week', 'Barber practice',
  'https://www.apetogentleman.com/top-short-beard-styles/'
),
(
  'goatee', 'Goatee',
  array['chin_moustache','patchy_cheeks'], 3, array['longer_chin'],
  'It only needs growth on the chin.',
  'Hair on the chin only, with the cheeks and upper lip shaved.',
  'Shave around it two or three times a week', 'Barber practice',
  'https://www.philips.co.uk/c-e/mens-grooming-blog/beard-styles/the-best-patchy-beard-styles-and-solutions'
),
(
  'van_dyke', 'Van Dyke',
  array['chin_moustache'], 3, array['moustache','longer_chin'],
  'The moustache and chin don’t join, so gaps between them don’t matter.',
  'A moustache and a separate chin beard. Have a barber set the shape once, then keep to its lines.',
  'Shave around it two or three times a week', 'Barber practice',
  'https://www.philips.co.uk/c-e/mens-grooming-blog/beard-styles/the-best-patchy-beard-styles-and-solutions'
),
(
  'grow_and_see', 'Let it grow, then decide',
  array['even','patchy_cheeks','chin_moustache','thin'], 1, array[]::text[],
  'A month of growth shows where your hair really comes in.',
  'Leave the length alone for a month. Only tidy the neck.',
  'Tidy the neck once a week', 'Barber practice',
  'https://www.artofmanliness.com/style/facial-hair/your-no-nonsense-guide-to-choosing-the-right-beard-style/'
)
on conflict (id) do nothing;

-- Same shape as reference_haircut_advice. Shapes with no row have none because
-- barbers' advice for them was missing, or a remark about the face.
create table if not exists public.reference_beard_advice (
  id            text primary key,
  face_shape_id text not null references public.reference_face_shapes (id),
  -- 'helps' moves styles with the feature up and 'avoid' moves them down.
  -- Neither removes a style.
  effect        text not null check (effect in ('helps','avoid')),
  feature       text not null check (
    feature in ('clean_shaven','moustache','longer_chin','fuller_cheeks')
  ),
  advice        text not null,
  source_url    text not null
);

insert into public.reference_beard_advice
  (id, face_shape_id, effect, feature, advice, source_url)
values
('round_longer_chin', 'round', 'helps', 'longer_chin',
 'More length at the chin than the cheeks, which barbers like with a round shape.',
 'https://www.fashionbeans.com/article/right-beard-for-your-face-shape/'),
('oblong_fuller_cheeks', 'oblong', 'helps', 'fuller_cheeks',
 'Fuller cheeks add width, which barbers like with an oblong shape.',
 'https://www.fashionbeans.com/article/right-beard-for-your-face-shape/'),
('oblong_longer_chin', 'oblong', 'avoid', 'longer_chin',
 'Extra length at the chin.',
 'https://www.artofmanliness.com/style/facial-hair/your-no-nonsense-guide-to-choosing-the-right-beard-style/'),
('diamond_longer_chin', 'diamond', 'avoid', 'longer_chin',
 'A long or pointed chin.',
 'https://www.fashionbeans.com/article/right-beard-for-your-face-shape/')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 2. Tips for every card
-- ----------------------------------------------------------------------------

create table if not exists public.reference_look_tips (
  id             text primary key,
  card           text not null check (
    card in ('facial_hair','brows','lashes','glasses','height')
  ),
  -- The order to read them in. Not a ranking.
  tip_order      int not null,
  -- 'doctor' means Mirror stops there and suggests nothing.
  kind           text not null check (kind in ('tip','skip','myth','doctor')),
  title          text not null,
  body           text not null,
  basis          text not null,
  source_url     text not null,
  eye_warning    text,

  -- At most one of these. None means the tip is for everyone.
  face_shape_id  text references public.reference_face_shapes (id),
  glasses_problem text check (
    glasses_problem in ('slides','pinches','cheeks','strong_lenses')
  ),
  height         text check (height in ('shorter','between','taller')),

  constraint look_tip_one_audience check (
    num_nonnulls(face_shape_id, glasses_problem, height) <= 1
  ),
  -- "is not null" matters: a check that comes out NULL lets the row in.
  constraint lash_tips_carry_an_eye_warning check (
    card <> 'lashes'
    or (eye_warning is not null and trim(eye_warning) <> '')
  )
);

comment on table public.reference_look_tips is
  'Tips on the Your look cards. basis says whose advice it is and is shown to '
  'the user. A lash tip without an eye warning is refused.';

insert into public.reference_look_tips
  (id, card, tip_order, kind, title, body, basis, source_url, eye_warning,
   face_shape_id, glasses_problem, height)
values
-- Facial hair
('beard_wait', 'facial_hair', 10, 'tip', 'Give it a month before you judge it',
 'After a few weeks of growth you can tell what kind of beard you can grow. Before that, you’re guessing.',
 'Barber advice',
 'https://www.artofmanliness.com/style/facial-hair/your-no-nonsense-guide-to-choosing-the-right-beard-style/',
 null, null, null, null),
('beard_gaps', 'facial_hair', 20, 'tip', 'Gaps: short or long?',
 'Advice differs. Barbers keep patchy areas short. Dermatologists say longer hair can cover sparse spots. Short is quicker to try.',
 'Dermatologist advice (AAD), and barbers disagree',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/face/diy-treatment-common-beard-problems',
 null, null, null, null),
('beard_young', 'facial_hair', 30, 'tip', 'Under 30? It may still fill in',
 'Most beards keep getting thicker from 18 to 30. How thick yours gets is mostly genetic.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/cant-grow-a-full-beard-theres-an-explanation-for-that',
 null, null, null, null),
('beard_wash', 'facial_hair', 40, 'tip', 'Wash it every day',
 'Use a gentle face cleanser, not soap. Rub in moisturizer or a little beard oil while it’s still damp.',
 'Dermatologist advice (AAD)',
 'https://aad.org/public/everyday-care/skin-care-secrets/face/healthy-beard',
 null, null, null, null),
('beard_neckline', 'facial_hair', 50, 'tip', 'Where the neck line goes',
 'About two fingers above your Adam’s apple, curving up toward each ear. Trim everything below it.',
 'Barber advice',
 'https://www.apetogentleman.com/designer-stubble-guide-men/',
 null, null, null, null),
('beard_bumps', 'facial_hair', 60, 'tip', 'If shaving gives you bumps',
 'Shave at the end of a shower, with the grain, without pulling your skin tight. Or let it grow for a while.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/face/diy-treatment-common-beard-problems',
 null, null, null, null),
('beard_flakes', 'facial_hair', 70, 'tip', 'Flakes in your beard',
 'Wash it with a dandruff shampoo once a week. If the rash stays, hurts or the skin breaks, see a dermatologist.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/face/diy-treatment-common-beard-problems',
 null, null, null, null),
('beard_minoxidil', 'facial_hair', 80, 'doctor', 'Minoxidil for a thicker beard',
 'Talk to a dermatologist before you try it. On the face it often leaves skin raw and irritated.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/face/diy-treatment-common-beard-problems',
 null, null, null, null),
('beard_patch', 'facial_hair', 90, 'doctor', 'A new bald patch, or a change on one side',
 'That needs a doctor, not a trim. Some causes spread without treatment.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/cant-grow-a-full-beard-theres-an-explanation-for-that',
 null, null, null, null),
('beard_lump', 'facial_hair', 100, 'doctor', 'A lump that grows, bleeds or changes',
 'See a dermatologist right away.',
 'Dermatologist advice (AAD)',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/face/diy-treatment-common-beard-problems',
 null, null, null, null),
-- Brows
('brow_trim', 'brows', 10, 'tip', 'Snip only what sticks out',
 'Brush your brows up with a fine comb and cut the tips that pass your natural line. That keeps your own shape.',
 'Style advice',
 'https://melmagazine.com/en-us/story/men-eyebrow-grooming',
 null, null, null, null),
('brow_between', 'brows', 20, 'tip', 'Tweeze between them, don’t shave',
 'A razor takes off more than you meant to, and it shows.',
 'Style advice',
 'https://melmagazine.com/en-us/story/men-eyebrow-grooming',
 null, null, null, null),
('brow_less', 'brows', 30, 'tip', 'Take off less than you think',
 'Plucked brows usually take two to three months to grow back. Plucking every day can scar the skin.',
 'Dermatologist advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/5-ways-to-get-overplucked-eyebrows-to-grow-back/',
 null, null, null, null),
('brow_minoxidil', 'brows', 40, 'doctor', 'Minoxidil for thin brows',
 'In a 16-week trial of 39 adults, a 2% lotion thickened brows more than a dummy lotion did. It isn’t approved for brows, so ask a doctor before you try it.',
 'Research, one small trial',
 'https://mfuir.mfu.ac.th/jspui/bitstream/123456789/890/1/101281-Abstract.pdf',
 'It irritates eyes, and a rare problem at the back of the eye has been reported. If your vision changes or your eye hurts, get care right away.',
 null, null, null),
('brow_castor', 'brows', 50, 'myth', 'Castor oil grows brows',
 'No good study shows that it does. It coats the hair, so brows can look shinier.',
 'Myth, no good evidence',
 'https://www.nbcnews.com/health/health-news/can-castor-oil-help-eyes-know-social-media-claims-rcna96753',
 'Store-bought castor oil isn’t sterile. Keep it out of your eyes.',
 null, null, null),
('brow_loss', 'brows', 60, 'doctor', 'Brows that thin or fall out',
 'See a doctor as soon as you notice it, especially with pain or a change in skin color. Many causes have nothing to do with grooming.',
 'Doctor advice (Cleveland Clinic)',
 'https://my.clevelandclinic.org/health/symptoms/24820-madarosis',
 null, null, null, null),
-- Lashes: every row carries an eye warning
('lash_clean', 'lashes', 10, 'tip', 'Keep your lids clean',
 'If you wear eye makeup, take it off before bed. Be gentle, because rubbing is hard on lashes.',
 'Eye doctor advice (AAO)',
 'https://www.aao.org/eye-health/tips-prevention/eye-makeup',
 'Keep remover out of your eyes and rinse it off your lids.',
 null, null, null),
('lash_makeup', 'lashes', 20, 'tip', 'Replace eye makeup after three months',
 'Never share it, even with family. Bacteria grow easily in creamy and liquid makeup.',
 'Eye doctor advice (AAO)',
 'https://www.aao.org/eye-health/tips-prevention/eye-makeup',
 'If you get an eye infection, throw out all your eye makeup and wear none until it’s gone.',
 null, null, null),
('lash_curlers', 'lashes', 30, 'tip', 'Don’t use a curler every day',
 'Curlers can bend and break lashes. Heated ones are harder on them.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/why-are-my-eyelashes-falling-out',
 'Never separate lashes with anything sharp. A slip can hurt your eye.',
 null, null, null),
('lash_extensions', 'lashes', 40, 'tip', 'If you want extensions',
 'Go to a trained professional. Ask what’s in the glue, and have it tested on your wrist first. They can cost you some of your own lashes.',
 'Eye doctor advice (AAO)',
 'https://www.aao.org/eye-health/drugs/eyelash-extension-facts-safety',
 'The glue can cause an allergic reaction or an infection. If your eyes hurt, itch or swell, don’t pull them off. See an eye doctor right away.',
 null, null, null),
('lash_serums', 'lashes', 50, 'skip', 'Store-bought growth serums',
 'Skip any with “prost” inside an ingredient name, like isopropyl cloprostenate or ethyl tafluprostamide. They’re close relatives of a prescription drug.',
 'Health agency warning (ANSES, France)',
 'https://www.anses.fr/en/content/eyelash-growth-serums-may-change-your-eye-colour',
 'They can darken your eye color for good and shrink the fat around your eye.',
 null, null, null),
('lash_castor', 'lashes', 60, 'myth', 'Castor oil grows lashes',
 'There’s no good evidence that it does. It coats lashes, so they look thicker and shinier.',
 'Myth, according to an eye doctor',
 'https://www.nyp.org/healthmatters/castor-oil-myths-and-facts',
 'It isn’t sterile. In your eye it can cause an infection or an ulcer.',
 null, null, null),
('lash_vaseline', 'lashes', 65, 'myth', 'Vaseline grows lashes',
 'It doesn’t. It holds moisture in, so lashes can look fuller for a while.',
 'Myth, checked by medical reviewers (Healthline)',
 'https://www.healthline.com/health/vaseline-on-eyelashes',
 'It isn’t sterile, and it blurs your vision if it gets in. If you often get eye infections, ask an eye doctor first.',
 null, null, null),
('lash_prescription', 'lashes', 70, 'doctor', 'Prescription lash growth',
 'Latisse is the only one approved in the US. Whether to use it is for you and an eye doctor. Mirror never suggests it.',
 'Eye doctor advice (AAO)',
 'https://aao.org/eye-health/drugs/latisse',
 'It can darken your eye color, and that can’t be undone.',
 null, null, null),
('lash_loss', 'lashes', 80, 'doctor', 'Lashes that thin or fall out',
 'See a doctor as soon as you notice it. Losing 1 to 5 a day is normal.',
 'Doctor advice (Cleveland Clinic)',
 'https://my.clevelandclinic.org/health/symptoms/24820-madarosis',
 'Red, sore or crusted lids need an eye doctor too. If you lose vision or can’t move your eye, go to the emergency room.',
 null, null, null),
-- Glasses: what the user says is wrong now
('glasses_slides', 'glasses', 10, 'tip', 'They slide down',
 'Try a low bridge fit, or a frame with adjustable nose pads. An optician can adjust the pair you have.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/low-bridge-fit',
 null, null, 'slides', null),
('glasses_pinches', 'glasses', 11, 'tip', 'They pinch or leave marks',
 'Look for adjustable nose pads. Let an optician bend them, because frames are easy to overstress.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/adjustable-nose-pad-glasses-customizing-how-your-frames-fit-2',
 null, null, 'pinches', null),
('glasses_cheeks', 'glasses', 12, 'tip', 'They touch your cheeks',
 'Try a low bridge fit, which is made to keep the frame off your cheeks. Smile when you test a pair.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/low-bridge-fit',
 null, null, 'cheeks', null),
('glasses_strong', 'glasses', 13, 'tip', 'Your lenses are thick',
 'Pick a smaller frame with a thicker rim. Big, rimless or thin metal frames show the edge more. Ask about high-index lenses.',
 'Optician practice',
 'https://www.aop.org.uk/ot/our-journal/june-july-2026/at-the-dispensing-desk',
 null, null, 'strong_lenses', null),
-- Glasses: checks for everyone
('glasses_center', 'glasses', 20, 'tip', 'Your eyes sit in the middle of each lens',
 'Check it side to side and up and down.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/how-should-glasses-fit',
 null, null, null, null),
('glasses_width', 'glasses', 21, 'tip', 'The frame is about as wide as your face',
 'It lines up with your temples and doesn’t stick out far past them.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/how-should-glasses-fit',
 null, null, null, null),
('glasses_bridge', 'glasses', 22, 'tip', 'The bridge rests on your nose',
 'No pinching and no sliding. Lean forward: they should stay on your ears.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/how-should-glasses-fit',
 null, null, null, null),
('glasses_smile', 'glasses', 23, 'tip', 'Your brows show and your cheeks don’t touch',
 'Smile. If the frame lifts, it sits too low or it’s too big.',
 'Optician practice (Warby Parker)',
 'https://www.warbyparker.com/learn/how-should-glasses-fit',
 null, null, null, null),
-- Glasses: style, after fit. No oblong row: the source doesn't cover it.
('glasses_round', 'glasses', 30, 'tip', 'Style habit for a round shape',
 'Rectangular or square frames, wider than they are tall.',
 'Style habit, no studies',
 'https://www.warbyparker.com/learn/eyeglass-shapes-face-guide',
 null, 'round', null, null),
('glasses_square', 'glasses', 31, 'tip', 'Style habit for a square shape',
 'Round or oval frames, or a slim metal one.',
 'Style habit, no studies',
 'https://www.warbyparker.com/learn/eyeglass-shapes-face-guide',
 null, 'square', null, null),
('glasses_oval', 'glasses', 32, 'tip', 'Style habit for an oval shape',
 'Most frames, so go by fit and what you like.',
 'Style habit, no studies',
 'https://www.warbyparker.com/learn/eyeglass-shapes-face-guide',
 null, 'oval', null, null),
('glasses_heart', 'glasses', 33, 'tip', 'Style habit for a heart shape',
 'Round or oval frames, light along the bottom.',
 'Style habit, no studies',
 'https://www.warbyparker.com/learn/eyeglass-shapes-face-guide',
 null, 'heart', null, null),
('glasses_diamond', 'glasses', 34, 'tip', 'Style habit for a diamond shape',
 'Frames that sweep up at the outer corners, and not narrow ones.',
 'Style habit, no studies',
 'https://www.warbyparker.com/learn/eyeglass-shapes-face-guide',
 null, 'diamond', null, null),
('glasses_yours', 'glasses', 40, 'tip', 'What you like beats a face shape rule',
 'Even eyewear stylists say not to follow the rules too closely.',
 'Optician practice',
 'https://www.aop.org.uk/ot/features/2023/10/05/lessons-from-an-eyewear-stylist',
 null, null, null, null),
('glasses_doctor', 'glasses', 50, 'doctor', 'New glasses still feel wrong after two weeks',
 'Take them back to check they were made correctly, or ask your eye doctor to check the prescription.',
 'Eye doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/how-long-does-it-take-to-adjust-to-new-glasses',
 null, null, null, null),
-- Height: one note at most
('height_shorter', 'height', 10, 'tip', 'A little volume at the front',
 'A quiff or a short pompadour adds some height at the front. Skip it if you don’t want the extra styling.',
 'Style opinion, no studies',
 'https://www.realmenrealstyle.com/hairstyles-for-short-men/',
 null, null, null, 'shorter'),
('height_taller', 'height', 20, 'tip', 'Nothing to change',
 'Stylists say any length works when you’re tall. The advice was written about women, and it’s only opinion.',
 'Style opinion, no studies',
 'https://hairfinder.com/tips/body_type_hairstyle.htm',
 null, null, null, 'taller')
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 3. The user's answers: one row per person, every answer optional
-- ----------------------------------------------------------------------------

create table if not exists public.look_profiles (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  beard_coverage   text check (
    beard_coverage in ('even','patchy_cheeks','chin_moustache','thin')
  ),
  weekly_trims     int check (weekly_trims in (1, 3, 7)),
  beard_nevers     text[] not null default '{}' check (
    beard_nevers <@ array['clean_shaven','moustache','longer_chin']
  ),
  glasses_problems text[] not null default '{}' check (
    glasses_problems <@ array['slides','pinches','cheeks','strong_lenses']
  ),
  -- A word the user picks, never a number.
  height           text check (height in ('shorter','between','taller')),
  updated_at       timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. Styles the user has tried, and what they thought two weeks later
-- ----------------------------------------------------------------------------

create table if not exists public.beard_trials (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  style_id    text not null references public.reference_beard_styles (id),
  started_on  date not null,
  -- The same three words as haircuts.verdict, never a scale.
  verdict     text check (verdict in ('keep','change','not_again')),
  note        text check (char_length(note) <= 200),
  created_at  timestamptz not null default now()
);
create index if not exists beard_trials_user_started_idx
  on public.beard_trials (user_id, started_on desc);

-- ----------------------------------------------------------------------------
-- 5. RLS: rules readable by everyone and writable by nobody through the app;
--    answers owner-only
-- ----------------------------------------------------------------------------

alter table public.reference_beard_styles enable row level security;
alter table public.reference_beard_advice enable row level security;
alter table public.reference_look_tips    enable row level security;
alter table public.look_profiles          enable row level security;
alter table public.beard_trials           enable row level security;

drop policy if exists reference_beard_styles_public_read on public.reference_beard_styles;
create policy reference_beard_styles_public_read on public.reference_beard_styles
  for select using (true);

drop policy if exists reference_beard_advice_public_read on public.reference_beard_advice;
create policy reference_beard_advice_public_read on public.reference_beard_advice
  for select using (true);

drop policy if exists reference_look_tips_public_read on public.reference_look_tips;
create policy reference_look_tips_public_read on public.reference_look_tips
  for select using (true);

drop policy if exists look_profiles_owner_all on public.look_profiles;
create policy look_profiles_owner_all on public.look_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists beard_trials_owner_all on public.beard_trials;
create policy beard_trials_owner_all on public.beard_trials
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
