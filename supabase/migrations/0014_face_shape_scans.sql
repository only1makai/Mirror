-- Mirror — 0014_face_shape_scans
-- The face shape a user saved after a face shape scan.
--
-- The scan runs on the user's own device. No photo, measurement or proportion
-- from it is sent or stored, only the shape the user agreed to or picked
-- instead. There is no confidence, rating or index column, and an edit that
-- adds one is wrong.
--
-- One row per person per day: scanning again the same day replaces the first
-- answer. The point of a second scan is to see whether another day agrees.
--
-- Run after 0013, whose two functions it uses for the same limits every other
-- user table has. No rows are changed or deleted. Code from before this
-- migration keeps working. Safe to re-run.

create table if not exists public.face_shape_scans (
  user_id                  uuid not null references auth.users (id) on delete cascade,
  -- The day in the user's own time zone.
  scanned_on               date not null,
  -- Compared with the other places a user can name their shape. The newest wins.
  saved_at                 timestamptz not null default now(),
  face_shape_primary_id    text not null references public.reference_face_shapes (id),
  face_shape_secondary_id  text references public.reference_face_shapes (id),
  -- 'manual' when the user changed what the scan said.
  source                   text not null check (source in ('scan', 'manual')),
  primary key (user_id, scanned_on),
  constraint face_shape_scans_shapes_differ
    check (face_shape_secondary_id <> face_shape_primary_id)
);

alter table public.face_shape_scans enable row level security;
drop policy if exists face_shape_scans_owner_all on public.face_shape_scans;
create policy face_shape_scans_owner_all on public.face_shape_scans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Emailed codes only, as in 0013. `restrictive` means this must pass as well as
-- the owner rule.
drop policy if exists face_shape_scans_code_only on public.face_shape_scans;
create policy face_shape_scans_code_only on public.face_shape_scans
  as restrictive for all
  using ((select public.signed_in_by_code()))
  with check ((select public.signed_in_by_code()));

-- One a day for ten years. The day comes from the browser, so one row per day
-- doesn't limit the number of rows by itself.
drop trigger if exists limit_rows on public.face_shape_scans;
create trigger limit_rows before insert on public.face_shape_scans
  for each row execute function public.limit_rows('4000');

-- Rights the app never uses, taken away as 0013 did for the tables before it.
revoke truncate, references, trigger on public.face_shape_scans
  from anon, authenticated;
revoke insert, update, delete on public.face_shape_scans from anon;

notify pgrst, 'reload schema';
