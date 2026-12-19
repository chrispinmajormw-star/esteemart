-- =====================================================================
-- estemsol: FAQ update (December 2026)
-- Run once in Supabase → SQL Editor. Safe to run again.
--
-- 1. Replaces the five original "Esteemart Graphics" questions with the
--    estemsol versions, but ONLY if their wording was never edited.
-- 2. Adds questions about the training academy, the freelancer
--    marketplace, ratings and WhatsApp updates, if they aren't there yet.
-- Edit or hide any of them afterwards in Dashboard → FAQ.
-- =====================================================================

-- 1. old defaults → estemsol versions (only when unchanged)
update public.faqs set
  question = 'What services does estemsol offer?',
  answer = 'Consultancy and project work across websites and web platforms, mobile apps, map creation and GIS systems, organisation management systems, dashboards and analytics, and graphics design. We also run a training academy with online courses and corporate workshops, and a freelancer marketplace where you can hire reviewed freelancers with protected payment.'
where question = 'What does a typical Esteemart Graphics logo or website project include?';

update public.faqs set
  question = 'How long does a typical project or training take?',
  answer = 'Graphics design work and focused workshops usually take 5–7 days. Websites, GIS mapping portals and dashboards typically take 2–4 weeks. Full management systems and mobile apps are planned in clear milestone phases. Online courses run for 3–6 weeks, depending on the course.'
where question = 'How long does it take to complete a custom logo or website design?';

update public.faqs set
  question = 'Do we receive full ownership, source files and documentation?',
  answer = 'Yes. After full payment and your approval, you own the final deliverables made for you: your website or system code, GIS map layers or editable design files, with clear documentation. Final files are released through your review room.'
where question = 'Do I receive full commercial rights and editable source files?';

update public.faqs set
  question = 'Are fees quoted in Malawi Kwacha (MWK) and payable in milestones?',
  answer = 'Yes. Our projects are quoted in Malawi Kwacha (MWK). Most follow a 50% deposit to start and 50% on delivery and handover. Courses are paid in full before they start. You receive a numbered invoice and receipt for every payment.'
where question = 'Are prices quoted in Malawi Kwacha (MWK) and can I pay in milestones?';

update public.faqs set
  question = 'How do we book a consultation or a course?',
  answer = 'For a project, click "Start a Project" anywhere on the site and share a short brief. We reply within 24 hours with a scope and fee proposal. For a course, open Training, choose a course and click Register.'
where question = 'How do we kick off a project together?';

-- 2. new questions (added once, after the existing ones)
with base as (select coalesce(max(sort_order), 0) b from public.faqs),
new_faqs (question, answer, n) as (values
  ('How does the freelancer marketplace work?',
   'Browse reviewed freelancers under Marketplace → Find freelancers, or post a job and let freelancers apply. Send a request with what you need, and the freelancer replies with a quote. When you accept it, you pay estemsol, the freelancer does the work and shares previews in your review room, and you approve the final work.', 1),
  ('Is my money safe when I hire a freelancer?',
   'Yes, as long as you pay through estemsol. We hold your payment and only release it to the freelancer after you approve the final work. If something goes wrong, choose "Report a problem" in My marketplace and the payment stays on hold while we sort it out. Payments made directly to a freelancer are not protected.', 2),
  ('How do I become a freelancer on estemsol?',
   'Create a freelancer account, then fill in your profile: your services and prices, a short background, your contacts and a PDF portfolio. We review every profile before it goes public. Once approved, clients can find you, send you requests and hire you, and you are paid through estemsol when the client approves your work.', 3),
  ('Does estemsol charge a fee on the marketplace?',
   'Not at the moment. Clients pay the freelancer''s quoted price, and the freelancer receives the full amount. If we ever introduce a fee, we will announce it at least 30 days in advance, and it will never apply to a quote already accepted.', 4),
  ('How do online courses and certificates work?',
   'Register for a course on the Training page. Once your payment is confirmed, your class links, assignments and class chat appear in your student account under My courses. When your instructor confirms you have completed the course, estemsol issues a certificate that can be verified online.', 5),
  ('Can I cancel a course or get a refund?',
   'Yes. Cancel at least 48 hours before the first class for a full refund. Before half of the course has taken place, you can get 50% back or move to a later intake. Our Cancellation & Refund Policy has the details.', 6),
  ('Who can rate courses and freelancers?',
   'Only people who actually took part: students whose course is paid, and clients who paid through estemsol and approved a freelancer''s work. Reviews show your first name and last initial. The best-rated courses and freelancers are listed first.', 7),
  ('Can I get updates on WhatsApp?',
   'Yes. In My marketplace, switch on WhatsApp updates and enter your number. We will message you about your own projects, such as a new quote, a confirmed payment or approved work. No advertising, and you can switch it off at any time.', 8)
)
insert into public.faqs (question, answer, sort_order, published)
select n.question, n.answer, (select b from base) + n.n, true
  from new_faqs n
 where not exists (select 1 from public.faqs f where f.question = n.question);
