-- =====================================================================
-- estemsol — Final file delivery through the Client Review Portal
-- Run once in Supabase → SQL Editor (after billing-and-reviews.sql).
-- Safe to run again.
--
-- Final files are stored in a PRIVATE bucket. Clients can only download
-- them through the "review-download" Edge Function, which asks the
-- database (review_file_for_download) whether downloads are unlocked:
--   unlocked = release_mode 'released'
--           OR (release_mode 'auto' AND work approved AND payment confirmed)
-- =====================================================================

-- ---------- New settings on each review room ----------
alter table public.review_projects
  add column if not exists payment_confirmed boolean not null default false,
  add column if not exists release_mode text not null default 'auto';

do $$ begin
  alter table public.review_projects
    add constraint review_projects_release_mode_check check (release_mode in ('auto', 'released', 'locked'));
exception when duplicate_object then null;
end $$;

-- ---------- Final files ----------
create table if not exists public.review_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.review_projects (id) on delete cascade,
  name text not null,
  path text not null unique,
  size bigint not null default 0,
  mime text default '',
  note text default '',
  downloads int not null default 0,
  last_downloaded_at timestamptz,
  sort_order int not null default 0,
  created_at timestamptz default now()
);
create index if not exists review_files_project_idx on public.review_files (project_id, sort_order);

alter table public.review_files enable row level security;
drop policy if exists "review_files admin all" on public.review_files;
create policy "review_files admin all" on public.review_files for all
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Is the client allowed to download yet? ----------
-- Internal: never callable by visitors directly.
create or replace function public._review_access(p_project uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  p public.review_projects;
  inv_count int := 0;
  balance numeric := 0;
  approved boolean;
  paid boolean;
  unlocked boolean;
begin
  select * into p from public.review_projects where id = p_project;
  if not found then return null; end if;

  if p.inquiry_id is not null then
    select count(*), coalesce(sum(greatest(d.total - d.amount_paid, 0)), 0)
      into inv_count, balance
      from public.documents d
     where d.inquiry_id = p.inquiry_id
       and d.doc_type = 'invoice'
       and d.status <> 'cancelled';
  end if;

  approved := p.status = 'approved';
  paid := p.payment_confirmed or (inv_count > 0 and balance <= 0);
  unlocked := p.release_mode = 'released' or (p.release_mode = 'auto' and approved and paid);

  return jsonb_build_object(
    'approved', approved,
    'paid', paid,
    'has_invoice', inv_count > 0,
    'balance', balance,
    'mode', p.release_mode,
    'unlocked', unlocked
  );
end;
$$;

revoke execute on function public._review_access(uuid) from public, anon, authenticated;

-- Dashboard: same information for admins
create or replace function public.admin_review_access(p_project uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.is_admin() then raise exception 'Only admins'; end if;
  return public._review_access(p_project);
end;
$$;
grant execute on function public.admin_review_access(uuid) to authenticated;

-- ---------- Client portal now also returns the files + lock state ----------
create or replace function public.review_open(p_token text, p_pin text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.review_projects;
begin
  p := public.review_project_for(p_token, p_pin);
  return jsonb_build_object(
    'project', jsonb_build_object(
      'id', p.id, 'title', p.title, 'client_name', p.client_name, 'description', p.description,
      'status', p.status, 'decision_note', p.decision_note, 'decided_by', p.decided_by,
      'decided_at', p.decided_at, 'created_at', p.created_at
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'kind', i.kind, 'title', i.title, 'note', i.note, 'preview_url', i.preview_url,
        'link_url', i.link_url, 'width', i.width, 'height', i.height, 'version', i.version
      ) order by i.sort_order, i.created_at)
      from public.review_items i where i.project_id = p.id
    ), '[]'::jsonb),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'item_id', c.item_id, 'author', c.author, 'body', c.body, 'x', c.x, 'y', c.y,
        'from_client', c.from_client, 'resolved', c.resolved, 'created_at', c.created_at
      ) order by c.created_at)
      from public.review_comments c where c.project_id = p.id
    ), '[]'::jsonb),
    -- names and sizes only: no storage paths are ever sent to the browser
    'files', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id, 'name', f.name, 'size', f.size, 'mime', f.mime, 'note', f.note
      ) order by f.sort_order, f.created_at)
      from public.review_files f where f.project_id = p.id
    ), '[]'::jsonb),
    'access', public._review_access(p.id)
  );
end;
$$;
grant execute on function public.review_open(text, text) to anon, authenticated;

-- ---------- Used ONLY by the review-download Edge Function (service role) ----------
create or replace function public.review_file_for_download(p_token text, p_pin text, p_file uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.review_projects;
  f public.review_files;
  acc jsonb;
begin
  p := public.review_project_for(p_token, p_pin);
  select * into f from public.review_files where id = p_file and project_id = p.id;
  if not found then raise exception 'FILE_NOT_FOUND'; end if;

  acc := public._review_access(p.id);
  if not (acc ->> 'unlocked')::boolean then
    if not (acc ->> 'approved')::boolean then raise exception 'DOWNLOAD_NOT_APPROVED'; end if;
    if not (acc ->> 'paid')::boolean then raise exception 'DOWNLOAD_NOT_PAID'; end if;
    raise exception 'DOWNLOAD_LOCKED';
  end if;

  update public.review_files
     set downloads = downloads + 1, last_downloaded_at = now()
   where id = f.id;

  return jsonb_build_object('path', f.path, 'name', f.name);
end;
$$;

revoke execute on function public.review_file_for_download(text, text, uuid) from public, anon, authenticated;
do $$ begin
  grant execute on function public.review_file_for_download(text, text, uuid) to service_role;
exception when undefined_object then null;
end $$;

-- ---------- Private bucket for final files ----------
insert into storage.buckets (id, name, public)
values ('deliverables', 'deliverables', false)
on conflict (id) do update set public = false;

drop policy if exists "deliverables admin select" on storage.objects;
create policy "deliverables admin select" on storage.objects
  for select using (bucket_id = 'deliverables' and public.is_admin());
drop policy if exists "deliverables admin insert" on storage.objects;
create policy "deliverables admin insert" on storage.objects
  for insert with check (bucket_id = 'deliverables' and public.is_admin());
drop policy if exists "deliverables admin update" on storage.objects;
create policy "deliverables admin update" on storage.objects
  for update using (bucket_id = 'deliverables' and public.is_admin());
drop policy if exists "deliverables admin delete" on storage.objects;
create policy "deliverables admin delete" on storage.objects
  for delete using (bucket_id = 'deliverables' and public.is_admin());
