-- Mirror — 0005_face_shape_not_sure
-- Lets a reading be saved when the user is not sure of their face shape.
--
-- Why: 0003 made face_shape_primary_id NOT NULL, so anyone who could not name
-- their shape had to pick one anyway or lose the rest of the reading. Photo
-- face shape has tested unreliable on this project, so a forced guess is worse
-- than no answer: everything built on the reading would treat it as true.
--
-- NULL now means "the user said not sure". The form still requires an answer,
-- so NULL never means the question was skipped. It is not a row in
-- reference_face_shapes, because that table is the list the vision model
-- chooses from and "not sure" is not a shape. face_shape_source is NULL too,
-- since nobody named a shape.
--
-- A secondary shape still needs a primary to be secondary to. NOT NULL used to
-- guarantee that; the CHECK below does it now.
--
-- Existing rows are untouched, and code from before this migration keeps
-- working. RLS: readings_owner_all from 0003 already covers these columns.
-- Safe to re-run.

alter table public.readings
  alter column face_shape_primary_id drop not null;

alter table public.readings
  drop constraint if exists face_shape_secondary_needs_primary;
alter table public.readings
  add constraint face_shape_secondary_needs_primary
  check (face_shape_secondary_id is null or face_shape_primary_id is not null);

comment on column public.readings.face_shape_primary_id is
  'The main face shape. NULL = the user answered "not sure".';
