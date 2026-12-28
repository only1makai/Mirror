# Mirror

Mirror is a photo tracker for skin, hair and grooming. You take the same three photos once a week, lined up against your last set, and see what changed.

**It never scores your face.** Most apps like this sell a number. Mirror keeps the useful part, comparing you now with you a few weeks ago, and leaves the number out.

[Live app](https://mirror-tau-two.vercel.app) (sign in with an emailed code). It's in progress and still being tested, so this page has no user numbers.

![Three phone screens: the daily check-in, haircuts picked for your hair, and two photo sessions side by side](docs/screenshots/overview.png)

*Test data. The photos are placeholders, not a real person.*

## What it does

- **Scan:** three photos (front, left and right), each lined up with a faint outline of your last one. A self-timer can take all three hands-free.
- **Progress:** compare any two sessions side by side or with a slider, scroll through all of them, and save the comparison as an image.
- **Today:** a check-in meant to take ten seconds. Tap whether your skin is better, the same or worse, tick off your routine, and read one tip with its source.
- **You:** three haircuts that suit your hair with a card to show your barber, plus advice on facial hair, brows and glasses. There's also a skin and hair routine that starts simple.
- **Goals:** pick an event and get a plan that works back from its date, or choose Stay Ready for no countdown.
- **Readings:** describe your face shape, skin and hair in a short form after a scan. Claude can suggest answers from the photos, and you check them before anything saves.

## What works and what's in progress

As of December 28, 2026:

| | Status |
|---|---|
| Scan, Progress, Today, You, Goals and the readings form | On the live site |
| Claude's suggestions in the readings form | Built, not switched on yet on the live site |
| Building a routine from products you already own | Built, not released |
| Face shape scan that runs on your phone | Built, not released |
| One suggested change after each scan | Built, not released |
| Showing patterns between your routine and your skin | Planned |

New features were tested on local copies with placeholder photos. Trying them on real phones is the next step.

## Decisions that shaped it

**No score, all the way down.** Scoring apps lean on "ideal" proportions, such as the Marquardt phi mask, that came from a narrow set of faces. A photo also isn't precise enough to measure what those scores claim to. So nothing in the database rates a face: no score, rating or percentile, not even a hidden one. The longer argument is in the [product spec](mirror-prd.md).

**The AI suggests and the person decides.** Claude's answers arrive as an editable draft. Nothing is saved until you submit it, and the app records whether your face shape came from the suggestion or from you. "Not sure" is a valid answer.

**Photos open once a week.** Skin and hair change slowly, and checking every day mostly adds worry. The camera closes for seven days after each set, apart from a day to retake a bad one.

**Advice is fixed and shows where it came from.** Haircuts and routines follow set rules, so the same answers always give the same advice. Each tip says whose advice it is, such as dermatologists or barbers, and care tips link to the source.

**AI costs have a ceiling.** Every photo reading is a paid request, and anyone can sign up. The database limits readings per person and for everyone together, and no request is sent if it can't check the limit.

## How it's built

Next.js, React and TypeScript, with Supabase for the database, sign-in and photo storage. Claude's vision API suggests readings. It's hosted on Vercel and can be added to a phone's home screen. Every pull request runs a type check, unit tests and a production build.

| Path | What's there |
|---|---|
| `src/app/` | Pages and server actions |
| `src/lib/` | The rules: haircuts, routines, goals, photo limits, readings |
| `supabase/migrations/` | Every database change, in order |
| [`mirror-prd.md`](mirror-prd.md) | The product spec |
| [`ROADMAP.md`](ROADMAP.md) | What's done and what's next |

## Privacy

- Photos are stored privately, and database rules limit them to the account that took them.
- They leave storage in one case: asking for a suggested reading sends that session's three photos to Anthropic's Claude API.
- There are no analytics or trackers.
- "Reset face history" deletes the photos themselves, then the records about them.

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

---

Built by Makai La Madrid, a Technology & Information Management student at UC Santa Cruz, with AI coding tools.
