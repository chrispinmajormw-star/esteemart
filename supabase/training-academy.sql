-- =====================================================================
-- Online Training Academy: courses, registrations, training links and
-- certificates.
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- Safe to run again: it won't duplicate courses or lose registrations.
-- =====================================================================

-- ---------- Courses (Training → Individual tab) ----------
create table if not exists public.courses (
  id text primary key default gen_random_uuid()::text,
  category text not null default '',
  title text not null,
  summary text default '',
  outcomes text[] default '{}',
  level text default 'Beginner',
  duration text default '4 weeks',
  format text default 'Live online',
  price text default 'MWK 200,000',
  featured boolean default false,
  published boolean default true,
  sort_order int default 0,
  created_at timestamptz default now()
);

alter table public.courses enable row level security;
drop policy if exists "courses public read" on public.courses;
create policy "courses public read" on public.courses
  for select using (published = true or public.is_admin());
drop policy if exists "courses admin write" on public.courses;
create policy "courses admin write" on public.courses
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Registrations ----------
create sequence if not exists public.certificate_seq;

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id text references public.courses (id) on delete set null,
  course_title text not null,
  course_price text default '',
  full_name text not null,
  email text not null,
  phone text default '',
  location text default '',
  occupation text default '',
  experience text default '',
  goals text default '',
  agreement text default '',
  -- registered → paid → completed (or cancelled)
  status text not null default 'registered'
    check (status in ('registered', 'paid', 'completed', 'cancelled')),
  paid_at timestamptz,
  training_link text default '',
  session_info text default '',
  certificate_no text unique,
  certificate_issued_at timestamptz,
  access_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz default now()
);
create index if not exists enrollments_course_idx on public.enrollments (course_id);
create index if not exists enrollments_status_idx on public.enrollments (status);

-- Only the admin reads or changes registrations directly.
-- Visitors register through public.enroll() and see their own record
-- through public.enrollment_open() using their private link.
alter table public.enrollments enable row level security;
drop policy if exists "enrollments admin all" on public.enrollments;
create policy "enrollments admin all" on public.enrollments
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Register for a course (website form) ----------
create or replace function public.enroll(
  p_course_id text,
  p_full_name text,
  p_email text,
  p_phone text,
  p_location text default '',
  p_occupation text default '',
  p_experience text default '',
  p_goals text default '',
  p_agreement text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.courses;
  e public.enrollments;
begin
  select * into c from public.courses where id = p_course_id and published = true;
  if not found then
    raise exception 'This course is not open for registration.';
  end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then
    raise exception 'Please enter your full name.';
  end if;
  if coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if length(trim(coalesce(p_phone, ''))) < 6 then
    raise exception 'Please enter your phone or WhatsApp number.';
  end if;

  insert into public.enrollments (
    course_id, course_title, course_price, full_name, email, phone,
    location, occupation, experience, goals, agreement
  ) values (
    c.id, c.title, c.price,
    left(trim(p_full_name), 120), left(lower(trim(p_email)), 160), left(trim(p_phone), 40),
    left(trim(coalesce(p_location, '')), 120), left(trim(coalesce(p_occupation, '')), 160),
    left(trim(coalesce(p_experience, '')), 80), left(trim(coalesce(p_goals, '')), 1500),
    left(coalesce(p_agreement, ''), 400)
  )
  returning * into e;

  return jsonb_build_object(
    'token', e.access_token,
    'course_title', e.course_title,
    'course_price', e.course_price,
    'full_name', e.full_name
  );
end;
$$;

-- ---------- Student page (my-training.html?t=...) ----------
-- The training link only shows once the admin has marked the student as paid.
create or replace function public.enrollment_open(p_token text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'full_name', e.full_name,
    'course_title', e.course_title,
    'course_price', e.course_price,
    'course_id', e.course_id,
    'duration', c.duration,
    'format', c.format,
    'status', e.status,
    'created_at', e.created_at,
    'paid', e.status in ('paid', 'completed'),
    'training_link', case when e.status in ('paid', 'completed') then e.training_link else '' end,
    'session_info', case when e.status in ('paid', 'completed') then e.session_info else '' end,
    'certificate_no', e.certificate_no,
    'certificate_issued_at', e.certificate_issued_at
  )
  from public.enrollments e
  left join public.courses c on c.id = e.course_id
  where e.access_token = p_token and length(p_token) >= 20;
$$;

-- ---------- Certificates ----------
-- Admin issues one; it gets a number like EST-2026-0007.
create or replace function public.issue_certificate(p_enrollment uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  e public.enrollments;
  num text;
begin
  if not public.is_admin() then
    raise exception 'Only the admin can issue certificates.';
  end if;
  select * into e from public.enrollments where id = p_enrollment for update;
  if not found then
    raise exception 'Registration not found.';
  end if;
  if e.status = 'cancelled' then
    raise exception 'This registration was cancelled.';
  end if;
  if e.certificate_no is not null then
    return e.certificate_no;
  end if;
  num := 'EST-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.certificate_seq')::text, 4, '0');
  update public.enrollments
     set certificate_no = num,
         certificate_issued_at = now(),
         status = 'completed',
         paid_at = coalesce(paid_at, now())
   where id = e.id;
  return num;
