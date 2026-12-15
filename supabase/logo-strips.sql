-- =====================================================================
-- estemsol — Scrolling logo strips
--   app_logos:    your apps & platforms (logo + link), shown under the hero
--   client_logos: your clients' logos (no link), shown on every page
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

create table if not exists public.app_logos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text not null default '',
  link_url text not null default '',
  tagline text default '',
  published boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz default now()
);

create table if not exists public.client_logos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text not null default '',
  published boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz default now()
);

alter table public.app_logos enable row level security;
alter table public.client_logos enable row level security;

do $$
declare t text;
begin
  foreach t in array array['app_logos', 'client_logos'] loop
    execute format('drop policy if exists "%1$s public read" on public.%1$I', t);
    execute format('create policy "%1$s public read" on public.%1$I for select using (published = true or public.is_admin())', t);
    execute format('drop policy if exists "%1$s admin write" on public.%1$I', t);
    execute format('create policy "%1$s admin write" on public.%1$I for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
