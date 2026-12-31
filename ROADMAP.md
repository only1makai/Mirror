# ROADMAP — Mirror

Work queue for the coding agent. Read `CLAUDE.md` first. One unchecked item = one PR. Work phases in order and items top to bottom within a phase unless an item says it's blocked.

Last updated: 2026-11-17, against commit `0d326fa` on `main`.

**Definition of done:** Phases 1–5 complete. That is PRD v1 fully shipped (Capture, Compare, Log, Stack, Correlate, Mirror Toy), plus Readings, with CI and tests guarding it. Phase 6 is a backlog that needs owner decisions before any of it is work.

---

## Phase 0 — Shipped (verified)

- [x] Auth: email OTP sign-in (8-digit code, implicit flow)
- [x] Schema + RLS: `0001_init` (sessions, photos, logs, stack_items, log_adherence, private `photos` bucket with path-scoped policies)
- [x] Reference taxonomy: `0002_reference` (face shapes, skin types, hair types, dimorphism traits, conditions, teeth shades, products), world-readable
- [x] Readings tables: `0003_readings` (readings, reading_dimorphism_findings, condition_findings)
- [x] Capture: three angles, ghost-outline alignment, upload, lighting check
- [x] Compare: side-by-side, slider, timeline scrub, PNG export
- [x] Log: daily entry
- [x] Stack: product list with start dates
- [x] Readings: vision route returns a draft into an editable review form; submit is the only writer; `face_shape_source` tracks model vs. manual. Verified with a real three-angle capture on 2026-09-15 (suggestion returned, field edited, row saved with source `manual`, teeth null, no duplicate)
- [x] Structured-output schema fix: nullable enums via `anyOf` across all 15 call sites
- [x] Supabase 15s timeouts (AbortError-named) + visible `LoadError` banner instead of false empty states
- [x] Reset face history (Storage first, then rows; two-stage confirm)
- [x] README updated to list Readings as shipped

---

## Phase 1 — Guardrails (do first)

These protect what's shipped before anything new gets built on top.

- [ ] **1.1 Fix README environment section**
  - README's `.env.local` block lists all five variables from the table in `CLAUDE.md`, says which are server-only, and that `SUPABASE_SERVICE_ROLE_KEY` and `DB_URL` are only for scripts.
  - Adds a "Running a Reading locally" note: needs `ANTHROPIC_API_KEY`; run `node scripts/verify-vocab.mjs` first.
  - No other README content changes.

