-- =====================================================================
-- Student & instructor accounts + the online classroom
-- (assignments, submissions, grades, chat).
-- Run AFTER training-academy.sql. Run this whole file once in
-- Supabase → SQL Editor → New query → Run. Safe to run again.
-- =====================================================================

-- ---------- Profiles: one per account ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text default '',
  full_name text not null default '',
  phone text default '',
  bio text default '',
  role text not null default 'student' check (role in ('student', 'instructor')),
  -- instructors start as pending until the admin approves them
  instructor_status text check (instructor_status in ('pending', 'approved', 'rejected')),
  created_at timestamptz default now()
);

-- ---------- Which instructor teaches which course ----------
create table if not exists public.course_instructors (
  course_id text not null references public.courses (id) on delete cascade,
  instructor_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved')),
  created_at timestamptz default now(),
  primary key (course_id, instructor_id)
);

-- ---------- Registrations now belong to accounts, and carry the course grade ----------
alter table public.enrollments add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.enrollments add column if not exists final_grade text default '';
alter table public.enrollments add column if not exists final_comment text default '';
alter table public.enrollments add column if not exists instructor_completed boolean default false;
alter table public.enrollments add column if not exists graded_at timestamptz;
create index if not exists enrollments_user_idx on public.enrollments (user_id);

-- ---------- Assignments, submissions, messages ----------
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  title text not null,
  instructions text default '',
  resource_url text default '',
  due_at timestamptz,
  max_points numeric default 100 check (max_points > 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz default now()
);
create index if not exists assignments_course_idx on public.assignments (course_id);

create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id uuid not null references auth.users (id) on delete cascade,
  student_name text default '',
  content text default '',
  link_url text default '',
  submitted_at timestamptz default now(),
  grade numeric,
  feedback text default '',
  graded_at timestamptz,
  graded_by uuid references auth.users (id) on delete set null,
  unique (assignment_id, student_id)
);

-- student_id empty = the class chat (everyone on the course);
-- student_id set = private chat between that student and the instructor(s).
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  course_id text not null references public.courses (id) on delete cascade,
  student_id uuid references auth.users (id) on delete cascade,
  sender_id uuid references auth.users (id) on delete set null,
  sender_name text default '',
  sender_role text default 'student',
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz default now()
);
create index if not exists messages_thread_idx on public.messages (course_id, student_id, created_at);

-- ---------- Helper checks (used by the rules below) ----------
create or replace function public.is_course_instructor(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.course_instructors ci
    join public.profiles p on p.id = ci.instructor_id
    where ci.course_id = p_course and ci.instructor_id = auth.uid() and ci.status = 'approved'
      and p.role = 'instructor' and p.instructor_status = 'approved'
  );
$$;

-- a student who has paid for the course
create or replace function public.is_course_student(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enrollments
    where course_id = p_course and user_id = auth.uid() and status in ('paid', 'completed')
  );
$$;

create or replace function public.can_teach_or_admin(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or public.is_course_instructor(p_course);
$$;

-- ---------- Row rules ----------
alter table public.profiles enable row level security;
alter table public.course_instructors enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.messages enable row level security;

drop policy if exists "profiles own or admin" on public.profiles;
create policy "profiles own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles admin write" on public.profiles;
create policy "profiles admin write" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "course instructors read" on public.course_instructors;
create policy "course instructors read" on public.course_instructors
  for select using (instructor_id = auth.uid() or public.is_admin());
drop policy if exists "course instructors admin write" on public.course_instructors;
create policy "course instructors admin write" on public.course_instructors
  for all using (public.is_admin()) with check (public.is_admin());

-- registrations: students see their own, instructors see paid students of their courses
drop policy if exists "enrollments student own" on public.enrollments;
create policy "enrollments student own" on public.enrollments
  for select using (user_id = auth.uid());
drop policy if exists "enrollments instructor read" on public.enrollments;
create policy "enrollments instructor read" on public.enrollments
  for select using (status in ('paid', 'completed') and public.is_course_instructor(course_id));

drop policy if exists "assignments read" on public.assignments;
create policy "assignments read" on public.assignments
  for select using (public.can_teach_or_admin(course_id) or public.is_course_student(course_id));
drop policy if exists "assignments write" on public.assignments;
create policy "assignments write" on public.assignments
  for all using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));

