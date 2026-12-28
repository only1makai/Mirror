# Mirror

Mirror is a photo-tracking app for grooming and skincare progress. It does not score your appearance, rate your attractiveness, or compute facial proportions — that's not a missing feature, it's the reason the app exists.

## Why no score

Most apps in this category ("looksmaxxing" apps) sell you a number: an attractiveness score, usually built on the Marquardt phi mask or similar proportion-based facial measurement. That approach doesn't hold up. The ratios it's built on were derived from a narrow sample of fashion models, and they don't replicate across non-European populations — the error introduced by locating landmarks on a photo is close to the same size as the population variation the score is supposedly measuring. There's no signal there to build a product on.

The one part of those apps that's actually useful — looking at a photo of yourself now next to a photo from weeks ago — doesn't need a score attached to it. Mirror keeps that part and drops the rest. This isn't a UI decision; there's no rating or percentile field anywhere in the database schema. It was left out at the data-model level, not just hidden from the screen.

## What it does

- **Capture** — a guided three-angle photo session (front, left profile, right profile). Each shot is taken against a ghost outline of your last session's photo, so you align the same way every time without anyone measuring anything. That alignment consistency is what makes the next feature possible.
- **Compare** — side-by-side and slider-overlay views between any two sessions, plus a timeline scrub across all your sessions for one angle.
- **Check-in** — a daily entry on the Today tab, meant to take ten seconds with one thumb and no camera: is your skin better, the same or worse than yesterday, tick off your routine, read one sourced tip. It counts days checked in out of the last seven, not streaks.
- **Stack** — your active products with start dates, on the You tab, so check-ins can eventually be tied back to what you were using when.
- **Readings** — an optional AI-assisted pass over your three-angle capture (face shape, skin type, hair type, dimorphism traits) using Claude's vision API against a fixed reference taxonomy. Every output lands as an editable, pre-filled suggestion in the same manual-entry form you'd use anyway — nothing saves until you review and submit it, and a `face_shape_source` field records whether the final value came from the model or from your edit.
- **Face shape scan** — five hands-free photos, measured in the browser and never uploaded. You check three dots, it says which shape or which two you fall between, and you can change the answer. The face finder is Google's MediaPipe (Apache 2.0), hosted by Mirror itself and pinned to a version with no usage reporting.

## What it deliberately doesn't do

- No attractiveness score, rating, or percentile
- No phi mask, facial thirds, canthal tilt or "ideal" proportions. The one thing it measures is face shape, on your phone, and only to describe it
- No social feed, leaderboard, or comparison to other users

## Status

Capture, Compare, Check-in, Stack, and Readings are built and running. Two things aren't built end-to-end yet:

- **Correlate** — surfacing observed associations between log data and interventions (e.g. breakout trends after starting a product), gated on at least 8 weeks of data and presented as observations, not causal claims.
- **Mirror Toy** — a symmetry visualizer, pure novelty, explicitly scoped to never grow a number.

## Stack

Next.js (App Router), Supabase (Postgres + Storage + Auth), deployed on Vercel. PWA, installable, no native app.

## Local setup

```bash
git clone https://github.com/only1makai/Mirror.git
cd Mirror
npm install
```

Create `.env.local` with:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

Then:

```bash
npm run dev
```

Migrations live in `supabase/migrations/` and can be applied with `scripts/run-migration.mjs` (needs a `DB_URL` Postgres connection string).

## Privacy

Face photos are sensitive. Storage is a private, RLS-locked bucket scoped to the owning user, with no third-party analytics on any route that renders a photo. Photos leave it in one case: preparing a reading sends that session's three photos to Anthropic's Claude API.
