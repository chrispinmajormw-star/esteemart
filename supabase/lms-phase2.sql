-- =====================================================================
-- estemsol edu LMS, phase 2: live classes, notifications, course
-- announcements, discussions and the student dashboard.
--
-- Run AFTER lms.sql (run lms.sql again first: it now includes the
-- live-class rules). Supabase → SQL Editor → New query → Run.
-- Safe to run again.
-- =====================================================================

-- ---------- Notifications (the bell) ----------
create table if not exists public.lms_notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  course_id text references public.courses (id) on delete cascade,
  kind text not null default 'info',
  title text not null,
  body text default '',
  link text default '',
  created_at timestamptz default now(),
  read_at timestamptz
);
create index if not exists lms_notifications_user_idx on public.lms_notifications (user_id, created_at desc);
alter table public.lms_notifications enable row level security;
drop policy if exists "lms_notifications own" on public.lms_notifications;
create policy "lms_notifications own" on public.lms_notifications for select using (user_id = auth.uid());

-- reminders already sent (so nobody gets the same reminder twice)
create table if not exists public.lms_reminders_sent (
  key text primary key,
  sent_at timestamptz default now()
);
alter table public.lms_reminders_sent enable row level security;

-- WhatsApp: students can receive alerts too (only when the owner switches these templates on)
alter table public.wa_templates drop constraint if exists wa_templates_audience_check;
alter table public.wa_templates add constraint wa_templates_audience_check
  check (audience in ('owner', 'client', 'freelancer', 'student', 'test'));
insert into public.wa_templates (name, lang, audience, sort_order, active, body) values
  ('student_live_reminder', 'en', 'student', 30, false, 'Hello {{1}}, your live class "{{2}}" for {{3}} starts {{4}}. Join from your course page on estemsol edu.'),
  ('student_result', 'en', 'student', 31, false, 'Hello {{1}}, your result for "{{2}}" in {{3}}: {{4}}. Open your course on estemsol edu for details.'),
  ('student_feedback', 'en', 'student', 32, false, 'Hello {{1}}, your instructor has marked "{{2}}" in {{3}}: {{4}}. Read the feedback on estemsol edu.'),
  ('student_announcement', 'en', 'student', 33, false, 'Hello {{1}}, new announcement in {{2}}: "{{3}}". Read it on estemsol edu.')
on conflict (name) do update set audience = excluded.audience, body = excluded.body, sort_order = excluded.sort_order;
-- (active stays as the owner set it; they start switched off until Meta approves each template)

create or replace function public._lms_first(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(split_part(trim(full_name), ' ', 1), ''), 'there') from public.profiles where id = p_user;
$$;

create or replace function public._lms_when(p timestamptz)
returns text language sql stable as $$
  select to_char(p at time zone 'Africa/Blantyre', 'Dy DD Mon, HH24:MI') || ' (Malawi time)';
$$;

