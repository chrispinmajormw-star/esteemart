-- =====================================================================
-- estemsol — Link Updates & Facebook posts to Portfolio projects
-- A post written in the dashboard can also create/update a portfolio
-- project, so you only enter the work once.
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

alter table public.posts
  add column if not exists project_id uuid references public.projects (id) on delete set null;

-- Portfolio projects need these columns (added earlier; repeated here to be safe)
alter table public.projects
  add column if not exists link_url text not null default '',
  add column if not exists details jsonb not null default '{}'::jsonb;
