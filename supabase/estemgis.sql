-- =====================================================================
-- EstemGIS: project inquiries, saved maps and favourite datasets.
-- Run in the Supabase SQL Editor AFTER admin-roles.sql, then run
-- lms-phase4.sql again last (it adds the rate limit to gis_inquiries).
-- Safe to run more than once.
-- =====================================================================

-- ---------- 1. GIS project inquiries (public form) ----------
create table if not exists public.gis_inquiries (
  id uuid primary key default gen_random_uuid(),
  organisation text not null default '' check (length(organisation) <= 160),
  contact_name text not null check (length(trim(contact_name)) between 2 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null default '' check (length(phone) <= 40),
  project_title text not null check (length(trim(project_title)) between 3 and 160),
  service text not null default '' check (length(service) <= 80),
  area text not null default '' check (length(area) <= 200),
  available_data text not null default '' check (length(available_data) <= 1000),
  desired_output text not null default '' check (length(desired_output) <= 300),
  timeline text not null default '' check (length(timeline) <= 80),
  budget text not null default '' check (length(budget) <= 80),
  description text not null check (length(trim(description)) between 20 and 4000),
  source_page text not null default '' check (length(source_page) <= 120),
  status text not null default 'new' check (status in ('new', 'in_discussion', 'quoted', 'won', 'declined', 'archived')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gis_inquiries_status_idx on public.gis_inquiries (status, created_at desc);
-- requests sent while signed in are linked to the account (shown on My EstemGIS)
alter table public.gis_inquiries add column if not exists user_id uuid references auth.users (id) on delete set null;
create index if not exists gis_inquiries_user_idx on public.gis_inquiries (user_id, created_at desc);
alter table public.gis_inquiries enable row level security;

drop policy if exists "gis inquiry send" on public.gis_inquiries;
create policy "gis inquiry send" on public.gis_inquiries for insert to anon, authenticated
  with check (status = 'new' and notes = '');
drop policy if exists "gis inquiry own read" on public.gis_inquiries;
create policy "gis inquiry own read" on public.gis_inquiries for select to authenticated using (user_id = auth.uid());
drop policy if exists "gis inquiry admin read" on public.gis_inquiries;
create policy "gis inquiry admin read" on public.gis_inquiries for select using (public.is_admin());
drop policy if exists "gis inquiry admin update" on public.gis_inquiries;
create policy "gis inquiry admin update" on public.gis_inquiries for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "gis inquiry owner delete" on public.gis_inquiries;
create policy "gis inquiry owner delete" on public.gis_inquiries for delete using (public.is_owner());

grant insert on public.gis_inquiries to anon, authenticated;
grant select, update, delete on public.gis_inquiries to authenticated;

create or replace function public.gis_inquiry_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  new.user_id := auth.uid(); -- set by the server, never by the form
  new.status := 'new';
  new.notes := '';
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists gis_inquiry_guard on public.gis_inquiries;
create trigger gis_inquiry_guard before insert on public.gis_inquiries for each row execute function public.gis_inquiry_guard();

create or replace function public.gis_touch()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end; $$;
drop trigger if exists gis_inquiries_touch on public.gis_inquiries;
create trigger gis_inquiries_touch before update on public.gis_inquiries for each row execute function public.gis_touch();

-- ---------- 2. Saved maps (each signed-in person sees only their own) ----------
create table if not exists public.gis_maps (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  state jsonb not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gis_maps_owner_idx on public.gis_maps (owner, updated_at desc);
-- saved maps can carry drawn layers: allow up to about 250 kB each
alter table public.gis_maps drop constraint if exists gis_maps_state_check;
alter table public.gis_maps drop constraint if exists gis_maps_state_size;
alter table public.gis_maps add constraint gis_maps_state_size check (pg_column_size(state) < 250000);
alter table public.gis_maps enable row level security;

drop policy if exists "gis maps own read" on public.gis_maps;
create policy "gis maps own read" on public.gis_maps for select using (owner = auth.uid() or is_public or public.is_admin());
drop policy if exists "gis maps own insert" on public.gis_maps;
create policy "gis maps own insert" on public.gis_maps for insert to authenticated with check (owner = auth.uid());
drop policy if exists "gis maps own update" on public.gis_maps;
create policy "gis maps own update" on public.gis_maps for update using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "gis maps own delete" on public.gis_maps;
create policy "gis maps own delete" on public.gis_maps for delete using (owner = auth.uid());
grant select, insert, update, delete on public.gis_maps to authenticated;
drop trigger if exists gis_maps_touch on public.gis_maps;
create trigger gis_maps_touch before update on public.gis_maps for each row execute function public.gis_touch();

-- at most 200 saved maps per person
create or replace function public.gis_maps_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.gis_maps where owner = new.owner) >= 200 then
    raise exception 'You have 200 saved maps. Delete some before saving more.';
  end if;
  return new;
end;
$$;
drop trigger if exists gis_maps_guard on public.gis_maps;
create trigger gis_maps_guard before insert on public.gis_maps for each row execute function public.gis_maps_guard();

-- ---------- 3. Favourite datasets ----------
create table if not exists public.gis_favorites (
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dataset_key text not null check (length(dataset_key) <= 300),
  title text not null default '' check (length(title) <= 300),
  source text not null default '' check (length(source) <= 40),
  created_at timestamptz not null default now(),
  primary key (owner, dataset_key)
);
alter table public.gis_favorites enable row level security;
drop policy if exists "gis fav own" on public.gis_favorites;
create policy "gis fav own" on public.gis_favorites for all using (owner = auth.uid()) with check (owner = auth.uid());
grant select, insert, delete on public.gis_favorites to authenticated;

-- ---------- 4. Admin overview numbers ----------
create or replace function public.gis_admin_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select case when not public.is_admin() then null else jsonb_build_object(
    'inquiries_new', (select count(*) from public.gis_inquiries where status = 'new'),
    'inquiries_total', (select count(*) from public.gis_inquiries),
    'maps_total', (select count(*) from public.gis_maps),
    'map_makers', (select count(distinct owner) from public.gis_maps),
    'favorites_total', (select count(*) from public.gis_favorites)
  ) end;
$$;
revoke all on function public.gis_admin_stats() from public, anon;
grant execute on function public.gis_admin_stats() to authenticated;

-- Reminder: now run lms-phase4.sql again so its rate limit covers gis_inquiries.