end;
$$;

-- Anyone can check a certificate by its number (certificate.html?no=...)
create or replace function public.certificate_verify(p_no text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'certificate_no', e.certificate_no,
    'full_name', e.full_name,
    'course_title', e.course_title,
    'duration', c.duration,
    'issued_at', e.certificate_issued_at
  )
  from public.enrollments e
  left join public.courses c on c.id = e.course_id
  where e.certificate_no = upper(trim(p_no)) and e.status = 'completed';
$$;

revoke all on function public.enroll(text, text, text, text, text, text, text, text, text) from public;
revoke all on function public.enrollment_open(text) from public;
revoke all on function public.issue_certificate(uuid) from public;
revoke all on function public.certificate_verify(text) from public;
grant execute on function public.enroll(text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.enrollment_open(text) to anon, authenticated;
grant execute on function public.certificate_verify(text) to anon, authenticated;
grant execute on function public.issue_certificate(uuid) to authenticated;
grant usage on sequence public.certificate_seq to authenticated;

-- Table access (row rules above still apply): visitors can read courses only.
grant select on public.courses to anon, authenticated;
grant insert, update, delete on public.courses to authenticated;
grant select, insert, update, delete on public.enrollments to authenticated;
revoke all on public.enrollments from anon;

-- ---------- Starting catalogue: 42 courses ----------
-- Only adds courses that are not there yet, so your own edits are kept.
insert into public.courses (id, category, title, summary, level, duration, format, price, featured, sort_order)
values
  ('arcgis-pro-for-beginners-to-advanced', 'GIS & Geospatial Technology', 'ArcGIS Pro for Beginners to Advanced', 'Learn how to use ArcGIS Pro to create professional maps, manage spatial data, perform geoprocessing, conduct spatial analysis and produce high-quality cartographic outputs.', 'Beginner to Advanced', '6 weeks', 'Live online', 'MWK 250,000', true, 1),
  ('arcgis-desktop-arcmap-10-8', 'GIS & Geospatial Technology', 'ArcGIS Desktop (ArcMap 10.8)', 'Practical training in ArcMap, covering data management, digitisation, georeferencing, spatial analysis, map production and geographic information systems.', 'Beginner to Intermediate', '4 weeks', 'Live online', 'MWK 220,000', true, 2),
  ('qgis-open-source-geographic-information-systems', 'GIS & Geospatial Technology', 'QGIS: Open-Source Geographic Information Systems', 'Learn how to use QGIS to create maps, manage spatial datasets, perform spatial analysis and develop professional GIS outputs using free and open-source tools.', 'Beginner to Intermediate', '4 weeks', 'Live online', 'MWK 220,000', true, 3),
  ('introduction-to-geographic-information-systems-gis', 'GIS & Geospatial Technology', 'Introduction to Geographic Information Systems (GIS)', 'Understand GIS concepts, spatial data types, coordinate systems, projections, data acquisition, spatial analysis and practical applications of GIS in different sectors.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 4),
  ('professional-cartographic-design-and-map-production', 'GIS & Geospatial Technology', 'Professional Cartographic Design and Map Production', 'Learn the principles of map design, symbology, labelling, colour selection, map layouts and professional map presentation using GIS and graphic design software.', 'Intermediate', '4 weeks', 'Live online', 'MWK 220,000', true, 5),
  ('gps-data-collection-and-spatial-data-management', 'GIS & Geospatial Technology', 'GPS Data Collection and Spatial Data Management', 'Learn how to collect, organise, process and manage GPS coordinates and field-based spatial datasets for mapping, research and project implementation.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 6),
  ('spatial-analysis-and-geoprocessing', 'GIS & Geospatial Technology', 'Spatial Analysis and Geoprocessing', 'Develop practical skills in buffer analysis, overlay analysis, proximity analysis, terrain analysis, interpolation, spatial queries and other GIS operations.', 'Intermediate', '4 weeks', 'Live online', 'MWK 220,000', false, 7),
  ('web-mapping-and-interactive-gis-dashboards', 'GIS & Geospatial Technology', 'Web Mapping and Interactive GIS Dashboards', 'Learn how to transform geographic datasets into interactive digital maps and dashboards for monitoring, reporting, planning and decision-making.', 'Intermediate', '4 weeks', 'Live online', 'MWK 230,000', false, 8),
  ('google-earth-engine-gee-for-beginners', 'Remote Sensing & Earth Observation', 'Google Earth Engine (GEE) for Beginners', 'Learn how to access satellite imagery, filter image collections, define study areas, calculate vegetation indices and perform basic remote sensing analysis using Google Earth Engine.', 'Beginner', '4 weeks', 'Live online', 'MWK 200,000', true, 9),
  ('advanced-google-earth-engine-and-satellite-image-analysis', 'Remote Sensing & Earth Observation', 'Advanced Google Earth Engine and Satellite Image Analysis', 'Practical training in satellite image processing, supervised classification, Random Forest classification, image compositing, accuracy assessment and land-cover change detection.', 'Advanced', '6 weeks', 'Live online', 'MWK 250,000', false, 10),
  ('remote-sensing-fundamentals-and-applications', 'Remote Sensing & Earth Observation', 'Remote Sensing Fundamentals and Applications', 'Understand remote sensing principles, satellite sensors, spatial and spectral resolution, image interpretation and applications in environmental monitoring, agriculture and natural resource management.', 'Beginner', '4 weeks', 'Live online', 'MWK 200,000', true, 11),
  ('land-use-and-land-cover-classification', 'Remote Sensing & Earth Observation', 'Land Use and Land Cover Classification', 'Learn how to classify satellite imagery into different land-cover categories, produce land-use maps and assess changes in land cover across different periods.', 'Intermediate', '4 weeks', 'Live online', 'MWK 230,000', false, 12),
  ('satellite-image-processing-using-landsat-and-sentinel-2', 'Remote Sensing & Earth Observation', 'Satellite Image Processing Using Landsat and Sentinel-2', 'Learn how to acquire, process and analyse Landsat and Sentinel-2 imagery for environmental monitoring, vegetation assessment and land-use studies.', 'Intermediate', '4 weeks', 'Live online', 'MWK 230,000', false, 13),
  ('vegetation-monitoring-and-change-detection', 'Remote Sensing & Earth Observation', 'Vegetation Monitoring and Change Detection', 'Learn to use NDVI and other vegetation indices to monitor vegetation conditions, assess environmental degradation and analyse changes in vegetation cover.', 'Intermediate', '4 weeks', 'Live online', 'MWK 220,000', false, 14),
  ('microsoft-excel-for-data-analysis', 'Data Analysis & Research', 'Microsoft Excel for Data Analysis', 'Learn spreadsheet management, formulas, functions, data cleaning, sorting, filtering, PivotTables, charts and basic data analysis.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', true, 15),
  ('advanced-microsoft-excel-and-dashboard-development', 'Data Analysis & Research', 'Advanced Microsoft Excel and Dashboard Development', 'Develop practical skills in advanced Excel functions, data organisation, PivotTables, interactive charts, reporting and dashboard creation.', 'Advanced', '4 weeks', 'Live online', 'MWK 220,000', false, 16),
  ('introduction-to-statistical-data-analysis', 'Data Analysis & Research', 'Introduction to Statistical Data Analysis', 'Understand descriptive statistics, data interpretation, statistical concepts, hypothesis testing and the application of statistics in research.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 17),
  ('data-analysis-using-spss', 'Data Analysis & Research', 'Data Analysis Using SPSS', 'Learn how to import and organise datasets, conduct descriptive statistics, perform common statistical tests and interpret statistical outputs for research.', 'Intermediate', '4 weeks', 'Live online', 'MWK 220,000', false, 18),
  ('data-analysis-using-stata', 'Data Analysis & Research', 'Data Analysis Using Stata', 'Learn the fundamentals of data management, descriptive statistics, statistical analysis and interpretation of research datasets using Stata.', 'Intermediate', '4 weeks', 'Live online', 'MWK 220,000', false, 19),
  ('research-data-management-and-analysis', 'Data Analysis & Research', 'Research Data Management and Analysis', 'Learn how to organise research data, clean datasets, prepare variables, analyse findings and present results using appropriate analytical techniques.', 'Intermediate', '4 weeks', 'Live online', 'MWK 200,000', false, 20),
  ('data-visualisation-and-reporting', 'Data Analysis & Research', 'Data Visualisation and Reporting', 'Learn how to transform raw datasets into meaningful charts, graphs, tables, maps and visual reports that communicate information effectively.', 'Intermediate', '3 weeks', 'Live online', 'MWK 200,000', false, 21),
  ('introduction-to-disaster-risk-management', 'Disaster Risk & Environment', 'Introduction to Disaster Risk Management', 'Understand disaster risk concepts, hazards, exposure, vulnerability, capacity, disaster preparedness, response, recovery and disaster risk reduction.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 22),
  ('gis-applications-in-disaster-risk-management', 'Disaster Risk & Environment', 'GIS Applications in Disaster Risk Management', 'Learn how GIS supports hazard mapping, vulnerability assessment, exposure analysis, disaster preparedness, emergency planning and risk-informed decision-making.', 'Intermediate', '4 weeks', 'Live online', 'MWK 230,000', true, 23),
  ('flood-hazard-and-risk-mapping-using-gis', 'Disaster Risk & Environment', 'Flood Hazard and Risk Mapping Using GIS', 'Learn the fundamentals of flood mapping, spatial analysis, flood exposure assessment and the production of flood hazard and risk maps.', 'Advanced', '5 weeks', 'Live online', 'MWK 250,000', false, 24),
  ('environmental-monitoring-using-gis-and-remote-sensing', 'Disaster Risk & Environment', 'Environmental Monitoring Using GIS and Remote Sensing', 'Learn how to apply GIS and satellite imagery to monitor land degradation, deforestation, vegetation changes and other environmental processes.', 'Intermediate', '4 weeks', 'Live online', 'MWK 230,000', false, 25),
  ('land-use-planning-and-environmental-assessment-using-gis', 'Disaster Risk & Environment', 'Land Use Planning and Environmental Assessment Using GIS', 'Develop skills in spatial data analysis, land suitability assessment, land-use mapping and the application of GIS in sustainable land-use planning.', 'Intermediate', '4 weeks', 'Live online', 'MWK 230,000', false, 26),
  ('adobe-illustrator-for-graphic-design', 'Graphic Design & Visual Communication', 'Adobe Illustrator for Graphic Design', 'Learn vector graphics, logo design, illustrations, typography, branding materials, icons and professional graphic design techniques.', 'Beginner to Intermediate', '4 weeks', 'Live online', 'MWK 200,000', true, 27),
  ('adobe-photoshop-for-beginners-to-advanced', 'Graphic Design & Visual Communication', 'Adobe Photoshop for Beginners to Advanced', 'Learn photo editing, image manipulation, background removal, colour correction, digital compositions and professional image preparation.', 'Beginner to Advanced', '5 weeks', 'Live online', 'MWK 220,000', true, 28),
  ('adobe-indesign-for-professional-publication-design', 'Graphic Design & Visual Communication', 'Adobe InDesign for Professional Publication Design', 'Learn to design professional reports, brochures, magazines, books, proposals and other publication materials.', 'Intermediate', '4 weeks', 'Live online', 'MWK 200,000', false, 29),
  ('canva-for-digital-design-and-content-creation', 'Graphic Design & Visual Communication', 'Canva for Digital Design and Content Creation', 'Learn how to create professional social media graphics, presentations, posters, flyers, marketing materials and branded digital content using Canva.', 'Beginner', '2 weeks', 'Live online', 'MWK 180,000', false, 30),
  ('logo-design-and-brand-identity-development', 'Graphic Design & Visual Communication', 'Logo Design and Brand Identity Development', 'Learn the principles of logo design, brand positioning, colour selection, typography and the development of consistent visual identities.', 'Intermediate', '4 weeks', 'Live online', 'MWK 220,000', false, 31),
  ('professional-report-and-document-design', 'Graphic Design & Visual Communication', 'Professional Report and Document Design', 'Learn how to design visually appealing reports, proposals, presentations, organisational profiles and professional documents.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 32),
  ('data-visualisation-and-infographic-design', 'Graphic Design & Visual Communication', 'Data Visualisation and Infographic Design', 'Learn how to communicate complex information through charts, infographics, diagrams, maps and other visual storytelling techniques.', 'Intermediate', '3 weeks', 'Live online', 'MWK 200,000', false, 33),
  ('social-media-graphics-and-visual-communication', 'Graphic Design & Visual Communication', 'Social Media Graphics and Visual Communication', 'Develop practical skills in creating engaging social media content, campaign graphics, digital posters and communication materials for organisations and businesses.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 34),
  ('introduction-to-web-mapping', 'Web, Dashboards & Digital Technology', 'Introduction to Web Mapping', 'Learn the fundamentals of web-based mapping, interactive geographic visualisation, online maps and the presentation of spatial information.', 'Beginner', '3 weeks', 'Live online', 'MWK 200,000', false, 35),
  ('gis-dashboard-design-and-development', 'Web, Dashboards & Digital Technology', 'GIS Dashboard Design and Development', 'Learn how to transform GIS and programme data into interactive dashboards for monitoring project performance, tracking indicators and supporting management decisions.', 'Intermediate', '5 weeks', 'Live online', 'MWK 250,000', true, 36),
  ('introduction-to-website-design-and-development', 'Web, Dashboards & Digital Technology', 'Introduction to Website Design and Development', 'Learn the fundamentals of website creation, page structure, responsive design, HTML, CSS and introductory JavaScript.', 'Beginner', '5 weeks', 'Live online', 'MWK 220,000', false, 37),
  ('introduction-to-ui-ux-design-using-figma', 'Web, Dashboards & Digital Technology', 'Introduction to UI/UX Design Using Figma', 'Learn user interface design, wireframing, prototyping, visual hierarchy and the fundamentals of designing user-friendly digital products.', 'Beginner', '4 weeks', 'Live online', 'MWK 200,000', false, 38),
  ('digital-solutions-for-ngos-and-development-organisations', 'Web, Dashboards & Digital Technology', 'Digital Solutions for NGOs and Development Organisations', 'Learn how digital tools, GIS, dashboards and data visualisation can improve programme monitoring, reporting, planning and organisational decision-making.', 'Intermediate', '3 weeks', 'Live online', 'MWK 200,000', false, 39),
  ('digital-skills-for-university-students-and-graduates', 'Professional Development', 'Digital Skills for University Students and Graduates', 'Practical training to help students develop digital skills, improve their productivity and prepare for professional opportunities.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 40),
  ('career-development-and-professional-branding', 'Professional Development', 'Career Development and Professional Branding', 'Learn how to develop a professional CV, build an online portfolio, communicate your skills and position yourself for employment and professional opportunities.', 'Beginner', '2 weeks', 'Live online', 'MWK 180,000', false, 41),
  ('introduction-to-photography-and-visual-storytelling', 'Professional Development', 'Introduction to Photography and Visual Storytelling', 'Learn photography fundamentals, composition, lighting, framing, storytelling and practical techniques for producing compelling visual content.', 'Beginner', '3 weeks', 'Live online', 'MWK 180,000', false, 42)
on conflict (id) do nothing;