- [x] **1.2 Add unit tests for the vision schema and validator**
  - Adds a lightweight test runner (prefer Node's built-in `node:test` or Vitest; justify the choice in the PR). New `npm test` script.
  - Tests run with no network and no env vars, using a fixture vocabulary object.
  - Covers: no `type` array anywhere in the built schema; every nullable enum is `anyOf` with no `null` inside `enum`; millimetre fields are absent from the schema; teeth is absent or always null; validator nulls an id not in the vocabulary and keeps one that is.
  - `npm test`, `npm run typecheck`, `npm run build` pass; raw output in PR.

- [x] **1.3 Add CI on pull requests**
  - GitHub Actions workflow runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build` on every PR to `main`.
  - Needs no repository secrets. If the build requires `NEXT_PUBLIC_*` values, use obvious placeholders in the workflow (e.g. `https://example.supabase.co`), never real ones.
  - The PR that adds it shows a green run.

- [ ] **1.4 Migrate `middleware.ts` to the Next 16 `proxy` convention**
  - Dev server no longer prints the "middleware file convention is deprecated" warning.
  - Session refresh still works: signed-in user stays signed in across navigation; signed-out user hitting `/capture` is redirected to `/login`.
  - Keeps relative imports (Edge bundle constraint) and the same matcher.
  - Owner step in PR: confirm on the Vercel preview that sign-in still works.

- [x] **1.5 Cap automatic readings** (owner request, 2026-12-28)
  - At most 2 per set of photos, 4 per person in 7 days and 100 for everyone in 30 days. Needs migration `0009`, before the Claude key is added.
  - Leaving an unsaved reading and coming back on the same device doesn't call Claude again.

- [x] **1.6 Let testers past the weekly reading limit** (owner request, 2026-12-28)
  - The owner adds a friend's email to the `testers` table in the Supabase dashboard. They skip the 4 in 7 days; 2 per set of photos and 100 for everyone still apply. Needs migration `0010`.

---

## Phase 2 — Readings in production

- [ ] **2.1 Document the production setup for Readings** (owner step required)
  - README "Deploy" section lists the Vercel env vars production needs, including `ANTHROPIC_API_KEY`.
  - PR description tells the owner to add the key in Vercel and redeploy. The agent does not set it.
  - Blocked on Open question Q2 for verification.

- [x] **2.2 Reduce camera-flip friction between capture angles**
  - Owner reported having to flip the camera back and forth when moving between angles.
  - Investigate how `CaptureStudio.tsx` picks `facingMode` / the device between shots; keep the chosen camera across all three angles in one session.
  - Acceptance: on a phone, after choosing the front camera for the first angle, the second and third angles open on the same camera with no manual flip. Ghost overlay and upload unchanged.
  - Owner step: test on his phone over the dev server's Network URL.

- [ ] **2.3 Readings history on the reading page**
  - If a session already has a saved reading, `/reading/[sessionId]` shows it read-only instead of re-running the model, with an explicit "New reading" action.
  - Never shows `model_version` or any confidence value to the user.
  - Acceptance: revisiting a session with a reading makes zero calls to `/api/readings/suggest` (check the dev-server log).

- [x] **2.4 Self-timer for the three photos** (owner's revised plan, 2026-12-26)
  - One tap takes every angle that has no photo yet, so the user can prop the phone up and step back. A close selfie widens the nose.
  - Beeps before each photo, because the screen can't be seen in profile. Single shots by hand still work.
  - Owner step: try it on a phone, with sound on.

---

## Phase 3 — PRD gaps in shipped features

- [x] **3.1 Stack: "Changed something?" confound warning** (PRD §4)
  - Adding a product while another product started within the last 6 weeks shows a one-line warning that the new product confounds the earlier one.
  - Warning only; it never blocks the add.
  - Built with each product's own waiting time instead of a flat 6 weeks, and compared within skin or within hair. Sunscreen never warns.

- [x] **3.2 Stack: signal-delay notice** (PRD §4)
  - First, check whether anything already tells the user skincare takes ~6–12 weeks to show; report what you find.
  - If absent, each stack item younger than 6 weeks shows "too early to judge" copy. No numbers about effectiveness.
  - Finding: nothing told the user before this. Every product now shows the date it can be judged, on You and on Today.

- [x] **3.3 Capture frequency soft cap** (PRD v1.2, marked "keep in scope")
  - Starting a new capture session before N days since the last one shows a block with the date it reopens. Log stays open daily.
  - N comes from a single constant. N = 7, from the owner's revised plan (Q5).
  - People on the testers list (`0010`) can skip it. Everyone else waits.

- [x] **3.4 Four tabs and the morning check-in** (owner request, 2026-12-26)
  - Tabs are Today, Scan, You and Progress: at the bottom on a phone, a side menu on a laptop. Stack moves under You.
  - The daily log is cut to one skin tap (better, same or worse than yesterday) and routine ticks. Everything logged before stays in the database.
  - Affects 4.1: the check-in no longer asks for breakouts, shine or sleep, so Correlate's inputs need an owner decision first (Q13).

- [x] **3.5 "Not sure" for face shape, and better distance advice** (owner's revised plan, 2026-12-26)
  - A reading can be saved with "Not sure" as the face shape. Needs migration `0005`.
  - The photo checklist says to step back from arm's length if possible and keep the same distance every week.

- [x] **3.6 Hair card and barber card** (step 4 of the owner's revised plan, 2026-12-26)
  - Under You: three cuts that work with the user's hair, each with one reason, one label and its upkeep. Every reason can be corrected.
  - The barber card has the user's own photos, the words to say, what to avoid and what to watch for. Two weeks after a cut, Mirror asks once: keep, change or not again.
  - The rules are rows in `reference_haircuts` and `reference_haircut_advice`. Needs migration `0006`.
  - Not built: side-profile advice, which would need the photo measured (Q14).

- [x] **3.7 Hair care and skincare routines** (owner's revised plan, step 5, 2026-12-26)
  - A routine for each of the four skin and four hair types, on You. Every line names whose advice it is and links to it. Needs migration `0007`.
  - Fixes the straight hair note that said not to wash daily, and adds the missing cleansers and the missing wavy, curly and coily products.

- [x] **3.8 The other Your look cards** (owner's revised plan, step 6, 2026-12-26)
  - Facial hair asks how it grows and how often you'll trim, shows up to three styles, and asks two weeks after you start one: keep, change or not again.
  - Brows and lashes asks nothing. Every lash tip carries its eye warning, and the database refuses one without it. Medicines go to a doctor.
  - Glasses gives fit checks to do in a mirror, then one style line for the face shape you picked. Nothing is measured.
  - The height note is optional, sits last on the hair card and never changes the cuts.
  - Needs migration `0008`.
  - Still open: the plan's own test, that the haircut loop has worked twice, needs two real haircuts.

- [x] **3.9 Undo a bad scan, and land on results** (owner request for small upgrades, 2026-12-28)
  - For 24 hours after a scan, "Retake these photos" deletes that one set and opens the camera. Before, one blurry photo locked the camera for a week, and the only way out deleted every photo.
  - Saving a reading opens You, where the cards it feeds are, not a comparison of one set of photos with itself.

- [x] **3.10 Goals: get ready for a date, or Stay Ready** (step 2 of the owner's revised plan, 2026-12-28)
  - Today asks once what you're getting ready for. An event gets a plan that works back from its date; Stay Ready has no date and no countdown. Moving, swapping or dropping a goal never asks why.
  - Adding a product warns when it's too close to the event to try something new, and says when its judging date falls after the event. It never blocks an add.
  - After the day, Mirror looks back at days checked in, steps ticked and what you kept, then offers Stay Ready. It never says how you looked.
  - Needs migration `0011`, after `0007`.
  - The before and after photos on the look back came later, with 4.0.

- [x] **3.11 A gentle start, and a setting that adds steps** (step 2 of the owner's revised plan, 2026-12-28)
  - Everyone starts on Simple: cleanser, moisturizer, sunscreen and washing your hair. Standard adds one treatment for the thing the user asks for help with. Extra adds hair styling, a cold cloth, gua sha and tidying brows.
  - A higher setting adds steps, never stronger products. Going back to Simple keeps whatever is already in use.
  - Close to an event, a new treatment says to save it for after. A second treatment says to use one at a time. Neither blocks an add.
  - Quick fixes like a cold cloth get a daily tick and no judging date.
  - Needs migration `0012`, after `0007` and `0011`.
  - Not built: asking about age, pregnancy, allergies or skin conditions. The acne gel's own warning still shows before it is added. How teens are handled is the owner's call (Q16).

- [x] **3.12 Face shape scan** (step 3 of the owner's revised plan, 2026-12-28)
  - Five hands-free front photos from a few steps back, then the user checks three dots and can change the answer. It says which shape, or which two it falls between, and shows plain proportions.
  - Everything runs on the phone. No photo is uploaded and no Claude key is needed. Round or square is asked, because photos read the jaw corner badly.
  - Needs migration `0014`.
  - Owner step: the plan's own test, that you and three friends each get the same shape on two different days.
  - Not built: side-profile advice. The exception in Q14 covers face shape only.
- [x] **3.12 Start from what you own** (step 3 of the owner's revised plan, 2026-12-28)
  - What you own, on the You tab: type a product's name and Mirror guesses what it is, then shows your morning and night in order and says what to rinse off and what to leave on.
  - It points out clashes, each with a one-tap fix: two strong products, a scrub on top of one, a retinoid in the morning, sunscreen at night, or two products doing the same job.
  - It names one missing basic, and checks what you own before suggesting you buy anything.
  - Products you own but don't use stay off Today. Mirror says why one should wait, and never blocks starting it. A prescription is never the one to move, stop or delay.
  - Needs migration `0015`, after `0012`.
  - Not built: reading product photos and barcodes (needs the Claude key), and saying whether a product's ingredients fit your skin.
- [x] **3.13 Tip cards and One thing this week** (step 4 of the owner's revised plan, 2026-12-28)
  - Every tip on Today comes from a card with a verdict, the evidence, how long it takes, what to watch for, a source and the day it was checked. The database refuses a card without them. All of them are listed on All tips.
  - After each scan, Today suggests one change: a missing basic, the treatment the user asked for, or a habit. "I'll do it" keeps it for the week, and "Show another" moves on. It never looks at the photos.
  - It suggests nothing new for skin while another product is being judged, after a rough week, or close to an event.
  - Needs migration `0016`, after `0013`.
  - Still open: the older tips on Your look and in the routines have a source and a basis, but no risk line, verdict or checked date yet.
- [x] **3.14 Spot check, without AI** (step 5 of the owner's revised plan, 2026-12-28)
  - For one pimple: a few taps, then what to do tonight, about how long it could last, how to avoid a mark, and what's new on the skin lately. On Scan, and on Today after a "Worse" tap.
  - Fever, spreading, near the eye or not healing only ever leads to a doctor. Deep or painful always shows the dermatologist first.
  - It swaps the acne gel for "leave it alone" with sensitive skin or another acne treatment in use, and warns about a first try close to an event.
  - Asking for a reminder saves the spot. Today asks a week later, once more at four weeks if it's still there, and never again.
  - Needs migration `0017`, after `0013`.
  - Not built: the close-up photo and its reading, which need the Claude key and their own small count inside the monthly limit.

- [x] **3.14 Teeth tips** (last step of the owner's revised plan, 2026-12-28)
  - Eight whitening cards under Your look, off until the user turns them on. They never show on Today or All tips, and the database refuses one that tries.
  - Same cards as 3.13: a verdict, the evidence, what to watch for, a source and a checked date. A dentist comes first.
  - No photo is read and no shade is picked or stored. The fourth "smile" photo is still the owner's call (Q7).
  - Needs migration `0019`, after `0016`.

- [x] **3.15 You as a dashboard, and a Your look tab** (owner request, 2026-12-31)
  - You fits everything on short lines that open to the full advice: what you use, what comes from Your look, and the routine. Two columns on a laptop. Warnings show without opening anything.
  - Your look is its own tab. The haircut and facial hair you go with show in the routine with their upkeep, and a cut that takes styling brings its styling steps at any setting.
  - On a lower setting without such a cut, the hair card names the styling steps and has a button to show them.
  - Migration `0021` only fixes one tip's wording. The app works without it.
  - Not built: ticking off trims or haircuts on Today.

---

## Phase 4 — Correlate (PRD §5)

Observations, never causal claims. Hard rule: no association is shown unless there are at least 4 weeks of data on both sides of the change, and the feature stays hidden until 8 weeks of log data exist.

- [x] **4.0 "Is this working?"** (step 6 of the owner's revised plan, 2026-12-28)
  - Under Progress, each product shows the last photos from before it started next to the latest ones, what to look for, and which other products came or went in between. Today asks about one product when its date arrives. The user answers yes, can't tell or no; Mirror never answers for them.
  - Skin taps are counted for the four weeks before and the latest four, and show only with about four check-ins a week on both sides. Routine ticks show how often it was used. The owner said yes to using both (Q13).
  - The look back after a goal shows the before and after photos, which 3.10 left out.
  - Needs migration `0018`, after `0007`.
  - Covers the before-and-after half of 4.1 and 4.2. Shine against sleep is not built, because the check-in no longer asks about either.

- [ ] **4.1 Correlate data layer**
  - Pure functions (no UI) that take logs, adherence and stack items and return candidate observations: metric change before vs. after a product start; shine reports vs. prior-night sleep under 6 hours.
  - Enforces both gates in code. Unit tests with synthetic data cover: under 8 weeks returns nothing; under 4 weeks on either side returns nothing; a clear before/after change is returned.

- [ ] **4.2 Correlate page**
  - `/correlate` page and tab entry, rendering 4.1's observations as plain sentences ("Breakout count is down since you started X, week 3 → week 11").
  - One line of caveat (n=1, uncontrolled), not a wall of disclaimer.
  - Before 8 weeks: shows how many weeks of data exist and when the page unlocks.
  - No scores, grades or percentages framed as quality.

---

## Phase 5 — Mirror Toy (PRD §6) and PWA polish

- [ ] **5.1 Mirror Toy**
  - Takes a front photo and shows two composites (left half mirrored, right half mirrored) side by side.
  - Ships with one line of copy: everyone is asymmetric; the composites always look wrong; that's the point.
  - No number, index or percentage anywhere. Rendering happens client-side; composites are never uploaded or stored.

- [ ] **5.2 PWA install check**
  - App installs to a phone home screen, opens standalone, icons render. Fix whatever doesn't.
  - Owner step: confirm on his phone.

---

## Phase 6 — Backlog (owner decision required before any of this is work)

Do not start these. They need a decision recorded here first (see Q7, Q8).

- Teeth: optional fourth "smile" capture angle so `teeth_shade_id` can be filled (PRD v1.1 §11)
- Extended capture protocol: hair-back shot, hair texture close-up (§7)
- Styling how-to (§9). Cut recommendations (§8) shipped as 3.6, without tiers
- Grooming layer (§10), product recommendations (§12), temporary/cosmetic tools (§13), date-day protocol (§14)
- v1.2: Consult Mode, barber cadence reminder, cost-per-product, HealthKit sleep, monthly digest, weather nudge

---

## Open questions (for the owner — don't guess)

- **Q1. License.** The repo is public with no LICENSE file, so it's all-rights-reserved by default. Which license, if any?
- **Q2. Is `ANTHROPIC_API_KEY` set in Vercel production?** As of mid-September it wasn't. Until it is, Readings fails with a handled error on the live site.
- **Q3. Should a face-photo app's repo stay public?** It contains no photos or secrets, but this was flagged as worth deciding on purpose.
- **Q4. Research citation.** README grounds no-scoring in the Marquardt phi mask; earlier planning notes cited Farkas's craniofacial anthropometry norms. Keep one, both, or reconcile?
- **Q5. Capture cap value.** How many days between full capture sessions (3.3)? Answered by the owner's revised plan, 2026-12-26: once a week, so 7.
- **Q6. Missing planning docs.** Migration headers reference `00_START_HERE.md`, `03_DESIGN_CONSTRAINTS.md`, `04_RESEARCH_BACKGROUND.md`, `06_UI_UX_SPEC.md`, `07_BUILD_SEQUENCE.md`. None are in the repo, and `03` was noted missing on 2026-08-04. Where do they live, and should they be committed?
- **Q7. Teeth.** Build the fourth capture angle, or leave teeth permanently manual/null?
- **Q8. v1.1 / v1.2 scope.** Which Phase 6 items, if any, become real work, and in what order?
- **Q9. One-off scripts.** Keep, move to `scripts/archive/`, or delete `otp-diagnose.mjs`, `inventory-0b.mjs`, `wipe-0b.mjs`, `seed-compare.mjs`? Has `wipe-0b` already been run, and were its six Storage objects removed by hand?
- **Q10. A non-production database.** There is only the production Supabase project, so the agent can't test migrations or DB-touching scripts. Create a dev project, or keep all DB changes owner-applied?
- **Q11. Supabase auto-pause.** Accept the free-tier pause (owner resumes manually), add a keep-alive ping, or upgrade?
- **Q12. Vision model.** `VISION_MODEL` is pinned and the call uses a beta header (`server-side-fallback-2026-07-01`). Keep as is, or move to a cheaper model / drop the beta?
- **Q13. What Correlate compares.** 4.1 was written around breakout counts and sleep, which the check-in no longer collects. Use skin taps and routine ticks instead, or bring one of those questions back?
- **Q14. Measuring faces.** May the face shape scan and side-profile advice measure proportions, as a narrow exception to the no-ratios rule? Answered by the owner, 2026-12-28: yes for face shape, as plain proportions and never a rating of looks. Built as 3.12. Side-profile advice stays out.
- **Q13. What Correlate compares.** 4.1 was written around breakout counts and sleep, which the check-in no longer collects. Use skin taps and routine ticks instead, or bring one of those questions back? Answered by the owner, 2026-12-29: use skin taps and routine ticks. Built as 4.0.
- **Q14. Measuring faces.** May the face shape scan and side-profile advice measure proportions, as a narrow exception to the no-ratios rule? Until answered, both stay out.
- **Q15. Routine effort.** Should the user choose how many routine steps they get, or is it the same for everyone? Answered by the owner, 2026-12-28: everyone starts gentle, with a setting that adds steps. Built as 3.11.
- **Q16. Teens.** Should Mirror ask for age, and keep teens on Simple plus basic acne care? Until answered, it doesn't ask and every setting is open to everyone.
