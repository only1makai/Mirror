-- Mirror — 0013_limits
-- A second barrier behind the owner-only rules.
--
-- Why: anyone can sign up, and the browser holds a key that talks to this
-- database and to Storage directly, so a limit that lives only in the app's
-- code can be skipped. The owner-only rules already stop one account from
-- reaching another. These stop one account from using up the space everyone
-- shares, and close off sign-in methods Mirror doesn't use.
--
-- What it does:
--   1. photos bucket: JPEG only, 3 MB each, and only at the path of a session
--      the uploader owns.
--   2. A session opened with a password, or with no email, can't read or write
--      anything. Mirror only signs in by emailed code.
--   3. Text length limits, well above what the app sends.
--   4. A limit on how many rows one account can add, far above normal use.
--   5. A photo row must point at its own file, and a routine tick at the
--      user's own product.
--   6. Table rights the app never uses are taken away.
--
-- Run after 0011, and after 0012 if that one is going in. Needs only 0001 to
-- 0003; tables from later migrations are skipped if missing, so if one of them
-- is added afterwards, run this again. No rows are changed or deleted. Safe to
-- re-run. Re-running 0001 would put two of its rules back; run this after it.

-- ---------------------------------------------------------------------------
-- 1. The photos bucket
-- ---------------------------------------------------------------------------

update storage.buckets
set public = false,
    file_size_limit = 3145728,
    allowed_mime_types = array['image/jpeg']
where id = 'photos';

-- Whether a path is {me}/{a session of mine}/{angle}.jpg. The path rule in 0001
-- checked the first part only, so any number of files fitted under it.
create or replace function public.is_own_photo_path(p_name text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.sessions s
    where s.user_id = auth.uid()
      and p_name in (
        s.user_id || '/' || s.id || '/front.jpg',
        s.user_id || '/' || s.id || '/left.jpg',
        s.user_id || '/' || s.id || '/right.jpg'
      )
  );
$$;

drop policy if exists photos_bucket_insert on storage.objects;
create policy photos_bucket_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and public.is_own_photo_path(name));

-- `using` stays as wide as it was; only the result has to fit.
drop policy if exists photos_bucket_update on storage.objects;
create policy photos_bucket_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (bucket_id = 'photos' and public.is_own_photo_path(name));

-- ---------------------------------------------------------------------------
-- 2. Emailed codes only
-- ---------------------------------------------------------------------------

-- Supabase's sign-in API also takes passwords, and Mirror has no use for them.
-- `amr` in the signed token lists how the session was opened. Naming the
-- methods to refuse, not the ones to allow, means a renamed code method can't
-- lock everyone out.
create or replace function public.signed_in_by_code()
returns boolean
language sql
stable
set search_path = ''
as $$
  select not (
    coalesce(auth.jwt() -> 'amr' @> '[{"method":"password"}]', false)
    or coalesce(auth.jwt() -> 'amr' @> '[{"method":"anonymous"}]', false)
    or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
  );
$$;

-- `restrictive` means this must pass as well as the owner rule. It grants
-- nothing by itself.
do $$
declare
  t text;
begin
  foreach t in array array[
    'sessions', 'photos', 'logs', 'stack_items', 'log_adherence', 'readings',
    'reading_dimorphism_findings', 'condition_findings', 'hair_profiles',
    'haircuts', 'look_profiles', 'beard_trials', 'goals', 'routine_settings'
  ] loop
    continue when to_regclass('public.' || t) is null;
    execute format('drop policy if exists %I on public.%I', t || '_code_only', t);
    execute format(
      'create policy %I on public.%I as restrictive for all '
      'using ((select public.signed_in_by_code())) '
      'with check ((select public.signed_in_by_code()))',
      t || '_code_only', t);
  end loop;
end $$;

drop policy if exists photos_bucket_code_only on storage.objects;
create policy photos_bucket_code_only on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'photos' or (select public.signed_in_by_code()))
  with check (bucket_id <> 'photos' or (select public.signed_in_by_code()));

-- ---------------------------------------------------------------------------
-- 3. Text lengths
-- ---------------------------------------------------------------------------

alter table public.sessions drop constraint if exists sessions_text_length;
alter table public.sessions add constraint sessions_text_length
  check (char_length(notes) <= 2000);

alter table public.photos drop constraint if exists photos_text_length;
alter table public.photos add constraint photos_text_length
  check (char_length(storage_path) <= 200);

alter table public.logs drop constraint if exists logs_text_length;
alter table public.logs add constraint logs_text_length
  check (char_length(note) <= 2000 and char_length(breakout_zones::text) <= 2000);

alter table public.stack_items drop constraint if exists stack_items_text_length;
alter table public.stack_items add constraint stack_items_text_length
  check (char_length(product_name) <= 200 and char_length(category) <= 100);

