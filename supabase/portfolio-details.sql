-- =====================================================================
-- estemsol — Portfolio: extra details per kind of work + "Branding" category
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

-- 1. Extra fields for each kind of graphics work (size, platform, venue, …)
alter table public.projects
  add column if not exists details jsonb not null default '{}'::jsonb;

-- 2. Older projects saved as "Graphics & Branding" now belong to "Branding"
update public.projects
   set category = 'Branding'
 where category = 'Graphics & Branding';