-- one notification (+ optional WhatsApp, if the student opted in and the template is on)
create or replace function public._lms_notify(p_user uuid, p_course text, p_kind text, p_title text, p_body text, p_link text,
                                              p_wa text default null, p_wa_params text[] default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into public.lms_notifications (user_id, course_id, kind, title, body, link)
  values (p_user, p_course, p_kind, left(p_title, 200), left(coalesce(p_body, ''), 600), coalesce(p_link, ''));
  if p_wa is not null then
    begin
      perform public._wa_user(p_user, p_wa, array[public._lms_first(p_user)] || coalesce(p_wa_params, '{}'), p_kind || ':' || p_course);
    exception when others then null;  -- WhatsApp problems never stop the in-app notification
    end;
  end if;
end;
$$;

-- every paid student of a course
create or replace function public._lms_notify_course(p_course text, p_kind text, p_title text, p_body text, p_link text,
                                                     p_wa text default null, p_wa_params text[] default null, p_except uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  for u in select distinct user_id from public.enrollments
            where course_id = p_course and user_id is not null and status in ('paid', 'completed')
              and user_id is distinct from p_except loop
    perform public._lms_notify(u, p_course, p_kind, p_title, p_body, p_link, p_wa, p_wa_params);
  end loop;
end;
$$;

create or replace function public._lms_notify_teachers(p_course text, p_kind text, p_title text, p_body text, p_link text, p_except uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare u uuid;
begin
  for u in select ci.instructor_id from public.course_instructors ci join public.profiles p on p.id = ci.instructor_id
            where ci.course_id = p_course and ci.status = 'approved' and p.instructor_status = 'approved'
              and ci.instructor_id is distinct from p_except loop
    perform public._lms_notify(u, p_course, p_kind, p_title, p_body, p_link);
  end loop;
end;
$$;

create or replace function public._lms_published(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.lms_courses where course_id = p_course and status = 'published');
$$;
create or replace function public._lms_title(p_course text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select title from public.courses where id = p_course), 'your course');
$$;
create or replace function public._lms_link(p_course text, p_item uuid default null)
returns text language sql immutable as $$
  select 'course.html?c=' || p_course || coalesce('#' || p_item::text, '');
$$;

create or replace function public.lms_my_notifications(p_limit int default 20)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('unread', 0, 'items', '[]'::jsonb); end if;
  perform public._lms_maybe_remind();
  return jsonb_build_object(
    'unread', (select count(*) from public.lms_notifications where user_id = auth.uid() and read_at is null),
    'items', coalesce((select jsonb_agg(to_jsonb(n) - 'user_id' order by n.created_at desc)
                         from (select * from public.lms_notifications where user_id = auth.uid()
                                order by created_at desc limit least(greatest(p_limit, 1), 100)) n), '[]'::jsonb));
end;
$$;

create or replace function public.lms_mark_read(p_ids bigint[] default null)
returns void language sql security definer set search_path = public as $$
  update public.lms_notifications set read_at = now()
   where user_id = auth.uid() and read_at is null and (p_ids is null or id = any (p_ids));
$$;

-- ---------- Events that create notifications ----------
-- a course opens for its students
create or replace function public._lms_on_course_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    perform public._lms_notify_course(new.course_id, 'course', 'Your course is open: ' || public._lms_title(new.course_id),
      'The online lessons are ready. Start whenever you are ready.', public._lms_link(new.course_id));
  end if;
  return new;
end;
$$;
drop trigger if exists lms_courses_notify on public.lms_courses;
create trigger lms_courses_notify after update on public.lms_courses for each row execute function public._lms_on_course_status();

-- new lessons / live classes, and changes to a live class
create or replace function public._lms_on_item()
returns trigger language plpgsql security definer set search_path = public as $$
declare st timestamptz; was timestamptz; kind_label text;
begin
  if not public._lms_published(new.course_id) or new.archived then return new; end if;
  if new.kind = 'live' then
    st := nullif(new.settings ->> 'starts_at', '')::timestamptz;
    if tg_op = 'INSERT' then
      if st is not null then
        perform public._lms_notify_course(new.course_id, 'live', 'Live class scheduled: ' || new.title,
          public._lms_title(new.course_id) || ' · ' || public._lms_when(st), public._lms_link(new.course_id, new.id));
      end if;
    else
      was := nullif(old.settings ->> 'starts_at', '')::timestamptz;
      if coalesce(new.settings ->> 'status', '') = 'cancelled' and coalesce(old.settings ->> 'status', '') <> 'cancelled' then
        perform public._lms_notify_course(new.course_id, 'live', 'Live class cancelled: ' || new.title,
          public._lms_title(new.course_id) || coalesce(' · was ' || public._lms_when(was), ''), public._lms_link(new.course_id, new.id));
      elsif coalesce(new.settings ->> 'status', '') <> 'cancelled' and st is not null and was is distinct from st then
        perform public._lms_notify_course(new.course_id, 'live',
          case when was is null then 'Live class scheduled: ' else 'Live class moved: ' end || new.title,
          public._lms_title(new.course_id) || ' · ' || public._lms_when(st), public._lms_link(new.course_id, new.id));
      elsif coalesce(new.settings ->> 'recording_url', '') <> '' and coalesce(old.settings ->> 'recording_url', '') = '' then
        perform public._lms_notify_course(new.course_id, 'live', 'Recording available: ' || new.title,
          public._lms_title(new.course_id), public._lms_link(new.course_id, new.id));
      end if;
    end if;
  elsif tg_op = 'INSERT' then
    kind_label := case new.kind when 'lesson' then 'New lesson' when 'quiz' then 'New quiz' when 'assignment' then 'New assignment' else 'New project' end;
    perform public._lms_notify_course(new.course_id, 'content', kind_label || ': ' || new.title,
      public._lms_title(new.course_id), public._lms_link(new.course_id, new.id));
  end if;
  return new;
end;
$$;
drop trigger if exists lms_items_notify on public.lms_items;
create trigger lms_items_notify after insert or update on public.lms_items for each row execute function public._lms_on_item();

-- quiz / exam results
create or replace function public._lms_on_attempt()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if new.status = 'graded' and old.status is distinct from 'graded' then
    select title into t from public.lms_items where id = new.item_id;
    if new.passed then
      perform public._lms_notify(new.user_id, new.course_id, 'result', 'Passed: ' || t || ' (' || new.percent || '%)',
        'The next part of the course is open.', public._lms_link(new.course_id, new.item_id),
        'student_result', array[t, public._lms_title(new.course_id), 'passed with ' || new.percent || '%']);
    else
      perform public._lms_notify(new.user_id, new.course_id, 'failed', 'Not passed yet: ' || t || ' (' || coalesce(new.percent, 0) || '%)',
        'Review the lessons in this module, then try again.', public._lms_link(new.course_id, new.item_id),
        'student_result', array[t, public._lms_title(new.course_id), coalesce(new.percent, 0) || '%, not passed yet']);
    end if;
  elsif new.status = 'needs_grading' and old.status = 'in_progress' then
    select title into t from public.lms_items where id = new.item_id;
    perform public._lms_notify_teachers(new.course_id, 'marking', 'Written answers to mark: ' || t,
      public._lms_title(new.course_id), 'builder.html?c=' || new.course_id || '&tab=marking');
  end if;
  return new;
end;
$$;
drop trigger if exists lms_attempts_notify on public.lms_attempts;
create trigger lms_attempts_notify after update on public.lms_attempts for each row execute function public._lms_on_attempt();

-- assignment feedback (to the student) and new work (to the instructors)
create or replace function public._lms_on_submission()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text; what text;
begin
  select title into t from public.lms_items where id = new.item_id;
  if tg_op = 'INSERT' then
    perform public._lms_notify_teachers(new.course_id, 'marking', 'New work to mark: ' || t,
      coalesce(nullif(new.student_name, ''), 'A student') || ' · ' || public._lms_title(new.course_id),
      'builder.html?c=' || new.course_id || '&tab=marking');
  elsif new.graded_at is distinct from old.graded_at and new.graded_at is not null then
    what := case new.status when 'approved' then 'approved' || coalesce(' (' || new.score || '/' || new.max_score || ')', '')
                            when 'revision' then 'revision requested'
                            else 'marked ' || coalesce(new.score || '/' || new.max_score, '') end;
    perform public._lms_notify(new.user_id, new.course_id, case when new.status = 'revision' then 'failed' else 'feedback' end,
      'Feedback on ' || t || ': ' || what, left(coalesce(new.feedback, ''), 300), public._lms_link(new.course_id, new.item_id),
      'student_feedback', array[t, public._lms_title(new.course_id), what]);
  end if;
  return new;
end;
$$;
drop trigger if exists lms_submissions_notify on public.lms_submissions;
create trigger lms_submissions_notify after insert or update on public.lms_submissions for each row execute function public._lms_on_submission();

-- certificate issued
create or replace function public._lms_on_certificate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.certificate_no is not null and old.certificate_no is null and new.user_id is not null then
    perform public._lms_notify(new.user_id, new.course_id, 'certificate', 'Your certificate is ready: ' || new.course_title,
      'Certificate ' || new.certificate_no || '. You can download and share it.', 'certificate.html?no=' || new.certificate_no);
  end if;
  return new;
end;
$$;
drop trigger if exists enrollments_certificate_notify on public.enrollments;
create trigger enrollments_certificate_notify after update on public.enrollments for each row execute function public._lms_on_certificate();

-- ---------- Reminders: live classes (24 h and 1 h before) and deadlines (48 h before) ----------
-- Runs by itself at most every 10 minutes whenever someone opens their dashboard or the bell.
-- For reminders even when nobody is online, schedule it with Supabase Cron (see LMS-SETUP.md).
create table if not exists public.lms_reminder_runs (id int primary key default 1, ran_at timestamptz);
alter table public.lms_reminder_runs enable row level security;
insert into public.lms_reminder_runs (id, ran_at) values (1, null) on conflict do nothing;

create or replace function public.lms_send_reminders()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; rkey text;
begin
  -- live classes
  for r in select i.*, nullif(i.settings ->> 'starts_at', '')::timestamptz as st
             from public.lms_items i join public.lms_courses c on c.course_id = i.course_id and c.status = 'published'
            where i.kind = 'live' and not i.archived and coalesce(i.settings ->> 'status', '') <> 'cancelled'
              and nullif(i.settings ->> 'starts_at', '')::timestamptz between now() and now() + interval '24 hours' loop
    rkey := case when r.st <= now() + interval '70 minutes' then 'live1:' else 'live24:' end || r.id || ':' || r.st;
    if not exists (select 1 from public.lms_reminders_sent where lms_reminders_sent.key = rkey) then
      insert into public.lms_reminders_sent (key) values (rkey);
      perform public._lms_notify_course(r.course_id, 'live',
        case when rkey like 'live1:%' then 'Starting soon: ' else 'Tomorrow: ' end || r.title,
        public._lms_title(r.course_id) || ' · ' || public._lms_when(r.st), public._lms_link(r.course_id, r.id),
        'student_live_reminder', array[r.title, public._lms_title(r.course_id), public._lms_when(r.st)]);
      n := n + 1;
    end if;
  end loop;
  -- assignment / project deadlines, for students who have not submitted
  for r in select i.id, i.course_id, i.title, nullif(i.settings ->> 'due_at', '')::timestamptz as due, e.user_id
             from public.lms_items i
             join public.lms_courses c on c.course_id = i.course_id and c.status = 'published'
             join public.enrollments e on e.course_id = i.course_id and e.status in ('paid', 'completed') and e.user_id is not null
            where i.kind in ('assignment', 'project') and not i.archived
              and nullif(i.settings ->> 'due_at', '')::timestamptz between now() and now() + interval '48 hours'
              and not exists (select 1 from public.lms_submissions s where s.item_id = i.id and s.user_id = e.user_id) loop
    rkey := 'due:' || r.id || ':' || r.user_id || ':' || r.due;
    if not exists (select 1 from public.lms_reminders_sent where lms_reminders_sent.key = rkey) then
      insert into public.lms_reminders_sent (key) values (rkey);
      perform public._lms_notify(r.user_id, r.course_id, 'deadline', 'Deadline soon: ' || r.title,
        'Due ' || public._lms_when(r.due) || ' · ' || public._lms_title(r.course_id), public._lms_link(r.course_id, r.id));
      n := n + 1;
    end if;
  end loop;
  update public.lms_reminder_runs set ran_at = now() where id = 1;
  return n;
end;
$$;
revoke execute on function public.lms_send_reminders() from public, anon, authenticated;

create or replace function public._lms_maybe_remind()
returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce((select ran_at from public.lms_reminder_runs where id = 1), '-infinity') < now() - interval '10 minutes' then
    perform public.lms_send_reminders();
  end if;
end;
$$;

-- ---------- Live classes: join ----------
-- Returns the meeting link only while joining is open, and records attendance.
create or replace function public.lms_join_live(p_item uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i public.lms_items; role text; w jsonb; uid uuid := auth.uid();
begin
  select * into i from public.lms_items where id = p_item;
  if not found or i.kind <> 'live' then raise exception 'Live class not found.'; end if;
  role := public._lms_course_role(i.course_id);
  if role in ('guest', 'none') then raise exception 'You are not enrolled on this course.'; end if;
  if not public.lms_item_unlocked(uid, p_item) then raise exception 'This live class is not open to you yet.'; end if;
  w := public._lms_live_window(i.settings);
  if coalesce(i.settings ->> 'url', '') = '' then raise exception 'The meeting link has not been added yet.'; end if;
  if role = 'student' then
    if (w ->> 'cancelled')::boolean then raise exception 'This live class was cancelled.'; end if;
    if not (w ->> 'open')::boolean then
      raise exception 'Joining opens at %.', public._lms_when((w ->> 'opens_at')::timestamptz);
    end if;
    insert into public.lms_progress (user_id, item_id, course_id, status, completed_at)
    values (uid, p_item, i.course_id, 'completed', now())
    on conflict (user_id, item_id) do update set status = 'completed', completed_at = coalesce(lms_progress.completed_at, now()), last_seen_at = now();
  end if;
  return jsonb_build_object('url', i.settings ->> 'url');
end;
$$;

-- ---------- Announcements ----------
create table if not exists public.lms_announcements (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  author_name text default '',
  title text not null check (length(title) between 1 and 200),
  body text not null default '' check (length(body) <= 20000),
  pinned boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists lms_announcements_course_idx on public.lms_announcements (course_id, created_at desc);
alter table public.lms_announcements enable row level security;
drop policy if exists "lms_announcements read" on public.lms_announcements;
create policy "lms_announcements read" on public.lms_announcements for select using (
  public.can_teach_or_admin(course_id) or (public.is_course_student(course_id) and public._lms_published(course_id)));
drop policy if exists "lms_announcements teach" on public.lms_announcements;
create policy "lms_announcements teach" on public.lms_announcements for all
  using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));

create or replace function public._lms_on_announcement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.author_name := coalesce(nullif(new.author_name, ''), (select coalesce(nullif(full_name, ''), 'Instructor') from public.profiles where id = auth.uid()), 'estemsol');
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists lms_announcements_author on public.lms_announcements;
create trigger lms_announcements_author before insert or update on public.lms_announcements for each row execute function public._lms_on_announcement();

create or replace function public._lms_announce_notify()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public._lms_published(new.course_id) then
    perform public._lms_notify_course(new.course_id, 'announcement', 'Announcement: ' || new.title, public._lms_title(new.course_id),
      public._lms_link(new.course_id) || '#announcements', 'student_announcement', array[public._lms_title(new.course_id), new.title]);
  end if;
  return new;
end;
$$;
drop trigger if exists lms_announcements_notify on public.lms_announcements;
create trigger lms_announcements_notify after insert on public.lms_announcements for each row execute function public._lms_announce_notify();

-- ---------- Discussions ----------
create table if not exists public.lms_threads (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  item_id uuid references public.lms_items (id) on delete set null,
  user_id uuid references auth.users (id) on delete set null,
  author_name text default '',
  author_role text default 'student' check (author_role in ('student', 'instructor')),
  title text not null,
  body text not null default '',
  pinned boolean default false,
  locked boolean default false,
  hidden boolean default false,
  answered boolean default false,
  post_count int default 0,
  created_at timestamptz default now(),
  last_post_at timestamptz default now()
);
create index if not exists lms_threads_course_idx on public.lms_threads (course_id, pinned desc, last_post_at desc);
create table if not exists public.lms_posts (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.lms_threads (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  author_name text default '',
  author_role text default 'student' check (author_role in ('student', 'instructor')),
  body text not null,
  hidden boolean default false,
  created_at timestamptz default now()
);
create index if not exists lms_posts_thread_idx on public.lms_posts (thread_id, created_at);
alter table public.lms_threads enable row level security;
alter table public.lms_posts enable row level security;
drop policy if exists "lms_threads read" on public.lms_threads;
create policy "lms_threads read" on public.lms_threads for select using (
  public.can_teach_or_admin(course_id)
  or (public.is_course_student(course_id) and public._lms_published(course_id) and (not hidden or user_id = auth.uid())));
drop policy if exists "lms_posts read" on public.lms_posts;
create policy "lms_posts read" on public.lms_posts for select using (
  public.can_teach_or_admin(course_id)
  or (public.is_course_student(course_id) and public._lms_published(course_id) and (not hidden or user_id = auth.uid())
      and not exists (select 1 from public.lms_threads t where t.id = thread_id and t.hidden and t.user_id is distinct from auth.uid())));

create or replace function public._lms_can_post(p_course text)
returns text language plpgsql security definer set search_path = public as $$
declare role text := public._lms_course_role(p_course); recent int;
begin
  if role in ('guest', 'none') then raise exception 'Only students and instructors of this course can post here.'; end if;
  if role = 'student' and not public._lms_published(p_course) then raise exception 'This course is not open yet.'; end if;
  select (select count(*) from public.lms_posts where user_id = auth.uid() and created_at > now() - interval '2 minutes')
       + (select count(*) from public.lms_threads where user_id = auth.uid() and created_at > now() - interval '2 minutes') into recent;
  if recent >= 6 then raise exception 'You are posting very quickly. Please wait a minute and try again.'; end if;
  return case when role = 'teacher' then 'instructor' else 'student' end;
end;
$$;

create or replace function public.lms_new_thread(p_course text, p_item uuid, p_title text, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare who text; nm text; tid uuid;
begin
  who := public._lms_can_post(p_course);
  p_title := trim(coalesce(p_title, '')); p_body := trim(coalesce(p_body, ''));
  if length(p_title) < 3 then raise exception 'Please write a short title for your question.'; end if;
  if length(p_title) > 200 then raise exception 'Please keep the title under 200 characters.'; end if;
  if length(p_body) > 8000 then raise exception 'Please keep your message under 8,000 characters.'; end if;
  if p_item is not null and not exists (select 1 from public.lms_items where id = p_item and course_id = p_course) then p_item := null; end if;
  select coalesce(nullif(full_name, ''), split_part(email, '@', 1)) into nm from public.profiles where id = auth.uid();
  insert into public.lms_threads (course_id, item_id, user_id, author_name, author_role, title, body)
  values (p_course, p_item, auth.uid(), coalesce(nm, ''), who, p_title, p_body) returning id into tid;
  if who = 'student' then
    perform public._lms_notify_teachers(p_course, 'discussion', 'New question: ' || p_title,
      coalesce(nm, 'A student') || ' · ' || public._lms_title(p_course), public._lms_link(p_course) || '#discussion');
  else
    perform public._lms_notify_course(p_course, 'discussion', 'New discussion from your instructor: ' || p_title,
      public._lms_title(p_course), public._lms_link(p_course) || '#discussion');
  end if;
  return tid;
end;
$$;

create or replace function public.lms_reply(p_thread uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare t public.lms_threads; who text; nm text; pid uuid; u uuid;
begin
  select * into t from public.lms_threads where id = p_thread;
  if not found then raise exception 'This discussion no longer exists.'; end if;
  who := public._lms_can_post(t.course_id);
  if t.hidden and who <> 'instructor' then raise exception 'This discussion was closed by the instructor.'; end if;
  if t.locked and who <> 'instructor' then raise exception 'This discussion is locked. Start a new question instead.'; end if;
  p_body := trim(coalesce(p_body, ''));
  if length(p_body) < 1 then raise exception 'Please write your reply.'; end if;
  if length(p_body) > 8000 then raise exception 'Please keep your reply under 8,000 characters.'; end if;
  select coalesce(nullif(full_name, ''), split_part(email, '@', 1)) into nm from public.profiles where id = auth.uid();
  insert into public.lms_posts (thread_id, course_id, user_id, author_name, author_role, body)
  values (p_thread, t.course_id, auth.uid(), coalesce(nm, ''), who, p_body) returning id into pid;
  update public.lms_threads set post_count = post_count + 1, last_post_at = now(),
         answered = answered or (who = 'instructor' and t.user_id is distinct from auth.uid())
   where id = p_thread;
  -- tell the person who asked, and everyone else who replied
  for u in select distinct x from (select t.user_id as x union select user_id from public.lms_posts where thread_id = p_thread) z
            where x is not null and x is distinct from auth.uid() loop
    perform public._lms_notify(u, t.course_id, 'discussion',
      case when who = 'instructor' then 'Your instructor replied: ' else 'New reply: ' end || t.title,
      left(p_body, 200), public._lms_link(t.course_id) || '#discussion');
  end loop;
  return pid;
end;
$$;

create or replace function public.lms_moderate(p_kind text, p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare cid text; owner uuid;
begin
  if p_kind = 'thread' then select course_id, user_id into cid, owner from public.lms_threads where id = p_id;
  else select course_id, user_id into cid, owner from public.lms_posts where id = p_id; end if;
  if cid is null then raise exception 'Not found.'; end if;
  -- the author can delete their own post; everything else is for the course's instructors
  if not public.can_teach_or_admin(cid) and not (p_action = 'delete' and owner = auth.uid()) then
    raise exception 'Only the course instructor can do this.';
  end if;
  if p_kind = 'thread' then
    case p_action
      when 'pin' then update public.lms_threads set pinned = true where id = p_id;
      when 'unpin' then update public.lms_threads set pinned = false where id = p_id;
      when 'lock' then update public.lms_threads set locked = true where id = p_id;
      when 'unlock' then update public.lms_threads set locked = false where id = p_id;
      when 'hide' then update public.lms_threads set hidden = true where id = p_id;
      when 'unhide' then update public.lms_threads set hidden = false where id = p_id;
      when 'answered' then update public.lms_threads set answered = true where id = p_id;
      when 'delete' then delete from public.lms_threads where id = p_id;
      else raise exception 'Unknown action.';
    end case;
  else
    case p_action
      when 'hide' then update public.lms_posts set hidden = true where id = p_id;
      when 'unhide' then update public.lms_posts set hidden = false where id = p_id;
      when 'delete' then
        delete from public.lms_posts where id = p_id;
        update public.lms_threads t set post_count = (select count(*) from public.lms_posts where thread_id = t.id)
         where id = (select thread_id from public.lms_posts where id = p_id) or post_count <> (select count(*) from public.lms_posts where thread_id = t.id);
      else raise exception 'Unknown action.';
    end case;
  end if;
end;
$$;

-- ---------- Student dashboard ----------
create or replace function public.lms_dashboard()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); res jsonb;
begin
  if uid is null then raise exception 'Please sign in.'; end if;
  perform public._lms_maybe_remind();
  with mine as (
    select e.course_id, co.title, co.category, coalesce(c.status, 'draft') = 'published' as open
      from public.enrollments e join public.courses co on co.id = e.course_id
      left join public.lms_courses c on c.course_id = e.course_id
     where e.user_id = uid and e.status in ('paid', 'completed')
  ), open_courses as (select * from mine where open)
  select jsonb_build_object(
    'courses', (select coalesce(jsonb_agg(jsonb_build_object(
        'course_id', m.course_id, 'title', m.title, 'category', m.category, 'open', m.open,
        'done', (select count(*) from public._lms_ordered_items(m.course_id) x where x.mandatory and public._lms_item_done(uid, x.id)),
        'total', (select count(*) from public._lms_ordered_items(m.course_id) x where x.mandatory),
        'last_seen', (select max(last_seen_at) from public.lms_progress p where p.user_id = uid and p.course_id = m.course_id),
        'next', (select jsonb_build_object('id', x.id, 'title', x.title, 'kind', x.kind) from public._lms_ordered_items(m.course_id) x
                  where x.mandatory and not public._lms_item_done(uid, x.id) order by x.ord limit 1)
      ) order by m.title), '[]'::jsonb) from mine m),
    'live', (select coalesce(jsonb_agg(jsonb_build_object(
        'item_id', i.id, 'course_id', i.course_id, 'course_title', oc.title, 'title', i.title,
        'starts_at', i.settings ->> 'starts_at', 'duration_min', coalesce(nullif(i.settings ->> 'duration_min', '')::int, 60),
        'provider', coalesce(i.settings ->> 'provider', 'other'), 'cancelled', coalesce(i.settings ->> 'status', '') = 'cancelled',
        'join', public._lms_live_window(i.settings)
      ) order by (i.settings ->> 'starts_at')::timestamptz), '[]'::jsonb)
      from public.lms_items i join open_courses oc on oc.course_id = i.course_id
     where i.kind = 'live' and not i.archived and nullif(i.settings ->> 'starts_at', '') is not null
       and (i.settings ->> 'starts_at')::timestamptz + make_interval(mins => coalesce(nullif(i.settings ->> 'duration_min', '')::int, 60) + 30) > now()
       and (i.settings ->> 'starts_at')::timestamptz < now() + interval '30 days'),
    'deadlines', (select coalesce(jsonb_agg(jsonb_build_object(
        'item_id', i.id, 'course_id', i.course_id, 'course_title', oc.title, 'title', i.title, 'kind', i.kind,
        'due_at', i.settings ->> 'due_at',
        'status', (select s.status from public.lms_submissions s where s.item_id = i.id and s.user_id = uid order by attempt_no desc limit 1),
        'unlocked', public.lms_item_unlocked(uid, i.id)
      ) order by (i.settings ->> 'due_at')::timestamptz), '[]'::jsonb)
      from public.lms_items i join open_courses oc on oc.course_id = i.course_id
     where i.kind in ('assignment', 'project') and not i.archived and nullif(i.settings ->> 'due_at', '') is not null
       and (i.settings ->> 'due_at')::timestamptz > now() - interval '7 days'
       and not exists (select 1 from public.lms_submissions s where s.item_id = i.id and s.user_id = uid and s.status in ('approved', 'graded', 'submitted'))),
    'pending', coalesce((select jsonb_agg(jsonb_build_object('item_id', s.item_id, 'course_id', s.course_id, 'title', i.title,
        'course_title', oc.title, 'submitted_at', s.submitted_at) order by s.submitted_at desc)
      from public.lms_submissions s join public.lms_items i on i.id = s.item_id join open_courses oc on oc.course_id = s.course_id
     where s.user_id = uid and s.status = 'submitted'), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(r order by r ->> 'at' desc) from (
        select jsonb_build_object('item_id', a.item_id, 'course_id', a.course_id, 'title', i.title, 'course_title', oc.title,
               'percent', a.percent, 'passed', a.passed, 'status', a.status, 'at', a.submitted_at) as r
          from public.lms_attempts a join public.lms_items i on i.id = a.item_id join open_courses oc on oc.course_id = a.course_id
         where a.user_id = uid and a.status <> 'in_progress' order by a.submitted_at desc limit 8) z), '[]'::jsonb),
    'to_review', coalesce((select jsonb_agg(jsonb_build_object('item_id', i.id, 'course_id', i.course_id, 'title', i.title,
        'course_title', oc.title, 'best', (select max(percent) from public.lms_attempts a where a.item_id = i.id and a.user_id = uid),
        'pass_mark', coalesce((i.settings ->> 'pass_mark')::numeric, 70)))
      from public.lms_items i join open_courses oc on oc.course_id = i.course_id
     where i.kind = 'quiz' and not i.archived
       and exists (select 1 from public.lms_attempts a where a.item_id = i.id and a.user_id = uid and a.status = 'graded' and not a.passed)
       and not exists (select 1 from public.lms_attempts a where a.item_id = i.id and a.user_id = uid and (a.passed or a.status = 'needs_grading'))), '[]'::jsonb),
    'feedback', coalesce((select jsonb_agg(f order by f ->> 'at' desc) from (
        select jsonb_build_object('item_id', s.item_id, 'course_id', s.course_id, 'title', i.title, 'course_title', oc.title,
               'score', s.score, 'max', s.max_score, 'status', s.status, 'feedback', s.feedback, 'at', s.graded_at) as f
          from public.lms_submissions s join public.lms_items i on i.id = s.item_id join open_courses oc on oc.course_id = s.course_id
         where s.user_id = uid and s.graded_at is not null order by s.graded_at desc limit 6) z), '[]'::jsonb),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('course_title', e.course_title, 'certificate_no', e.certificate_no,
        'issued_at', e.certificate_issued_at) order by e.certificate_issued_at desc)
      from public.enrollments e where e.user_id = uid and e.certificate_no is not null), '[]'::jsonb),
    'announcements', coalesce((select jsonb_agg(a2 order by a2 ->> 'created_at' desc) from (
        select jsonb_build_object('id', a.id, 'course_id', a.course_id, 'course_title', oc.title, 'title', a.title,
               'author_name', a.author_name, 'created_at', a.created_at) as a2
          from public.lms_announcements a join open_courses oc on oc.course_id = a.course_id
         order by a.created_at desc limit 5) z), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(h order by h ->> 'at' desc) from (
        select * from (
          select jsonb_build_object('at', p.completed_at, 'what', case when i.kind = 'live' then 'Attended' else 'Completed' end,
                 'title', i.title, 'course_id', p.course_id, 'item_id', p.item_id) as h
            from public.lms_progress p join public.lms_items i on i.id = p.item_id
           where p.user_id = uid and p.status = 'completed'
          union all
          select jsonb_build_object('at', a.submitted_at, 'what', case when a.passed then 'Passed' when a.status = 'needs_grading' then 'Submitted' else 'Attempted' end,
                 'title', i.title, 'course_id', a.course_id, 'item_id', a.item_id)
            from public.lms_attempts a join public.lms_items i on i.id = a.item_id
           where a.user_id = uid and a.status <> 'in_progress'
          union all
          select jsonb_build_object('at', s.submitted_at, 'what', 'Submitted', 'title', i.title, 'course_id', s.course_id, 'item_id', s.item_id)
            from public.lms_submissions s join public.lms_items i on i.id = s.item_id
           where s.user_id = uid
        ) all_h order by h ->> 'at' desc limit 12) z), '[]'::jsonb),
    'unread', (select count(*) from public.lms_notifications where user_id = uid and read_at is null)
  ) into res;
  return res;
