-- Mirror — 0018_product_verdicts
-- What the user decided about a product once its waiting time was up.
--
-- Why: "Is this working?" puts the photos from before a product next to the
-- latest ones, then asks the user. Without somewhere to keep the answer, Today
-- would ask about the same product forever.
--
-- The answer is the user's own word about a product. It is not a score, it is
-- never worked out by Mirror, and it says nothing about how anyone looks.
--
-- Two columns on stack_items, so the owner-only, code-only and row-limit rules
-- already on that table (0001, 0013) cover them. Nothing is changed or deleted.
-- Run after 0007. Safe to re-run.

alter table public.stack_items
  add column if not exists verdict text,
  add column if not exists verdict_on date;

-- Named, so a re-run replaces it. An answer always has the day it was given.
alter table public.stack_items drop constraint if exists stack_items_verdict_check;
alter table public.stack_items add constraint stack_items_verdict_check
  check (
    (verdict is null and verdict_on is null)
    or (verdict is not null and verdict_on is not null
        and verdict in ('working', 'not_sure', 'not_working'))
  );

comment on column public.stack_items.verdict is
  'The user''s own answer to "Is this working?". Never set by Mirror.';
comment on column public.stack_items.verdict_on is
  'The day of that answer. "not_sure" is asked again four weeks later.';

notify pgrst, 'reload schema';
