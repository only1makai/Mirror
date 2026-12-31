-- Mirror — 0019_teeth_tips
-- Whitening tips, off until the user turns them on.
--
-- What it does:
--   1. look_profiles.show_teeth: the user's own switch. Off for everyone, and
--      nothing in the app turns it on or suggests turning it on.
--   2. Teeth as a topic in reference_tip_cards, so these tips carry the same
--      verdict, risk line, source and checked date as every other card.
--   3. A rule that a teeth card is never the tip on Today or the one thing
--      after a scan, because most people haven't asked for it.
--   4. Eight cards.
--
-- Nothing here looks at a photo, and no shade is stored. A photo can't check
-- whether teeth are healthy, and a shade to aim for would be a score. An edit
-- that adds either is wrong.
--
-- Run after 0016, which makes the cards table. Adds one column and new rows;
-- no user data changes. Safe to re-run: the cards use `do nothing`, so running
-- this again never undoes the owner's edits.

alter table public.look_profiles
  add column if not exists show_teeth boolean not null default false;
comment on column public.look_profiles.show_teeth is
  'The user turned the teeth tips on. Set by them only, never from a photo.';

alter table public.reference_tip_cards
  drop constraint if exists reference_tip_cards_topic_check;
alter table public.reference_tip_cards
  add constraint reference_tip_cards_topic_check check (
    topic in ('skin', 'hair', 'eyes', 'habits', 'popular', 'teeth')
  );

alter table public.reference_tip_cards
  drop constraint if exists tip_card_teeth_only_when_asked;
alter table public.reference_tip_cards
  add constraint tip_card_teeth_only_when_asked check (
    topic <> 'teeth' or (not is_daily and offer_when is null)
  );

-- The rule 0013 set for the reference tables that existed then. Row level
-- security already refuses these writes; this refuses them earlier.
revoke insert, update, delete, truncate, references, trigger
  on public.reference_tip_cards from anon, authenticated;

insert into public.reference_tip_cards
  (id, topic, card_order, verdict, title, tip, claim, evidence, timing, risk,
   basis, source_url, evidence_url, checked_on)
values
('teeth_dentist', 'teeth', 10, 'doctor', 'Before you whiten',
 'Ask a dentist to look first. They can find what’s causing the color and tell you if whitening would help.',
 'Finds a cause that whitening can’t fix.',
 'Clear advice from the American Dental Association. The page doesn’t name a study for it.',
 'One visit, before you buy anything.',
 'If you’re pregnant, ask first, because there are few good studies. Whitening a full set isn’t advised while you still have baby teeth.',
 'Dentist advice (ADA)',
 'https://www.ada.org/resources/ada-library/oral-health-topics/whitening',
 'https://www.nemours.org/kidshealth/parents/articles/tooth-whitening-pregnancy.html',
 '2026-12-28'),
('teeth_strips', 'teeth', 20, 'works', 'Whitening strips',
 'Follow the box, and don’t use them longer or more often than it says.',
 'Peroxide lightens the color of the tooth itself.',
 'In four trials with 195 people, two weeks of strips lightened teeth more than strips with no peroxide. A Cochrane review called that evidence low certainty.',
 'About two weeks. It fades over time.',
 'Sore teeth and gums are common, and usually pass. Take a break if it happens. Get cavities and gum disease treated first.',
 'Doctor advice (Cleveland Clinic) and research',
 'https://health.clevelandclinic.org/is-teeth-whitening-safe/',
 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6517292',
 '2026-12-28'),
('teeth_toothpaste', 'teeth', 30, 'small', 'Whitening toothpaste',
 'Use it for stains from food and drinks. Look for the ADA Seal.',
 'Rubs stains off the surface. Most don’t change the color of the tooth.',
 'The ADA cites a 2020 review with limited evidence that these toothpastes whiten less than strips do.',
 'The page gives no date for results.',
 'The review found side effects much like those of strips, so stop if your teeth or gums get sore.',
 'Dentist advice (ADA)',
 'https://www.ada.org/resources/ada-library/oral-health-topics/whitening',
 'https://www.mouthhealthy.org/en/all-topics-a-z/teeth-whitening',
 '2026-12-28'),
('teeth_stains', 'teeth', 40, 'works', 'Keep stains from building up',
 'Brush twice a day for two minutes and clean between your teeth once a day. Rinse with water after coffee, tea or red wine.',
 'Fewer new stains. It won’t lighten the tooth itself.',
 'Clear advice from the American Dental Association and Cleveland Clinic. Neither page names a study for it.',
 'Every day.',
 'Smoking and other tobacco stain teeth too, even if you brush well.',
 'Dentist advice (ADA)',
 'https://mouthhealthy.org/all-topics-a-z/natural-teeth-whitening',
 'https://my.clevelandclinic.org/health/symptoms/10958-tooth-discoloration',
 '2026-12-28'),
('teeth_purple', 'teeth', 50, 'small', 'Purple toothpaste',
 'It’s a color trick, not whitening. Don’t expect much.',
 'A blue tint on the surface makes yellow look less yellow.',
 'Trials disagree. In one with 75 people it did no better than regular toothpaste, and one with 24 saw no change after brushing. One with 78 did see a change, and a toothpaste maker helped pay for it.',
 'Any change is temporary, because brushing takes the tint off.',
 'A few people in one trial had sore teeth or gums, fewer than with a bleaching gel. Long-term safety isn’t known.',
 'Research, one review of five studies',
 'https://pmc.ncbi.nlm.nih.gov/articles/PMC13050387',
 null, '2026-12-28'),
('teeth_diy', 'teeth', 60, 'skip', 'Charcoal, lemon and oil pulling',
 'Skip them. A toothpaste with the ADA Seal is safer.',
 'Sold or shared as natural ways to whiten.',
 'The American Dental Association says there’s no evidence that charcoal products are safe or work, and no reliable evidence for oil pulling.',
 'No date, because none of them is shown to work.',
 'Rough scrubs and acid wear away enamel. The layer under it is yellow, so teeth can look yellower.',
 'Dentist advice (ADA)',
 'https://mouthhealthy.org/all-topics-a-z/natural-teeth-whitening',
 null, '2026-12-28'),
('teeth_crowns', 'teeth', 70, 'skip', 'Whitening a crown, veneer or filling',
 'It won’t change color. If you need dental work, talk to your dentist about whitening before it’s made.',
 'Only natural teeth can get lighter.',
 'Clear advice from the American Dental Association. The page doesn’t name a study for it.',
 'It never changes, however long you whiten.',
 'The teeth around it can get lighter, and then it no longer matches.',
 'Dentist advice (ADA)',
 'https://www.mouthhealthy.org/en/all-topics-a-z/teeth-whitening',
 'https://www.urmc.rochester.edu/news/publications/health-matters/teeth-whitening-what-works-and-what-s-safe',
 '2026-12-28'),
('teeth_one_dark', 'teeth', 80, 'doctor', 'One tooth that changed color',
 'See a dentist, even if it doesn’t hurt. Go right away if you also have pain, bleeding gums or a hole in a tooth.',
 'Finds decay or an injury, which whitening doesn’t fix.',
 'Cleveland Clinic advice. The page doesn’t name a study.',
 'Don’t wait to see if it goes away.',
 'When only one tooth changes, the cause is often decay or an injury. Gray can mean the nerve inside has died.',
 'Doctor advice (Cleveland Clinic)',
 'https://my.clevelandclinic.org/health/symptoms/10958-tooth-discoloration',
 null, '2026-12-28')
on conflict (id) do nothing;
