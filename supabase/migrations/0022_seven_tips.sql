-- Mirror — 0022_seven_tips
-- Seven more tip cards: a puffy face, when to take photos, and four things
-- that are popular online or need a doctor.
--
-- What it does:
--   1. "face" as a topic, for a puffy face in the morning and for swelling
--      that stays. The two sit together so the second is read with the first.
--   2. third_url: a third source link, for a card whose claims sit on three
--      pages. Every claim on a card should be findable from its links.
--   3. The seven cards. None takes a turn on Today or as the one thing after
--      a scan: each answers a question someone went looking for.
--
-- No card gives a diet, a calorie or weight target, a water pill, a herb to
-- take or a jaw gadget, and none offers a thinner face as something to work
-- toward. An edit that adds one is wrong.
--
-- Run after 0019, which last changed the list of topics. It doesn't depend on
-- 0020 or 0021, and the app works without it: the cards just don't show.
-- Adds one empty column and new rows; no user data changes.
-- Safe to re-run: the cards use `do nothing`, so running this again never
-- undoes the owner's edits. Running 0019 again after this one stops with an
-- error at its shorter topic list; if that happens, run this file again.

alter table public.reference_tip_cards
  drop constraint if exists reference_tip_cards_topic_check;
alter table public.reference_tip_cards
  add constraint reference_tip_cards_topic_check check (
    topic in ('skin', 'hair', 'eyes', 'face', 'habits', 'popular', 'teeth')
  );

alter table public.reference_tip_cards
  add column if not exists third_url text;
alter table public.reference_tip_cards
  drop constraint if exists tip_card_third_url_is_a_link;
alter table public.reference_tip_cards
  add constraint tip_card_third_url_is_a_link check (
    third_url is null or (third_url like 'https://%' and evidence_url is not null)
  );
comment on column public.reference_tip_cards.third_url is
  'A third page, when the claims on a card need more than two.';

insert into public.reference_tip_cards
  (id, topic, card_order, verdict, title, tip, claim, evidence, timing, risk,
   basis, source_url, evidence_url, third_url, checked_on)
values
-- Puffy face
('face_puffy', 'face', 10, 'quick', 'A puffy face in the morning',
 'Some of it is normal and fades in a few hours. Salty food, alcohol and a bad night can add to it. Keep your head raised when you sleep, and hold a cold cloth on your face.',
 'Less puffiness for a while.',
 'Cleveland Clinic advice on sleep, a raised head and cold. The American Heart Association lists puffiness as an effect of too much salt, and Drinkaware says alcohol can leave skin looking puffy. This is advice, not the result of a study.',
 'Slight puffiness usually goes within a few hours of waking, with or without the cloth.',
 'If it comes on suddenly, hurts badly or lasts more than a few days, see a doctor.',
 'Doctor advice (Cleveland Clinic)',
 'https://my.clevelandclinic.org/health/symptoms/facial-swelling',
 'https://www.heart.org/en/healthy-living/healthy-eating/eat-smart/sodium/effects-of-excess-sodium-infographic',
 'https://www.drinkaware.co.uk/facts/health-effects-of-alcohol/general-health-effects/how-alcohol-affects-your-appearance',
 '2026-12-31'),
('face_swelling', 'face', 20, 'doctor', 'Face swelling that stays',
 'See a doctor if it’s sudden, hurts badly or lasts more than a few days. If it’s hard to breathe or swallow, call emergency services now.',
 'Finds a cause that home care can’t fix.',
 'Cleveland Clinic advice. The page doesn’t name a study.',
 'Normal morning puffiness goes within a few hours. This doesn’t.',
 'Sudden swelling can be a serious allergic reaction. Don’t wait to see if it passes.',
 'Doctor advice (Cleveland Clinic)',
 'https://my.clevelandclinic.org/health/symptoms/facial-swelling',
 null, null, '2026-12-31'),