end;
$$;

-- live classes of a course, for the instructor's schedule
create or replace function public.lms_live_schedule(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._lms_require_teacher(p_course);
  return coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'module_id', i.module_id, 'settings', i.settings,
      'attended', (select count(*) from public.lms_progress p where p.item_id = i.id and p.status = 'completed'))
      order by nullif(i.settings ->> 'starts_at', '')::timestamptz nulls last)
    from public.lms_items i where i.course_id = p_course and i.kind = 'live' and not i.archived), '[]'::jsonb);
end;
$$;

-- ---------- Who may call what ----------
grant execute on function public.lms_my_notifications(int) to authenticated;
grant execute on function public.lms_mark_read(bigint[]) to authenticated;
grant execute on function public.lms_join_live(uuid) to authenticated;
grant execute on function public.lms_new_thread(text, uuid, text, text) to authenticated;
grant execute on function public.lms_reply(uuid, text) to authenticated;
grant execute on function public.lms_moderate(text, uuid, text) to authenticated;
grant execute on function public.lms_dashboard() to authenticated;
grant execute on function public.lms_live_schedule(text) to authenticated;
revoke execute on function public._lms_notify(uuid, text, text, text, text, text, text, text[]) from public, anon, authenticated;
revoke execute on function public._lms_notify_course(text, text, text, text, text, text, text[], uuid) from public, anon, authenticated;
revoke execute on function public._lms_notify_teachers(text, text, text, text, text, uuid) from public, anon, authenticated;
