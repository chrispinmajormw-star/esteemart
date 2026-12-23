-- =====================================================================
-- estemsol edu LMS, phase 3: certificates from the completion rules,
-- payments, refunds, coupons, bundles, cohorts, group enrolment,
-- enrolment approval, academy analytics and the audit log.
--
-- Run AFTER lms.sql and lms-phase2.sql (run lms.sql again first).
-- Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- ---------- Academy settings (one row) ----------
create table if not exists public.lms_settings (
  id int primary key default 1 check (id = 1),
  academy_name text default 'Estemsol Academy',
  signatory_name text default 'Chrispin Mejah',
  signatory_title text default 'Managing Director, estemsol',
  payment_instructions text default 'Pay by Airtel Money, TNM Mpamba or bank transfer, then report your payment below with the transaction reference. We confirm it within one working day.',
  refund_window_days int default 14,
  updated_at timestamptz default now()
);
insert into public.lms_settings (id) values (1) on conflict do nothing;
alter table public.lms_settings enable row level security;
drop policy if exists "lms_settings read" on public.lms_settings;
create policy "lms_settings read" on public.lms_settings for select using (true);
drop policy if exists "lms_settings admin" on public.lms_settings;
create policy "lms_settings admin" on public.lms_settings for update using (public.is_admin()) with check (public.is_admin());
grant select on public.lms_settings to anon, authenticated;
grant update on public.lms_settings to authenticated;

-- ---------- Course rules ----------
alter table public.lms_courses add column if not exists cert_rules jsonb not null default
  '{"auto_issue": true, "overall_pass": 70, "quiz_avg_min": 70, "assignment_min": 60, "project_min": 60,
    "weights": {"quizzes": 15, "assignments": 35, "project": 40, "exam": 10}, "instructor_signoff": false}'::jsonb;
alter table public.lms_courses add column if not exists enrol_approval boolean default false;

-- ---------- Cohorts, bundles, coupons ----------
create table if not exists public.lms_cohorts (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  name text not null,
  starts_on date,
  ends_on date,
  capacity int check (capacity is null or capacity > 0),
  instructor_id uuid references public.profiles (id) on delete set null,
  enrol_open boolean default true,
  created_at timestamptz default now()
);
create table if not exists public.lms_bundles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  course_ids text[] not null default '{}',
  price numeric not null check (price >= 0),
  active boolean default true,
  created_at timestamptz default now()
);
create table if not exists public.lms_coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,30}$'),
  kind text not null default 'percent' check (kind in ('percent', 'amount')),
  value numeric not null check (value > 0),
  course_ids text[],            -- empty = every course
  bundles boolean default true, -- can be used on bundles
  max_uses int check (max_uses is null or max_uses > 0),
  used int not null default 0,
  valid_from timestamptz,
  valid_until timestamptz,
  active boolean default true,
  note text default '',
  created_at timestamptz default now()
);
alter table public.lms_cohorts enable row level security;
alter table public.lms_bundles enable row level security;
alter table public.lms_coupons enable row level security;
drop policy if exists "lms_cohorts read" on public.lms_cohorts;
create policy "lms_cohorts read" on public.lms_cohorts for select using (true);
drop policy if exists "lms_cohorts write" on public.lms_cohorts;
create policy "lms_cohorts write" on public.lms_cohorts for all using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));
drop policy if exists "lms_bundles read" on public.lms_bundles;
create policy "lms_bundles read" on public.lms_bundles for select using (active or public.is_admin());
drop policy if exists "lms_bundles admin" on public.lms_bundles;
create policy "lms_bundles admin" on public.lms_bundles for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "lms_coupons admin" on public.lms_coupons;
create policy "lms_coupons admin" on public.lms_coupons for all using (public.is_admin()) with check (public.is_admin());
grant select on public.lms_cohorts, public.lms_bundles to anon, authenticated;
grant select, insert, update, delete on public.lms_cohorts, public.lms_bundles, public.lms_coupons to authenticated;

-- ---------- Registrations: payment, refund, cohort, approval, certificate details ----------
alter table public.enrollments add column if not exists approval text default 'not_needed'
  check (approval in ('not_needed', 'pending', 'approved', 'rejected'));
alter table public.enrollments add column if not exists cohort_id uuid references public.lms_cohorts (id) on delete set null;
alter table public.enrollments add column if not exists bundle_id uuid references public.lms_bundles (id) on delete set null;
alter table public.enrollments add column if not exists bundle_order uuid;
alter table public.enrollments add column if not exists group_name text default '';
alter table public.enrollments add column if not exists list_price numeric;
alter table public.enrollments add column if not exists discount numeric default 0;
alter table public.enrollments add column if not exists amount_due numeric;
alter table public.enrollments add column if not exists coupon_code text;
alter table public.enrollments add column if not exists payment_status text default 'unpaid'
  check (payment_status in ('unpaid', 'reported', 'verified', 'free', 'waived'));
alter table public.enrollments add column if not exists payment_method text default '';
alter table public.enrollments add column if not exists payment_ref text default '';
alter table public.enrollments add column if not exists payment_amount numeric;
alter table public.enrollments add column if not exists payment_reported_at timestamptz;
alter table public.enrollments add column if not exists payment_note text default '';
alter table public.enrollments add column if not exists refund_status text default 'none'
  check (refund_status in ('none', 'requested', 'refunded', 'rejected'));
alter table public.enrollments add column if not exists refund_reason text default '';
alter table public.enrollments add column if not exists refund_amount numeric;
alter table public.enrollments add column if not exists refund_ref text default '';
alter table public.enrollments add column if not exists refund_requested_at timestamptz;
alter table public.enrollments add column if not exists refund_decided_at timestamptz;
alter table public.enrollments add column if not exists refund_note text default '';
alter table public.enrollments add column if not exists cancelled_at timestamptz;
alter table public.enrollments add column if not exists cancel_reason text default '';
alter table public.enrollments add column if not exists certificate_grade text default '';
alter table public.enrollments add column if not exists certificate_signatory text default '';
alter table public.enrollments add column if not exists certificate_instructor text default '';
alter table public.enrollments add column if not exists certificate_revoked_at timestamptz;
alter table public.enrollments add column if not exists certificate_revoke_reason text default '';
alter table public.enrollments add column if not exists certificate_override text default '';
-- registrations already marked paid before this file: their payment counts as verified
update public.enrollments set payment_status = 'verified' where status in ('paid', 'completed') and payment_status = 'unpaid';

