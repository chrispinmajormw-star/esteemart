-- =====================================================================
-- Packages page: key packages + "More packages".
-- 1. Adds the "Key package" switch.
-- 2. Removes the three old graphics packages from the first setup
--    (Logo & Starter Kit, Website & Brand Pro, Full Studio Partner).
-- 3. Saves the three packages the website shows today as key packages,
--    so you can edit them in the dashboard (only if none are marked yet).
-- Packages you added yourself are kept and appear under "More packages".
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================
alter table public.pricing_tiers add column if not exists is_key boolean default false;

delete from public.pricing_tiers
 where name in ('Logo & Starter Kit', 'Website & Brand Pro', 'Full Studio Partner');

insert into public.pricing_tiers (name, subtitle, project_price, retainer_price, popular, cta_label, features, sort_order, is_key)
select v.*, true from (values
  ('IT, AI Training & Mentorship', 'Hands-on staff upskilling, AI workflows & 1-on-1 technical mentorship', 'MWK 350,000+', 'MWK 280,000', false, 'Book Session', array['Practical IT & applied AI workshops for teams','1-on-1 technical mentorship & architecture reviews','Custom curriculum, templates & workflow guides','Post-training Q&A and implementation check-ins']::text[], 1),
  ('Websites, GIS & Dashboards', 'Custom web platforms, interactive GIS maps & live analytics dashboards', 'MWK 1,200,000+', 'MWK 960,000', true, 'Start Build', array['Responsive website, web portal, or interactive GIS map','Real-time executive & operational KPI dashboards','Spatial layers, database setup & clean deployment','Documentation & team handover walkthrough']::text[], 2),
  ('Management Systems & Mobile Apps', 'Custom organisation management systems, mobile apps & ongoing support', 'MWK 3,500,000+', 'MWK 2,800,000', false, 'Request Proposal', array['Bespoke organisation management system (HR, ops, records)','Android / cross-platform mobile app with offline sync','Role-based access, reporting & local API integrations','Staff onboarding, training & maintenance SLA']::text[], 3)
) as v(name, subtitle, project_price, retainer_price, popular, cta_label, features, sort_order)
where not exists (select 1 from public.pricing_tiers where is_key);

-- your own packages go after the key ones
update public.pricing_tiers set sort_order = sort_order + 10 where not is_key and sort_order <= 10;

select name, is_key, published, sort_order from public.pricing_tiers order by is_key desc, sort_order;