drop policy if exists "submissions read" on public.submissions;
create policy "submissions read" on public.submissions
  for select using (
    student_id = auth.uid()
    or public.can_teach_or_admin((select a.course_id from public.assignments a where a.id = assignment_id))
  );
drop policy if exists "submissions admin write" on public.submissions;
create policy "submissions admin write" on public.submissions
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages
  for select using (
    public.can_teach_or_admin(course_id)
    or (student_id is null and public.is_course_student(course_id))
    or (student_id = auth.uid() and public.is_course_student(course_id))
  );
drop policy if exists "messages admin delete" on public.messages;
create policy "messages admin delete" on public.messages
  for delete using (public.can_teach_or_admin(course_id));

-- ---------- New accounts get a profile automatically ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  r text := case when meta->>'role' = 'instructor' then 'instructor' else 'student' end;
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
      select c.id, new.id, 'pending'
      from public.courses c
      where c.id in (select jsonb_array_elements_text(coalesce(meta->'courses', '[]'::jsonb)))
      on conflict do nothing;
    end if;
  exception when others then
    -- never block a sign-up; the profile is created on first sign-in instead
    null;
  end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Account functions ----------
-- Make sure the signed-in account has a profile (accounts made before this file was run).
create or replace function public.ensure_profile()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.profiles (id, email)
  select u.id, coalesce(u.email, '') from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
end;
$$;

-- Everything the account pages need about the signed-in person.
create or replace function public.my_profile()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'email', p.email, 'full_name', p.full_name, 'phone', p.phone, 'bio', p.bio,
    'role', p.role, 'instructor_status', p.instructor_status,
    'is_admin', public.is_admin(),
    'courses', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'status', ci.status) order by c.sort_order)
      from public.course_instructors ci join public.courses c on c.id = ci.course_id
      where ci.instructor_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p where p.id = auth.uid();
$$;

create or replace function public.update_my_profile(p_full_name text, p_phone text, p_bio text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Please enter your full name.'; end if;
  update public.profiles
     set full_name = left(trim(p_full_name), 120),
         phone = left(trim(coalesce(p_phone, '')), 40),
         bio = coalesce(left(p_bio, 2000), bio)
   where id = auth.uid();
end;
$$;

-- An instructor asks to teach more courses (the admin approves).
create or replace function public.request_courses(p_courses text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'instructor') then
    raise exception 'Only instructor accounts can ask to teach a course.';
  end if;
  insert into public.course_instructors (course_id, instructor_id, status)
  select c.id, auth.uid(), 'pending' from public.courses c where c.id = any (p_courses)
  on conflict do nothing;
end;
$$;

-- Attach a registration to the signed-in account using the private student link.
create or replace function public.claim_enrollment(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e public.enrollments;
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  select * into e from public.enrollments where access_token = p_token and length(p_token) >= 20;
  if not found then raise exception 'This student link is not valid.'; end if;
  if e.user_id is not null and e.user_id <> auth.uid() then
    raise exception 'This registration is already saved to another account.';
  end if;
  update public.enrollments set user_id = auth.uid() where id = e.id;
  perform public.ensure_profile();
  return jsonb_build_object('course_title', e.course_title);
end;
$$;

-- The student's courses (the training link only once paid).
create or replace function public.my_courses()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'enrollment_id', e.id, 'course_id', e.course_id, 'course_title', e.course_title, 'course_price', e.course_price,
    'duration', c.duration, 'format', c.format, 'status', e.status, 'created_at', e.created_at,
    'paid', e.status in ('paid', 'completed'),
    'training_link', case when e.status in ('paid', 'completed') then e.training_link else '' end,
    'session_info', case when e.status in ('paid', 'completed') then e.session_info else '' end,
    'final_grade', e.final_grade, 'final_comment', e.final_comment, 'instructor_completed', e.instructor_completed,
    'certificate_no', e.certificate_no, 'certificate_issued_at', e.certificate_issued_at,
    'access_token', e.access_token,
    'instructors', coalesce((
      select jsonb_agg(p.full_name) from public.course_instructors ci join public.profiles p on p.id = ci.instructor_id
      where ci.course_id = e.course_id and ci.status = 'approved' and p.instructor_status = 'approved'
    ), '[]'::jsonb)
  ) order by e.created_at desc), '[]'::jsonb)
  from public.enrollments e left join public.courses c on c.id = e.course_id
  where e.user_id = auth.uid() and e.status <> 'cancelled';
