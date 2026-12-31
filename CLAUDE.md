# CLAUDE.md — Mirror

Instructions for an autonomous coding agent working in `only1makai/Mirror`. Read this whole file before your first change. `ROADMAP.md` (shipped as `ROADMAP-Mirror.md`) is the work queue.

Last updated: 2026-11-17, against commit `0d326fa` on `main`.

---

## What it is

Mirror is a photo-tracking web app for grooming and skincare progress. A user captures three photos (front, left profile, right profile) against a ghost outline of their last session, so framing stays consistent week to week. They compare any two sessions, log skin, routine adherence and sleep daily, and track the products they use.

**It never scores a face.** No attractiveness rating, percentile, proportion ratio, phi mask, facial thirds, or canthal tilt. That isn't a missing feature; it is the reason the app exists. Scoring apps lean on facial-proportion norms that don't replicate across populations, and photo landmark error is about the same size as the variation those scores claim to measure. The rule is enforced in the schema: no score, rating, index or percentile column exists, and migration headers say any edit adding one is wrong.

**One narrow exception, allowed by the owner on 2026-12-28:** the face shape scan (`src/lib/shape/`) compares face length, forehead, cheekbone and jaw width to sort a face into one of the six shapes, and shows those proportions as plain facts. They are never stored, sent anywhere, rated, ranked or held against an ideal, and no other feature may measure a face.

## Who it's for

The owner first, then friends who want the same thing. Single-player by design. Multiplayer, social feeds, leaderboards and comparison to other users are permanently out of scope. It is also a portfolio project: the owner is a UCSC Technology & Information Management student, and the repo is public and read by recruiters, so code, commit messages and PR descriptions should read cleanly to an outsider.

## Tech stack

- **Next.js 16** (App Router, Turbopack in dev), React 19, TypeScript 5
- **Supabase**: Postgres, Auth (email OTP), Storage (private `photos` bucket)
- **Anthropic SDK** (`@anthropic-ai/sdk`) for the Readings vision route; model set in `src/lib/anthropic.ts` (`VISION_MODEL`)
- **sharp** for server-side image downscaling; **pg** for migration and verification scripts
- **Vercel** hosting, live at `mirror-tau-two.vercel.app`
- PWA (`public/manifest.webmanifest`, `public/sw.js`), no native app

