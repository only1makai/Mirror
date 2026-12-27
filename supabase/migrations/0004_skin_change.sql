-- Mirror — 0004_skin_change
-- One column for the morning check-in's single skin question: does my skin
-- look better, the same or worse than yesterday?
--
-- Why a new column: the shine, dryness and breakout columns from 0001 each
-- record a detail the check-in no longer asks for, and none of them can hold
-- this answer without inventing the rest. They stay exactly as they are, with
-- everything already logged in them. Nothing here drops or rewrites data.
--
-- Not a score: three plain words the user picks about their own skin, compared
-- only with their own yesterday. Never number, average or rank them. An edit
-- that turns this into a scale is wrong.
--
-- NULL means "not asked or not answered" and is different from 'same'.
-- RLS: logs_owner_all from 0001 already covers every column on this table.
-- Safe to re-run.

alter table public.logs
  add column if not exists skin_change text
  check (skin_change in ('better', 'same', 'worse'));

comment on column public.logs.skin_change is
  'Self-reported change since yesterday: better, same or worse. A category, '
  'never a score. NULL = not answered, which is not the same as ''same''.';
