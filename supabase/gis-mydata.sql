-- =====================================================================
-- EstemGIS "My data": layers that organisations and people keep in their
-- own account (their facilities, boreholes, project sites...), with their
-- own fields. Private unless the owner shares them:
--   private  only the owner (and EstemGIS admins, for support)
--   link     anyone who has the link (not listed anywhere)
--   public   listed as community data on EstemGIS, marked
--            "added by …, not checked by EstemGIS"; admins can hide it
--
-- Run in Supabase → SQL Editor, then run lms-phase4.sql again last.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.gis_datasets (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  description text not null default '' check (length(description) <= 2000),
  org_name text not null default '' check (length(org_name) <= 120),          -- shown as "Added by …"
  geom_type text not null check (geom_type in ('Point', 'LineString', 'Polygon')),
  color text not null default '#0690CF' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  fields jsonb not null default '[]'::jsonb check (jsonb_typeof(fields) = 'array' and jsonb_array_length(fields) <= 30),
  visibility text not null default 'private' check (visibility in ('private', 'link', 'public')),
  auto_show boolean not null default true,                                    -- show when Explorer opens
  hidden_by_admin boolean not null default false,
  feature_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gis_datasets_owner_idx on public.gis_datasets (owner, updated_at desc);
create index if not exists gis_datasets_public_idx on public.gis_datasets (visibility) where visibility = 'public';

create table if not exists public.gis_features (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.gis_datasets (id) on delete cascade,
  geom jsonb not null check (jsonb_typeof(geom) = 'object' and pg_column_size(geom) < 200000),
  props jsonb not null default '{}'::jsonb check (jsonb_typeof(props) = 'object' and pg_column_size(props) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gis_features_dataset_idx on public.gis_features (dataset_id);

-- ---------- rules kept by the database ----------
create or replace function public._gis_dataset_guard()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.owner := auth.uid();
    new.feature_count := 0;
    new.hidden_by_admin := false;
    if (select count(*) from public.gis_datasets where owner = new.owner) >= 50 then
      raise exception 'You can keep up to 50 layers in My data. Delete one you no longer need first.';
    end if;
  else
    new.owner := old.owner;
    new.geom_type := old.geom_type;           -- the shape type of a layer cannot change
    if coalesce(current_setting('gis.count', true), '') <> '1' then new.feature_count := old.feature_count; end if;
    if coalesce(current_setting('gis.admin_hide', true), '') <> '1' then new.hidden_by_admin := old.hidden_by_admin; end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists gis_dataset_guard on public.gis_datasets;
create trigger gis_dataset_guard before insert or update on public.gis_datasets for each row execute function public._gis_dataset_guard();

create or replace function public._gis_feature_guard()
returns trigger language plpgsql as $$
declare d record; t text;
begin
  select geom_type, feature_count into d from public.gis_datasets where id = new.dataset_id;
  t := new.geom->>'type';
  if t is null or t not in (d.geom_type, 'Multi' || d.geom_type) or coalesce(jsonb_typeof(new.geom->'coordinates'), '') <> 'array'
     or jsonb_array_length(new.geom->'coordinates') = 0 then
    raise exception 'This layer holds % shapes only.', lower(case d.geom_type when 'LineString' then 'line' else d.geom_type end);
  end if;
  if tg_op = 'INSERT' and d.feature_count >= 5000 then
    raise exception 'A layer can hold up to 5000 features.';
  end if;
  if tg_op = 'UPDATE' then new.dataset_id := old.dataset_id; new.created_at := old.created_at; end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists gis_feature_guard on public.gis_features;
create trigger gis_feature_guard before insert or update on public.gis_features for each row execute function public._gis_feature_guard();

create or replace function public._gis_feature_count()
returns trigger language plpgsql security definer set search_path = public as $$
declare ds uuid := coalesce(new.dataset_id, old.dataset_id);
begin
  perform set_config('gis.count', '1', true);
  update public.gis_datasets set feature_count = (select count(*) from public.gis_features where dataset_id = ds)
  where id = ds;
  perform set_config('gis.count', '', true);
  return null;
end;
$$;
drop trigger if exists gis_feature_count on public.gis_features;
create trigger gis_feature_count after insert or delete on public.gis_features for each row execute function public._gis_feature_count();

revoke all on function public._gis_dataset_guard() from public, anon, authenticated;
revoke all on function public._gis_feature_guard() from public, anon, authenticated;
revoke all on function public._gis_feature_count() from public, anon, authenticated;

-- ---------- who can see and change what ----------
alter table public.gis_datasets enable row level security;
alter table public.gis_features enable row level security;

drop policy if exists "gis datasets read" on public.gis_datasets;
create policy "gis datasets read" on public.gis_datasets for select using (
  owner = auth.uid() or public.is_admin() or (visibility = 'public' and not hidden_by_admin));
drop policy if exists "gis datasets insert" on public.gis_datasets;
create policy "gis datasets insert" on public.gis_datasets for insert to authenticated with check (auth.uid() is not null);
drop policy if exists "gis datasets update" on public.gis_datasets;
create policy "gis datasets update" on public.gis_datasets for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "gis datasets delete" on public.gis_datasets;
create policy "gis datasets delete" on public.gis_datasets for delete to authenticated using (owner = auth.uid());

drop policy if exists "gis features read" on public.gis_features;
create policy "gis features read" on public.gis_features for select using (exists (
  select 1 from public.gis_datasets d where d.id = dataset_id
  and (d.owner = auth.uid() or public.is_admin() or (d.visibility = 'public' and not d.hidden_by_admin))));
drop policy if exists "gis features write" on public.gis_features;
create policy "gis features write" on public.gis_features for all to authenticated
  using (exists (select 1 from public.gis_datasets d where d.id = dataset_id and d.owner = auth.uid()))
  with check (exists (select 1 from public.gis_datasets d where d.id = dataset_id and d.owner = auth.uid()));

grant select on public.gis_datasets, public.gis_features to anon, authenticated;
grant insert, update, delete on public.gis_datasets, public.gis_features to authenticated;

-- ---------- opening a shared layer from its link ----------
-- "link" layers are not listed anywhere; this returns one only to someone who has its id
create or replace function public.gis_shared_dataset(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d record;
begin
  select * into d from public.gis_datasets where id = p_id;
  if not found or d.hidden_by_admin or (d.visibility = 'private' and d.owner is distinct from auth.uid()) then
    return null;
  end if;
  return jsonb_build_object(
    'id', d.id, 'name', d.name, 'description', d.description, 'org_name', d.org_name, 'geom_type', d.geom_type,
    'color', d.color, 'fields', d.fields, 'visibility', d.visibility, 'updated_at', d.updated_at, 'feature_count', d.feature_count,
    'features', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'geom', f.geom, 'props', f.props)) from public.gis_features f where f.dataset_id = d.id), '[]'::jsonb));
end;
$$;
revoke all on function public.gis_shared_dataset(uuid) from public;
grant execute on function public.gis_shared_dataset(uuid) to anon, authenticated;

-- ---------- admins can hide a public layer (for example if it is misleading) ----------
create or replace function public.gis_dataset_set_hidden(p_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can do this.'; end if;
  perform set_config('gis.admin_hide', '1', true);
  update public.gis_datasets set hidden_by_admin = p_hidden where id = p_id;
  perform set_config('gis.admin_hide', '', true);
end;
$$;
revoke all on function public.gis_dataset_set_hidden(uuid, boolean) from public, anon;
grant execute on function public.gis_dataset_set_hidden(uuid, boolean) to authenticated;