$$;

-- ---------- Classroom functions ----------
create or replace function public.submit_assignment(p_assignment uuid, p_content text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.assignments; s public.submissions; nm text;
begin
  select * into a from public.assignments where id = p_assignment;
  if not found then raise exception 'Assignment not found.'; end if;
  if not public.is_course_student(a.course_id) then raise exception 'You are not on this course.'; end if;
  if length(trim(coalesce(p_content, ''))) = 0 and length(trim(coalesce(p_link, ''))) = 0 then
    raise exception 'Please write your answer or add a link to your work.';
  end if;
  select * into s from public.submissions where assignment_id = p_assignment and student_id = auth.uid();
  if found and s.graded_at is not null then raise exception 'This assignment has already been graded.'; end if;
  select coalesce(nullif(full_name, ''), email) into nm from public.profiles where id = auth.uid();
  insert into public.submissions (assignment_id, student_id, student_name, content, link_url)
  values (p_assignment, auth.uid(), coalesce(nm, ''), left(coalesce(p_content, ''), 20000), left(trim(coalesce(p_link, '')), 1000))
  on conflict (assignment_id, student_id) do update
    set content = excluded.content, link_url = excluded.link_url, submitted_at = now(), student_name = excluded.student_name;
end;
$$;

create or replace function public.grade_submission(p_submission uuid, p_grade numeric, p_feedback text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.assignments;
begin
  select a2.* into a from public.submissions s join public.assignments a2 on a2.id = s.assignment_id where s.id = p_submission;
  if not found then raise exception 'Submission not found.'; end if;
  if not public.can_teach_or_admin(a.course_id) then raise exception 'Only the course instructor can grade this.'; end if;
  if p_grade is null or p_grade < 0 or p_grade > a.max_points then
    raise exception 'Grade must be between 0 and %.', a.max_points;
  end if;
  update public.submissions
     set grade = p_grade, feedback = left(coalesce(p_feedback, ''), 4000), graded_at = now(), graded_by = auth.uid()
   where id = p_submission;
end;
$$;

-- Final grade for the whole course. "Completed" tells the admin the certificate can be issued.
create or replace function public.set_course_grade(p_enrollment uuid, p_grade text, p_comment text, p_completed boolean)
returns void language plpgsql security definer set search_path = public as $$
declare e public.enrollments;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then raise exception 'Student not found.'; end if;
  if not public.can_teach_or_admin(e.course_id) then raise exception 'Only the course instructor can grade this student.'; end if;
  if e.status not in ('paid', 'completed') then raise exception 'This student has not paid yet.'; end if;
  update public.enrollments
     set final_grade = left(trim(coalesce(p_grade, '')), 40),
         final_comment = left(coalesce(p_comment, ''), 4000),
         instructor_completed = coalesce(p_completed, false),
         graded_at = now()
   where id = p_enrollment;
end;
$$;

create or replace function public.send_message(p_course text, p_student uuid, p_body text)
returns void language plpgsql security definer set search_path = public as $$
declare nm text; r text;
begin
  if length(trim(coalesce(p_body, ''))) = 0 then raise exception 'Write a message first.'; end if;
  if public.is_admin() then r := 'admin';
  elsif public.is_course_instructor(p_course) then r := 'instructor';
  elsif public.is_course_student(p_course) and (p_student is null or p_student = auth.uid()) then r := 'student';
  else raise exception 'You are not part of this conversation.';
  end if;
  if p_student is not null and r <> 'student' and not exists (
    select 1 from public.enrollments where course_id = p_course and user_id = p_student
  ) then raise exception 'That student is not on this course.'; end if;
  select coalesce(nullif(full_name, ''), email) into nm from public.profiles where id = auth.uid();
  insert into public.messages (course_id, student_id, sender_id, sender_name, sender_role, body)
  values (p_course, p_student, auth.uid(), coalesce(nm, case when r = 'admin' then 'Admin' else '' end), r, left(trim(p_body), 4000));
end;
$$;

-- ---------- Registration: attach to the account when signed in ----------
create or replace function public.enroll(
  p_course_id text, p_full_name text, p_email text, p_phone text,
  p_location text default '', p_occupation text default '', p_experience text default '',
  p_goals text default '', p_agreement text default ''
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.courses; e public.enrollments;
begin
  select * into c from public.courses where id = p_course_id and published = true;
  if not found then raise exception 'This course is not open for registration.'; end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Please enter your full name.'; end if;
  if coalesce(p_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email address.'; end if;
  if length(trim(coalesce(p_phone, ''))) < 6 then raise exception 'Please enter your phone or WhatsApp number.'; end if;
  if auth.uid() is not null and exists (
    select 1 from public.enrollments where user_id = auth.uid() and course_id = c.id and status <> 'cancelled'
  ) then raise exception 'You are already registered for this course. Open My courses to see it.'; end if;

  insert into public.enrollments (
    course_id, course_title, course_price, full_name, email, phone,
    location, occupation, experience, goals, agreement, user_id
  ) values (
    c.id, c.title, c.price,
    left(trim(p_full_name), 120), left(lower(trim(p_email)), 160), left(trim(p_phone), 40),
    left(trim(coalesce(p_location, '')), 120), left(trim(coalesce(p_occupation, '')), 160),
    left(trim(coalesce(p_experience, '')), 80), left(trim(coalesce(p_goals, '')), 1500),
    left(coalesce(p_agreement, ''), 400), auth.uid()
  ) returning * into e;
  if auth.uid() is not null then perform public.ensure_profile(); end if;

  return jsonb_build_object('token', e.access_token, 'course_title', e.course_title,
    'course_price', e.course_price, 'full_name', e.full_name, 'linked', e.user_id is not null);
end;
$$;

-- the private student page also says whether the registration is saved to an account
create or replace function public.enrollment_open(p_token text)
returns jsonb language sql security definer set search_path = public stable as $$
  select jsonb_build_object(
    'full_name', e.full_name, 'course_title', e.course_title, 'course_price', e.course_price,
    'course_id', e.course_id, 'duration', c.duration, 'format', c.format, 'status', e.status,
    'created_at', e.created_at, 'paid', e.status in ('paid', 'completed'),
    'training_link', case when e.status in ('paid', 'completed') then e.training_link else '' end,
    'session_info', case when e.status in ('paid', 'completed') then e.session_info else '' end,
    'certificate_no', e.certificate_no, 'certificate_issued_at', e.certificate_issued_at,
    'linked', e.user_id is not null
  )
  from public.enrollments e left join public.courses c on c.id = e.course_id
  where e.access_token = p_token and length(p_token) >= 20;
$$;

-- ---------- Permissions ----------
revoke all on function public.handle_new_user() from public, anon, authenticated;
do $$
declare f text;
begin
  foreach f in array array[
    'ensure_profile()', 'my_profile()', 'update_my_profile(text, text, text)', 'request_courses(text[])',
    'claim_enrollment(text)', 'my_courses()', 'submit_assignment(uuid, text, text)',
    'grade_submission(uuid, numeric, text)', 'set_course_grade(uuid, text, text, boolean)',
    'send_message(text, uuid, text)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
grant execute on function public.is_course_instructor(text) to authenticated;
grant execute on function public.is_course_student(text) to authenticated;
grant execute on function public.can_teach_or_admin(text) to authenticated;
grant execute on function public.enroll(text, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.enrollment_open(text) to anon, authenticated;

grant select, insert, update, delete on public.profiles, public.course_instructors, public.assignments,
  public.submissions, public.messages to authenticated;
revoke all on public.profiles, public.course_instructors, public.assignments, public.submissions, public.messages from anon;
