-- =====================================================================
-- EstemGIS project implementation maps.
--
-- An NGO, government agency or company turns a My data layer into a
-- project map: each site carries its implementation status, progress,
-- dates, beneficiaries and latest update. The owner invites their team
-- with a link; team members update sites from the field. Every change
-- of status, progress or update note is recorded in the project's
-- history automatically. The project page (/estemgis/project/?id=…)
-- shows the project on its own map, for the people the owner shares it
-- with (by link, or public), and can be embedded on their website.
--
-- Needs gis-mydata.sql first. Run in Supabase → SQL Editor, then run
-- lms-phase4.sql again last. Safe to run more than once.
-- =====================================================================

-- ---------- a layer can be a project map ----------
alter table public.gis_datasets add column if not exists kind text not null default 'data';
alter table public.gis_datasets add column if not exists project jsonb not null default '{}'::jsonb;
do $$ begin
  alter table public.gis_datasets add constraint gis_datasets_kind_chk check (kind in ('data', 'project'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.gis_datasets add constraint gis_datasets_project_chk check (jsonb_typeof(project) = 'object' and pg_column_size(project) < 8000);
exception when duplicate_object then null; end $$;

-- the kind of a layer is chosen when it is made and cannot change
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
    new.kind := old.kind;                     -- nor whether it is a project map
    if coalesce(current_setting('gis.count', true), '') <> '1' then new.feature_count := old.feature_count; end if;
    if coalesce(current_setting('gis.admin_hide', true), '') <> '1' then new.hidden_by_admin := old.hidden_by_admin; end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- ---------- the project team ----------
create table if not exists public.gis_dataset_members (
  dataset_id uuid not null references public.gis_datasets (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'editor' check (role in ('editor')),
  added_at timestamptz not null default now(),
  primary key (dataset_id, user_id)
);
create index if not exists gis_dataset_members_user_idx on public.gis_dataset_members (user_id);

create table if not exists public.gis_dataset_invites (
  token text primary key default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  dataset_id uuid not null references public.gis_datasets (id) on delete cascade,
  created_by uuid not null default auth.uid(),
  expires_at timestamptz not null default now() + interval '14 days',
  uses int not null default 0,
  max_uses int not null default 25,
  revoked boolean not null default false,
  created_at timestamptz not null default now()
);

-- used inside the access rules; they only answer for the person asking
create or replace function public.gis_is_member(p_dataset uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.gis_dataset_members where dataset_id = p_dataset and user_id = auth.uid());
$$;
create or replace function public.gis_can_edit(p_dataset uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.gis_datasets where id = p_dataset and owner = auth.uid())
      or exists (select 1 from public.gis_dataset_members where dataset_id = p_dataset and user_id = auth.uid());
$$;
revoke all on function public.gis_is_member(uuid) from public;
revoke all on function public.gis_can_edit(uuid) from public;
grant execute on function public.gis_is_member(uuid) to anon, authenticated;
grant execute on function public.gis_can_edit(uuid) to anon, authenticated;

-- ---------- site updates: recorded by the database itself ----------
create table if not exists public.gis_feature_updates (
  id bigserial primary key,
  dataset_id uuid not null references public.gis_datasets (id) on delete cascade,
  feature_id uuid not null references public.gis_features (id) on delete cascade,
  site_name text not null default '',
  status text not null default '',
  progress int,
  note text not null default '',
  by_user uuid,
  created_at timestamptz not null default now()
);
create index if not exists gis_feature_updates_ds_idx on public.gis_feature_updates (dataset_id, created_at desc);
create index if not exists gis_feature_updates_f_idx on public.gis_feature_updates (feature_id, created_at desc);

-- the values a project site can carry
create or replace function public._gis_feature_guard()
returns trigger language plpgsql as $$
declare d record; t text; pr text;
begin
  select geom_type, feature_count, kind into d from public.gis_datasets where id = new.dataset_id;
  t := new.geom->>'type';
  if t is null or t not in (d.geom_type, 'Multi' || d.geom_type) or coalesce(jsonb_typeof(new.geom->'coordinates'), '') <> 'array'
     or jsonb_array_length(new.geom->'coordinates') = 0 then
    raise exception 'This layer holds % shapes only.', lower(case d.geom_type when 'LineString' then 'line' else d.geom_type end);
  end if;
  if tg_op = 'INSERT' and d.feature_count >= 5000 then
    raise exception 'A layer can hold up to 5000 features.';
  end if;
  if d.kind = 'project' then
    if coalesce(new.props->>'status', '') not in ('', 'Planned', 'In progress', 'Completed', 'On hold', 'Cancelled') then
      raise exception 'Status must be Planned, In progress, Completed, On hold or Cancelled.';
    end if;
    pr := new.props->>'progress';
    if pr is not null and pr <> '' and (pr !~ '^\d{1,3}(\.\d+)?$' or pr::numeric > 100) then
      raise exception 'Progress must be a number from 0 to 100.';
    end if;
    pr := new.props->>'beneficiaries';
    if pr is not null and pr <> '' and pr !~ '^\d{1,9}$' then
      raise exception 'Beneficiaries must be a whole number.';
    end if;
  end if;
  if tg_op = 'UPDATE' then new.dataset_id := old.dataset_id; new.created_at := old.created_at; end if;
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public._gis_project_log()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select kind from public.gis_datasets where id = new.dataset_id) is distinct from 'project' then return null; end if;
  if tg_op = 'INSERT'
     or new.props->>'status' is distinct from old.props->>'status'
     or new.props->>'progress' is distinct from old.props->>'progress'
     or new.props->>'update_note' is distinct from old.props->>'update_note' then
    insert into public.gis_feature_updates (dataset_id, feature_id, site_name, status, progress, note, by_user)
    values (new.dataset_id, new.id, left(coalesce(new.props->>'name', ''), 120), coalesce(new.props->>'status', ''),
            case when coalesce(new.props->>'progress', '') ~ '^\d{1,3}(\.\d+)?$' then round((new.props->>'progress')::numeric)::int end,
            left(case when tg_op = 'INSERT' or new.props->>'update_note' is distinct from old.props->>'update_note' then coalesce(new.props->>'update_note', '') else '' end, 1000),
            auth.uid());
    -- keep the latest 100 updates for each site
    delete from public.gis_feature_updates u
     where u.feature_id = new.id
       and u.id not in (select id from public.gis_feature_updates where feature_id = new.id order by id desc limit 100);
  end if;
  return null;
end;
$$;
drop trigger if exists gis_project_log on public.gis_features;
create trigger gis_project_log after insert or update on public.gis_features for each row execute function public._gis_project_log();
revoke all on function public._gis_project_log() from public, anon, authenticated;
revoke all on function public._gis_feature_guard() from public, anon, authenticated;
revoke all on function public._gis_dataset_guard() from public, anon, authenticated;

-- ---------- who can see and change what ----------
alter table public.gis_dataset_members enable row level security;
alter table public.gis_dataset_invites enable row level security;
alter table public.gis_feature_updates enable row level security;

-- layers: owners, team members, admins, and everyone for public layers
drop policy if exists "gis datasets read" on public.gis_datasets;
create policy "gis datasets read" on public.gis_datasets for select using (
  owner = auth.uid() or public.gis_is_member(id) or public.is_admin() or (visibility = 'public' and not hidden_by_admin));

-- features: team members can add, change and remove sites as well as the owner
drop policy if exists "gis features read" on public.gis_features;
create policy "gis features read" on public.gis_features for select using (exists (
  select 1 from public.gis_datasets d where d.id = dataset_id
  and (d.owner = auth.uid() or public.gis_is_member(d.id) or public.is_admin() or (d.visibility = 'public' and not d.hidden_by_admin))));
drop policy if exists "gis features write" on public.gis_features;
create policy "gis features write" on public.gis_features for all to authenticated
  using (public.gis_can_edit(dataset_id)) with check (public.gis_can_edit(dataset_id));

-- team list: members see their own membership; the owner sees the whole team (changes go through the functions below)
drop policy if exists "gis members read" on public.gis_dataset_members;
create policy "gis members read" on public.gis_dataset_members for select to authenticated using (
  user_id = auth.uid() or exists (select 1 from public.gis_datasets d where d.id = dataset_id and d.owner = auth.uid()));

-- history: whoever can see the sites can see their updates (people's names come only through gis_project_page)
drop policy if exists "gis updates read" on public.gis_feature_updates;
create policy "gis updates read" on public.gis_feature_updates for select using (exists (
  select 1 from public.gis_datasets d where d.id = dataset_id
  and (d.owner = auth.uid() or public.gis_is_member(d.id) or public.is_admin() or (d.visibility = 'public' and not d.hidden_by_admin))));

grant select on public.gis_dataset_members, public.gis_feature_updates to authenticated;
grant select on public.gis_feature_updates to anon;
revoke all on public.gis_dataset_invites from anon, authenticated;
revoke insert, update, delete on public.gis_dataset_members, public.gis_feature_updates from anon, authenticated;

-- ---------- team: invite links, joining, leaving ----------
create or replace function public.gis_project_invite(p_dataset uuid)
returns text language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  if not exists (select 1 from public.gis_datasets where id = p_dataset and owner = auth.uid() and kind = 'project') then
    raise exception 'Only the owner of a project map can invite people.';
  end if;
  update public.gis_dataset_invites set revoked = true where dataset_id = p_dataset and not revoked;   -- one live link at a time
  insert into public.gis_dataset_invites (dataset_id) values (p_dataset) returning token into tok;
  return tok;
end;
$$;

create or replace function public.gis_project_stop_invites(p_dataset uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.gis_datasets where id = p_dataset and owner = auth.uid()) then
    raise exception 'Only the owner of a project map can do this.';
  end if;
  update public.gis_dataset_invites set revoked = true where dataset_id = p_dataset and not revoked;
end;
$$;

create or replace function public.gis_project_join(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i record; d record;
begin
  if auth.uid() is null then raise exception 'Sign in first, then open the invitation link again.'; end if;
  select * into i from public.gis_dataset_invites where token = p_token for update;
  if not found or i.revoked or i.expires_at < now() or i.uses >= i.max_uses then
    raise exception 'This invitation link is no longer valid. Ask the project owner for a new one.';
  end if;
  select id, name, owner, org_name into d from public.gis_datasets where id = i.dataset_id;
  if d.owner <> auth.uid() then
    insert into public.gis_dataset_members (dataset_id, user_id) values (d.id, auth.uid()) on conflict do nothing;
    update public.gis_dataset_invites set uses = uses + 1 where token = p_token;
  end if;
  return jsonb_build_object('id', d.id, 'name', d.name, 'org_name', d.org_name);
end;
$$;

create or replace function public.gis_project_members(p_dataset uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d record;
begin
  select id, owner into d from public.gis_datasets where id = p_dataset;
  if not found or not (d.owner = auth.uid() or public.gis_is_member(p_dataset)) then return null; end if;
  return jsonb_build_object(
    'owner', (select jsonb_build_object('user_id', p.id, 'name', coalesce(nullif(p.full_name, ''), 'Owner')) from public.profiles p where p.id = d.owner),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', coalesce(nullif(p.full_name, ''), 'Team member'), 'added_at', m.added_at) order by m.added_at)
                           from public.gis_dataset_members m left join public.profiles p on p.id = m.user_id where m.dataset_id = p_dataset), '[]'::jsonb),
    'invite', case when d.owner = auth.uid() then (select jsonb_build_object('token', token, 'expires_at', expires_at) from public.gis_dataset_invites
                where dataset_id = p_dataset and not revoked and expires_at > now() and uses < max_uses
                order by created_at desc limit 1) end);
end;
$$;

create or replace function public.gis_project_remove_member(p_dataset uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (p_user = auth.uid() or exists (select 1 from public.gis_datasets where id = p_dataset and owner = auth.uid())) then
    raise exception 'Only the owner can remove someone from the team.';
  end if;
  delete from public.gis_dataset_members where dataset_id = p_dataset and user_id = p_user;
end;
$$;

-- ---------- the project page ----------
-- Everything the project page needs in one call, for anyone allowed to see the project.
-- Team members' names in the history are shown only to the team and admins.
create or replace function public.gis_project_page(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d record; team boolean;
begin
  select * into d from public.gis_datasets where id = p_id;
  team := found and coalesce(d.owner = auth.uid() or public.gis_is_member(p_id) or public.is_admin(), false);
  if not found or (d.hidden_by_admin and not team) or (d.visibility = 'private' and not team) then
    return null;
  end if;
  return jsonb_build_object(
    'id', d.id, 'name', d.name, 'description', d.description, 'org_name', d.org_name, 'geom_type', d.geom_type,
    'color', d.color, 'fields', d.fields, 'visibility', d.visibility, 'kind', d.kind, 'project', d.project,
    'updated_at', d.updated_at, 'feature_count', d.feature_count, 'can_edit', public.gis_can_edit(p_id),
    'features', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'geom', f.geom, 'props', f.props, 'updated_at', f.updated_at))
                            from public.gis_features f where f.dataset_id = d.id), '[]'::jsonb),
    'updates', coalesce((select jsonb_agg(x order by x.created_at desc) from (
        select u.feature_id, u.site_name, u.status, u.progress, u.note, u.created_at,
               case when team then coalesce(nullif(p.full_name, ''), 'A team member') end as by_name
          from public.gis_feature_updates u left join public.profiles p on p.id = u.by_user
         where u.dataset_id = d.id order by u.id desc limit 60) x), '[]'::jsonb));
end;
$$;

-- public project maps, for the directory on EstemGIS
create or replace function public.gis_public_projects()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.updated_at desc), '[]'::jsonb) from (
    select d.id, d.name, d.org_name, d.description, d.color, d.updated_at, d.project,
           count(f.id) as sites,
           count(f.id) filter (where f.props->>'status' = 'Completed') as completed,
           count(f.id) filter (where f.props->>'status' = 'In progress') as in_progress,
           round(avg(case when coalesce(f.props->>'progress', '') ~ '^\d{1,3}(\.\d+)?$' then (f.props->>'progress')::numeric end)) as avg_progress
      from public.gis_datasets d left join public.gis_features f on f.dataset_id = d.id
     where d.kind = 'project' and d.visibility = 'public' and not d.hidden_by_admin
     group by d.id
     limit 200) x;
