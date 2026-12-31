-- =====================================================================
-- New FAQs for EstemGIS, the four divisions and the light/dark look.
-- Safe to run more than once: a question is only added if it is not there yet.
-- Run in Supabase -> SQL Editor. Then reorder or edit them in the admin dashboard.
-- =====================================================================

do $$
declare base int;
begin
  select coalesce(max(sort_order), 0) into base from public.faqs;
  insert into public.faqs (question, answer, published, sort_order)
  select 'What are estemsol''s divisions?',
         'estemsol has four divisions that share one account: estemsol (consultancy and project work), estemsol edu (the training academy), estemart (the freelancer marketplace and Joboard) and EstemGIS (the geospatial division with the free Malawi map explorer and GIS services). Each division has its own part of our Terms of Service.',
         true, base + 1
  where not exists (select 1 from public.faqs where question = 'What are estemsol''s divisions?');
  insert into public.faqs (question, answer, published, sort_order)
  select 'What is EstemGIS and is it free?',
         'EstemGIS is our geospatial division. Its map explorer brings Malawi''s districts, Traditional Authorities, towns, land cover, surface water, satellite imagery and open datasets together in one map, with simple analysis tools. The explorer is free and works in your browser and on a phone. A free account lets you save maps and keep your own data. Maps, analysis and field data collection made for you are quoted like our other projects.',
         true, base + 2
  where not exists (select 1 from public.faqs where question = 'What is EstemGIS and is it free?');
  insert into public.faqs (question, answer, published, sort_order)
  select 'Where does EstemGIS data come from, and can I use it in my report?',
         'Every layer shows its source, date, licence and limitations: for example geoBoundaries, OpenStreetMap, MASDAP, HDX, ESA WorldCover, JRC Global Surface Water and NASA. You can use maps you make, keeping the source credits that exports include. Some layers allow non-commercial use only, so check a layer''s licence before using it in paid work.',
         true, base + 3
  where not exists (select 1 from public.faqs where question = 'Where does EstemGIS data come from, and can I use it in my report?');
  insert into public.faqs (question, answer, published, sort_order)
  select 'Does EstemGIS forecast floods?',
         'No. EstemGIS shows observed surface water since 1984, low-lying land you set the height for, and the facilities nearby, and it labels what was observed, what was modelled and what was worked out in your browser. It does not forecast floods and should not be the only basis for emergency decisions. In an emergency, follow official guidance from DoDMA and the authorities.',
         true, base + 4
  where not exists (select 1 from public.faqs where question = 'Does EstemGIS forecast floods?');
  insert into public.faqs (question, answer, published, sort_order)
  select 'What happens to what I type into the AI map maker?',
         'Only your typed request, with email addresses and phone numbers removed first, and the list of map layers are sent to our AI provider to choose the layers. We do not store or log your request. Please don''t type personal or confidential information into it. Each person has a daily number of AI maps.',
         true, base + 5
  where not exists (select 1 from public.faqs where question = 'What happens to what I type into the AI map maker?');
  insert into public.faqs (question, answer, published, sort_order)
  select 'Can I put my organisation''s facilities on the map?',
         'Yes. Sign in, open My data in the explorer and add your facilities, boreholes, project sites or areas with your own fields, or import a file. Your data is private unless you share it by link or make it public; public data appears in Community data, marked as not checked by EstemGIS.',
         true, base + 6
  where not exists (select 1 from public.faqs where question = 'Can I put my organisation''s facilities on the map?');
  insert into public.faqs (question, answer, published, sort_order)
  select 'Can I use estemsol in dark mode?',
         'Yes. Choose Light, Dark or System (follows your device) in your account menu, on Account settings, or with the small buttons in the footer. The choice applies to estemsol, estemsol edu, estemart and EstemGIS on that device.',
         true, base + 7
  where not exists (select 1 from public.faqs where question = 'Can I use estemsol in dark mode?');
  -- the first answer now names all four divisions
  update public.faqs set answer = 'Consultancy and project work across websites and web platforms, mobile apps, map creation and GIS systems, organisation management systems, dashboards and analytics, and graphics design. We also run estemsol edu, a training academy with online courses and corporate workshops; estemart, a freelancer marketplace where you can hire reviewed freelancers with protected payment; and EstemGIS, our geospatial division with a free Malawi map explorer and GIS services.'
  where question = 'What services does estemsol offer?' and answer like 'Consultancy and project work across websites%' and answer not like '%EstemGIS%';
end $$;