alter table public.readings drop constraint if exists readings_text_length;
alter table public.readings add constraint readings_text_length
  check (
    char_length(face_shape_measurements::text) <= 4000
    and char_length(face_shape_quality_flag) <= 1000
    and char_length(skin_quality_flag) <= 1000
    and char_length(hair_quality_flag) <= 1000
    and char_length(teeth_quality_flag) <= 1000
    and char_length(dimorphism_summary) <= 1000
    and char_length(model_version) <= 200
  );

alter table public.reading_dimorphism_findings
  drop constraint if exists reading_dimorphism_findings_text_length;
alter table public.reading_dimorphism_findings
  add constraint reading_dimorphism_findings_text_length
  check (char_length(quality_flag) <= 1000);

alter table public.condition_findings
  drop constraint if exists condition_findings_text_length;
alter table public.condition_findings
  add constraint condition_findings_text_length
  check (char_length(notes) <= 1000 and char_length(quality_flag) <= 1000);

-- ---------------------------------------------------------------------------
-- 4. How many rows one account can add
-- ---------------------------------------------------------------------------

-- Runs as the user, so it counts what they can see: their own rows. Work done
-- from the dashboard or a script has no user and isn't limited.
create or replace function public.limit_rows()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_max int := tg_argv[0]::int;
  v_count int;
begin
  if auth.uid() is null then
    return new;
  end if;
  execute format(
    'select count(*) from (select 1 from public.%I limit %s) x',
    tg_table_name, v_max) into v_count;
  if v_count >= v_max then
    raise exception 'You have reached the most Mirror can store here.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

do $$
declare
  t record;
begin
  for t in select * from (values
    ('logs', 4000),               -- one a day for ten years
    ('stack_items', 300),
    ('readings', 1000),
    ('condition_findings', 10000),
    ('haircuts', 500),
    ('beard_trials', 500),
    ('goals', 500)
  ) as v(name, most) loop
    continue when to_regclass('public.' || t.name) is null;
    execute format('drop trigger if exists limit_rows on public.%I', t.name);
    execute format(
      'create trigger limit_rows before insert on public.%I '
      'for each row execute function public.limit_rows(%L)', t.name, t.most);
  end loop;
end $$;

-- Sessions hold the photos, so they are limited per day as well: 20 is plenty
-- for retakes and testers. The app's own limit is one a week.
create or replace function public.limit_sessions()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  -- Set here, so a made-up date can't get around the count. captured_at is the
  -- date the app shows, and is left alone.
  new.created_at := now();
  if (select count(*) from public.sessions s
      where s.created_at > now() - interval '1 day') >= 20
     or (select count(*) from public.sessions) >= 1000 then
    raise exception 'That’s too many photo sessions for now. Try again tomorrow.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists limit_sessions on public.sessions;
create trigger limit_sessions before insert on public.sessions
  for each row execute function public.limit_sessions();

-- Moving a session's created_at back would free up a place in the count.
create or replace function public.keep_created_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.created_at := old.created_at;
  end if;
  return new;
end;
$$;

drop trigger if exists keep_created_at on public.sessions;
create trigger keep_created_at before update on public.sessions
  for each row execute function public.keep_created_at();

-- ---------------------------------------------------------------------------
-- 5. Rows that point at other rows
-- ---------------------------------------------------------------------------

drop policy if exists photos_owner_all on public.photos;
create policy photos_owner_all on public.photos
  for all
  using (
    exists (
      select 1 from public.sessions s
      where s.id = photos.session_id and s.user_id = auth.uid()
    )
  )
  with check (
    storage_path = auth.uid() || '/' || session_id || '/' || angle || '.jpg'
    and exists (
      select 1 from public.sessions s
      where s.id = photos.session_id and s.user_id = auth.uid()
    )
  );

-- A foreign key check ignores RLS, so the policy itself has to refuse a
-- product that belongs to someone else.
drop policy if exists log_adherence_owner_all on public.log_adherence;
create policy log_adherence_owner_all on public.log_adherence
  for all
  using (
    exists (
      select 1 from public.logs l
      where l.id = log_adherence.log_id and l.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.logs l
      where l.id = log_adherence.log_id and l.user_id = auth.uid()
    )
    and exists (
      select 1 from public.stack_items i
      where i.id = log_adherence.stack_item_id and i.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 6. Rights nobody uses
-- ---------------------------------------------------------------------------

-- Supabase gives both roles every right on every table and leaves the rest to
-- RLS. TRUNCATE ignores RLS, nobody signed out should write, and nobody at all
-- writes the reference tables through the app.
do $$
declare
  t record;
begin
  for t in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format(
      'revoke truncate, references, trigger on public.%I from anon, authenticated',
      t.tablename);
    execute format(
      'revoke insert, update, delete on public.%I from anon', t.tablename);
    if t.tablename like 'reference\_%' then
      execute format(
        'revoke insert, update, delete on public.%I from authenticated',
        t.tablename);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';
