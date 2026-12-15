-- =====================================================================
-- estemsol — Quotes / Invoices / Receipts + Client Review Portal
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- Safe to run again (it only creates what is missing).
-- Requires schema.sql to have been run first (uses public.is_admin()).
-- =====================================================================

create extension if not exists pgcrypto;

-- =====================================================================
-- 1. DOCUMENTS (quotations, invoices, receipts)
-- =====================================================================
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null check (doc_type in ('quote', 'invoice', 'receipt')),
  number text not null unique,
  inquiry_id uuid references public.inquiries (id) on delete set null,
  source_id uuid references public.documents (id) on delete set null,
  status text not null default 'draft',
  client_name text not null default '',
  client_email text default '',
  client_phone text default '',
  client_org text default '',
  client_address text default '',
  title text default '',
  items jsonb not null default '[]'::jsonb,
  discount numeric not null default 0,
  tax_rate numeric not null default 0,
  total numeric not null default 0,
  currency text not null default 'MWK',
  issue_date date not null default current_date,
  due_date date,
  amount_paid numeric not null default 0,
  payment_method text default '',
  payment_ref text default '',
  notes text default '',
  meta jsonb not null default '{}'::jsonb,
  share_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists documents_inquiry_idx on public.documents (inquiry_id);
create index if not exists documents_type_idx on public.documents (doc_type, created_at desc);

-- Running numbers per type per year: Q-2026-001, INV-2026-001, RCT-2026-001
create table if not exists public.doc_counters (
  prefix text not null,
  year int not null,
  last int not null default 0,
  primary key (prefix, year)
);

create or replace function public.next_doc_number(p_type text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  pfx text;
  yr int := extract(year from now())::int;
  n int;
begin
  if not public.is_admin() then
    raise exception 'Only admins can create documents';
  end if;
  if p_type = 'quote' then pfx := 'Q';
  elsif p_type = 'invoice' then pfx := 'INV';
  elsif p_type = 'receipt' then pfx := 'RCT';
  else raise exception 'Unknown document type %', p_type;
  end if;

  insert into public.doc_counters (prefix, year, last)
  values (pfx, yr, 1)
  on conflict (prefix, year) do update set last = public.doc_counters.last + 1
  returning last into n;

  return pfx || '-' || yr || '-' || lpad(n::text, 3, '0');
end;
$$;

alter table public.documents enable row level security;
alter table public.doc_counters enable row level security;

drop policy if exists "documents admin all" on public.documents;
create policy "documents admin all" on public.documents for all
  using (public.is_admin()) with check (public.is_admin());

-- Client view of a shared document (by its secret link)
create or replace function public.get_shared_document(p_token text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select to_jsonb(d) - 'share_token' - 'inquiry_id' - 'source_id'
  from public.documents d
  where d.share_token = p_token
  limit 1;
$$;

-- Client accepts a quotation
create or replace function public.accept_quote(p_token text, p_name text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  d public.documents;
begin
  select * into d from public.documents where share_token = p_token and doc_type = 'quote';
  if not found then raise exception 'Quotation not found'; end if;
  if d.status not in ('draft', 'sent') then
    raise exception 'This quotation can no longer be accepted (status: %)', d.status;
  end if;
  if coalesce(trim(p_name), '') = '' or length(p_name) > 120 then
    raise exception 'Please type your full name';
  end if;
  update public.documents
     set status = 'accepted',
         meta = meta || jsonb_build_object('accepted_by', trim(p_name), 'accepted_at', now()),
         updated_at = now()
   where id = d.id;
  return public.get_shared_document(p_token);
end;
$$;

grant execute on function public.get_shared_document(text) to anon, authenticated;
grant execute on function public.accept_quote(text, text) to anon, authenticated;
grant execute on function public.next_doc_number(text) to authenticated;

-- =====================================================================
-- 2. CLIENT REVIEW PORTAL
-- =====================================================================
create table if not exists public.review_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_name text default '',
  client_email text default '',
  client_phone text default '',
  description text default '',
  inquiry_id uuid references public.inquiries (id) on delete set null,
  status text not null default 'in_review'
    check (status in ('in_review', 'changes_requested', 'approved', 'closed')),
  access_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  pin text default '',
  watermark_text text default '',
  expires_at timestamptz,
  decision_note text default '',
  decided_by text default '',
  decided_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.review_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.review_projects (id) on delete cascade,
  kind text not null default 'image' check (kind in ('image', 'link')),
  title text default '',
  note text default '',
  preview_url text default '',
  link_url text default '',
  width int,
  height int,
  version int not null default 1,
  sort_order int not null default 0,
  created_at timestamptz default now()
);

create table if not exists public.review_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.review_projects (id) on delete cascade,
  item_id uuid references public.review_items (id) on delete cascade,
  author text not null default '',
  body text not null,
  x numeric,
  y numeric,
  from_client boolean not null default true,
  resolved boolean not null default false,
  created_at timestamptz default now()
);

create index if not exists review_items_project_idx on public.review_items (project_id, sort_order);
create index if not exists review_comments_project_idx on public.review_comments (project_id, created_at);

alter table public.review_projects enable row level security;
alter table public.review_items enable row level security;
alter table public.review_comments enable row level security;

drop policy if exists "review_projects admin all" on public.review_projects;
create policy "review_projects admin all" on public.review_projects for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "review_items admin all" on public.review_items;
create policy "review_items admin all" on public.review_items for all
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "review_comments admin all" on public.review_comments;
create policy "review_comments admin all" on public.review_comments for all
  using (public.is_admin()) with check (public.is_admin());

-- Helper: find an open review project by link + PIN (or raise a friendly error)
create or replace function public.review_project_for(p_token text, p_pin text)
returns public.review_projects
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  p public.review_projects;
begin
  select * into p from public.review_projects where access_token = p_token;
  if not found then raise exception 'REVIEW_NOT_FOUND'; end if;
  if p.status = 'closed' then raise exception 'REVIEW_CLOSED'; end if;
  if p.expires_at is not null and p.expires_at < now() then raise exception 'REVIEW_EXPIRED'; end if;
  if coalesce(p.pin, '') <> '' and coalesce(p_pin, '') <> p.pin then raise exception 'REVIEW_PIN'; end if;
  return p;
end;
$$;

-- Client opens the portal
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
    ), '[]'::jsonb)
  );