-- paid students (now also: approved, where the course needs approval)
create or replace function public.is_course_student(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select public._lms_is_student(auth.uid(), p_course);
$$;

-- ---------- Audit log ----------
create table if not exists public.lms_audit (
  id bigint generated always as identity primary key,
  at timestamptz default now(),
  actor uuid,
  actor_name text default '',
  action text not null,
  entity text not null,
  entity_id text default '',
  course_id text,
  details jsonb default '{}'::jsonb
);
create index if not exists lms_audit_at_idx on public.lms_audit (at desc);
create index if not exists lms_audit_course_idx on public.lms_audit (course_id, at desc);
alter table public.lms_audit enable row level security;
drop policy if exists "lms_audit admin" on public.lms_audit;
create policy "lms_audit admin" on public.lms_audit for select using (public.is_admin());

create or replace function public._lms_log(p_action text, p_entity text, p_id text, p_course text, p_details jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.lms_audit (actor, actor_name, action, entity, entity_id, course_id, details)
  values (auth.uid(),
          coalesce((select coalesce(nullif(full_name, ''), email) from public.profiles where id = auth.uid()), case when auth.uid() is null then 'system' else '' end),
          p_action, p_entity, coalesce(p_id, ''), p_course, coalesce(p_details, '{}'::jsonb));
end;
$$;

-- generic change logger: tg_argv[0] = entity name, tg_argv[1] = id column, tg_argv[2] = course column, rest = columns to watch
create or replace function public._lms_audit_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare o jsonb; n jsonb; ch jsonb := '{}'::jsonb; k text; i int; course text;
begin
  o := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  n := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  for i in 3 .. tg_nargs - 1 loop
    k := tg_argv[i];
    if (o -> k) is distinct from (n -> k) then
      ch := ch || jsonb_build_object(k, jsonb_build_object('from', o -> k, 'to', n -> k));
    end if;
  end loop;
  if tg_op = 'UPDATE' and ch = '{}'::jsonb then return null; end if;
  course := coalesce(n ->> tg_argv[2], o ->> tg_argv[2]);
  perform public._lms_log(lower(tg_op), tg_argv[0], coalesce(n ->> tg_argv[1], o ->> tg_argv[1]), course, ch);
  return null;
end;
$$;

drop trigger if exists audit_enrollments on public.enrollments;
create trigger audit_enrollments after insert or update or delete on public.enrollments for each row
  execute function public._lms_audit_trigger('registration', 'id', 'course_id', 'status', 'payment_status', 'payment_amount', 'payment_ref',
    'refund_status', 'refund_amount', 'approval', 'certificate_no', 'certificate_revoked_at', 'certificate_override', 'cohort_id', 'amount_due', 'coupon_code', 'final_grade');
drop trigger if exists audit_lms_courses on public.lms_courses;
create trigger audit_lms_courses after update on public.lms_courses for each row
  execute function public._lms_audit_trigger('course', 'course_id', 'course_id', 'status', 'cert_rules', 'enrol_approval', 'sequential', 'review_note');
drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after update on public.profiles for each row
  execute function public._lms_audit_trigger('account', 'id', 'none', 'role', 'instructor_status');
drop trigger if exists audit_course_instructors on public.course_instructors;
create trigger audit_course_instructors after insert or update or delete on public.course_instructors for each row
  execute function public._lms_audit_trigger('instructor_assignment', 'instructor_id', 'course_id', 'status');
drop trigger if exists audit_submissions on public.lms_submissions;
create trigger audit_submissions after update on public.lms_submissions for each row
  execute function public._lms_audit_trigger('submission_mark', 'id', 'course_id', 'score', 'status');
drop trigger if exists audit_attempts on public.lms_attempts;
create trigger audit_attempts after update of graded_by on public.lms_attempts for each row
  execute function public._lms_audit_trigger('quiz_mark', 'id', 'course_id', 'score', 'percent', 'passed');
drop trigger if exists audit_coupons on public.lms_coupons;
create trigger audit_coupons after insert or update or delete on public.lms_coupons for each row
  execute function public._lms_audit_trigger('coupon', 'code', 'none', 'kind', 'value', 'active', 'max_uses', 'valid_until', 'course_ids');
drop trigger if exists audit_items on public.lms_items;
create trigger audit_items after delete or update of archived on public.lms_items for each row
  execute function public._lms_audit_trigger('course_item', 'id', 'course_id', 'archived', 'title');

-- ---------- Prices ----------
create or replace function public._price_num(p text)
returns numeric language sql immutable as $$
  select case when p is null or p ~* 'free' then 0
              else coalesce(nullif(regexp_replace(p, '[^0-9.]', '', 'g'), '')::numeric, 0) end;
$$;
create or replace function public._mwk(n numeric)
returns text language sql immutable as $$
  select case when coalesce(n, 0) = 0 then 'Free' else 'MWK ' || to_char(n, 'FM999,999,999') end;
$$;

-- a coupon's effect on a price (null = not valid here)
create or replace function public._coupon_discount(p_code text, p_course text, p_bundle boolean, p_price numeric)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.lms_coupons; d numeric;
begin
  if coalesce(trim(p_code), '') = '' then return null; end if;
  select * into c from public.lms_coupons where code = upper(trim(p_code));
  if not found or not c.active then return jsonb_build_object('error', 'This coupon code is not valid.'); end if;
  if c.valid_from is not null and now() < c.valid_from then return jsonb_build_object('error', 'This coupon is not active yet.'); end if;
  if c.valid_until is not null and now() > c.valid_until then return jsonb_build_object('error', 'This coupon has expired.'); end if;
  if c.max_uses is not null and c.used >= c.max_uses then return jsonb_build_object('error', 'This coupon has been fully used.'); end if;
  if p_bundle and not c.bundles then return jsonb_build_object('error', 'This coupon cannot be used on bundles.'); end if;
  if not p_bundle and coalesce(array_length(c.course_ids, 1), 0) > 0 and not (p_course = any (c.course_ids)) then
    return jsonb_build_object('error', 'This coupon is not for this course.');
  end if;
  d := case when c.kind = 'percent' then round(p_price * least(c.value, 100) / 100) else least(c.value, p_price) end;
  return jsonb_build_object('code', c.code, 'discount', d, 'amount_due', p_price - d,
    'label', case when c.kind = 'percent' then c.value || '% off' else 'MWK ' || to_char(c.value, 'FM999,999,999') || ' off' end);
end;
$$;

-- check a coupon before registering (registration page)
create or replace function public.lms_check_coupon(p_code text, p_course text default null, p_bundle uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare price numeric; r jsonb;
begin
  if to_regprocedure('public._rate_limit(text,integer,interval,text)') is not null then
    execute 'select public._rate_limit($1, $2, $3, $4)' using 'coupon', 20, interval '10 minutes', p_code;
  end if;
  if p_bundle is not null then select b.price into price from public.lms_bundles b where b.id = p_bundle and b.active;
  else select public._price_num(c.price) into price from public.courses c where c.id = p_course and c.published; end if;
  if price is null then return jsonb_build_object('error', 'Course not found.'); end if;
  r := public._coupon_discount(p_code, p_course, p_bundle is not null, price);
  return coalesce(r, jsonb_build_object('error', 'Enter a coupon code.')) || jsonb_build_object('price', price);
end;
$$;

-- ---------- Registration (v2): free courses, coupons, cohorts, approval ----------
create or replace function public.enroll2(
  p_course_id text, p_full_name text, p_email text, p_phone text,
  p_location text default '', p_occupation text default '', p_experience text default '',
  p_goals text default '', p_agreement text default '', p_coupon text default '', p_cohort uuid default null
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.courses; e public.enrollments; price numeric; cp jsonb; due numeric; disc numeric := 0;
        coh public.lms_cohorts; taken int; needs_ok boolean; free boolean;
begin
  select * into c from public.courses where id = p_course_id and published = true;
  if not found then raise exception 'This course is not open for registration.'; end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Please enter your full name.'; end if;
  if coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address.'; end if;
  if length(trim(coalesce(p_phone, ''))) < 6 then raise exception 'Please enter your phone or WhatsApp number.'; end if;
  if auth.uid() is not null and exists (
    select 1 from public.enrollments where user_id = auth.uid() and course_id = c.id and status <> 'cancelled'
  ) then raise exception 'You are already registered for this course. Open My courses to see it.'; end if;

  if p_cohort is not null then
    select * into coh from public.lms_cohorts where id = p_cohort and course_id = c.id for update;
    if not found or not coh.enrol_open then raise exception 'That class group is not open for registration.'; end if;
    select count(*) into taken from public.enrollments where cohort_id = coh.id and status <> 'cancelled';
    if coh.capacity is not null and taken >= coh.capacity then raise exception 'That class group is full. Please choose another.'; end if;
  elsif exists (select 1 from public.lms_cohorts where course_id = c.id and enrol_open) then
    raise exception 'Please choose a class group (start date).';
  end if;

  price := public._price_num(c.price);
  cp := public._coupon_discount(p_coupon, c.id, false, price);
  if cp ? 'error' then raise exception '%', cp ->> 'error'; end if;
  if cp is not null then disc := (cp ->> 'discount')::numeric; end if;
  due := price - disc;
  free := due = 0;
  needs_ok := coalesce((select enrol_approval from public.lms_courses where course_id = c.id), false);

  insert into public.enrollments (
    course_id, course_title, course_price, full_name, email, phone,
    location, occupation, experience, goals, agreement, user_id,
    cohort_id, list_price, discount, amount_due, coupon_code, payment_status, status, paid_at, approval
  ) values (
    c.id, c.title, c.price,
    left(trim(p_full_name), 120), left(lower(trim(p_email)), 160), left(trim(p_phone), 40),
    left(trim(coalesce(p_location, '')), 120), left(trim(coalesce(p_occupation, '')), 160),
    left(trim(coalesce(p_experience, '')), 80), left(trim(coalesce(p_goals, '')), 1500),
    left(coalesce(p_agreement, ''), 400), auth.uid(),
    p_cohort, price, disc, due, cp ->> 'code',
    case when free then 'free' else 'unpaid' end,
    case when free then 'paid' else 'registered' end,
    case when free then now() end,
    case when needs_ok then 'pending' else 'not_needed' end
  ) returning * into e;
  if cp is not null then update public.lms_coupons set used = used + 1 where code = cp ->> 'code'; end if;
  if auth.uid() is not null then perform public.ensure_profile(); end if;

  return jsonb_build_object('token', e.access_token, 'course_title', e.course_title, 'course_price', e.course_price,
    'amount_due', due, 'amount_label', public._mwk(due), 'discount', disc, 'free', free,
    'approval', e.approval, 'full_name', e.full_name, 'linked', e.user_id is not null);
end;
$$;

-- register for a bundle: one registration per course, sharing one order and one payment
create or replace function public.enroll_bundle(
  p_bundle uuid, p_full_name text, p_email text, p_phone text,
  p_location text default '', p_occupation text default '', p_goals text default '', p_agreement text default '', p_coupon text default ''
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.lms_bundles; c public.courses; ord uuid := gen_random_uuid(); cp jsonb; total numeric; disc numeric := 0;
        list_total numeric := 0; share numeric; due numeric; first_token text; n int := 0; titles text[] := '{}';
begin
  select * into b from public.lms_bundles where id = p_bundle and active;
  if not found then raise exception 'This bundle is not available.'; end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Please enter your full name.'; end if;
  if coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address.'; end if;
  if length(trim(coalesce(p_phone, ''))) < 6 then raise exception 'Please enter your phone or WhatsApp number.'; end if;
  cp := public._coupon_discount(p_coupon, null, true, b.price);
  if cp ? 'error' then raise exception '%', cp ->> 'error'; end if;
  if cp is not null then disc := (cp ->> 'discount')::numeric; end if;
  total := b.price - disc;
  select coalesce(sum(public._price_num(price)), 0) into list_total from public.courses where id = any (b.course_ids) and published;
  for c in select * from public.courses where id = any (b.course_ids) and published order by sort_order loop
    if auth.uid() is not null and exists (select 1 from public.enrollments where user_id = auth.uid() and course_id = c.id and status <> 'cancelled') then
      continue;  -- already on this course
    end if;
    share := case when list_total > 0 then round(total * public._price_num(c.price) / list_total) else 0 end;
    insert into public.enrollments (course_id, course_title, course_price, full_name, email, phone, location, occupation, goals, agreement,
      user_id, bundle_id, bundle_order, list_price, discount, amount_due, coupon_code, payment_status, status, paid_at)
    values (c.id, c.title, c.price, left(trim(p_full_name), 120), left(lower(trim(p_email)), 160), left(trim(p_phone), 40),
      left(trim(coalesce(p_location, '')), 120), left(trim(coalesce(p_occupation, '')), 160), left(trim(coalesce(p_goals, '')), 1500),
      left(coalesce(p_agreement, ''), 400), auth.uid(), b.id, ord, public._price_num(c.price), public._price_num(c.price) - share, share,
      cp ->> 'code', case when total = 0 then 'free' else 'unpaid' end, case when total = 0 then 'paid' else 'registered' end,
      case when total = 0 then now() end);
  end loop;
  -- the first registration's private link represents the order
  select access_token into first_token from public.enrollments where bundle_order = ord order by created_at, course_title limit 1;
  select count(*), array_agg(course_title order by course_title) into n, titles from public.enrollments where bundle_order = ord;
  if n = 0 then raise exception 'You are already registered for every course in this bundle.'; end if;
  if cp is not null then update public.lms_coupons set used = used + 1 where code = cp ->> 'code'; end if;
  if auth.uid() is not null then perform public.ensure_profile(); end if;
  return jsonb_build_object('token', first_token, 'bundle_title', b.title, 'courses', titles, 'amount_due', total,
    'amount_label', public._mwk(total), 'discount', disc, 'free', total = 0, 'linked', auth.uid() is not null);
end;
$$;

-- ---------- Payments, cancellation and refunds ----------
-- the student reports a payment from their private registration page (no account needed)
create or replace function public.lms_report_payment(p_token text, p_method text, p_ref text, p_amount numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e public.enrollments;
begin
  if to_regprocedure('public._rate_limit(text,integer,interval,text)') is not null then
    execute 'select public._rate_limit($1, $2, $3, $4)' using 'report_payment', 10, interval '1 hour', p_token;
  end if;
  select * into e from public.enrollments where access_token = p_token and length(p_token) >= 20;
  if not found then raise exception 'Registration not found.'; end if;
  if e.status = 'cancelled' then raise exception 'This registration was cancelled.'; end if;
  if e.payment_status in ('verified', 'free', 'waived') then raise exception 'This registration is already paid.'; end if;
  if coalesce(trim(p_method), '') not in ('Airtel Money', 'TNM Mpamba', 'Bank transfer', 'Cash', 'Other') then raise exception 'Please choose how you paid.'; end if;
  if length(trim(coalesce(p_ref, ''))) < 3 then raise exception 'Please enter the transaction reference from your payment message.'; end if;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Please enter the amount you paid.'; end if;
  update public.enrollments
     set payment_status = 'reported', payment_method = trim(p_method), payment_ref = left(trim(p_ref), 80),
         payment_amount = p_amount, payment_reported_at = now()
   where (bundle_order is not null and bundle_order = e.bundle_order) or id = e.id;
  begin
    perform public._wa_owner('owner_payment_reported', array[e.full_name, to_char(p_amount, 'FM999,999,999'),
      coalesce((select b.title from public.lms_bundles b where b.id = e.bundle_id), e.course_title), left(trim(p_ref), 80)], 'enrol:' || e.id);
  exception when others then null;
  end;
  return jsonb_build_object('payment_status', 'reported');
end;
$$;

-- the admin confirms the money arrived: the student (and the rest of their bundle) gets access
create or replace function public.lms_verify_payment(p_enrollment uuid, p_amount numeric default null, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare e public.enrollments;
begin
  if not public.is_admin() then raise exception 'Only the admin can confirm payments.'; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  if e.status = 'cancelled' then raise exception 'This registration was cancelled.'; end if;
  update public.enrollments
     set status = case when status = 'completed' then 'completed' else 'paid' end, paid_at = coalesce(paid_at, now()),
         payment_status = 'verified', payment_amount = coalesce(p_amount, payment_amount, amount_due),
         payment_note = left(coalesce(p_note, ''), 500)
   where (e.bundle_order is not null and bundle_order = e.bundle_order) or id = e.id;
  if e.user_id is not null then
    perform public._lms_notify(e.user_id, e.course_id, 'course', 'Payment confirmed: ' || e.course_title,
      'You now have full access to the course.', 'learn.html');
  end if;
end;
$$;

-- the student cancels a registration they have not paid for, or asks for a refund
create or replace function public.lms_cancel_or_refund(p_token text, p_reason text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e public.enrollments; win int; prog int;
begin
  if to_regprocedure('public._rate_limit(text,integer,interval,text)') is not null then
    execute 'select public._rate_limit($1, $2, $3, $4)' using 'cancel_refund', 10, interval '1 hour', p_token;
  end if;
  select * into e from public.enrollments where access_token = p_token and length(p_token) >= 20;
  if not found then raise exception 'Registration not found.'; end if;
  if e.status = 'cancelled' then raise exception 'This registration is already cancelled.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Please tell us briefly why.'; end if;
  if e.payment_status in ('unpaid', 'free') or (e.payment_status = 'reported' and e.status = 'registered') then
    update public.enrollments set status = 'cancelled', cancelled_at = now(), cancel_reason = left(trim(p_reason), 1000)
     where (e.bundle_order is not null and bundle_order = e.bundle_order) or id = e.id;
    return jsonb_build_object('result', 'cancelled');
  end if;
  if e.certificate_no is not null then raise exception 'A certificate has been issued for this course, so it cannot be refunded.'; end if;
  if e.refund_status = 'requested' then raise exception 'Your refund request is already with us.'; end if;
  select refund_window_days into win from public.lms_settings where id = 1;
  if e.paid_at is not null and now() > e.paid_at + make_interval(days => coalesce(win, 14)) then
    raise exception 'Refunds can be requested within % days of payment. Please contact us if there is a special reason.', coalesce(win, 14);
  end if;
  update public.enrollments set refund_status = 'requested', refund_reason = left(trim(p_reason), 1000), refund_requested_at = now()
   where (e.bundle_order is not null and bundle_order = e.bundle_order) or id = e.id;
  return jsonb_build_object('result', 'refund_requested');
end;
$$;

create or replace function public.lms_decide_refund(p_enrollment uuid, p_approve boolean, p_amount numeric, p_ref text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare e public.enrollments;
begin
  if not public.is_owner() then raise exception 'Only the owner can decide refunds.'; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  if e.refund_status <> 'requested' then raise exception 'There is no refund request on this registration.'; end if;
  if p_approve then
    if coalesce(p_amount, 0) < 0 then raise exception 'Refund amount cannot be negative.'; end if;
    update public.enrollments
       set refund_status = 'refunded', refund_amount = p_amount, refund_ref = left(coalesce(p_ref, ''), 80),
           refund_note = left(coalesce(p_note, ''), 1000), refund_decided_at = now(),
           status = 'cancelled', cancelled_at = now(), cancel_reason = 'Refunded: ' || refund_reason
     where (e.bundle_order is not null and bundle_order = e.bundle_order) or id = e.id;
  else
    if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Please give the reason for declining.'; end if;
    update public.enrollments set refund_status = 'rejected', refund_note = left(p_note, 1000), refund_decided_at = now()
     where (e.bundle_order is not null and bundle_order = e.bundle_order) or id = e.id;
  end if;
  if e.user_id is not null then
    perform public._lms_notify(e.user_id, e.course_id, case when p_approve then 'course' else 'failed' end,
      case when p_approve then 'Refund approved: ' else 'Refund request declined: ' end || e.course_title,
      coalesce(p_note, ''), 'learn.html');
  end if;
end;
$$;

-- approve (or turn down) a registration on a course that needs approval
create or replace function public.lms_set_approval(p_enrollment uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare e public.enrollments;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  if not public.can_teach_or_admin(e.course_id) then raise exception 'Only the course instructor or the admin can approve registrations.'; end if;
  update public.enrollments set approval = case when p_approve then 'approved' else 'rejected' end where id = p_enrollment;
  if e.user_id is not null then
    perform public._lms_notify(e.user_id, e.course_id, case when p_approve then 'course' else 'failed' end,
      case when p_approve then 'Registration approved: ' else 'Registration not approved: ' end || e.course_title, '', 'learn.html');
  end if;
end;
$$;

-- group / corporate enrolment: one row per person, each gets their own private link
create or replace function public.lms_group_enrol(p_course text, p_cohort uuid, p_group text, p_people jsonb, p_paid boolean, p_amount_each numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.courses; p jsonb; out jsonb := '[]'::jsonb; e public.enrollments; nm text; em text;
begin
  if not public.is_admin() then raise exception 'Only the admin can enrol groups.'; end if;
  select * into c from public.courses where id = p_course;
  if not found then raise exception 'Course not found.'; end if;
  if length(trim(coalesce(p_group, ''))) < 2 then raise exception 'Please enter the organisation or group name.'; end if;
  if jsonb_typeof(p_people) <> 'array' or jsonb_array_length(p_people) = 0 then raise exception 'Add at least one person.'; end if;
  if jsonb_array_length(p_people) > 200 then raise exception 'Please add at most 200 people at a time.'; end if;
  for p in select * from jsonb_array_elements(p_people) loop
    nm := trim(coalesce(p ->> 'name', '')); em := lower(trim(coalesce(p ->> 'email', '')));
    if length(nm) < 2 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      raise exception 'Check this line: "%" (each line needs a name and a valid email).', nm || ', ' || em;
    end if;
    insert into public.enrollments (course_id, course_title, course_price, full_name, email, phone, cohort_id, group_name,
      list_price, amount_due, payment_status, status, paid_at, agreement)
    values (c.id, c.title, c.price, left(nm, 120), left(em, 160), left(trim(coalesce(p ->> 'phone', '')), 40), p_cohort, left(trim(p_group), 160),
      public._price_num(c.price), coalesce(p_amount_each, public._price_num(c.price)),
      case when p_paid then 'verified' else 'unpaid' end, case when p_paid then 'paid' else 'registered' end,
      case when p_paid then now() end, 'Enrolled by estemsol for ' || left(trim(p_group), 160))
    returning * into e;
    out := out || jsonb_build_object('name', e.full_name, 'email', e.email, 'token', e.access_token);
  end loop;
  return out;
end;
$$;

-- ---------- Scores and certificate rules ----------
-- per student and course: the parts of the final grade
create or replace function public._lms_scores(p_user uuid, p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb := '{}'::jsonb; rules jsonb; w jsonb; quiz_avg numeric; exam numeric; asg_avg numeric; proj numeric;
        num numeric := 0; den numeric := 0; asg_min numeric; asg_low jsonb;
begin
  select cert_rules into rules from public.lms_courses where course_id = p_course;
  rules := coalesce(rules, '{}'::jsonb);
  w := coalesce(rules -> 'weights', '{"quizzes":15,"assignments":35,"project":40,"exam":10}'::jsonb);
  asg_min := coalesce((rules ->> 'assignment_min')::numeric, 60);

  -- best % per module quiz (missing = 0)
  select avg(coalesce((select max(a.percent) from public.lms_attempts a where a.item_id = i.id and a.user_id = p_user and a.status = 'graded'), 0))
    into quiz_avg from public.lms_items i join public.lms_modules m on m.id = i.module_id
   where i.course_id = p_course and i.kind = 'quiz' and not i.archived and not m.archived and coalesce(i.settings ->> 'weight', '') <> 'final_exam';
  select max(coalesce((select max(a.percent) from public.lms_attempts a where a.item_id = i.id and a.user_id = p_user and a.status = 'graded'), 0))
    into exam from public.lms_items i where i.course_id = p_course and i.kind = 'quiz' and not i.archived and i.settings ->> 'weight' = 'final_exam';

  -- best mark per assignment / project (approved without a mark = full marks)
  with per as (
    select i.id, i.kind, i.title,
      (select max(case when s.score is not null and coalesce(s.max_score, 0) > 0 then s.score * 100 / s.max_score
                       when s.status = 'approved' then 100 else 0 end)
         from public.lms_submissions s where s.item_id = i.id and s.user_id = p_user and s.status in ('graded', 'approved')) as pct
    from public.lms_items i join public.lms_modules m on m.id = i.module_id
    where i.course_id = p_course and i.kind in ('assignment', 'project') and not i.archived and not m.archived
  )
  select (select avg(coalesce(pct, 0)) from per where kind = 'assignment'),
         (select avg(coalesce(pct, 0)) from per where kind = 'project'),
         (select coalesce(jsonb_agg(title), '[]'::jsonb) from per where kind = 'assignment' and coalesce(pct, 0) < asg_min)
    into asg_avg, proj, asg_low;

  if quiz_avg is not null then num := num + quiz_avg * (w ->> 'quizzes')::numeric; den := den + (w ->> 'quizzes')::numeric; end if;
  if asg_avg is not null then num := num + asg_avg * (w ->> 'assignments')::numeric; den := den + (w ->> 'assignments')::numeric; end if;
  if proj is not null then num := num + proj * (w ->> 'project')::numeric; den := den + (w ->> 'project')::numeric; end if;
  if exam is not null then num := num + exam * (w ->> 'exam')::numeric; den := den + (w ->> 'exam')::numeric; end if;
  return jsonb_build_object('quiz_avg', round(quiz_avg, 1), 'exam', round(exam, 1), 'assignments_avg', round(asg_avg, 1),
    'project', round(proj, 1), 'overall', case when den > 0 then round(num / den, 1) end, 'assignments_below', asg_low);
end;
$$;

-- is this registration ready for a certificate? (each rule, with a plain explanation)
create or replace function public._lms_cert_check(p_enrollment uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e public.enrollments; c public.lms_courses; rules jsonb; sc jsonb; checks jsonb := '[]'::jsonb; done int; total int; ok boolean := true;
        lms boolean;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  select * into c from public.lms_courses where course_id = e.course_id;
  lms := found and c.status = 'published' and exists (select 1 from public.lms_items where course_id = e.course_id and not archived);
  rules := coalesce(c.cert_rules, '{}'::jsonb);
  if not lms or e.user_id is null then
    return jsonb_build_object('lms', false, 'eligible', null, 'checks', '[]'::jsonb, 'scores', '{}'::jsonb);
  end if;
  sc := public._lms_scores(e.user_id, e.course_id);

  checks := checks || jsonb_build_object('label', 'Course paid for', 'ok', e.status in ('paid', 'completed') and e.refund_status <> 'refunded'
    and coalesce(e.approval, 'not_needed') in ('not_needed', 'approved'));
  select count(*) filter (where public._lms_item_done(e.user_id, x.id)), count(*) into done, total
    from public._lms_ordered_items(e.course_id) x where x.mandatory;
  checks := checks || jsonb_build_object('label', 'All required lessons, quizzes and assignments done', 'ok', done = total, 'detail', done || ' of ' || total);
  if sc ->> 'quiz_avg' is not null then
    checks := checks || jsonb_build_object('label', 'Module quiz average at least ' || coalesce(rules ->> 'quiz_avg_min', '70') || '%',
      'ok', (sc ->> 'quiz_avg')::numeric >= coalesce((rules ->> 'quiz_avg_min')::numeric, 70), 'detail', (sc ->> 'quiz_avg') || '%');
  end if;
  if sc ->> 'assignments_avg' is not null then
    checks := checks || jsonb_build_object('label', 'Every assignment at least ' || coalesce(rules ->> 'assignment_min', '60') || '%',
      'ok', jsonb_array_length(sc -> 'assignments_below') = 0,
      'detail', case when jsonb_array_length(sc -> 'assignments_below') = 0 then 'average ' || (sc ->> 'assignments_avg') || '%'
                     else 'below: ' || (select string_agg(x, ', ') from jsonb_array_elements_text(sc -> 'assignments_below') x) end);
  end if;
  if sc ->> 'project' is not null then
    checks := checks || jsonb_build_object('label', 'Final project at least ' || coalesce(rules ->> 'project_min', '60') || '%',
      'ok', (sc ->> 'project')::numeric >= coalesce((rules ->> 'project_min')::numeric, 60), 'detail', (sc ->> 'project') || '%');
  end if;
  if sc ->> 'exam' is not null then
    checks := checks || jsonb_build_object('label', 'Final examination passed',
      'ok', exists (select 1 from public.lms_items i join public.lms_attempts a on a.item_id = i.id
                     where i.course_id = e.course_id and i.settings ->> 'weight' = 'final_exam' and not i.archived and a.user_id = e.user_id and a.passed),
      'detail', (sc ->> 'exam') || '%');
  end if;
  checks := checks || jsonb_build_object('label', 'Overall grade at least ' || coalesce(rules ->> 'overall_pass', '70') || '%',
    'ok', coalesce((sc ->> 'overall')::numeric, 0) >= coalesce((rules ->> 'overall_pass')::numeric, 70), 'detail', coalesce(sc ->> 'overall', '0') || '%');
  if coalesce((rules ->> 'instructor_signoff')::boolean, false) then
    checks := checks || jsonb_build_object('label', 'Instructor sign-off', 'ok', coalesce(e.instructor_completed, false));
  end if;
  select bool_and((x ->> 'ok')::boolean) into ok from jsonb_array_elements(checks) x;
  return jsonb_build_object('lms', true, 'eligible', ok, 'checks', checks, 'scores', sc,
    'certificate_no', e.certificate_no, 'revoked', e.certificate_revoked_at is not null);
end;
$$;

create or replace function public.lms_cert_status(p_enrollment uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare e public.enrollments;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  if e.user_id is distinct from auth.uid() and not public.can_teach_or_admin(e.course_id) then raise exception 'Not allowed.'; end if;
  return public._lms_cert_check(p_enrollment);
end;
$$;

-- the student's own certificate progress for a course (course player)
create or replace function public.lms_my_cert_status(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare eid uuid;
begin
  select id into eid from public.enrollments where course_id = p_course and user_id = auth.uid() and status <> 'cancelled'
   order by created_at desc limit 1;
  if eid is null then return null; end if;
  return public._lms_cert_check(eid);
end;
$$;

-- give out the certificate (number, grade, signatory, instructor)
create or replace function public._lms_issue(p_enrollment uuid, p_override text)
returns text language plpgsql security definer set search_path = public as $$
declare e public.enrollments; num text; sc jsonb; st public.lms_settings; inst text;
begin
  select * into e from public.enrollments where id = p_enrollment for update;
  if e.certificate_no is not null and e.certificate_revoked_at is null then return e.certificate_no; end if;
  select * into st from public.lms_settings where id = 1;
  sc := case when e.user_id is not null then public._lms_scores(e.user_id, e.course_id) else '{}'::jsonb end;
  -- issued with a written reason (e.g. finished in person): don't print an online grade the student never earned
  if coalesce(p_override, '') <> '' and coalesce((sc ->> 'overall')::numeric, 0) = 0 then sc := '{}'::jsonb; end if;
  select string_agg(p.full_name, ', ') into inst from public.course_instructors ci join public.profiles p on p.id = ci.instructor_id
   where ci.course_id = e.course_id and ci.status = 'approved' and p.instructor_status = 'approved' and coalesce(p.full_name, '') <> '';
  num := 'EST-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.certificate_seq')::text, 4, '0');
  update public.enrollments
     set certificate_no = num, certificate_issued_at = now(), status = 'completed', paid_at = coalesce(paid_at, now()),
         certificate_revoked_at = null, certificate_revoke_reason = '',
         certificate_grade = case when sc ->> 'overall' is not null then (sc ->> 'overall') || '%' else coalesce(nullif(final_grade, ''), '') end,
         final_grade = case when coalesce(final_grade, '') = '' and sc ->> 'overall' is not null then (sc ->> 'overall') || '%' else final_grade end,
         certificate_signatory = coalesce(st.signatory_name, '') || case when coalesce(st.signatory_title, '') <> '' then ', ' || st.signatory_title else '' end,
         certificate_instructor = coalesce(inst, ''),
         certificate_override = coalesce(p_override, '')
   where id = e.id;
  return num;
end;
$$;

-- instructors (eligible students) and the admin (anyone, with a written reason if not eligible)
create or replace function public.lms_issue_certificate(p_enrollment uuid, p_override text default '')
returns text language plpgsql security definer set search_path = public as $$
declare e public.enrollments; chk jsonb;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  if not public.can_teach_or_admin(e.course_id) then raise exception 'Only the course instructor or the admin can issue certificates.'; end if;
  if e.status = 'cancelled' then raise exception 'This registration was cancelled.'; end if;
  chk := public._lms_cert_check(p_enrollment);
  if coalesce((chk ->> 'eligible')::boolean, false) = false then
    if not public.is_admin() then raise exception 'This student has not met the certificate requirements yet.'; end if;
    if length(trim(coalesce(p_override, ''))) < 5 then
      raise exception 'The student has not met every requirement. To issue anyway, write the reason.';
    end if;
  end if;
  return public._lms_issue(p_enrollment, case when coalesce((chk ->> 'eligible')::boolean, false) then '' else trim(p_override) end);
end;
$$;

-- the older admin button (Course Registrations) keeps working; for courses taught in the LMS it follows the rules
create or replace function public.issue_certificate(p_enrollment uuid)
returns text language plpgsql security definer set search_path = public as $$
declare e public.enrollments; chk jsonb;
begin
  if not public.is_admin() then raise exception 'Only the admin can issue certificates.'; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Registration not found.'; end if;
  if e.status = 'cancelled' then raise exception 'This registration was cancelled.'; end if;
  if e.certificate_no is not null and e.certificate_revoked_at is null then return e.certificate_no; end if;
  chk := public._lms_cert_check(p_enrollment);
  if (chk ->> 'lms')::boolean and not coalesce((chk ->> 'eligible')::boolean, false) then
    raise exception 'This student has not met the online course requirements. Use Academy → Certificates to see what is missing, or to issue with a reason.';
  end if;
  return public._lms_issue(p_enrollment, '');
end;
$$;

create or replace function public.lms_revoke_certificate(p_enrollment uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can revoke certificates.'; end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then raise exception 'Please give the reason for revoking.'; end if;
  update public.enrollments set certificate_revoked_at = now(), certificate_revoke_reason = left(trim(p_reason), 500)
   where id = p_enrollment and certificate_no is not null;
  if not found then raise exception 'No certificate on this registration.'; end if;
end;
$$;

-- automatic issuing when a student meets every rule
create or replace function public._lms_try_auto_cert(p_user uuid, p_course text)
returns void language plpgsql security definer set search_path = public as $$
declare eid uuid; chk jsonb;
begin
  if p_user is null then return; end if;
  if not coalesce((select (cert_rules ->> 'auto_issue')::boolean from public.lms_courses where course_id = p_course and status = 'published'), false) then return; end if;
  select id into eid from public.enrollments
   where course_id = p_course and user_id = p_user and status = 'paid' and certificate_no is null order by created_at desc limit 1;
  if eid is null then return; end if;
  chk := public._lms_cert_check(eid);
  if coalesce((chk ->> 'eligible')::boolean, false) then perform public._lms_issue(eid, ''); end if;
exception when others then
  null;  -- never let certificate checks block saving a student's work
end;
$$;

create or replace function public._lms_auto_cert_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare n jsonb := to_jsonb(new);  -- read fields by name: the four tables have different columns
begin
  if (tg_table_name = 'lms_progress' and n ->> 'status' = 'completed')
     or (tg_table_name = 'lms_attempts' and n ->> 'status' = 'graded')
     or (tg_table_name = 'lms_submissions' and n ->> 'graded_at' is not null)
     or (tg_table_name = 'enrollments' and n ->> 'status' = 'paid' and coalesce((n ->> 'instructor_completed')::boolean, false)) then
    perform public._lms_try_auto_cert((n ->> 'user_id')::uuid, n ->> 'course_id');
  end if;
  return null;
end;
$$;
drop trigger if exists lms_progress_cert on public.lms_progress;
create trigger lms_progress_cert after insert or update of status on public.lms_progress for each row execute function public._lms_auto_cert_trigger();
drop trigger if exists lms_attempts_cert on public.lms_attempts;
create trigger lms_attempts_cert after update of status on public.lms_attempts for each row execute function public._lms_auto_cert_trigger();
drop trigger if exists lms_submissions_cert on public.lms_submissions;
create trigger lms_submissions_cert after update of graded_at on public.lms_submissions for each row execute function public._lms_auto_cert_trigger();
drop trigger if exists enrollments_signoff_cert on public.enrollments;
create trigger enrollments_signoff_cert after update of instructor_completed on public.enrollments for each row execute function public._lms_auto_cert_trigger();

-- public check (certificate.html?no=…): now with grade, signatory, instructor and revocation
drop function if exists public.certificate_verify(text);
create or replace function public.certificate_verify(p_no text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'certificate_no', e.certificate_no, 'full_name', e.full_name, 'course_title', e.course_title,
    'duration', c.duration, 'category', c.category, 'issued_at', e.certificate_issued_at,
    'grade', e.certificate_grade, 'signatory', e.certificate_signatory, 'instructor', e.certificate_instructor,
    'academy', (select academy_name from public.lms_settings where id = 1),
    'revoked', e.certificate_revoked_at is not null, 'revoked_at', e.certificate_revoked_at, 'revoke_reason', e.certificate_revoke_reason)
  from public.enrollments e left join public.courses c on c.id = e.course_id
  where e.certificate_no = upper(trim(p_no)) and e.status in ('completed', 'cancelled');
$$;
grant execute on function public.certificate_verify(text) to anon, authenticated;

-- the private registration page: payment details and refund state too
create or replace function public.enrollment_open(p_token text)
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'full_name', e.full_name, 'course_title', e.course_title, 'course_price', e.course_price,
    'course_id', e.course_id, 'duration', c.duration, 'format', c.format, 'status', e.status,
    'created_at', e.created_at, 'paid', e.status in ('paid', 'completed'),
    'training_link', case when e.status in ('paid', 'completed') then e.training_link else '' end,
    'session_info', case when e.status in ('paid', 'completed') then e.session_info else '' end,
    'certificate_no', case when e.certificate_revoked_at is null then e.certificate_no end, 'certificate_issued_at', e.certificate_issued_at,
    'linked', e.user_id is not null,
    'amount_due', coalesce(e.amount_due, public._price_num(e.course_price)), 'discount', e.discount, 'coupon_code', e.coupon_code,
    'payment_status', e.payment_status, 'payment_method', e.payment_method, 'payment_ref', e.payment_ref,
    'payment_amount', e.payment_amount, 'approval', e.approval,
    'refund_status', e.refund_status, 'refund_note', e.refund_note, 'cancel_reason', e.cancel_reason,
    'cohort', (select jsonb_build_object('name', h.name, 'starts_on', h.starts_on) from public.lms_cohorts h where h.id = e.cohort_id),
    'bundle', (select jsonb_build_object('title', b.title, 'courses', (select jsonb_agg(x.course_title) from public.enrollments x where x.bundle_order = e.bundle_order))
                 from public.lms_bundles b where b.id = e.bundle_id),
    'payment_instructions', (select payment_instructions from public.lms_settings where id = 1),
    'refund_window_days', (select refund_window_days from public.lms_settings where id = 1)
  )
  from public.enrollments e left join public.courses c on c.id = e.course_id
  where e.access_token = p_token and length(p_token) >= 20;
$$;

-- ---------- Analytics ----------
create or replace function public.lms_admin_analytics()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can see academy analytics.'; end if;
  return jsonb_build_object(
    'totals', jsonb_build_object(
      'courses_published', (select count(*) from public.lms_courses where status = 'published'),
      'courses_review', (select count(*) from public.lms_courses where status = 'review'),
      'courses_draft', (select count(*) from public.lms_courses where status = 'draft'),
      'registrations', (select count(*) from public.enrollments where status <> 'cancelled'),
      'paying_students', (select count(distinct coalesce(user_id::text, email)) from public.enrollments where status in ('paid', 'completed')),
      'active_30d', (select count(distinct user_id) from public.lms_progress where last_seen_at > now() - interval '30 days'),
      'certificates', (select count(*) from public.enrollments where certificate_no is not null and certificate_revoked_at is null),
      'revenue_verified', (select coalesce(sum(coalesce(payment_amount, amount_due, public._price_num(course_price))), 0) from public.enrollments
                            where payment_status = 'verified' and refund_status <> 'refunded'),
      'refunded', (select coalesce(sum(refund_amount), 0) from public.enrollments where refund_status = 'refunded'),
      'payments_to_check', (select count(*) from public.enrollments where payment_status = 'reported' and status = 'registered'),
      'refunds_requested', (select count(*) from public.enrollments where refund_status = 'requested'),
      'approvals_pending', (select count(*) from public.enrollments where approval = 'pending' and status <> 'cancelled'),
      'to_mark', (select count(*) from public.lms_submissions where status = 'submitted') + (select count(*) from public.lms_attempts where status = 'needs_grading')),
    'monthly', coalesce((select jsonb_agg(jsonb_build_object('month', to_char(m, 'Mon YYYY'), 'registrations',
        (select count(*) from public.enrollments e where date_trunc('month', e.created_at) = m),
        'paid', (select count(*) from public.enrollments e where date_trunc('month', e.paid_at) = m),
        'certificates', (select count(*) from public.enrollments e where date_trunc('month', e.certificate_issued_at) = m)) order by m)
      from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m), '[]'::jsonb),
    'courses', coalesce((select jsonb_agg(x order by (x ->> 'students')::int desc, x ->> 'title') from (
      select jsonb_build_object('id', co.id, 'title', co.title, 'status', coalesce(c.status, 'draft'),
        'students', (select count(*) from public.enrollments e where e.course_id = co.id and e.status in ('paid', 'completed')),
        'active', (select count(distinct p.user_id) from public.lms_progress p where p.course_id = co.id and p.last_seen_at > now() - interval '14 days'),
        'avg_progress', (select round(avg(d.pct)) from (
            select (select count(*) filter (where public._lms_item_done(e.user_id, x.id)) * 100.0 / nullif(count(*), 0)
                      from public._lms_ordered_items(co.id) x where x.mandatory) as pct
              from public.enrollments e where e.course_id = co.id and e.user_id is not null and e.status in ('paid', 'completed')) d),
        'certificates', (select count(*) from public.enrollments e where e.course_id = co.id and e.certificate_no is not null and e.certificate_revoked_at is null),
        'quiz_pass_rate', (select round(avg(case when a.passed then 100 else 0 end)) from public.lms_attempts a where a.course_id = co.id and a.status = 'graded'),
        'to_mark', (select count(*) from public.lms_submissions s where s.course_id = co.id and s.status = 'submitted'),
        'revenue', (select coalesce(sum(coalesce(e.payment_amount, e.amount_due, public._price_num(e.course_price))), 0) from public.enrollments e
                     where e.course_id = co.id and e.payment_status = 'verified' and e.refund_status <> 'refunded'),
        'rating', (select round(avg(r.rating), 1) from public.course_reviews r where r.course_id = co.id and not coalesce(r.hidden, false))) as x
      from public.courses co left join public.lms_courses c on c.course_id = co.id
      where exists (select 1 from public.enrollments e where e.course_id = co.id) or coalesce(c.status, 'draft') <> 'draft') t), '[]'::jsonb),
    'hardest_quizzes', coalesce((select jsonb_agg(q order by (q ->> 'pass_rate')::numeric) from (
      select jsonb_build_object('item_id', i.id, 'course_id', i.course_id, 'title', i.title, 'course', co.title,
        'attempts', count(a.*), 'pass_rate', round(avg(case when a.passed then 100 else 0 end)), 'avg', round(avg(a.percent))) as q
        from public.lms_attempts a join public.lms_items i on i.id = a.item_id join public.courses co on co.id = i.course_id
       where a.status = 'graded' group by i.id, i.course_id, i.title, co.title having count(a.*) >= 3 order by avg(case when a.passed then 100 else 0 end) limit 8) z), '[]'::jsonb)
  );
end;
$$;

-- one course: step-by-step completion, quiz statistics and a per-student report (CSV in the builder)
create or replace function public.lms_course_report(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare n int;
begin
  perform public._lms_require_teacher(p_course);
  select count(*) into n from public.enrollments where course_id = p_course and user_id is not null and status in ('paid', 'completed');
  return jsonb_build_object(
    'students', n,
    'funnel', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'kind', x.kind, 'mandatory', x.mandatory,
        'done', (select count(*) from public.enrollments e where e.course_id = p_course and e.user_id is not null and e.status in ('paid', 'completed')
                   and public._lms_item_done(e.user_id, x.id))) order by x.ord)
      from public._lms_ordered_items(p_course) x), '[]'::jsonb),
    'quizzes', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title,
        'attempts', (select count(*) from public.lms_attempts a where a.item_id = i.id and a.status = 'graded'),
        'pass_rate', (select round(avg(case when a.passed then 100 else 0 end)) from public.lms_attempts a where a.item_id = i.id and a.status = 'graded'),
        'avg', (select round(avg(a.percent)) from public.lms_attempts a where a.item_id = i.id and a.status = 'graded'),
        'first_try_pass', (select round(avg(case when f.passed then 100 else 0 end)) from (
            select distinct on (a.user_id) a.passed from public.lms_attempts a where a.item_id = i.id and a.status = 'graded' order by a.user_id, a.submitted_at) f))
        order by m.position, i.position)
      from public.lms_items i join public.lms_modules m on m.id = i.module_id
      where i.course_id = p_course and i.kind = 'quiz' and not i.archived), '[]'::jsonb),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('enrollment_id', e.id, 'name', e.full_name, 'email', e.email, 'phone', e.phone,
        'cohort', (select h.name from public.lms_cohorts h where h.id = e.cohort_id), 'group', e.group_name,
        'status', e.status, 'approval', e.approval,
        'last_seen', (select max(p.last_seen_at) from public.lms_progress p where p.user_id = e.user_id and p.course_id = p_course),
        'cert', public._lms_cert_check(e.id), 'certificate_no', e.certificate_no, 'certificate_revoked', e.certificate_revoked_at is not null) order by e.full_name)
      from public.enrollments e where e.course_id = p_course and e.status <> 'cancelled'), '[]'::jsonb)
  );
end;
$$;

-- registrations waiting for approval / payment confirmation / refunds (academy admin)
create or replace function public.lms_admin_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can see this.'; end if;
  return jsonb_build_object(
    'payments', coalesce((select jsonb_agg(to_jsonb(e) - 'access_token' order by e.payment_reported_at) from public.enrollments e
       where e.payment_status = 'reported' and e.status = 'registered'), '[]'::jsonb),
    'refunds', coalesce((select jsonb_agg(to_jsonb(e) - 'access_token' order by e.refund_requested_at) from public.enrollments e
       where e.refund_status = 'requested'), '[]'::jsonb),
    'approvals', coalesce((select jsonb_agg(to_jsonb(e) - 'access_token' order by e.created_at) from public.enrollments e
       where e.approval = 'pending' and e.status <> 'cancelled'), '[]'::jsonb),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('enrollment', to_jsonb(e) - 'access_token', 'check', public._lms_cert_check(e.id)) order by e.course_title, e.full_name)
       from public.enrollments e where e.status = 'paid' and e.certificate_no is null and e.user_id is not null
        and exists (select 1 from public.lms_courses c where c.course_id = e.course_id and c.status = 'published')), '[]'::jsonb),
    'issued', coalesce((select jsonb_agg(to_jsonb(e) - 'access_token' order by e.certificate_issued_at desc) from (
        select * from public.enrollments where certificate_no is not null order by certificate_issued_at desc limit 200) e), '[]'::jsonb)
  );