-- Habits: also shown with the camera (src/app/capture)
('photo_time', 'habits', 30, 'small', 'Take weekly photos at the same time of day',
 'Your face can hold more fluid in the morning, so a morning photo next to an evening one can look like a change that isn’t real.',
 'Makes two photos fairer to compare.',
 'In one study, 22 people rated their own eyelids, which were more swollen on waking. In another, a 3D scan of 6 people found more swelling in the morning than the afternoon before. Both looked at eyelids, not the whole face.',
 'In the first study, eyelids were close to normal again six hours after waking.',
 'If two photos were taken at different times of day, don’t read much into a small difference.',
 'Research, two small studies',
 'https://iovs.arvojournals.org/article.aspx?articleid=2637637',
 'https://iovs.arvojournals.org/article.aspx?articleid=2392129',
 'https://my.clevelandclinic.org/health/symptoms/facial-swelling',
 '2026-12-31'),
-- Popular online
('mewing', 'popular', 40, 'skip', 'Mewing',
 'Skip it. Pressing your tongue to the roof of your mouth isn’t strong enough to change your face. For crooked teeth or a sore jaw, see a dentist or an orthodontist.',
 'Sold as a way to reshape your jaw.',
 'Cleveland Clinic says research doesn’t support it for any of its claims.',
 'No change to wait for.',
 'It can make jaw tension and jaw joint problems worse. It can also make teeth more crooked, especially in kids and teenagers.',
 'Doctor advice (Cleveland Clinic)',
 'https://health.clevelandclinic.org/what-is-mewing',
 null, null, '2026-12-31'),
('debloat_powder', 'popular', 50, 'skip', 'Debloat powders',
 'Skip them. Many are herbs such as dandelion, sold as a way to lose water. There’s no good evidence they slim a face.',
 'Sold as a way to get rid of bloating and puffiness.',
 'The National Institutes of Health finds no compelling evidence for dandelion for any health condition. WebMD says small studies suggest horsetail, a herb in some of them, may make you pee slightly more. The FDA doesn’t approve supplements before they’re sold.',
 'No change to wait for.',
 'They may not mix with water pills, lithium and other medicines. Ask a doctor first if you’re pregnant or have heart, kidney or liver problems.',
 'Research, summed up by the NIH',
 'https://www.nccih.nih.gov/health/dandelion',
 'https://www.webmd.com/vitamins-supplements/ingredientmono-843-horsetail.aspx',
 'https://www.fda.gov/food/information-consumers-using-dietary-supplements/questions-and-answers-dietary-supplements',
 '2026-12-31'),
('hollow_cheeks', 'popular', 60, 'skip', 'Tricks for hollow cheeks',
 'Skip them. Your genes, your age and your weight all affect how full your cheeks are, and no exercise takes fat off only your cheeks.',
 'Sold as a way to carve out your cheeks.',
 'Harvard Health says you can’t take fat off one spot, and that it’s still debated whether face exercises work. WebMD says no data shows they reduce face fat.',
 'No change to wait for.',
 'Surgery takes the fat out for good. Faces lose fat with age, so cheeks can end up looking sunken.',
 'Doctor advice (Harvard Health)',
 'https://www.harvardhealth.org/healthy-aging-and-longevity/buccal-fat-removal-what-to-know-about-cheek-reduction-surgery-and-nonsurgical-ways-to-lose-facial-fat',
 'https://www.webmd.com/obesity/features/can-you-lose-fat-in-your-face',
 'https://www.hopkinsmedicine.org/health/expert-qa/buccal-fat-removal',
 '2026-12-31'),
-- Skin: sits right after adapalene
('tretinoin', 'skin', 105, 'doctor', 'Tretinoin',
 'It treats acne and needs a prescription, so ask a doctor. Adapalene is a related gel you can buy without one, and it has its own tip here.',
 'Treats acne.',
 'Its label is for acne, and dermatologists list it as a prescription treatment. The label page gives no trial numbers.',
 'It can take more than six weeks. Acne can look worse in the first weeks, and the label says that’s no reason to stop.',
 'Not while you’re pregnant. Skin burns more easily in the sun, so wear sunscreen. It can badly irritate skin with eczema.',
 'Drug label and dermatologist advice (AAD)',
 'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c7860dcd-91b0-44e0-98d6-a843b16457e1',
 'https://www.aad.org/public/everyday-care/skin-care-secrets/anti-aging/retinoid-retinol',
 null, '2026-12-31')
on conflict (id) do nothing;
