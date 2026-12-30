-- =====================================================================
-- Operations Plus: the admins' shared workspace.
-- Tasks, goals with timelines, shared plans (documents everyone edits),
-- key points (decisions, ideas, issues, announcements), team chat and
-- comments, and an activity feed. Open to the owner and every admin.
--
-- Run AFTER admin-roles.sql (and the other files), then lms-phase4.sql
-- again last. Safe to run more than once.
-- =====================================================================

-- ---------- who is on the team ----------
create or replace function public.ops_team()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.is_admin() then null else coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', a.user_id,
      'name', coalesce(nullif(p.full_name, ''), split_part(coalesce(a.email, u.email), '@', 1)),
      'email', coalesce(a.email, u.email),
      'role', a.role
    ) order by (a.role = 'owner') desc, coalesce(p.full_name, a.email))
    from public.admins a
    left join public.profiles p on p.id = a.user_id
    left join auth.users u on u.id = a.user_id
  ), '[]'::jsonb) end;
$$;
revoke all on function public.ops_team() from public, anon;
grant execute on function public.ops_team() to authenticated;

-- ---------- goals ----------
create table if not exists public.ops_goals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 160),
  description text not null default '' check (length(description) <= 4000),
  area text not null default 'general' check (area in ('general', 'edu', 'market', 'gis', 'consultancy', 'website')),
  lead_id uuid references auth.users (id) on delete set null,
  start_date date,
  target_date date,
  status text not null default 'planned' check (status in ('planned', 'on_track', 'at_risk', 'off_track', 'done', 'dropped')),
  progress int check (progress between 0 and 100), -- null: worked out from the goal's tasks
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (target_date is null or start_date is null or target_date >= start_date)
);