end;
$$;

-- ---------- Who may call what ----------
grant execute on function public.lms_check_coupon(text, text, uuid) to anon, authenticated;
grant execute on function public.enroll2(text, text, text, text, text, text, text, text, text, text, uuid) to anon, authenticated;
grant execute on function public.enroll_bundle(uuid, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.lms_report_payment(text, text, text, numeric) to anon, authenticated;
grant execute on function public.lms_cancel_or_refund(text, text) to anon, authenticated;
grant execute on function public.lms_verify_payment(uuid, numeric, text) to authenticated;
grant execute on function public.lms_decide_refund(uuid, boolean, numeric, text, text) to authenticated;
grant execute on function public.lms_set_approval(uuid, boolean) to authenticated;
grant execute on function public.lms_group_enrol(text, uuid, text, jsonb, boolean, numeric) to authenticated;
grant execute on function public.lms_cert_status(uuid) to authenticated;
grant execute on function public.lms_my_cert_status(text) to authenticated;
grant execute on function public.lms_issue_certificate(uuid, text) to authenticated;
grant execute on function public.lms_revoke_certificate(uuid, text) to authenticated;
grant execute on function public.lms_admin_analytics() to authenticated;
grant execute on function public.lms_course_report(text) to authenticated;
grant execute on function public.lms_admin_queue() to authenticated;
grant execute on function public.enrollment_open(text) to anon, authenticated;
grant execute on function public.issue_certificate(uuid) to authenticated;
revoke execute on function public._lms_issue(uuid, text) from public, anon, authenticated;
revoke execute on function public._lms_try_auto_cert(uuid, text) from public, anon, authenticated;
revoke execute on function public._lms_log(text, text, text, text, jsonb) from public, anon, authenticated;
