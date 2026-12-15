-- =====================================================================
-- 1. Move the two flyer series to "Flyers & Posters"
-- 2. Rename "Graphics & Brand Design" → "Graphics Designing" in saved FAQs
-- Run once in Supabase → SQL Editor. Safe to run again.
-- =====================================================================

update public.projects
   set category = 'Flyers & Posters'
 where id in (
   'e471011b-d74c-470b-a466-ae0354404f52',  -- Eke Investment — Flyer Series
   '1abc1866-657b-4139-96c7-3f0dc9de1830'   -- Uthunthu Consultancy — Campaign Flyer Series
 );

update public.faqs
   set question = replace(question, 'Graphics & Brand Design', 'Graphics Designing'),
       answer   = replace(answer,   'Graphics & Brand Design', 'Graphics Designing')
 where question like '%Graphics & Brand Design%' or answer like '%Graphics & Brand Design%';

-- Check: both rows should now show "Flyers & Posters"
select id, title, category from public.projects
 where id in ('e471011b-d74c-470b-a466-ae0354404f52', '1abc1866-657b-4139-96c7-3f0dc9de1830');