$$;

-- the shared-layer function also says whether a layer is a project
create or replace function public.gis_shared_dataset(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d record;
begin
  select * into d from public.gis_datasets where id = p_id;
  if not found or d.hidden_by_admin or (d.visibility = 'private' and d.owner is distinct from auth.uid() and not public.gis_is_member(p_id)) then
    return null;
  end if;
  return jsonb_build_object(
    'id', d.id, 'name', d.name, 'description', d.description, 'org_name', d.org_name, 'geom_type', d.geom_type,
    'color', d.color, 'fields', d.fields, 'visibility', d.visibility, 'updated_at', d.updated_at, 'feature_count', d.feature_count,
    'kind', d.kind, 'project', d.project,
    'features', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'geom', f.geom, 'props', f.props)) from public.gis_features f where f.dataset_id = d.id), '[]'::jsonb));
end;
$$;

revoke all on function public.gis_project_invite(uuid) from public, anon;
revoke all on function public.gis_project_stop_invites(uuid) from public, anon;
revoke all on function public.gis_project_join(text) from public, anon;
revoke all on function public.gis_project_members(uuid) from public, anon;
revoke all on function public.gis_project_remove_member(uuid, uuid) from public, anon;
revoke all on function public.gis_project_page(uuid) from public;
revoke all on function public.gis_public_projects() from public;
revoke all on function public.gis_shared_dataset(uuid) from public;
grant execute on function public.gis_project_invite(uuid) to authenticated;
grant execute on function public.gis_project_stop_invites(uuid) to authenticated;
grant execute on function public.gis_project_join(text) to authenticated;
grant execute on function public.gis_project_members(uuid) to authenticated;
grant execute on function public.gis_project_remove_member(uuid, uuid) to authenticated;
grant execute on function public.gis_project_page(uuid) to anon, authenticated;
grant execute on function public.gis_public_projects() to anon, authenticated;
grant execute on function public.gis_shared_dataset(uuid) to anon, authenticated;

-- ---------- FAQs: the light/dark choice now lives in Account settings; project maps ----------
do $$
declare base int;
begin
  if to_regclass('public.faqs') is null then return; end if;
  update public.faqs set answer = 'Yes. Sign in and open Account settings: the Look section lets you choose Light, Dark or System (follows your device). The choice applies to estemsol, estemsol edu, estemart and EstemGIS on that device.'
   where question = 'Can I use estemsol in dark mode?' and answer like '%small buttons in the footer%';
  select coalesce(max(sort_order), 0) into base from public.faqs;
  insert into public.faqs (question, answer, published, sort_order)
  select 'Can our NGO or agency show its project on a map?',
         'Yes. Sign in to EstemGIS, open My data in the explorer and make a Project map. Add your sites with their status, progress, dates and beneficiaries, and invite your field team with a link so they can update sites as they work. Share the project page by link, make it public, or put it on your own website. Everything on it is entered by your organisation and is not checked by EstemGIS.',
         true, base + 1
  where not exists (select 1 from public.faqs where question = 'Can our NGO or agency show its project on a map?');
end $$;