end;
$$;

-- Client adds a comment (optionally pinned to a spot on an image: x, y between 0 and 1)
create or replace function public.review_add_comment(
  p_token text, p_pin text, p_item uuid, p_author text, p_body text, p_x numeric default null, p_y numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.review_projects;
begin
  p := public.review_project_for(p_token, p_pin);
  if p.status = 'approved' then raise exception 'This work has already been approved.'; end if;
  if coalesce(trim(p_body), '') = '' then raise exception 'Please write a comment.'; end if;
  if length(p_body) > 2000 then raise exception 'Comment is too long (max 2000 characters).'; end if;
  if coalesce(trim(p_author), '') = '' or length(p_author) > 80 then raise exception 'Please type your name.'; end if;
  if p_item is not null and not exists (select 1 from public.review_items where id = p_item and project_id = p.id) then
    raise exception 'Item not found';
  end if;
  if (select count(*) from public.review_comments where project_id = p.id) >= 1000 then
    raise exception 'Comment limit reached for this project.';
  end if;
  insert into public.review_comments (project_id, item_id, author, body, x, y, from_client)
  values (
    p.id, p_item, trim(p_author), trim(p_body),
    case when p_x between 0 and 1 then p_x end,
    case when p_y between 0 and 1 then p_y end,
    true
  );
  update public.review_projects set updated_at = now() where id = p.id;
  return public.review_open(p_token, p_pin);
end;
$$;

-- Client approves or requests changes
create or replace function public.review_decide(p_token text, p_pin text, p_decision text, p_name text, p_note text default '')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  p public.review_projects;
begin
  p := public.review_project_for(p_token, p_pin);
  if p_decision not in ('approved', 'changes_requested') then raise exception 'Invalid decision'; end if;
  if coalesce(trim(p_name), '') = '' or length(p_name) > 80 then raise exception 'Please type your name.'; end if;
  if length(coalesce(p_note, '')) > 2000 then raise exception 'Note is too long.'; end if;
  update public.review_projects
     set status = p_decision,
         decided_by = trim(p_name),
         decision_note = coalesce(trim(p_note), ''),
         decided_at = now(),
         updated_at = now()
   where id = p.id;
  return public.review_open(p_token, p_pin);
end;
$$;

revoke execute on function public.review_project_for(text, text) from public, anon, authenticated;
grant execute on function public.review_open(text, text) to anon, authenticated;
grant execute on function public.review_add_comment(text, text, uuid, text, text, numeric, numeric) to anon, authenticated;
grant execute on function public.review_decide(text, text, text, text, text) to anon, authenticated;

-- ---------- Storage for watermarked previews ----------
-- Public bucket: files open only if you know the exact (random) address.
-- No "select" policy for visitors, so nobody can list or browse the folder.
insert into storage.buckets (id, name, public)
values ('reviews', 'reviews', true)
on conflict (id) do nothing;

drop policy if exists "reviews admin select" on storage.objects;
create policy "reviews admin select" on storage.objects
  for select using (bucket_id = 'reviews' and public.is_admin());
drop policy if exists "reviews admin insert" on storage.objects;
create policy "reviews admin insert" on storage.objects
  for insert with check (bucket_id = 'reviews' and public.is_admin());
drop policy if exists "reviews admin update" on storage.objects;
create policy "reviews admin update" on storage.objects
  for update using (bucket_id = 'reviews' and public.is_admin());
drop policy if exists "reviews admin delete" on storage.objects;
create policy "reviews admin delete" on storage.objects
  for delete using (bucket_id = 'reviews' and public.is_admin());
