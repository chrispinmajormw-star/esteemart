-- =====================================================================
-- Packages: choose which service tab each package belongs to
-- (Websites, Mobile Apps, GIS & Maps, Management Systems, Dashboards,
--  Graphics Designing, IT, AI & Mentorship, or All Services).
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.
-- (If you haven't run packages-key-and-more.sql yet, run that one first.)
-- =====================================================================
alter table public.pricing_tiers add column if not exists is_key boolean default false;
alter table public.pricing_tiers add column if not exists service text default 'All Services';
update public.pricing_tiers set service = 'All Services' where service is null or service = '';

-- Social media packages belong to Graphics Designing
update public.pricing_tiers
   set service = 'Graphics Designing'
 where not is_key and name ilike '%social media%' and service = 'All Services';

select name, is_key, service, published from public.pricing_tiers order by is_key desc, sort_order;
