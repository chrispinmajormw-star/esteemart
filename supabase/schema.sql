-- =====================================================================
-- Esteemart Graphics — Supabase schema
-- Run this whole file once in Supabase → SQL Editor → New query → Run
-- =====================================================================

-- ---------- Admins (only these users can edit the website) ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz default now()
);

create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- Site settings (one row, id = 1) ----------
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz default now()
);
insert into public.site_settings (id, data) values (1, '{}'::jsonb)
on conflict (id) do nothing;

-- ---------- Portfolio projects ----------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client text default '',
  category text not null default 'Logo Creation',
  year text default '',
  tagline text default '',
  description text default '',
  deliverables text[] default '{}',
  palette text[] default '{}',
  metric_label text default '',
  metric_value text default '',
  image_url text default '',
  gallery text[] default '{}',
  link_url text default '',
  featured boolean default false,
  published boolean default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

alter table public.projects add column if not exists link_url text default '';

-- ---------- Updates / posts (can also go to Facebook) ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text default '',
  body text not null default '',
  image_url text default '',
  link_url text default '',
  published boolean default true,
  facebook_post_id text,
  facebook_posted_at timestamptz,
  sort_order int default 0,
  created_at timestamptz default now()
);

-- ---------- Pricing packages ----------
create table if not exists public.pricing_tiers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subtitle text default '',
  project_price text default '',
  retainer_price text default '',
  popular boolean default false,
  cta_label text default 'Get Started',
  features text[] default '{}',
  published boolean default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

-- ---------- FAQs ----------
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null default '',
  published boolean default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

-- ---------- Client inquiries from the "Start a Project" form ----------
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text default '',
  package text default '',
  brief text default '',
  status text default 'new',
  created_at timestamptz default now()
);

-- ---------- Row Level Security ----------
alter table public.admins        enable row level security;
alter table public.site_settings enable row level security;
alter table public.projects      enable row level security;
alter table public.posts         enable row level security;
alter table public.pricing_tiers enable row level security;
alter table public.faqs          enable row level security;
alter table public.inquiries     enable row level security;

-- admins: an admin can see the admin list (used by the dashboard login check)
drop policy if exists "admins read self" on public.admins;
create policy "admins read self" on public.admins
  for select using (user_id = auth.uid());

-- site_settings: everyone reads, admins write
drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read" on public.site_settings for select using (true);
drop policy if exists "settings admin write" on public.site_settings;
create policy "settings admin write" on public.site_settings for all
  using (public.is_admin()) with check (public.is_admin());

-- content tables: public reads published rows, admins do everything
do $$
declare t text;
begin
  foreach t in array array['projects','posts','pricing_tiers','faqs'] loop
    execute format('drop policy if exists "%1$s public read" on public.%1$I', t);
    execute format('create policy "%1$s public read" on public.%1$I for select using (published = true or public.is_admin())', t);
    execute format('drop policy if exists "%1$s admin write" on public.%1$I', t);
    execute format('create policy "%1$s admin write" on public.%1$I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- inquiries: anyone can send one, only admins can read / update / delete
drop policy if exists "inquiries public insert" on public.inquiries;
create policy "inquiries public insert" on public.inquiries for insert with check (true);
drop policy if exists "inquiries admin read" on public.inquiries;
create policy "inquiries admin read" on public.inquiries for select using (public.is_admin());
drop policy if exists "inquiries admin update" on public.inquiries;
create policy "inquiries admin update" on public.inquiries for update using (public.is_admin());
drop policy if exists "inquiries admin delete" on public.inquiries;
create policy "inquiries admin delete" on public.inquiries for delete using (public.is_admin());

-- ---------- Image storage bucket ----------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists "media public read" on storage.objects;
create policy "media public read" on storage.objects
  for select using (bucket_id = 'media');
drop policy if exists "media admin insert" on storage.objects;
create policy "media admin insert" on storage.objects
  for insert with check (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin update" on storage.objects;
create policy "media admin update" on storage.objects
  for update using (bucket_id = 'media' and public.is_admin());
drop policy if exists "media admin delete" on storage.objects;
create policy "media admin delete" on storage.objects
  for delete using (bucket_id = 'media' and public.is_admin());

-- ---------- Starter content (your existing packages & FAQs) ----------
insert into public.pricing_tiers (name, subtitle, project_price, retainer_price, popular, cta_label, features, sort_order)
select * from (values
  ('Logo & Starter Kit', 'For emerging founders & fresh brand launches', 'MWK 150,000', 'MWK 120,000', false, 'Select Starter',
    array['3 custom logo concepts & revisions','Curated color & typography system','Business card & social profile kit','Vector source files (SVG, AI, PDF, PNG)'], 1),
  ('Website & Brand Pro', 'Complete logo identity + custom website design', 'MWK 450,000', 'MWK 360,000', true, 'Start Pro Package',
    array['Full logo suite & brand guidelines','Custom responsive website design (up to 5 pages)','Mobile-first UI, SEO setup & contact forms','Priority 7-day sprint & launch support'], 2),
  ('Full Studio Partner', 'End-to-end web, logo, packaging & ongoing design', 'MWK 850,000+', 'MWK 680,000', false, 'Book Discovery',
    array['Bespoke website design & full brand system','Product packaging, flyers & campaign visuals','Direct creative director access','Ongoing monthly design & website updates'], 3)
) v
where not exists (select 1 from public.pricing_tiers);

insert into public.faqs (question, answer, sort_order)
select * from (values
  ('What does a typical Esteemart Graphics logo or website project include?',
   'Logo creation includes creative discovery, custom vector concepts, color & typography pairings, real-world mockups, and master files (AI, SVG, PDF, PNG). Website design packages include responsive layouts, mobile optimization and launch support.', 1),
  ('How long does it take to complete a custom logo or website design?',
   'Logo & Starter Kit projects wrap up within 5–7 business days. Website & Brand Pro projects typically take 2–3 weeks from first call to launch.', 2),
  ('Do I receive full commercial rights and editable source files?',
   'Yes. Upon final approval, full commercial ownership transfers to you along with organized vector files, website assets and print-ready exports.', 3),
  ('Are prices quoted in Malawi Kwacha (MWK) and can I pay in milestones?',
   'Yes—all packages are billed in Malawi Kwacha (MWK). Most projects follow a 50% deposit and 50% on final approval and handover.', 4),
  ('How do we kick off a project together?',
   'Click "Start a Project" anywhere on the page, or message us on WhatsApp or Facebook. We reply within 24 hours.', 5)
) v
where not exists (select 1 from public.faqs);