-- ---------- tasks ----------
create table if not exists public.ops_tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 200),
  notes text not null default '' check (length(notes) <= 6000),
  goal_id uuid references public.ops_goals (id) on delete set null,
  area text not null default 'general' check (area in ('general', 'edu', 'market', 'gis', 'consultancy', 'website')),
  assignee uuid references auth.users (id) on delete set null,
  status text not null default 'todo' check (status in ('todo', 'doing', 'review', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  due_date date,
  position double precision not null default extract(epoch from now()),
  completed_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ops_tasks_status_idx on public.ops_tasks (status, position);
create index if not exists ops_tasks_assignee_idx on public.ops_tasks (assignee, status);
create index if not exists ops_tasks_goal_idx on public.ops_tasks (goal_id);

-- ---------- shared plans (documents) and their history ----------
create table if not exists public.ops_docs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  body text not null default '' check (length(body) <= 200000),
  version int not null default 1,
  pinned boolean not null default false,
  archived boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ops_doc_versions (
  id bigint generated always as identity primary key,
  doc_id uuid not null references public.ops_docs (id) on delete cascade,
  version int not null,
  title text not null,
  body text not null,
  saved_by uuid references auth.users (id) on delete set null,
  saved_at timestamptz not null default now()
);
create index if not exists ops_doc_versions_idx on public.ops_doc_versions (doc_id, version desc);

-- ---------- key points: decisions, ideas, issues, announcements ----------
create table if not exists public.ops_points (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'idea' check (kind in ('decision', 'idea', 'issue', 'announcement')),
  title text not null check (length(trim(title)) between 2 and 200),
  body text not null default '' check (length(body) <= 4000),
  area text not null default 'general' check (area in ('general', 'edu', 'market', 'gis', 'consultancy', 'website')),
  pinned boolean not null default false,
  resolved boolean not null default false,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- chat and comments ----------
-- ref_type/ref_id empty: the team chat; otherwise comments on a task, goal, plan or point
create table if not exists public.ops_messages (
  id uuid primary key default gen_random_uuid(),
  ref_type text not null default '' check (ref_type in ('', 'task', 'goal', 'doc', 'point')),
  ref_id uuid,
  body text not null check (length(trim(body)) between 1 and 4000),
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  edited_at timestamptz,
  created_at timestamptz not null default now(),
  check ((ref_type = '') = (ref_id is null))
);
-- comments may also be on a shared file (added later; safe to run again)
alter table public.ops_messages drop constraint if exists ops_messages_ref_type_check;
alter table public.ops_messages add constraint ops_messages_ref_type_check check (ref_type in ('', 'task', 'goal', 'doc', 'point', 'file'));
create index if not exists ops_messages_ref_idx on public.ops_messages (ref_type, ref_id, created_at desc);

-- ---------- activity feed ----------
create table if not exists public.ops_activity (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  verb text not null,
  ref_type text not null,
  ref_id uuid,
  title text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists ops_activity_idx on public.ops_activity (created_at desc);

-- ---------- shared files: uploads (private "ops-files" storage) and links (e.g. Google Drive) ----------
create table if not exists public.ops_files (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'upload' check (kind in ('upload', 'link')),
  title text not null check (length(trim(title)) between 2 and 200),
  notes text not null default '' check (length(notes) <= 4000),
  area text not null default 'general' check (area in ('general', 'edu', 'market', 'gis', 'consultancy', 'website')),
  url text check (url is null or url ~* '^https://[^ ]+$'),        -- links only
  path text,                                                         -- uploads: the current version in storage
  file_name text,
  mime text,
  size bigint,
  version int not null default 0,
  pinned boolean not null default false,
  locked_by uuid references auth.users (id) on delete set null,      -- "I'm editing this"
  locked_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'link' or url is not null)
);
create index if not exists ops_files_updated_idx on public.ops_files (pinned desc, updated_at desc);

create table if not exists public.ops_file_versions (
  id bigserial primary key,
  file_id uuid not null references public.ops_files (id) on delete cascade,
  version int not null,
  path text not null,
  file_name text not null,
  mime text not null default '',
  size bigint not null default 0,
  note text not null default '' check (length(note) <= 500),
  uploaded_by uuid references auth.users (id) on delete set null,
  uploaded_at timestamptz not null default now(),
  unique (file_id, version)
);

-- ---------- access: every admin, nobody else ----------
do $$
declare t text;
begin
  foreach t in array array['ops_goals', 'ops_tasks', 'ops_docs', 'ops_doc_versions', 'ops_points', 'ops_messages', 'ops_activity', 'ops_files', 'ops_file_versions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "ops admin read" on public.%I', t);
    execute format('create policy "ops admin read" on public.%I for select using (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
  foreach t in array array['ops_goals', 'ops_tasks', 'ops_docs', 'ops_points', 'ops_files'] loop
    execute format('drop policy if exists "ops admin write" on public.%I', t);
    execute format('create policy "ops admin write" on public.%I for insert with check (public.is_admin())', t);
    execute format('drop policy if exists "ops admin update" on public.%I', t);
    execute format('create policy "ops admin update" on public.%I for update using (public.is_admin()) with check (public.is_admin())', t);
    -- deleting: whoever created it, or the owner
    execute format('drop policy if exists "ops delete" on public.%I', t);
    execute format('create policy "ops delete" on public.%I for delete using (public.is_admin() and (created_by = auth.uid() or public.is_owner()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- messages: post as yourself; edit or delete your own (the owner may delete any)
drop policy if exists "ops msg write" on public.ops_messages;
create policy "ops msg write" on public.ops_messages for insert with check (public.is_admin() and author_id = auth.uid());
drop policy if exists "ops msg edit" on public.ops_messages;
create policy "ops msg edit" on public.ops_messages for update using (public.is_admin() and author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists "ops msg delete" on public.ops_messages;
create policy "ops msg delete" on public.ops_messages for delete using (public.is_admin() and (author_id = auth.uid() or public.is_owner()));
grant select, insert, update, delete on public.ops_messages to authenticated;
-- history and activity are written by the database only
grant select on public.ops_doc_versions, public.ops_activity, public.ops_file_versions to authenticated;

-- ---------- triggers: who changed what, history, activity ----------
create or replace function public._ops_stamp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();   -- nobody can create in someone else's name
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public._ops_task_done()
returns trigger language plpgsql as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then new.completed_at := now();
  elsif new.status <> 'done' then new.completed_at := null;
  end if;
  return new;
end;
$$;

create or replace function public._ops_msg_stamp()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.created_at := now();
    new.edited_at := null;
  else
    new.author_id := old.author_id;
    new.created_at := old.created_at;
    new.ref_type := old.ref_type;
    new.ref_id := old.ref_id;
    if new.body is distinct from old.body then new.edited_at := now(); end if;
  end if;
  return new;
end;
$$;

-- plans: every save bumps the version and keeps the previous text
create or replace function public._ops_doc_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.body is distinct from old.body or new.title is distinct from old.title) then
    insert into public.ops_doc_versions (doc_id, version, title, body, saved_by) values (old.id, old.version, old.title, old.body, old.updated_by);
    new.version := old.version + 1;
    -- keep the last 60 versions of each plan
    delete from public.ops_doc_versions where doc_id = old.id and id not in (select id from public.ops_doc_versions where doc_id = old.id order by version desc limit 60);
  elsif tg_op = 'UPDATE' then
    new.version := old.version;
  end if;
  return new;
end;
$$;

create or replace function public._ops_log()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  kind text := case tg_table_name when 'ops_tasks' then 'task' when 'ops_goals' then 'goal' when 'ops_docs' then 'doc' when 'ops_points' then 'point' when 'ops_files' then 'file' end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  rid uuid := coalesce((n ->> 'id')::uuid, (o ->> 'id')::uuid);
  v_verb text;
begin
  if tg_op = 'INSERT' then v_verb := 'created';
  elsif tg_op = 'DELETE' then v_verb := 'deleted';
  elsif kind in ('task', 'goal') and (n ->> 'status') is distinct from (o ->> 'status') then v_verb := 'status:' || (n ->> 'status');
  elsif kind = 'task' and (n ->> 'assignee') is distinct from (o ->> 'assignee') then v_verb := 'assigned';
  elsif kind = 'doc' and (n ->> 'version') is distinct from (o ->> 'version') then v_verb := 'edited';
  elsif kind = 'point' and (n ->> 'resolved') = 'true' and (o ->> 'resolved') = 'false' then v_verb := 'resolved';
  elsif kind = 'file' and (n ->> 'version') is distinct from (o ->> 'version') and (o ->> 'version')::int > 0 then v_verb := 'version';
  else
    return coalesce(new, old);
  end if;
  -- one "edited" line per person per plan every 10 minutes, not one per save
  if v_verb = 'edited' and exists (
    select 1 from public.ops_activity a where a.ref_id = rid and a.verb = 'edited' and a.actor_id = auth.uid() and a.created_at > now() - interval '10 minutes'
  ) then
    return new;
  end if;
  insert into public.ops_activity (actor_id, verb, ref_type, ref_id, title)
  values (auth.uid(), v_verb, kind, rid, left(coalesce(n ->> 'title', o ->> 'title', ''), 200));
  delete from public.ops_activity where created_at < now() - interval '180 days';
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['ops_goals', 'ops_tasks', 'ops_docs', 'ops_points', 'ops_files'] loop
    execute format('drop trigger if exists ops_stamp on public.%I', t);
    execute format('create trigger ops_stamp before insert or update on public.%I for each row execute function public._ops_stamp()', t);
    execute format('drop trigger if exists ops_log on public.%I', t);
    execute format('create trigger ops_log after insert or update or delete on public.%I for each row execute function public._ops_log()', t);
  end loop;
end $$;
drop trigger if exists ops_task_done on public.ops_tasks;
create trigger ops_task_done before insert or update on public.ops_tasks for each row execute function public._ops_task_done();
drop trigger if exists ops_doc_version on public.ops_docs;
create trigger ops_doc_version before update on public.ops_docs for each row execute function public._ops_doc_version();
drop trigger if exists ops_msg_stamp on public.ops_messages;
create trigger ops_msg_stamp before insert or update on public.ops_messages for each row execute function public._ops_msg_stamp();

revoke all on function public._ops_stamp() from public, anon, authenticated;
revoke all on function public._ops_task_done() from public, anon, authenticated;
revoke all on function public._ops_msg_stamp() from public, anon, authenticated;
revoke all on function public._ops_doc_version() from public, anon, authenticated;
revoke all on function public._ops_log() from public, anon, authenticated;

-- ---------- saving a plan safely when several people edit ----------
-- returns the new version, or raises 'conflict' if someone saved first
create or replace function public.ops_save_doc(p_id uuid, p_title text, p_body text, p_base_version int, p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cur record; nv int;
begin
  if not public.is_admin() then raise exception 'Only admins can edit plans.'; end if;
  select version, updated_by, updated_at into cur from public.ops_docs where id = p_id for update;
  if not found then raise exception 'This plan no longer exists.'; end if;
  if cur.version <> p_base_version and not p_force then
    raise exception 'conflict:%', cur.version using hint = coalesce(cur.updated_by::text, '');
  end if;
  update public.ops_docs set title = left(coalesce(nullif(trim(p_title), ''), 'Untitled plan'), 160), body = p_body where id = p_id returning version into nv;
  return jsonb_build_object('version', nv, 'updated_at', now());
end;
$$;
revoke all on function public.ops_save_doc(uuid, text, text, int, boolean) from public, anon;
grant execute on function public.ops_save_doc(uuid, text, text, int, boolean) to authenticated;

-- ---------- shared files: versions and the "I'm editing this" lock ----------
-- the file's storage path, version and lock change only through the two functions below
create or replace function public._ops_file_guard()
returns trigger language plpgsql as $$
begin
  if coalesce(current_setting('ops.file_internal', true), '') = '1' then return new; end if;
  if tg_op = 'INSERT' then
    new.version := 0; new.path := null; new.file_name := null; new.mime := null; new.size := null;
    new.locked_by := null; new.locked_at := null;
  else
    new.kind := old.kind; new.version := old.version; new.path := old.path; new.file_name := old.file_name;
    new.mime := old.mime; new.size := old.size; new.locked_by := old.locked_by; new.locked_at := old.locked_at;
  end if;
  if new.kind = 'upload' then new.url := null; end if;
  return new;
end;
$$;
drop trigger if exists ops_file_guard on public.ops_files;
create trigger ops_file_guard before insert or update on public.ops_files for each row execute function public._ops_file_guard();
revoke all on function public._ops_file_guard() from public, anon, authenticated;
-- taking or releasing the lock alone is not an update (runs after ops_stamp: triggers fire by name)
create or replace function public._ops_file_lock_only()
returns trigger language plpgsql as $$
begin
  if new.version = old.version and new.title = old.title and new.notes = old.notes and new.area = old.area
     and new.pinned = old.pinned and new.url is not distinct from old.url then
    new.updated_by := old.updated_by;
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;
drop trigger if exists ops_stamp_zlock on public.ops_files;
create trigger ops_stamp_zlock before update on public.ops_files for each row execute function public._ops_file_lock_only();
revoke all on function public._ops_file_lock_only() from public, anon, authenticated;

-- a lock older than 24 hours no longer blocks anyone
create or replace function public.ops_file_lock(p_file uuid, p_lock boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f record;
begin
  if not public.is_admin() then raise exception 'Only admins can do this.'; end if;
  select * into f from public.ops_files where id = p_file for update;
  if not found then raise exception 'This file no longer exists.'; end if;
  if f.kind <> 'upload' then raise exception 'Only uploaded files can be locked.'; end if;
  if f.locked_by is not null and f.locked_by <> auth.uid() and f.locked_at > now() - interval '24 hours' and not public.is_owner() then
    raise exception 'locked: someone else is editing this file' using hint = f.locked_by::text;
  end if;
  perform set_config('ops.file_internal', '1', true);
  if p_lock then
    update public.ops_files set locked_by = auth.uid(), locked_at = now() where id = p_file;
  else
    update public.ops_files set locked_by = null, locked_at = null where id = p_file;
  end if;
  perform set_config('ops.file_internal', '', true);
  return jsonb_build_object('locked_by', case when p_lock then auth.uid() end);
end;
$$;
revoke all on function public.ops_file_lock(uuid, boolean) from public, anon;
grant execute on function public.ops_file_lock(uuid, boolean) to authenticated;

-- record an uploaded file as the next version (the file must already be in storage under <file id>/)
create or replace function public.ops_file_version(p_file uuid, p_path text, p_name text, p_mime text, p_size bigint, p_note text default '')
returns int language plpgsql security definer set search_path = public as $$
declare f record; nv int;
begin
  if not public.is_admin() then raise exception 'Only admins can upload files.'; end if;
  select * into f from public.ops_files where id = p_file for update;
  if not found then raise exception 'This file no longer exists.'; end if;
  if f.kind <> 'upload' then raise exception 'Links have no versions.'; end if;
  if p_path is null or p_path not like p_file::text || '/%' or p_path like '%..%' then raise exception 'Wrong file location.'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'ops-files' and name = p_path) then
    raise exception 'The upload did not arrive. Try again.';
  end if;
  if f.locked_by is not null and f.locked_by <> auth.uid() and f.locked_at > now() - interval '24 hours' and not public.is_owner() then
    raise exception 'locked: someone else is editing this file' using hint = f.locked_by::text;
  end if;
  nv := f.version + 1;
  insert into public.ops_file_versions (file_id, version, path, file_name, mime, size, note, uploaded_by)
  values (p_file, nv, p_path, left(coalesce(nullif(trim(p_name), ''), 'file'), 200), left(coalesce(p_mime, ''), 120), coalesce(p_size, 0), left(coalesce(p_note, ''), 500), auth.uid());
  perform set_config('ops.file_internal', '1', true);
  update public.ops_files set version = nv, path = p_path, file_name = left(coalesce(nullif(trim(p_name), ''), 'file'), 200),
    mime = left(coalesce(p_mime, ''), 120), size = coalesce(p_size, 0), locked_by = null, locked_at = null
  where id = p_file;
  perform set_config('ops.file_internal', '', true);
  return nv;
end;
$$;
revoke all on function public.ops_file_version(uuid, text, text, text, bigint, text) from public, anon;
grant execute on function public.ops_file_version(uuid, text, text, text, bigint, text) to authenticated;

-- private storage for the files: admins only, 50 MB per file (the free plan's limit)
insert into storage.buckets (id, name, public, file_size_limit)
values ('ops-files', 'ops-files', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;
drop policy if exists "ops files read" on storage.objects;
create policy "ops files read" on storage.objects for select using (bucket_id = 'ops-files' and public.is_admin());
drop policy if exists "ops files upload" on storage.objects;
create policy "ops files upload" on storage.objects for insert with check (bucket_id = 'ops-files' and public.is_admin());
-- removing stored copies: whoever added the file, or the owner (or leftovers whose file is gone)
drop policy if exists "ops files delete" on storage.objects;
create policy "ops files delete" on storage.objects for delete using (
  bucket_id = 'ops-files' and public.is_admin() and (
    public.is_owner()
    or not exists (select 1 from public.ops_files f where f.id::text = split_part(name, '/', 1))
    or exists (select 1 from public.ops_files f where f.id::text = split_part(name, '/', 1) and f.created_by = auth.uid())));

-- ---------- live updates (Supabase Realtime), where available ----------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['ops_goals', 'ops_tasks', 'ops_docs', 'ops_points', 'ops_messages', 'ops_activity', 'ops_files'] loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null;
      end;
    end loop;
  end if;
end $$;

-- ---------- a first plan, so the workspace is not empty ----------
insert into public.ops_docs (title, body, pinned)
select 'estemsol operations plan',
'# estemsol operations plan

Write the plan here together. Everyone in the admin team can edit this page.

## This quarter
-

## estemsol edu
-

## estemart
-

## EstemGIS
-

## Consultancy and clients
-
', true
where not exists (select 1 from public.ops_docs);

-- Reminder: now run lms-phase4.sql again last.
