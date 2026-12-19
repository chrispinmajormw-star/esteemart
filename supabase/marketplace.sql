-- =====================================================================
-- Freelancer marketplace, stage 1
--   Freelancer profiles (approved by the owner), public directory,
--   client job posts + applications, hire requests, itemised quotes,
--   private message thread per request.
-- Stage 2 (projects, payment through estemsol, receipts) builds on the
-- accepted quotes stored here.
--
-- Run AFTER accounts-classroom.sql and admin-roles.sql.
-- Run once in Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- ---------- Account types: freelancer and client join student and instructor ----------
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('student', 'instructor', 'freelancer', 'client'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := case when meta->>'role' in ('instructor', 'freelancer', 'client') then meta->>'role' else 'student' end;
begin
  begin
    insert into public.profiles (id, email, full_name, phone, bio, role, instructor_status)
    values (
      new.id, coalesce(new.email, ''), left(coalesce(meta->>'full_name', ''), 120), left(coalesce(meta->>'phone', ''), 40),
      left(coalesce(meta->>'bio', ''), 2000), r, case when r = 'instructor' then 'pending' end
    )
    on conflict (id) do nothing;

    if r = 'instructor' then
      insert into public.course_instructors (course_id, instructor_id, status)
      select c.id, new.id, 'pending' from public.courses c
      where c.id in (select jsonb_array_elements_text(coalesce(meta->'courses', '[]'::jsonb)))
      on conflict do nothing;
    end if;
  exception when others then
    null; -- never block a sign-up
  end;
  return new;
end;
$$;

-- ---------- Freelancer profiles ----------
create table if not exists public.freelancers (
  id uuid primary key references public.profiles (id) on delete cascade,
  display_name text not null,
  headline text default '',
  category text default '',
  skills text[] default '{}',
  -- [{ "title": "...", "description": "...", "price": "From MWK 150,000" }]
  services jsonb default '[]'::jsonb,
  bio text default '',
  location text default '',
  phone text default '',
  email text default '',
  whatsapp text default '',
  website text default '',
  photo_url text default '',
  portfolio_url text default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  review_note text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists freelancers_status_idx on public.freelancers (status);

-- ---------- Client job posts ----------
create table if not exists public.job_posts (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  client_name text default '',
  title text not null check (length(title) between 3 and 140),
  category text default '',
  description text not null default '',
  budget text default '',
  deadline date,
  location text default 'Remote',
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz default now()
);
create index if not exists job_posts_status_idx on public.job_posts (status, created_at desc);

create table if not exists public.job_applications (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.job_posts (id) on delete cascade,
  freelancer_id uuid not null references public.freelancers (id) on delete cascade,
  message text not null default '',
  proposed_price text default '',
  status text not null default 'pending' check (status in ('pending', 'shortlisted', 'declined', 'quote_requested')),
  created_at timestamptz default now(),
  unique (job_id, freelancer_id)
);

-- ---------- Hire requests, quotes and messages ----------
create table if not exists public.hire_requests (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references auth.users (id) on delete cascade,
  client_name text default '',
  freelancer_id uuid not null references public.freelancers (id) on delete cascade,
  title text not null,
  details text not null default '',
  budget text default '',
  deadline date,
  job_id uuid references public.job_posts (id) on delete set null,
  application_id uuid references public.job_applications (id) on delete set null,
  status text not null default 'new' check (status in ('new', 'quoted', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists hire_requests_client_idx on public.hire_requests (client_id);
create index if not exists hire_requests_freelancer_idx on public.hire_requests (freelancer_id);

create table if not exists public.market_quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.hire_requests (id) on delete cascade,
  freelancer_id uuid not null references public.freelancers (id) on delete cascade,
  client_id uuid not null references auth.users (id) on delete cascade,
  -- [{ "description": "...", "amount": 150000 }]
  items jsonb not null default '[]'::jsonb,
  total numeric not null default 0 check (total >= 0),
  currency text default 'MWK',
  delivery_days int,
  notes text default '',
  valid_until date,
  status text not null default 'sent' check (status in ('sent', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz default now(),
  responded_at timestamptz
);
create index if not exists market_quotes_request_idx on public.market_quotes (request_id);

create table if not exists public.request_messages (
  id bigint generated always as identity primary key,
  request_id uuid not null references public.hire_requests (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_name text default '',
  sender_role text default 'client',
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz default now()
);
create index if not exists request_messages_idx on public.request_messages (request_id, created_at);

-- ---------- Helpers ----------
create or replace function public.is_approved_freelancer(p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.freelancers where id = p_user and status = 'approved');
$$;

create or replace function public.is_request_party(p_request uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.hire_requests r
    where r.id = p_request and (r.client_id = auth.uid() or r.freelancer_id = auth.uid())
  );
$$;

create or replace function public.my_display_name()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(p.full_name, ''), split_part(u.email, '@', 1), 'Client')
  from auth.users u left join public.profiles p on p.id = u.id where u.id = auth.uid();
$$;

-- ---------- Row rules ----------
alter table public.freelancers enable row level security;
alter table public.job_posts enable row level security;
alter table public.job_applications enable row level security;
alter table public.hire_requests enable row level security;
alter table public.market_quotes enable row level security;
alter table public.request_messages enable row level security;

-- freelancers: the public directory goes through freelancer_directory(); the table is for the owner of the profile and admins
drop policy if exists "freelancers own or admin read" on public.freelancers;
create policy "freelancers own or admin read" on public.freelancers for select using (id = auth.uid() or public.is_admin());
drop policy if exists "freelancers owner write" on public.freelancers;
create policy "freelancers owner write" on public.freelancers for all using (public.is_owner()) with check (public.is_owner());

-- job posts: anyone can read open posts; clients manage their own; admins can remove
drop policy if exists "jobs read" on public.job_posts;
create policy "jobs read" on public.job_posts for select using (status = 'open' or client_id = auth.uid() or public.is_admin());
drop policy if exists "jobs client insert" on public.job_posts;
create policy "jobs client insert" on public.job_posts for insert with check (auth.uid() is not null and client_id = auth.uid());
drop policy if exists "jobs client update" on public.job_posts;
create policy "jobs client update" on public.job_posts for update using (client_id = auth.uid() or public.is_admin()) with check (client_id = auth.uid() or public.is_admin());
drop policy if exists "jobs client delete" on public.job_posts;
create policy "jobs client delete" on public.job_posts for delete using (client_id = auth.uid() or public.is_admin());

drop policy if exists "applications read" on public.job_applications;
create policy "applications read" on public.job_applications for select using (
  freelancer_id = auth.uid() or public.is_admin()
  or exists (select 1 from public.job_posts j where j.id = job_id and j.client_id = auth.uid())
);
drop policy if exists "applications withdraw" on public.job_applications;
create policy "applications withdraw" on public.job_applications for delete using (freelancer_id = auth.uid() and status = 'pending');

drop policy if exists "requests read" on public.hire_requests;
create policy "requests read" on public.hire_requests for select using (client_id = auth.uid() or freelancer_id = auth.uid() or public.is_admin());

drop policy if exists "quotes read" on public.market_quotes;
create policy "quotes read" on public.market_quotes for select using (client_id = auth.uid() or freelancer_id = auth.uid() or public.is_admin());

drop policy if exists "request messages read" on public.request_messages;
create policy "request messages read" on public.request_messages for select using (public.is_request_party(request_id));

-- the client's name is taken from their account, not typed in
create or replace function public.set_job_client_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.client_id := auth.uid();
  new.client_name := coalesce(public.my_display_name(), 'Client');
  return new;
end;
$$;
drop trigger if exists job_posts_client_name on public.job_posts;
create trigger job_posts_client_name before insert on public.job_posts
  for each row execute function public.set_job_client_name();

-- ---------- Public directory ----------
-- Approved freelancers. Phone, email, WhatsApp and website only for signed-in users.
create or replace function public.freelancer_directory(p_id uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'display_name', f.display_name, 'headline', f.headline, 'category', f.category,
    'skills', f.skills, 'services', f.services, 'bio', f.bio, 'location', f.location,
    'photo_url', f.photo_url, 'portfolio_url', f.portfolio_url, 'created_at', f.created_at,
    'contacts_visible', auth.uid() is not null,
    'phone', case when auth.uid() is not null then f.phone else '' end,
    'email', case when auth.uid() is not null then f.email else '' end,
    'whatsapp', case when auth.uid() is not null then f.whatsapp else '' end,
    'website', case when auth.uid() is not null then f.website else '' end
  ) order by f.updated_at desc), '[]'::jsonb)
  from public.freelancers f
  where f.status = 'approved' and (p_id is null or f.id = p_id);
$$;

-- ---------- Freelancer: create or update my profile ----------
create or replace function public.save_freelancer_profile(
  p_display_name text, p_headline text, p_category text, p_skills text[], p_services jsonb, p_bio text,
  p_location text, p_phone text, p_email text, p_whatsapp text, p_website text, p_photo_url text, p_portfolio_url text
)
returns text language plpgsql security definer set search_path = public as $$
declare cur public.freelancers;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if length(trim(coalesce(p_display_name, ''))) < 2 then raise exception 'Please enter your name.'; end if;
  if length(trim(coalesce(p_bio, ''))) < 30 then raise exception 'Please write a short background (at least a sentence or two).'; end if;
  if coalesce(jsonb_typeof(p_services), '') <> 'array' or jsonb_array_length(p_services) = 0 then
    raise exception 'Please add at least one service you offer.';
  end if;
  if length(trim(coalesce(p_phone, ''))) < 6 and length(trim(coalesce(p_email, ''))) < 5 then
    raise exception 'Please add a phone number or an email address.';
  end if;
  perform public.ensure_profile();
  select * into cur from public.freelancers where id = auth.uid();

  insert into public.freelancers (id, display_name, headline, category, skills, services, bio, location, phone, email,
                                  whatsapp, website, photo_url, portfolio_url, status, updated_at)
  values (auth.uid(), left(trim(p_display_name), 120), left(trim(coalesce(p_headline, '')), 140), left(coalesce(p_category, ''), 60),
          coalesce(p_skills[1:20], '{}'), p_services, left(trim(p_bio), 3000), left(trim(coalesce(p_location, '')), 120),
          left(trim(coalesce(p_phone, '')), 40), left(trim(coalesce(p_email, '')), 160), left(trim(coalesce(p_whatsapp, '')), 40),
          left(trim(coalesce(p_website, '')), 300), left(coalesce(p_photo_url, ''), 600), left(coalesce(p_portfolio_url, ''), 600),
          'pending', now())
  on conflict (id) do update set
    display_name = excluded.display_name, headline = excluded.headline, category = excluded.category, skills = excluded.skills,
    services = excluded.services, bio = excluded.bio, location = excluded.location, phone = excluded.phone, email = excluded.email,
    whatsapp = excluded.whatsapp, website = excluded.website, photo_url = excluded.photo_url, portfolio_url = excluded.portfolio_url,
    -- a rejected profile goes back for review when it is edited; approved stays approved; suspended stays suspended
    status = case when public.freelancers.status = 'rejected' then 'pending' else public.freelancers.status end,
    updated_at = now();

  update public.profiles set role = 'freelancer' where id = auth.uid() and role in ('student', 'client');
  return coalesce(cur.status, 'pending');
end;
$$;

-- Owner: approve / reject / suspend a freelancer
create or replace function public.set_freelancer_status(p_freelancer uuid, p_status text, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can approve freelancers.'; end if;
  if p_status not in ('pending', 'approved', 'rejected', 'suspended') then raise exception 'Unknown status.'; end if;
  update public.freelancers set status = p_status, review_note = left(coalesce(p_note, ''), 1000) where id = p_freelancer;
end;
$$;

-- ---------- Job board ----------
create or replace function public.apply_to_job(p_job uuid, p_message text, p_price text)
returns void language plpgsql security definer set search_path = public as $$
declare j public.job_posts;
begin
  if not public.is_approved_freelancer() then
    raise exception 'Only approved freelancers can apply. Create your freelancer profile and wait for approval.';
  end if;
  select * into j from public.job_posts where id = p_job;
  if not found or j.status <> 'open' then raise exception 'This job is no longer open.'; end if;
  if j.client_id = auth.uid() then raise exception 'You cannot apply to your own job post.'; end if;
  if length(trim(coalesce(p_message, ''))) < 20 then raise exception 'Please tell the client why you are a good fit (a few sentences).'; end if;
  insert into public.job_applications (job_id, freelancer_id, message, proposed_price)
  values (p_job, auth.uid(), left(trim(p_message), 3000), left(trim(coalesce(p_price, '')), 60))
  on conflict (job_id, freelancer_id) do update set message = excluded.message, proposed_price = excluded.proposed_price
  where public.job_applications.status = 'pending';
end;
$$;

-- Client: shortlist / decline an applicant, or ask them for a quote (opens a hire request)
create or replace function public.set_application_status(p_application uuid, p_status text)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.job_applications; j public.job_posts; rid uuid;
begin
  select * into a from public.job_applications where id = p_application;
  if not found then raise exception 'Application not found.'; end if;
  select * into j from public.job_posts where id = a.job_id;
  if j.client_id <> auth.uid() then raise exception 'Only the client who posted the job can do this.'; end if;
  if p_status not in ('pending', 'shortlisted', 'declined', 'quote_requested') then raise exception 'Unknown status.'; end if;

  if p_status = 'quote_requested' then
    select id into rid from public.hire_requests where application_id = a.id and status not in ('declined', 'cancelled');
    if rid is null then
      insert into public.hire_requests (client_id, client_name, freelancer_id, title, details, budget, deadline, job_id, application_id)
      values (auth.uid(), coalesce(public.my_display_name(), 'Client'), a.freelancer_id, j.title, j.description, j.budget, j.deadline, j.id, a.id)
      returning id into rid;
    end if;
  end if;
  update public.job_applications set status = p_status where id = a.id;
  return rid;
end;
$$;

-- ---------- Hire requests ----------
create or replace function public.request_freelancer(p_freelancer uuid, p_title text, p_details text, p_budget text, p_deadline date)
returns uuid language plpgsql security definer set search_path = public as $$
declare rid uuid;
begin
  if auth.uid() is null then raise exception 'Please sign in to send a request.'; end if;
  if p_freelancer = auth.uid() then raise exception 'You cannot hire yourself.'; end if;
  if not public.is_approved_freelancer(p_freelancer) then raise exception 'This freelancer is not available right now.'; end if;
  if length(trim(coalesce(p_title, ''))) < 3 then raise exception 'Please give your request a short title.'; end if;
  if length(trim(coalesce(p_details, ''))) < 20 then raise exception 'Please describe what you need (a few sentences).'; end if;
  perform public.ensure_profile();
  insert into public.hire_requests (client_id, client_name, freelancer_id, title, details, budget, deadline)
  values (auth.uid(), coalesce(public.my_display_name(), 'Client'), p_freelancer, left(trim(p_title), 140),
          left(trim(p_details), 5000), left(trim(coalesce(p_budget, '')), 60), p_deadline)
  returning id into rid;
  return rid;
end;
$$;

-- Freelancer declines, client cancels
create or replace function public.close_request(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found then raise exception 'Request not found.'; end if;
  if r.status = 'accepted' then raise exception 'This request already has an accepted quote.'; end if;
  if r.freelancer_id = auth.uid() then
    update public.hire_requests set status = 'declined', updated_at = now() where id = r.id;
  elsif r.client_id = auth.uid() then
    update public.hire_requests set status = 'cancelled', updated_at = now() where id = r.id;
  else
    raise exception 'You are not part of this request.';
  end if;
  update public.market_quotes set status = 'withdrawn' where request_id = r.id and status = 'sent';
end;
$$;

-- ---------- Quotes ----------
create or replace function public.send_market_quote(p_request uuid, p_items jsonb, p_delivery_days int, p_notes text, p_valid_until date)
returns uuid language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; tot numeric := 0; it jsonb; qid uuid;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found then raise exception 'Request not found.'; end if;
  if r.freelancer_id <> auth.uid() then raise exception 'Only the freelancer can quote on this request.'; end if;
  if not public.is_approved_freelancer() then raise exception 'Your freelancer profile is not active.'; end if;
  if r.status not in ('new', 'quoted') then raise exception 'This request is closed.'; end if;
  if coalesce(jsonb_typeof(p_items), '') <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Add at least one item to the quote.'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    if length(trim(coalesce(it->>'description', ''))) = 0 then raise exception 'Every item needs a description.'; end if;
    if coalesce((it->>'amount')::numeric, -1) < 0 then raise exception 'Every item needs an amount.'; end if;
    tot := tot + (it->>'amount')::numeric;
  end loop;
  if tot <= 0 then raise exception 'The quote total must be more than zero.'; end if;

  -- a new quote replaces the previous one
  update public.market_quotes set status = 'withdrawn' where request_id = r.id and status = 'sent';
  insert into public.market_quotes (request_id, freelancer_id, client_id, items, total, delivery_days, notes, valid_until)
  values (r.id, r.freelancer_id, r.client_id, p_items, tot, p_delivery_days, left(coalesce(p_notes, ''), 3000), p_valid_until)
  returning id into qid;
  update public.hire_requests set status = 'quoted', updated_at = now() where id = r.id;
  return qid;
end;
$$;

create or replace function public.respond_market_quote(p_quote uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare q public.market_quotes;
begin
  select * into q from public.market_quotes where id = p_quote;
  if not found then raise exception 'Quote not found.'; end if;
  if q.client_id <> auth.uid() then raise exception 'Only the client can respond to this quote.'; end if;
  if q.status <> 'sent' then raise exception 'This quote is no longer open.'; end if;
  if q.valid_until is not null and q.valid_until < current_date then raise exception 'This quote has expired. Ask the freelancer for a new one.'; end if;
  update public.market_quotes set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now() where id = q.id;
  if p_accept then
    update public.hire_requests set status = 'accepted', updated_at = now() where id = q.request_id;
  end if;
end;
$$;

-- ---------- Messages on a request ----------
create or replace function public.send_request_message(p_request uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; role_ text;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found then raise exception 'Request not found.'; end if;
  if length(trim(coalesce(p_body, ''))) = 0 then raise exception 'Write a message first.'; end if;
  role_ := case when r.client_id = auth.uid() then 'client' when r.freelancer_id = auth.uid() then 'freelancer'
                when public.is_admin() then 'admin' end;
  if role_ is null then raise exception 'You are not part of this conversation.'; end if;
  insert into public.request_messages (request_id, sender_id, sender_name, sender_role, body)
  values (r.id, auth.uid(),
          case when role_ = 'freelancer' then (select display_name from public.freelancers where id = auth.uid())
               when role_ = 'admin' then 'estemsol' else coalesce(public.my_display_name(), 'Client') end,
          role_, left(trim(p_body), 4000));
  update public.hire_requests set updated_at = now() where id = r.id;
end;
$$;

-- ---------- File storage: profile photos and portfolio PDFs ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketplace', 'marketplace', true, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- everyone can view; each account can only add or change files in its own folder (<user id>/...)
drop policy if exists "marketplace public read" on storage.objects;
create policy "marketplace public read" on storage.objects for select using (bucket_id = 'marketplace');
drop policy if exists "marketplace own insert" on storage.objects;
create policy "marketplace own insert" on storage.objects for insert
  with check (bucket_id = 'marketplace' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "marketplace own update" on storage.objects;
create policy "marketplace own update" on storage.objects for update
  using (bucket_id = 'marketplace' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "marketplace own delete" on storage.objects;
create policy "marketplace own delete" on storage.objects for delete
  using (bucket_id = 'marketplace' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- Permissions ----------
do $$
declare f text;
begin
  foreach f in array array[
    'save_freelancer_profile(text, text, text, text[], jsonb, text, text, text, text, text, text, text, text)',
    'set_freelancer_status(uuid, text, text)', 'apply_to_job(uuid, text, text)', 'set_application_status(uuid, text)',
    'request_freelancer(uuid, text, text, text, date)', 'close_request(uuid)',
    'send_market_quote(uuid, jsonb, int, text, date)', 'respond_market_quote(uuid, boolean)',
    'send_request_message(uuid, text)', 'my_display_name()', 'is_request_party(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.freelancer_directory(uuid) to anon, authenticated;
grant execute on function public.is_approved_freelancer(uuid) to anon, authenticated;
revoke all on function public.set_job_client_name() from public, anon, authenticated;

grant select on public.job_posts to anon, authenticated;
grant insert, update, delete on public.job_posts to authenticated;
grant select, delete on public.job_applications to authenticated;
grant select on public.freelancers, public.hire_requests, public.market_quotes, public.request_messages to authenticated;
grant insert, update, delete on public.freelancers to authenticated;
revoke all on public.freelancers, public.job_applications, public.hire_requests, public.market_quotes, public.request_messages from anon;
