# Mirror

Mirror is a photo-tracking app for grooming and skincare progress. It does not score your appearance, rate your attractiveness, or compute facial proportions — that's not a missing feature, it's the reason the app exists.

## Why no score

Most apps in this category ("looksmaxxing" apps) sell you a number: an attractiveness score, usually built on the Marquardt phi mask or similar proportion-based facial measurement. That approach doesn't hold up. The ratios it's built on were derived from a narrow sample of fashion models, and they don't replicate across non-European populations — the error introduced by locating landmarks on a photo is close to the same size as the population variation the score is supposedly measuring. There's no signal there to build a product on.

The one part of those apps that's actually useful — looking at a photo of yourself now next to a photo from weeks ago — doesn't need a score attached to it. Mirror keeps that part and drops the rest. This isn't a UI decision; there's no rating, percentile, or proportion field anywhere in the database schema. It was left out at the data-model level, not just hidden from the screen.

## What it does

- **Capture** — a guided three-angle photo session (front, left profile, right profile). Each shot is taken against a ghost outline of your last session's photo, so you align the same way every time without anyone measuring anything. That alignment consistency is what makes the next feature possible.
- **Compare** — side-by-side and slider-overlay views between any two sessions, plus a timeline scrub across all your sessions for one angle.
- **Check-in** — a daily entry on the Today tab, meant to take ten seconds with one thumb and no camera: is your skin better, the same or worse than yesterday, tick off your routine, read one sourced tip. It counts days checked in out of the last seven, not streaks.
- **Stack** — your active products with start dates, on the You tab, so check-ins can eventually be tied back to what you were using when.
- **Readings** — an optional AI-assisted pass over your three-angle capture (face shape, skin type, hair type, dimorphism traits) using Claude's vision API against a fixed reference taxonomy. Every output lands as an editable, pre-filled suggestion in the same manual-entry form you'd use anyway — nothing saves until you review and submit it, and a `face_shape_source` field records whether the final value came from the model or from your edit.
## What it deliberately doesn't do

- No attractiveness score, rating, or percentile
- No proportion or ratio measurement, phi mask, facial thirds, or canthal tilt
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

Create `.env.local` (gitignored; never commit it). Keep comments on their own lines: the scripts' `.env.local` parser reads everything after `=` as the value.

```
# App
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
# Server-only. Used by the Readings vision route.
ANTHROPIC_API_KEY=

# Scripts only. Nothing under src/ reads these.
SUPABASE_SERVICE_ROLE_KEY=
DB_URL=
```

| Variable | Where it's used | Exposure |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app, scripts | Sent to the browser |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | app, scripts | Sent to the browser; every table is behind RLS |
| `ANTHROPIC_API_KEY` | `src/lib/anthropic.ts` only | Server-only. If it's missing, Readings shows an error and the manual form still works |
| `SUPABASE_SERVICE_ROLE_KEY` | `scripts/seed-compare.mjs`, `scripts/verify.mjs` | Scripts only. Bypasses RLS |
| `DB_URL` | migration and `verify-*` scripts | Scripts only. Postgres connection string. These scripts read it from the shell environment, not from `.env.local`, so set it for the command you run |

Then:

```bash
npm run dev
```

### Running a Reading locally

A Reading needs `ANTHROPIC_API_KEY` in `.env.local`. Before the first one, run:

```bash
node scripts/verify-vocab.mjs
```

It checks, with the anon key, that the reference tables and ids the vision route depends on exist in the live database. It needs network access to the Supabase project. The project is on the free tier and pauses after about a week idle, so "fetch failed" on every query usually means it's paused, not broken. Then `npm run dev`, take a capture, and the app opens the Reading form for that session.

Migrations live in `supabase/migrations/` and can be applied with `scripts/run-migration.mjs` (needs a `DB_URL` Postgres connection string).

## Privacy

Face photos are sensitive. Storage is a private, RLS-locked bucket scoped to the owning user, with no third-party analytics on any route that renders a photo. Photos leave it in one case: preparing a reading sends that session's three photos to Anthropic's Claude API.