## Install, run, test

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # tsc --noEmit
npm run build        # production build
npm test             # unit tests, no network or keys
```

`.env.local` (gitignored, never committed):

| Variable | Used by | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app, scripts | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | app, scripts | |
| `ANTHROPIC_API_KEY` | `src/lib/anthropic.ts` only | Server-only. The client is built lazily, so a missing key becomes a handled error state, not a boot crash. |
| `SUPABASE_SERVICE_ROLE_KEY` | `scripts/seed-compare.mjs`, `scripts/verify.mjs` only | Never import into `src/`. |
| `DB_URL` | migration and verify scripts | Postgres connection string. |

**Testing, honestly:** the tests cover the reading schema and validator, not the pages or the database. GitHub runs gates 1 to 3 on every PR. The gates for any PR are:

1. `npm run typecheck` passes
2. `npm run build` passes
3. `npm test` passes (Node 22.18 or later)
4. If you touched `src/lib/vision/` or `0002_reference.sql`: `node scripts/verify-vocab.mjs` passes. It needs network access to the Supabase project; if you can't reach it, say so in the PR instead of claiming it passed.

4. If you touched `src/lib/hair/pick.ts`: `node --test scripts/hair-picks.test.mjs` passes. If you changed haircut rows: `node scripts/verify-haircuts.mjs` passes (needs the database, like 3).

Paste raw command output into the PR description. The owner checks claims against raw output and rejects prose summaries of results.

The Supabase project is on the free tier and auto-pauses after about a week idle. "fetch failed" on every query usually means it's paused, not that the code is broken. Report it and stop; only the owner can resume it.

## Repo structure

```
mirror-prd.md                 Product spec (v0.1 + v1.1/v1.2 captured ideas). Source of intent.
supabase/migrations/          0001_init (core tables, RLS, bucket), 0002_reference (reference taxonomy + seed),
                              0003_readings (readings + two finding tables). Applied to production.
                              0004_skin_change (logs.skin_change). Owner applies it before the check-in is merged.
                              0005_face_shape_not_sure (face shape may be null). Owner applies it before that PR is merged.
                              0006_haircuts (haircut rules, hair answers, past cuts). Owner applies it before that PR is merged.
                              0007_routines (routine steps, product waiting times). Owner applies it before that PR is merged. Re-running 0002 undoes its text fixes, so run 0007 again after it.
                              0008_look_cards (facial hair, brow, lash, glasses and height advice, plus answers). Owner applies it before that PR is merged.
                              0009_reading_attempts (cap on paid readings). Applied to production.
                              0010_testers (people the owner lets past the weekly limits). Run again if 0009 is ever re-run.
                              0011_goals (goals, and which products are fine to start close to an event). Owner applies it, after 0007, before that PR is merged.
                              0012_routine_effort (the Simple, Standard or Extra setting and its steps). Owner applies it, after 0007 and 0011, before that PR is merged.
                              0014_face_shape_scans (the shape a user saved after a scan). Owner applies it, after 0013, before that PR is merged.
                              0015_own_products (what someone owns but doesn't use yet, and when and in what order each kind goes on). Owner applies it, after 0012, before that PR is merged.
                              0016_tip_cards (a checked card behind every tip on Today, and what the user did with the weekly pick). Owner applies it, after 0013, before that PR is merged.
                              0017_spot_check (advice for one pimple, and the spots people asked to be reminded about). Owner applies it, after 0013, before that PR is merged.
                              0018_product_verdicts (the answer to "Is this working?"). Owner applies it, after 0007, before that PR is merged.
                              0019_teeth_tips (whitening tips and the user's own switch for them, off by default). Owner applies it, after 0016, before that PR is merged.
                              0021_look_tab_words (one tip's wording). Owner applies it, after 0012. The app works without it.
scripts/                      Node scripts: run-migration, verify-*, seed-compare, inventory-0b, wipe-0b,
                              otp-diagnose, gen-icons. Several touch production. See "Never".
                              copy-face-engine runs before dev and build, and only copies files into public/face/.
src/middleware.ts             Session refresh. Uses a RELATIVE import on purpose (see Conventions).
src/app/
  page.tsx, CheckIn.tsx       Today: ten-second check-in (skin tap + routine ticks, saves on tap), one thing this week, one tip
  actions.ts                  saveCheckIn (writes only the columns it is given)
  tips/                       All tips by topic, and the saves for the weekly pick
  goal/                       What you're getting ready for: the plan, change of plans, and the look back after the day
  login/                      Email OTP sign-in
  capture/                    CaptureStudio: three-angle capture, ghost overlay, upload, lighting check
  spot/                       Spot check: a few questions about one pimple, what to do tonight, one follow-up (rules in src/lib/spot.ts)
  compare/                    Side-by-side, slider, timeline scrub, PNG export
  compare/working/            "Is this working?": photos from before a product and now, and the user's answer
  look/                       Your look: one tile per card. The cards themselves are still under you/
  you/                        You: a dashboard of what you use, your look picks and care routines
  you/shelf/                  What you own: morning and night order, clashes, the one missing basic (rules in src/lib/owned.ts)
  you/hair/, you/barber/      Hair card (three cuts, past cuts, keep/change/not again) and barber card
  you/shape/                  Face shape scan: five photos, check the dots, correct the answer. Runs on the device
  you/teeth/                  Whitening tips, off until the user turns them on. Cards from reference_tip_cards
  you/beard/, brows/, glasses/  The other Your look cards. Their saves are in you/look-actions.ts
  log/, stack/                Redirects to / and /you
  reading/[sessionId]/        Reading review form + submit action (the only writer of readings)
  api/readings/suggest/       Vision route: returns a draft, only counts the attempt
  account/                    Reset face history (two-stage confirm)
src/components/               Modal, LoadError, TabBar (bottom bar on phones, side menu from 1024px), PageLoading
src/lib/
  anthropic.ts                Lazy server-only client, timeouts, VISION_MODEL, READING_MODEL_VERSION
  vision/                     images (fetch + downscale), reference (live vocab), schema, prompt,
                              suggest (model call), validate
  supabase/                   client, server, middleware helpers, timeout-fetch
  day.ts, time-zone.ts        Calendar days in the user's own time zone, never UTC
  photo-week.ts               The weekly photo limit and the last complete session
  hair/                       pick (the rules, no imports), load (answers + tables), ask (the two-week question)
  shape/                      Face shape scan: engine (finds the face, in the browser), measure and decide (the rules), words
  look/                       beard and picks (the rules, type imports only; picks says which ones reach the routine), load (tips + answers), ask (the two-week question)
  goal.ts, goal-load.ts       Goals: the plan that works back from a date (the rules, type imports only besides day.ts), and the current goal
  tip-cards.ts, tip-cards-load.ts  Tip cards: verdict labels, the tip of the day, and loading them
  one-thing.ts                The one change to suggest after a scan (the rules, no model, never the photos)
  routine.ts                  Care routines, which steps each setting shows, and "too early to tell" dates
  spot.ts                     Spot check: which advice fits the answers, and when to ask again (the rules, no model, no photo)
  working.ts, working-load.ts "Is this working?" (the rules), and the photos and check-ins it reads
  photos.ts, types.ts, otp.ts
```

## Conventions

**Database**
- New schema change = new numbered migration file (`0004_*.sql`). Never edit an applied migration.
- Migrations are re-runnable: `if not exists`, `drop policy if exists`.
- RLS is default-deny and owner-only on every user table. One `for all` policy per table, matching `0001_init.sql`.
- Child tables carry no `user_id`. Ownership is derived with `EXISTS` back to `sessions.user_id`, so there is one copy of "who owns this."
- A new user table also needs its `_code_only` restrictive policy and, if one account can add many rows, a `limit_rows` trigger. Copy both from `0013_limits.sql`. Free text needs a length check.
- `reference_*` tables are world-readable (`for select using (true)`) and are the controlled vocabularies. Classification columns are real foreign keys into them.
- Care advice lives in `reference_routine_steps` and `reference_products`, never in components. Every row needs a `basis` (whose advice it is) and a source link that says the same thing. Leave out anything a doctor should decide.
- Tips on Today and on All tips are rows in `reference_tip_cards`, and the database refuses one without evidence, a risk line, a source and the day it was checked. Change `checked_on` only after reading the page again, twice a year.
- Spot check advice is rows in `reference_spot_advice`, each with its evidence, risk, source and the day it was checked. Change `checked_on` only after reading the page again.
- Tips on Today and on All tips are rows in `reference_tip_cards`, and the database refuses one without evidence, a risk line, a source and the day it was checked. Teeth cards are in the same table but show only on `/you/teeth`, and the database refuses one on Today. Change `checked_on` only after reading the page again, twice a year.
- Header comment on every migration explaining what and why.

**Supabase calls**
- All clients go through `timeoutFetch` (15s ceiling). It aborts with an error *named* `AbortError` on purpose: postgrest-js retries anything else, which once stretched a 15s timeout to 67s. Don't switch it to `AbortSignal.timeout()`.
- Supabase reports failures in the `error` field and doesn't throw. Always check `error`. Render `LoadError` on failure; never let a failed query render as an empty state like "No captures yet."

**Readings / vision**
- The route returns a draft. Its only write is counting the attempt, through `claim_reading_attempt()` (`0009`), right before the Claude call; if the count can't be checked, Claude isn't called. The only writer of readings is the form's submit action, after the user reviews. An unsaved draft stays in the browser (`src/lib/reading-draft.ts`).
- Nullable fields use `anyOf: [{type:"string", enum:[...]}, {type:"null"}]`, built through the shared helpers in `schema.ts`. Never `type: ["string","null"]` with an `enum`: structured outputs rejects it (this caused a live 400).
- Enums are generated at request time from live reference rows. `validate.ts` re-checks every id and nulls anything that doesn't match. Never hardcode vocabulary values.
- Millimetre measurement fields are absent from the model schema. A photo has no scale reference. Keep them out.
- Teeth is never model-populated; there is no fourth capture angle. The teeth tips never use a photo or a shade.
- `face_shape_source` is `model` only when the suggested shape is submitted untouched; any edit makes it `manual`.
- Bump the `READING_MODEL_VERSION` suffix whenever the prompt or schema changes shape.
- Anthropic client: 100s timeout, `maxRetries: 0`, under the route's 120s `maxDuration`. Retry is the user's choice via the "Try again" button.
- Partial failures name what failed (image vs. model, and which angle) and offer retry or a blank form.

**Security headers**
- `src/lib/csp.ts` lists everything a page may load or contact: Mirror itself and its Supabase project. A new image host, font or API called from the browser is blocked until it is added there. Add the narrowest entry that works, never `*` or `'unsafe-inline'` for scripts.
- An inline `<script>` needs the nonce from the `x-nonce` request header, as in `layout.tsx`. That is also why every page renders per request.

**Code**
- `@/` path alias everywhere except `src/middleware.ts`, which must use relative imports (the Vercel Edge bundle doesn't resolve tsconfig paths).
- Server-only modules start with `import "server-only"`.
- Reuse existing CSS classes and components before adding new ones. No confidence meters, badges or "AI" labels on suggested values.
- Comments explain *why*, not what. The codebase already does this; match it.

**Git and PRs**
- Branch from `main` as `agent/<short-slug>`. One roadmap item per PR.
- PR description: which roadmap item, what changed, raw output of the gates, and anything you couldn't verify.
- Tick the roadmap checkbox in the same PR that completes the item.
- Commit messages: imperative subject, body explaining why.

## Decisions already made (don't relitigate)

| Decision | Why |
|---|---|
| No scoring, anywhere, enforced in schema | The product thesis. Scoring norms don't generalize; adding a number rebuilds the thing Mirror replaces. |
| Vision output is a suggestion, never an authoritative write | Photo-based face-shape classification tested unreliable on this project (see `0003_readings.sql`). The manual path is the trusted one. |
| Automatic readings are capped: 2 per set of photos, 4 per person in 7 days, 100 for everyone in 30 days | Each one is a paid call on the owner's account and anyone can sign up. The limits live in Postgres, where a user's own key can't change them (`0009_reading_attempts`, applied by the owner before the cap is merged). People in `testers` (`0010`) skip only the per-person limit; the list is edited in the Supabase dashboard, never from the app. |
| `face_shape_source` records model vs. manual | Keeps the suggestion/override split in the data, not just the UI. |
| Face shape needs an answer, and "Not sure" is one | Stored as a null `face_shape_primary_id` with a null source (`0005`). A forced guess would be treated as fact by everything built on it. The form still blocks an unanswered question. |
| A goal names an event, never something to fix, and its plan comes from the date only | Dates can feed worry about looks. So there is no "percent ready", no body or weight goal, no extra photos near the day, and the look back counts days and steps, not looks (`0011_goals`). |
| Everyone starts on the Simple routine, and only the user changes it | The setting adds steps, never stronger products, and shows one treatment for the thing the user picked, never something read from a photo. Going down never removes what's in use (`0012_routine_effort`). |
| A haircut or facial hair the user goes with shows in the routine | It is their own pick, so its styling and upkeep show at every setting. The newest one counts until they say "not again" (`src/lib/look/picks.ts`). |
| Use what they own before suggesting they buy | Mirror names one missing basic, never a shopping list, and says a product clashes or can wait, never that it is good or bad. A prescription is never the one to move, stop or delay (`0015_own_products`). |
| One thing after each scan, picked by fixed rules | It names an action, never a flaw, and comes from the user’s list, setting and dates, never the photos. A product is only suggested when adding it wouldn’t trigger one of Mirror’s own warnings. A card is offered once (`0016_tip_cards`). |
| A verdict is about the advice, never the person | Works, Small evidence, Quick fix, Skip or Doctor first. A model may explain a card, never write one or change its verdict. |
| Spot check never names a condition, and warning signs only lead to a doctor | The user says it's a pimple. Deep or painful always shows the dermatologist first; fever, spreading, near the eye or not healing shows no home tips, and the database refuses one (`0017_spot_check`). It gives a time range, never a date or a picture of it healing, and asks about a spot at most twice, weeks apart. |
| Haircut picks are fixed rules over `reference_haircuts` and `reference_haircut_advice` | The owner edits the rows; no model is involved, so the same answers give the same picks. Hair rules cuts out, a cut the user kept goes first, face shape only reorders. Never rank, tier or score a cut. |
| The face shape scan runs on the user's device | No photo or measurement leaves the phone, so it needs no key, costs nothing and stores only the shape the user saved (`0014_face_shape_scans`). Its cut-offs come from 242 hand-marked photos, not textbook ratios, which real faces almost never reach. |
| The user's latest word on their face shape wins | A hair card tap, a saved scan or a shape picked by hand on a reading; whichever is newest (`src/lib/hair/face-shape.ts`). A shape Claude only suggested never replaces one. |
| `@mediapipe/tasks-vision` stays at 0.10.21 | Versions from 1.x report usage to Google. A test fails if the installed one does. |
| Photos open once every 7 calendar days | Weekly change is the signal; more checking adds none. `DAYS_BETWEEN_PHOTOS` in `src/lib/photo-week.ts`, checked by the page and again on save. |
| No `user_id` on child tables | Ownership can't drift from the parent session. |
| Single-player only | Privacy. Multi-user would make privacy the hardest part of the build. |
| Private bucket, signed URLs (5-minute TTL), no third-party analytics on photo routes | Face photos are among the most sensitive data a person can hand an app. |
| Delete means delete, Storage objects first, then rows | Reset face history removes photos before session rows, so a failure leaves orphaned metadata rather than photos the user believes are gone. |
| Skin "sensitive" is a per-reading flag, not a fifth skin type | Sensitivity co-occurs with any base type. |
| Correlate shows observations, not causal claims, and is gated on data volume | n=1, uncontrolled, confounded. |
| Mirror lines up before and now, and the user says if a product works | A photo pair or a count of taps can't show what caused a change, so the page never gives a verdict, a percentage or a trend. Taps show only with four weeks on both sides (`0018_product_verdicts`). |
| Mirror Toy never grows a number | Stated in the PRD as the feature request to reject. |
| PWA, no native app | Ships faster; `getUserMedia` is enough. |

## Never

- **Never commit secrets.** No `.env*` files, keys, tokens, connection strings or service-role values, including in test fixtures, scripts, docs or PR text. If you find one already committed, stop and report it; don't rewrite history yourself.
- **Never push to `main`.** All work goes through a PR from an `agent/*` branch. No force-push to any shared branch.
- **Never change licensing.** There is no LICENSE file. Don't add, remove or edit one, and don't add license headers. That is the owner's decision.
- **Never delete data.** Don't run `scripts/wipe-0b.mjs` (with or without `--confirm`), `run-migration.mjs`, or any script with `DB_URL` or the service-role key against the production project. Don't write migrations that drop tables, drop columns or delete rows. Don't touch Storage objects.
- **Never add a score.** No rating, percentile, index, ratio, confidence number or ranking of faces, traits, skin or hair types, in the schema, UI, prompt or model output. The face shape scan's plain proportions are the only exception (see the top of this file).
- **Never commit real face photos**, real readings, or the owner's personal data (email, sessions) to the repo, tests or screenshots. Use synthetic or placeholder images.
- Never add third-party analytics, trackers or external scripts.
- Never make the vision route write photos, drafts or readings to the database. It may only count the attempt.
- Never weaken RLS or make the `photos` bucket public.
- Never claim a check passed that you didn't run. "Not run, because X" is an acceptable PR line; an invented pass is not.

When an item needs something you can't do (setting a Vercel env var, resuming Supabase, applying a migration to production, a product decision), finish the code side, open the PR, and list the owner's manual step at the top of the description.
