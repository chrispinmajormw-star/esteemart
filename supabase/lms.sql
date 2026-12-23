-- =====================================================================
-- estemsol edu LMS, phase 1: course structure, lessons, quizzes,
-- assignments, projects and strict learning progression.
--
-- Run AFTER training-academy.sql and accounts-classroom.sql.
-- Run this whole file once in Supabase → SQL Editor → New query → Run.
-- Safe to run again: it only adds tables, columns, rules and functions;
-- it never deletes courses, registrations or student work.
--
-- How it fits together
--   courses (existing)        the public catalogue (title, price, level…)
--   lms_courses               LMS settings + status (draft/review/published/archived)
--   lms_modules               modules, in order
--   lms_items                 what goes inside a module, in order:
--                             lesson | quiz | assignment | project | live
--   lms_questions             quiz questions (item_id empty = course question bank)
--   lms_progress              lessons a student finished, video position
--   lms_attempts              quiz / exam attempts (graded on the server)
--   lms_submissions           assignment and project submissions + grades
--   lms_item_versions         every earlier version of a lesson, kept automatically
--
-- Students never read lessons, questions or answers from the tables.
-- They go through the lms_* functions below, which check that they have
-- paid for the course and that the item is unlocked.
-- =====================================================================

-- ---------- Course settings and status ----------
create table if not exists public.lms_courses (
  course_id text primary key references public.courses (id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'review', 'published', 'archived')),
  description text default '',
  prerequisites text[] default '{}',
  objectives text[] default '{}',
  requirements text[] default '{}',
  tools text default '',
  study_hours text default '',
  thumbnail_url text default '',
  banner_url text default '',
  -- true = students must finish each required item before the next one opens
  sequential boolean default true,
  -- default pass marks (each quiz / assignment can override)
  quiz_pass numeric default 70 check (quiz_pass between 0 and 100),
  assignment_pass numeric default 60 check (assignment_pass between 0 and 100),
  completion_rules text[] default '{}',
  review_note text default '',
  submitted_at timestamptz,
  published_at timestamptz,
  updated_at timestamptz default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table if not exists public.lms_modules (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  title text not null default 'New module',
  summary text default '',
  outcome text default '',
  position int not null default 0,
  archived boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists lms_modules_course_idx on public.lms_modules (course_id, position);

create table if not exists public.lms_items (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  module_id uuid not null references public.lms_modules (id) on delete cascade,
  kind text not null check (kind in ('lesson', 'quiz', 'assignment', 'project', 'live')),
  title text not null default 'Untitled',
  summary text default '',
  position int not null default 0,
  mandatory boolean default true,
  -- lesson content: an ordered list of blocks (text, video, file, image, link, embed, exercise, callout)
  blocks jsonb not null default '[]'::jsonb,
  -- quiz / assignment / lesson rules (pass mark, time limit, attempts, deadline, rubric…)
  settings jsonb not null default '{}'::jsonb,
  archived boolean default false,
  version int not null default 1,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create index if not exists lms_items_module_idx on public.lms_items (module_id, position);
create index if not exists lms_items_course_idx on public.lms_items (course_id);

create table if not exists public.lms_item_versions (
  id bigint generated always as identity primary key,
  item_id uuid not null references public.lms_items (id) on delete cascade,
  version int not null,
  title text,
  summary text,
  blocks jsonb,
  settings jsonb,
  saved_at timestamptz default now(),
  saved_by uuid
);
create index if not exists lms_item_versions_item_idx on public.lms_item_versions (item_id, version desc);

create table if not exists public.lms_questions (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  -- empty = in the course question bank (quizzes can draw random questions from it)
  item_id uuid references public.lms_items (id) on delete cascade,
  type text not null default 'single'
    check (type in ('single', 'multi', 'truefalse', 'matching', 'fill', 'short', 'essay')),
  prompt text not null default '',
  image_url text default '',
  -- single/multi: [{id,text}]; matching: {left:[{id,text}], right:[{id,text}]}
  options jsonb not null default '[]'::jsonb,
  -- the answer key. NEVER sent to students before review.
  -- single/multi: {correct:[id]}; truefalse: {correct:true}; matching: {pairs:{leftId:rightId}};
  -- fill/short: {accepted:[text]} (short with no accepted answers = marked by the instructor); essay: {}
  answer jsonb not null default '{}'::jsonb,
  explanation text default '',
  points numeric not null default 1 check (points > 0),
  position int not null default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists lms_questions_item_idx on public.lms_questions (item_id, position);
create index if not exists lms_questions_course_idx on public.lms_questions (course_id);

create table if not exists public.lms_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.lms_items (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  status text not null default 'started' check (status in ('started', 'completed')),
  -- per video block: {"<blockId>": {"pos": seconds, "pct": 0-100}}
  watch jsonb not null default '{}'::jsonb,
  started_at timestamptz default now(),
  completed_at timestamptz,
  last_seen_at timestamptz default now(),
  primary key (user_id, item_id)
);
create index if not exists lms_progress_course_idx on public.lms_progress (course_id, user_id);

create table if not exists public.lms_attempts (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.lms_items (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz default now(),
  deadline timestamptz,
  submitted_at timestamptz,
  question_ids uuid[] not null default '{}',
  option_orders jsonb not null default '{}'::jsonb,
  answers jsonb not null default '{}'::jsonb,
  -- per question: {"<qid>": {"points": n, "max": n, "correct": bool|null}}
  results jsonb not null default '{}'::jsonb,
  score numeric,
  max_score numeric,
  percent numeric,
  passed boolean,
  status text not null default 'in_progress' check (status in ('in_progress', 'needs_grading', 'graded')),
  feedback text default '',
  graded_by uuid references auth.users (id) on delete set null,
  graded_at timestamptz
);
create index if not exists lms_attempts_user_idx on public.lms_attempts (user_id, item_id, started_at desc);
create index if not exists lms_attempts_course_idx on public.lms_attempts (course_id, status);

create table if not exists public.lms_submissions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.lms_items (id) on delete cascade,
  course_id text not null references public.courses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  student_name text default '',
  attempt_no int not null default 1,
  body text default '',
  link_url text default '',
  -- [{path,name,size}] in the private "lms" storage bucket
  files jsonb not null default '[]'::jsonb,
  status text not null default 'submitted' check (status in ('submitted', 'revision', 'graded', 'approved')),
  late boolean default false,
  score numeric,
  max_score numeric,
  feedback text default '',
  rubric_scores jsonb default '{}'::jsonb,
  submitted_at timestamptz default now(),
  graded_by uuid references auth.users (id) on delete set null,
  graded_at timestamptz,
  unique (item_id, user_id, attempt_no)
);
create index if not exists lms_submissions_course_idx on public.lms_submissions (course_id, status);

-- ---------- Keep every earlier version of a lesson ----------
create or replace function public._lms_item_version()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (old.blocks is distinct from new.blocks) or (old.settings is distinct from new.settings)
     or (old.title is distinct from new.title) or (old.summary is distinct from new.summary) then
    insert into public.lms_item_versions (item_id, version, title, summary, blocks, settings, saved_by)
    values (old.id, old.version, old.title, old.summary, old.blocks, old.settings, auth.uid());
    new.version := old.version + 1;
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;
drop trigger if exists lms_items_version on public.lms_items;
create trigger lms_items_version before update on public.lms_items
  for each row execute function public._lms_item_version();

-- Only the admin can publish or archive a course; instructors move it between draft and review.
create or replace function public._lms_course_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status and not public.is_admin() then
    if new.status not in ('draft', 'review') or old.status in ('published', 'archived') then
      raise exception 'Only the estemsol admin can publish, unpublish or archive a course.';
    end if;
  end if;
  if tg_op = 'INSERT' and new.status not in ('draft', 'review') and not public.is_admin() then
    new.status := 'draft';
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(auth.uid(), new.updated_by);
  return new;
end;
$$;
drop trigger if exists lms_courses_guard on public.lms_courses;
create trigger lms_courses_guard before insert or update on public.lms_courses
  for each row execute function public._lms_course_guard();

-- ---------- Access checks ----------
create or replace function public._lms_is_student(p_user uuid, p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  -- paid (or completed), and approved where the course needs approval (column added in lms-phase3.sql)
  select exists (select 1 from public.enrollments e
                  where e.course_id = p_course and e.user_id = p_user and e.status in ('paid', 'completed')
                    and coalesce(to_jsonb(e) ->> 'approval', 'not_needed') in ('not_needed', 'approved'));
$$;

-- an item counts as done for this student
create or replace function public._lms_item_done(p_user uuid, p_item uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare i public.lms_items; s public.lms_submissions; pass numeric; needs_ok boolean;
begin
  select * into i from public.lms_items where id = p_item;
  if not found then return false; end if;
  if i.kind in ('lesson', 'live') then
    return exists (select 1 from public.lms_progress where user_id = p_user and item_id = p_item and status = 'completed');
  elsif i.kind = 'quiz' then
    return exists (select 1 from public.lms_attempts where user_id = p_user and item_id = p_item and passed);
  else
    select * into s from public.lms_submissions where user_id = p_user and item_id = p_item
     order by attempt_no desc limit 1;
    if not found then return false; end if;
    needs_ok := coalesce((i.settings ->> 'requires_approval')::boolean, i.kind = 'project');
    if not needs_ok then return s.status in ('submitted', 'graded', 'approved'); end if;
    if s.status = 'approved' then return true; end if;
    if s.status = 'graded' and s.score is not null and coalesce(s.max_score, 0) > 0 then
      select coalesce((i.settings ->> 'pass_mark')::numeric, c.assignment_pass, 60) into pass
        from public.lms_courses c where c.course_id = i.course_id;
      return s.score * 100 / s.max_score >= coalesce(pass, 60);
    end if;
    return false;
  end if;
end;
$$;

-- Is this item open to this person? Instructors and admins: always.
-- Students: paid for the course, course published, and (if the course is sequential)
-- every required item before it is done.
create or replace function public.lms_item_unlocked(p_user uuid, p_item uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare i public.lms_items; m public.lms_modules; c public.lms_courses; blocker uuid;
begin
  select * into i from public.lms_items where id = p_item;
  if not found then return false; end if;
  if p_user = auth.uid() and public.can_teach_or_admin(i.course_id) then return true; end if;
  if i.archived then return false; end if;
  select * into m from public.lms_modules where id = i.module_id;
  if m.archived then return false; end if;
  select * into c from public.lms_courses where course_id = i.course_id;
  if not found or c.status <> 'published' then return false; end if;
  if not public._lms_is_student(p_user, i.course_id) then return false; end if;
  -- live classes are open to every paid student, whatever their progress
  if i.kind = 'live' then return true; end if;
  if not c.sequential then return true; end if;
  select x.id into blocker
    from public.lms_items x join public.lms_modules xm on xm.id = x.module_id
   where x.course_id = i.course_id and x.mandatory and not x.archived and not xm.archived
     and (xm.position, x.position, x.id::text) < (m.position, i.position, i.id::text)
     and not public._lms_item_done(p_user, x.id)
   limit 1;
  return blocker is null;
end;
$$;

-- ---------- Row rules ----------
alter table public.lms_courses enable row level security;
alter table public.lms_modules enable row level security;
alter table public.lms_items enable row level security;
alter table public.lms_item_versions enable row level security;
alter table public.lms_questions enable row level security;
alter table public.lms_progress enable row level security;
alter table public.lms_attempts enable row level security;
alter table public.lms_submissions enable row level security;

drop policy if exists "lms_courses read" on public.lms_courses;
create policy "lms_courses read" on public.lms_courses
  for select using (status = 'published' or public.can_teach_or_admin(course_id));
drop policy if exists "lms_courses teach write" on public.lms_courses;
create policy "lms_courses teach write" on public.lms_courses
  for all using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));

-- the content itself: only the course's instructors and the admin, directly
drop policy if exists "lms_modules teach" on public.lms_modules;
create policy "lms_modules teach" on public.lms_modules
  for all using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));
drop policy if exists "lms_items teach" on public.lms_items;
create policy "lms_items teach" on public.lms_items
  for all using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));
drop policy if exists "lms_item_versions teach" on public.lms_item_versions;
create policy "lms_item_versions teach" on public.lms_item_versions
  for select using (public.can_teach_or_admin((select course_id from public.lms_items where id = item_id)));
drop policy if exists "lms_questions teach" on public.lms_questions;
create policy "lms_questions teach" on public.lms_questions
  for all using (public.can_teach_or_admin(course_id)) with check (public.can_teach_or_admin(course_id));

-- student records: their own, or the course's instructors; changes only through the functions
drop policy if exists "lms_progress read" on public.lms_progress;
create policy "lms_progress read" on public.lms_progress
  for select using (user_id = auth.uid() or public.can_teach_or_admin(course_id));
drop policy if exists "lms_attempts read" on public.lms_attempts;
create policy "lms_attempts read" on public.lms_attempts
  for select using (public.can_teach_or_admin(course_id));
drop policy if exists "lms_submissions read" on public.lms_submissions;
create policy "lms_submissions read" on public.lms_submissions
  for select using (user_id = auth.uid() or public.can_teach_or_admin(course_id));
-- (students read their own quiz attempts through lms_open_item, which hides the answer key)

-- ---------- Small helpers ----------
create or replace function public._lms_ordered_items(p_course text)
returns table (id uuid, module_id uuid, kind text, title text, mandatory boolean, ord bigint)
language sql stable security definer set search_path = public as $$
  select i.id, i.module_id, i.kind, i.title, i.mandatory,
         row_number() over (order by m.position, i.position, i.id::text)
    from public.lms_items i join public.lms_modules m on m.id = i.module_id
   where i.course_id = p_course and not i.archived and not m.archived;
$$;

create or replace function public._lms_course_role(p_course text)
returns text language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then return 'guest'; end if;
  if public.can_teach_or_admin(p_course) then return 'teacher'; end if;
  if public._lms_is_student(auth.uid(), p_course) then return 'student'; end if;
  return 'none';
end;
$$;

-- one item's state for this student, used by the outline
create or replace function public._lms_item_state(p_user uuid, p_item uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare i public.lms_items; r jsonb := '{}'::jsonb; best numeric; s public.lms_submissions; n int;
begin
  select * into i from public.lms_items where id = p_item;
  if i.kind = 'quiz' then
    select max(percent), count(*) into best, n from public.lms_attempts
     where user_id = p_user and item_id = p_item and status <> 'in_progress';
    r := jsonb_build_object('best', best, 'attempts', n,
      'pending', exists (select 1 from public.lms_attempts where user_id = p_user and item_id = p_item and status = 'needs_grading'),
      'failed', n > 0 and not exists (select 1 from public.lms_attempts where user_id = p_user and item_id = p_item and passed)
                 and not exists (select 1 from public.lms_attempts where user_id = p_user and item_id = p_item and status = 'needs_grading'));
  elsif i.kind in ('assignment', 'project') then
    select * into s from public.lms_submissions where user_id = p_user and item_id = p_item order by attempt_no desc limit 1;
    if found then
      r := jsonb_build_object('submission', s.status, 'score', s.score, 'max', s.max_score);
    end if;
  elsif i.kind = 'lesson' then
    r := jsonb_build_object('started', exists (select 1 from public.lms_progress where user_id = p_user and item_id = p_item));
  end if;
  return r;
end;
$$;

-- ---------- Course outline (the left-hand list in the course player) ----------
create or replace function public.lms_outline(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare role text := public._lms_course_role(p_course); c public.lms_courses; co public.courses;
        mods jsonb; total int := 0; done int := 0; nxt uuid; rec record; uid uuid := auth.uid();
begin
  select * into co from public.courses where id = p_course;
  if not found then raise exception 'Course not found.'; end if;
  select * into c from public.lms_courses where course_id = p_course;
  if role = 'guest' then raise exception 'Please sign in to open this course.'; end if;
  if role = 'none' then raise exception 'You are not enrolled on this course yet, or your payment has not been confirmed.'; end if;
  if role = 'student' and (c.course_id is null or c.status <> 'published') then
    raise exception 'This course''s online lessons are not open yet. Your instructor will let you know.';
  end if;

  for rec in select * from public._lms_ordered_items(p_course) order by ord loop
    if rec.mandatory then
      total := total + 1;
      if public._lms_item_done(uid, rec.id) then done := done + 1;
      elsif nxt is null then nxt := rec.id; end if;
    end if;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id, 'title', m.title, 'summary', m.summary, 'outcome', m.outcome,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
            'id', i.id, 'kind', i.kind, 'title', i.title, 'summary', i.summary, 'mandatory', i.mandatory,
            'done', public._lms_item_done(uid, i.id),
            'unlocked', public.lms_item_unlocked(uid, i.id),
            'state', public._lms_item_state(uid, i.id),
            'has_video', exists (select 1 from jsonb_array_elements(i.blocks) b where b ->> 'type' = 'video'),
            'due_at', i.settings ->> 'due_at',
            'starts_at', i.settings ->> 'starts_at'
          ) order by i.position, i.id::text)
          from public.lms_items i where i.module_id = m.id and not i.archived), '[]'::jsonb)
    ) order by m.position, m.id::text), '[]'::jsonb)
    into mods
    from public.lms_modules m where m.course_id = p_course and not m.archived;

  return jsonb_build_object(
    'course', jsonb_build_object('id', co.id, 'title', co.title, 'category', co.category, 'level', co.level,
        'duration', co.duration, 'summary', co.summary,
        'status', coalesce(c.status, 'draft'), 'description', coalesce(c.description, ''),
        'objectives', coalesce(c.objectives, '{}'), 'prerequisites', coalesce(c.prerequisites, '{}'),
        'requirements', coalesce(c.requirements, '{}'), 'completion_rules', coalesce(c.completion_rules, '{}'),
        'sequential', coalesce(c.sequential, true), 'quiz_pass', coalesce(c.quiz_pass, 70),
        'banner_url', coalesce(c.banner_url, '')),
    'role', role,
    'modules', mods,
    'progress', jsonb_build_object('done', done, 'total', total,
        'percent', case when total = 0 then 0 else round(done * 100.0 / total) end, 'next', nxt)
  );
end;
$$;

-- ---------- Live classes: when joining is open ----------
-- settings: provider (google_meet | brigether | other), url, starts_at, duration_min,
--           join_opens_min (default 15), status (scheduled | cancelled), recording_url
create or replace function public._lms_live_window(p_settings jsonb)
returns jsonb language plpgsql stable as $$
declare st timestamptz; dur int; opens timestamptz; closes timestamptz; cancelled boolean;
begin
  st := nullif(p_settings ->> 'starts_at', '')::timestamptz;
  cancelled := coalesce(p_settings ->> 'status', 'scheduled') = 'cancelled';
  if st is null then return jsonb_build_object('open', false, 'cancelled', cancelled, 'scheduled', false); end if;
  dur := coalesce(nullif(p_settings ->> 'duration_min', '')::int, 60);
  opens := st - make_interval(mins => coalesce(nullif(p_settings ->> 'join_opens_min', '')::int, 15));
  closes := st + make_interval(mins => dur + 30);
  return jsonb_build_object('scheduled', true, 'cancelled', cancelled, 'opens_at', opens, 'closes_at', closes,
    'ends_at', st + make_interval(mins => dur),
    'open', not cancelled and now() between opens and closes, 'over', now() > closes);
end;
$$;

-- ---------- Open one item (lesson content / quiz info / assignment brief) ----------
create or replace function public.lms_open_item(p_item uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i public.lms_items; uid uuid := auth.uid(); role text; p public.lms_progress;
        attempts jsonb; subs jsonb; qcount int; pub jsonb;
begin
  select * into i from public.lms_items where id = p_item;
  if not found then raise exception 'This item no longer exists.'; end if;
  role := public._lms_course_role(i.course_id);
  if role in ('guest', 'none') then raise exception 'You are not enrolled on this course.'; end if;
  if not public.lms_item_unlocked(uid, p_item) then
    raise exception 'locked: Finish the earlier required lessons and activities first.';
  end if;

  if role = 'student' and i.kind in ('lesson', 'live') then
    insert into public.lms_progress (user_id, item_id, course_id) values (uid, p_item, i.course_id)
    on conflict (user_id, item_id) do update set last_seen_at = now();
  end if;
  select * into p from public.lms_progress where user_id = uid and item_id = p_item;

  -- settings students may see (no answer keys live here, but keep it explicit)
  pub := i.settings - 'notes_for_instructors';
  if i.kind = 'live' then
    pub := pub || jsonb_build_object('join', public._lms_live_window(i.settings));
    -- students get the meeting link only while joining is open (they use lms_join_live)
    if role = 'student' and not coalesce((public._lms_live_window(i.settings) ->> 'open')::boolean, false) then
      pub := pub - 'url';
    end if;
  end if;

  if i.kind = 'quiz' then
    select count(*) into qcount from public.lms_questions where item_id = p_item;
    select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'started_at', a.started_at, 'submitted_at', a.submitted_at,
              'percent', a.percent, 'passed', a.passed, 'status', a.status, 'feedback', a.feedback,
              'deadline', a.deadline) order by a.started_at desc), '[]'::jsonb)
      into attempts from public.lms_attempts a where a.item_id = p_item and a.user_id = uid;
  elsif i.kind in ('assignment', 'project') then
    select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'attempt_no', s.attempt_no, 'body', s.body,
              'link_url', s.link_url, 'files', s.files, 'status', s.status, 'late', s.late, 'score', s.score,
              'max_score', s.max_score, 'feedback', s.feedback, 'rubric_scores', s.rubric_scores,
              'submitted_at', s.submitted_at, 'graded_at', s.graded_at) order by s.attempt_no desc), '[]'::jsonb)
      into subs from public.lms_submissions s where s.item_id = p_item and s.user_id = uid;
  end if;

  return jsonb_build_object(
    'id', i.id, 'course_id', i.course_id, 'module_id', i.module_id, 'kind', i.kind, 'title', i.title,
    'summary', i.summary, 'mandatory', i.mandatory, 'blocks', i.blocks, 'settings', pub, 'version', i.version,
    'role', role,
    'done', public._lms_item_done(uid, p_item),
    'watch', coalesce(p.watch, '{}'::jsonb),
    'question_count', qcount,
    'attempts', coalesce(attempts, '[]'::jsonb),
    'submissions', coalesce(subs, '[]'::jsonb)
  );
end;
$$;

-- ---------- Lessons: video position and completion ----------
create or replace function public.lms_save_watch(p_item uuid, p_block text, p_pos numeric, p_pct numeric)
returns void language plpgsql security definer set search_path = public as $$
declare i public.lms_items; uid uuid := auth.uid(); prev numeric;
begin
  select * into i from public.lms_items where id = p_item;
  if not found or i.kind <> 'lesson' then return; end if;
  if public._lms_course_role(i.course_id) <> 'student' then return; end if;
  if not public.lms_item_unlocked(uid, p_item) then raise exception 'locked'; end if;
  insert into public.lms_progress (user_id, item_id, course_id) values (uid, p_item, i.course_id)
  on conflict (user_id, item_id) do nothing;
  select coalesce((watch -> p_block ->> 'pct')::numeric, 0) into prev from public.lms_progress where user_id = uid and item_id = p_item;
  update public.lms_progress
     set watch = watch || jsonb_build_object(left(p_block, 60), jsonb_build_object(
                 'pos', greatest(0, coalesce(p_pos, 0)),
                 'pct', least(100, greatest(prev, coalesce(p_pct, 0))))),
         last_seen_at = now()
   where user_id = uid and item_id = p_item;
end;
$$;

create or replace function public.lms_complete_lesson(p_item uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i public.lms_items; uid uuid := auth.uid(); need numeric; w jsonb; b jsonb; short text;
begin
  select * into i from public.lms_items where id = p_item;
  if not found or i.kind not in ('lesson', 'live') then raise exception 'This is not a lesson.'; end if;
  if public._lms_course_role(i.course_id) <> 'student' then
    return jsonb_build_object('done', true, 'preview', true);
  end if;
  if not public.lms_item_unlocked(uid, p_item) then raise exception 'locked: Finish the earlier required items first.'; end if;
  need := coalesce((i.settings ->> 'min_watch_pct')::numeric, 0);
  select watch into w from public.lms_progress where user_id = uid and item_id = p_item;
  if need > 0 then
    for b in select * from jsonb_array_elements(i.blocks) loop
      if b ->> 'type' = 'video' and coalesce((w -> (b ->> 'id') ->> 'pct')::numeric, 0) < need then
        short := coalesce(nullif(b ->> 'title', ''), 'the video');
        raise exception 'Please watch at least % percent of % before marking this lesson complete.', need, short;
      end if;
    end loop;
  end if;
  insert into public.lms_progress (user_id, item_id, course_id, status, completed_at)
  values (uid, p_item, i.course_id, 'completed', now())
  on conflict (user_id, item_id) do update set status = 'completed', completed_at = coalesce(lms_progress.completed_at, now()), last_seen_at = now();
  return jsonb_build_object('done', true);
end;
$$;

-- ---------- Quizzes and examinations ----------
create or replace function public._lms_shuffle(p jsonb)
returns jsonb language sql volatile as $$
  select coalesce(jsonb_agg(e order by random()), '[]'::jsonb) from jsonb_array_elements(p) e;
$$;

-- the questions for an attempt, without answers, in the attempt's order
create or replace function public._lms_attempt_questions(p_attempt uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q.id, 'type', q.type, 'prompt', q.prompt, 'image_url', q.image_url, 'points', q.points,
      'options', case
         when q.type in ('single', 'multi') then coalesce((
              select jsonb_agg(o order by array_position(
                       array(select jsonb_array_elements_text(a.option_orders -> q.id::text)), o ->> 'id'))
                from jsonb_array_elements(q.options) o), '[]'::jsonb)
         when q.type = 'matching' then jsonb_build_object(
              'left', coalesce(q.options -> 'left', '[]'::jsonb),
              'right', coalesce((
                select jsonb_agg(o order by array_position(
                         array(select jsonb_array_elements_text(a.option_orders -> q.id::text)), o ->> 'id'))
                  from jsonb_array_elements(q.options -> 'right') o), '[]'::jsonb))
         else '[]'::jsonb end
    ) order by array_position(a.question_ids, q.id)), '[]'::jsonb)
  from public.lms_attempts a join public.lms_questions q on q.id = any (a.question_ids)
  where a.id = p_attempt;
$$;

create or replace function public.lms_start_quiz(p_item uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i public.lms_items; uid uuid := auth.uid(); role text; a public.lms_attempts; used int; allowed int;
        draw int; limit_min numeric; qids uuid[]; orders jsonb := '{}'::jsonb; q record;
begin
  select * into i from public.lms_items where id = p_item;
  if not found or i.kind <> 'quiz' then raise exception 'Quiz not found.'; end if;
  role := public._lms_course_role(i.course_id);
  if role in ('guest', 'none') then raise exception 'You are not enrolled on this course.'; end if;
  if not public.lms_item_unlocked(uid, p_item) then raise exception 'locked: Finish the earlier required items first.'; end if;
  if exists (select 1 from public.lms_attempts where user_id = uid and item_id = p_item and passed) and role = 'student'
     and not coalesce((i.settings ->> 'allow_retake_after_pass')::boolean, false) then
    raise exception 'You have already passed this quiz.';
  end if;

  -- resume an unfinished attempt that still has time
  select * into a from public.lms_attempts
   where user_id = uid and item_id = p_item and status = 'in_progress'
   order by started_at desc limit 1;
  if found and (a.deadline is null or a.deadline > now()) then
    return jsonb_build_object('attempt_id', a.id, 'deadline', a.deadline, 'answers', a.answers,
                              'questions', public._lms_attempt_questions(a.id), 'resumed', true);
  elsif found then
    perform public.lms_submit_quiz(a.id, a.answers);   -- time ran out: mark what was saved
  end if;

  allowed := coalesce((i.settings ->> 'attempts')::int, 0);
  select count(*) into used from public.lms_attempts where user_id = uid and item_id = p_item;
  if role = 'student' and allowed > 0 and used >= allowed then
    raise exception 'You have used all % attempts for this quiz. Please contact your instructor.', allowed;
  end if;

  draw := coalesce((i.settings ->> 'draw')::int, 0);
  if draw > 0 then
    select array_agg(id) into qids from (
      select id from public.lms_questions
       where course_id = i.course_id and (item_id = p_item or (item_id is null and coalesce(i.settings ->> 'use_bank', 'false') = 'true'))
       order by random() limit draw) x;
  elsif coalesce((i.settings ->> 'shuffle_questions')::boolean, false) then
    select array_agg(id order by random()) into qids from public.lms_questions where item_id = p_item;
  else
    select array_agg(id order by position, created_at) into qids from public.lms_questions where item_id = p_item;
  end if;
  if qids is null or array_length(qids, 1) is null then
    raise exception 'This quiz has no questions yet. Your instructor has been asked to add them.';
  end if;

  for q in select * from public.lms_questions where id = any (qids) loop
    if q.type in ('single', 'multi') then
      orders := orders || jsonb_build_object(q.id::text, (
        select jsonb_agg(o ->> 'id' order by case when coalesce((i.settings ->> 'shuffle_options')::boolean, false) then random() else 0 end, ord)
          from jsonb_array_elements(q.options) with ordinality as t(o, ord)));
    elsif q.type = 'matching' then
      orders := orders || jsonb_build_object(q.id::text, (
        select jsonb_agg(o ->> 'id' order by random()) from jsonb_array_elements(q.options -> 'right') o));
    end if;
  end loop;

  limit_min := coalesce((i.settings ->> 'time_limit_min')::numeric, 0);
  insert into public.lms_attempts (item_id, course_id, user_id, question_ids, option_orders, deadline)
  values (p_item, i.course_id, uid, qids, orders,
          case when limit_min > 0 then now() + make_interval(secs => (limit_min * 60)::int) end)
  returning * into a;
  return jsonb_build_object('attempt_id', a.id, 'deadline', a.deadline, 'answers', '{}'::jsonb,
                            'questions', public._lms_attempt_questions(a.id), 'resumed', false);
end;
$$;

-- autosave answers while the student works
create or replace function public.lms_save_answers(p_attempt uuid, p_answers jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.lms_attempts set answers = coalesce(p_answers, '{}'::jsonb)
   where id = p_attempt and user_id = auth.uid() and status = 'in_progress'
     and (deadline is null or deadline > now() - interval '30 seconds');
end;
$$;

create or replace function public._lms_norm(t text)
returns text language sql immutable as $$
  select regexp_replace(lower(trim(coalesce(t, ''))), '\s+', ' ', 'g');
$$;

create or replace function public.lms_submit_quiz(p_attempt uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.lms_attempts; i public.lms_items; q public.lms_questions; ans jsonb; got numeric; mx numeric := 0;
        total numeric := 0; res jsonb := '{}'::jsonb; manual boolean := false; pass numeric; pct numeric;
        corr jsonb; given jsonb; ok boolean; n int; hits int; review text; showkey boolean; rev jsonb;
begin
  select * into a from public.lms_attempts where id = p_attempt;
  if not found or a.user_id <> auth.uid() then raise exception 'Attempt not found.'; end if;
  if a.status <> 'in_progress' then raise exception 'This attempt has already been submitted.'; end if;
  select * into i from public.lms_items where id = a.item_id;
  -- after the time limit (plus a minute of grace) only the autosaved answers count
  ans := case when a.deadline is not null and now() > a.deadline + interval '60 seconds'
              then a.answers else coalesce(p_answers, a.answers) end;

  for q in select * from public.lms_questions where id = any (a.question_ids) loop
    mx := mx + q.points; got := 0; ok := null;
    given := ans -> q.id::text;
    if q.type = 'single' then
      ok := given is not null and (q.answer -> 'correct') ? (given #>> '{}');
      got := case when ok then q.points else 0 end;
    elsif q.type = 'multi' then
      ok := given is not null and jsonb_typeof(given) = 'array'
            and (select coalesce(array_agg(x order by x), '{}') from jsonb_array_elements_text(given) x)
              = (select coalesce(array_agg(x order by x), '{}') from jsonb_array_elements_text(q.answer -> 'correct') x);
      got := case when ok then q.points else 0 end;
    elsif q.type = 'truefalse' then
      ok := given is not null and jsonb_typeof(given) = 'boolean' and given = (q.answer -> 'correct');
      got := case when ok then q.points else 0 end;
    elsif q.type = 'matching' then
      select count(*) into n from jsonb_object_keys(coalesce(q.answer -> 'pairs', '{}'::jsonb));
      select count(*) into hits from jsonb_each_text(coalesce(q.answer -> 'pairs', '{}'::jsonb)) p
       where given is not null and jsonb_typeof(given) = 'object' and given ->> p.key = p.value;
      got := case when n = 0 then 0 else round(q.points * hits / n, 2) end;
      ok := n > 0 and hits = n;
    elsif q.type in ('fill', 'short') and jsonb_array_length(coalesce(q.answer -> 'accepted', '[]'::jsonb)) > 0 then
      ok := exists (select 1 from jsonb_array_elements_text(q.answer -> 'accepted') x
                     where public._lms_norm(x) = public._lms_norm(given #>> '{}'));
      got := case when ok then q.points else 0 end;
    else
      manual := true; got := null;   -- essay, or short answer marked by the instructor
    end if;
    total := total + coalesce(got, 0);
    res := res || jsonb_build_object(q.id::text, jsonb_build_object('points', got, 'max', q.points, 'correct', ok));
  end loop;

  pass := coalesce((i.settings ->> 'pass_mark')::numeric,
                   (select quiz_pass from public.lms_courses where course_id = i.course_id), 70);
  pct := case when mx = 0 then 0 else round(total * 100 / mx, 1) end;
  update public.lms_attempts
     set answers = ans, results = res, score = total, max_score = mx, percent = case when manual then null else pct end,
         passed = case when manual then null else pct >= pass end,
         status = case when manual then 'needs_grading' else 'graded' end,
         submitted_at = now(), graded_at = case when manual then null else now() end
   where id = p_attempt
   returning * into a;

  -- what the student may see now
  review := coalesce(i.settings ->> 'review', 'after_submit');
  showkey := not manual and (review = 'after_submit' or (review = 'after_pass' and a.passed));
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', q2.id, 'prompt', q2.prompt, 'type', q2.type,
      'points', res -> q2.id::text -> 'points', 'max', q2.points, 'correct', res -> q2.id::text -> 'correct',
      'your_answer', ans -> q2.id::text,
      'answer', case when showkey then q2.answer end,
      'options', case when showkey then q2.options end,
      'explanation', case when showkey then q2.explanation end
    ) order by array_position(a.question_ids, q2.id)), '[]'::jsonb)
    into rev from public.lms_questions q2 where q2.id = any (a.question_ids);

  return jsonb_build_object('attempt_id', a.id, 'status', a.status, 'score', a.score, 'max_score', a.max_score,
    'percent', a.percent, 'passed', a.passed, 'pass_mark', pass, 'review', rev, 'show_key', showkey,
    'attempts_used', (select count(*) from public.lms_attempts where user_id = a.user_id and item_id = a.item_id),
    'attempts_allowed', coalesce((i.settings ->> 'attempts')::int, 0));
end;
$$;

-- instructor marks the written answers of an attempt
create or replace function public.lms_grade_attempt(p_attempt uuid, p_points jsonb, p_feedback text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.lms_attempts; i public.lms_items; q public.lms_questions; res jsonb; pts numeric; total numeric := 0;
        pass numeric; pct numeric;
begin
  select * into a from public.lms_attempts where id = p_attempt;
  if not found then raise exception 'Attempt not found.'; end if;
  if not public.can_teach_or_admin(a.course_id) then raise exception 'Only the course instructor can mark this.'; end if;
  if a.status = 'in_progress' then raise exception 'The student has not submitted this attempt yet.'; end if;
  select * into i from public.lms_items where id = a.item_id;
  res := a.results;
  for q in select * from public.lms_questions where id = any (a.question_ids) loop
    if p_points ? q.id::text then
      pts := (p_points ->> q.id::text)::numeric;
      if pts < 0 or pts > q.points then raise exception 'Marks for a question must be between 0 and %.', q.points; end if;
      res := jsonb_set(res, array[q.id::text], jsonb_build_object('points', pts, 'max', q.points, 'correct', pts >= q.points));
    end if;
    if (res -> q.id::text ->> 'points') is null then
      raise exception 'Please give marks for every written answer.';
    end if;
    total := total + (res -> q.id::text ->> 'points')::numeric;
  end loop;
  pass := coalesce((i.settings ->> 'pass_mark')::numeric, (select quiz_pass from public.lms_courses where course_id = i.course_id), 70);
  pct := case when a.max_score > 0 then round(total * 100 / a.max_score, 1) else 0 end;
  update public.lms_attempts
     set results = res, score = total, percent = pct, passed = pct >= pass, status = 'graded',
         feedback = left(coalesce(p_feedback, ''), 4000), graded_by = auth.uid(), graded_at = now()
   where id = p_attempt;
  return jsonb_build_object('percent', pct, 'passed', pct >= pass);
end;
$$;

-- ---------- Assignments and projects ----------
create or replace function public.lms_submit_work(p_item uuid, p_body text, p_link text, p_files jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare i public.lms_items; uid uuid := auth.uid(); s public.lms_submissions; due timestamptz; late boolean := false;
        policy text; allow boolean; maxre int; nm text; f jsonb; prefix text; types jsonb; mx numeric;
begin
  select * into i from public.lms_items where id = p_item;
  if not found or i.kind not in ('assignment', 'project') then raise exception 'Assignment not found.'; end if;
  if public._lms_course_role(i.course_id) <> 'student' then raise exception 'Only enrolled students submit work.'; end if;
  if not public.lms_item_unlocked(uid, p_item) then raise exception 'locked: Finish the earlier required items first.'; end if;

  p_body := left(coalesce(p_body, ''), 30000);
  p_link := left(trim(coalesce(p_link, '')), 1000);
  p_files := coalesce(p_files, '[]'::jsonb);
  if p_link <> '' and p_link !~* '^https?://' then raise exception 'The link must start with http:// or https://'; end if;
  if length(trim(p_body)) = 0 and p_link = '' and jsonb_array_length(p_files) = 0 then
    raise exception 'Please add your file, written answer or link before submitting.';
  end if;
  types := coalesce(i.settings -> 'submission_types', '["file","text","link"]'::jsonb);
  if jsonb_array_length(p_files) > 0 and not types ? 'file' then raise exception 'This assignment does not take file uploads.'; end if;
  if p_link <> '' and not types ? 'link' then raise exception 'This assignment does not take links.'; end if;
  if jsonb_array_length(p_files) > 10 then raise exception 'Please attach at most 10 files.'; end if;
  prefix := 'submissions/' || i.course_id || '/' || uid::text || '/';
  for f in select * from jsonb_array_elements(p_files) loop
    if coalesce(f ->> 'path', '') not like prefix || '%' then raise exception 'File upload not recognised. Please upload again.'; end if;
  end loop;

  due := nullif(i.settings ->> 'due_at', '')::timestamptz;
  policy := coalesce(i.settings ->> 'late', 'accept_flag');
  if due is not null and now() > due then
    if policy = 'reject' then raise exception 'The deadline for this assignment has passed.'; end if;
    late := true;
  end if;

  select * into s from public.lms_submissions where item_id = p_item and user_id = uid order by attempt_no desc limit 1;
  select coalesce(nullif(full_name, ''), email) into nm from public.profiles where id = uid;
  mx := coalesce((i.settings ->> 'max_points')::numeric, 100);

  if found and s.status = 'approved' then raise exception 'This work has already been approved.'; end if;
  if found and s.status = 'submitted' then
    -- not marked yet: replace the submission
    update public.lms_submissions set body = p_body, link_url = p_link, files = p_files, submitted_at = now(), late = late
     where id = s.id returning * into s;
  else
    if found then
      allow := coalesce((i.settings ->> 'allow_resubmit')::boolean, true);
      maxre := coalesce((i.settings ->> 'max_resubmits')::int, 2);
      if s.status = 'graded' and not allow then raise exception 'This assignment does not allow resubmission.'; end if;
      if s.status = 'graded' and s.attempt_no > maxre then
        raise exception 'You have used all your resubmissions. Please contact your instructor.';
      end if;
    end if;
    insert into public.lms_submissions (item_id, course_id, user_id, student_name, attempt_no, body, link_url, files, late, max_score)
    values (p_item, i.course_id, uid, coalesce(nm, ''), coalesce(s.attempt_no, 0) + 1, p_body, p_link, p_files, late, mx)
    returning * into s;
  end if;
  return jsonb_build_object('id', s.id, 'attempt_no', s.attempt_no, 'status', s.status, 'late', s.late,
                            'submitted_at', s.submitted_at, 'done', public._lms_item_done(uid, p_item));
end;
$$;

-- decision: 'grade' (score + feedback), 'approve' (passes the gate), 'revision' (send back)
create or replace function public.lms_grade_work(p_submission uuid, p_score numeric, p_feedback text, p_decision text, p_rubric jsonb default '{}'::jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare s public.lms_submissions; i public.lms_items;
begin
  select * into s from public.lms_submissions where id = p_submission;
  if not found then raise exception 'Submission not found.'; end if;
  if not public.can_teach_or_admin(s.course_id) then raise exception 'Only the course instructor can mark this.'; end if;
  select * into i from public.lms_items where id = s.item_id;
  if p_decision not in ('grade', 'approve', 'revision') then raise exception 'Unknown decision.'; end if;
  if p_score is not null and (p_score < 0 or p_score > coalesce(s.max_score, 100)) then
    raise exception 'Score must be between 0 and %.', coalesce(s.max_score, 100);
  end if;
  if p_decision = 'revision' and length(trim(coalesce(p_feedback, ''))) = 0 then
    raise exception 'Tell the student what to change when you ask for a revision.';
  end if;
  update public.lms_submissions
     set score = p_score, feedback = left(coalesce(p_feedback, ''), 8000), rubric_scores = coalesce(p_rubric, '{}'::jsonb),
         status = case p_decision when 'approve' then 'approved' when 'revision' then 'revision' else 'graded' end,
         graded_by = auth.uid(), graded_at = now()
   where id = p_submission;
end;
$$;

-- ---------- Course builder helpers (instructors and admin) ----------
create or replace function public._lms_require_teacher(p_course text)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_teach_or_admin(p_course) then
    raise exception 'Only this course''s instructors and the estemsol admin can change it.';
  end if;
end;
$$;

-- everything the builder needs in one call (with answer keys: teachers only)
create or replace function public.lms_builder_load(p_course text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare co public.courses;
begin
  perform public._lms_require_teacher(p_course);
  select * into co from public.courses where id = p_course;
  if not found then raise exception 'Course not found.'; end if;
  insert into public.lms_courses (course_id) values (p_course) on conflict do nothing;
  return jsonb_build_object(
    'course', to_jsonb(co),
    'settings', (select to_jsonb(c) from public.lms_courses c where c.course_id = p_course),
    'is_admin', public.is_admin(),
    'modules', coalesce((select jsonb_agg(to_jsonb(m) order by m.position, m.created_at)
                           from public.lms_modules m where m.course_id = p_course and not m.archived), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.position, i.created_at)
                         from public.lms_items i where i.course_id = p_course and not i.archived), '[]'::jsonb),
    'questions', coalesce((select jsonb_agg(to_jsonb(q) order by q.position, q.created_at)
                             from public.lms_questions q where q.course_id = p_course), '[]'::jsonb),
    'students', (select count(*) from public.enrollments where course_id = p_course and status in ('paid', 'completed'))
  );
end;
$$;

create or replace function public.lms_reorder(p_course text, p_kind text, p_ids uuid[], p_module uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare k int;
begin
  perform public._lms_require_teacher(p_course);
  for k in 1 .. coalesce(array_length(p_ids, 1), 0) loop
    if p_kind = 'module' then
      update public.lms_modules set position = k, updated_at = now() where id = p_ids[k] and course_id = p_course;
    else
      update public.lms_items set position = k, module_id = coalesce(p_module, module_id)
       where id = p_ids[k] and course_id = p_course;
    end if;
  end loop;
end;
$$;

create or replace function public.lms_duplicate_item(p_item uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare i public.lms_items; nid uuid;
begin
  select * into i from public.lms_items where id = p_item;
  if not found then raise exception 'Item not found.'; end if;
  perform public._lms_require_teacher(i.course_id);
  update public.lms_items set position = position + 1 where module_id = i.module_id and position > i.position;
  insert into public.lms_items (course_id, module_id, kind, title, summary, position, mandatory, blocks, settings)
  values (i.course_id, i.module_id, i.kind, i.title || ' (copy)', i.summary, i.position + 1, i.mandatory, i.blocks, i.settings)
  returning id into nid;
  insert into public.lms_questions (course_id, item_id, type, prompt, image_url, options, answer, explanation, points, position)
  select course_id, nid, type, prompt, image_url, options, answer, explanation, points, position
    from public.lms_questions where item_id = p_item;
  return nid;
end;
$$;

create or replace function public.lms_duplicate_module(p_module uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare m public.lms_modules; nid uuid; it public.lms_items; nitem uuid;
begin
  select * into m from public.lms_modules where id = p_module;
  if not found then raise exception 'Module not found.'; end if;
  perform public._lms_require_teacher(m.course_id);
  update public.lms_modules set position = position + 1 where course_id = m.course_id and position > m.position;
  insert into public.lms_modules (course_id, title, summary, outcome, position)
  values (m.course_id, m.title || ' (copy)', m.summary, m.outcome, m.position + 1) returning id into nid;
  for it in select * from public.lms_items where module_id = p_module and not archived order by position loop
    insert into public.lms_items (course_id, module_id, kind, title, summary, position, mandatory, blocks, settings)
    values (it.course_id, nid, it.kind, it.title, it.summary, it.position, it.mandatory, it.blocks, it.settings)
    returning id into nitem;
    insert into public.lms_questions (course_id, item_id, type, prompt, image_url, options, answer, explanation, points, position)
    select course_id, nitem, type, prompt, image_url, options, answer, explanation, points, position
      from public.lms_questions where item_id = it.id;
  end loop;
  return nid;
end;
$$;

-- Remove a module or item. If any student has progress, attempts or submissions on it,
-- it is archived (hidden) instead, so their records stay safe.
create or replace function public.lms_remove(p_kind text, p_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare cid text; used boolean;
begin
  if p_kind = 'module' then
    select course_id into cid from public.lms_modules where id = p_id;
    if cid is null then raise exception 'Not found.'; end if;
    perform public._lms_require_teacher(cid);
    used := exists (select 1 from public.lms_items i where i.module_id = p_id and (
              exists (select 1 from public.lms_progress where item_id = i.id)
           or exists (select 1 from public.lms_attempts where item_id = i.id)
           or exists (select 1 from public.lms_submissions where item_id = i.id)));
    if used then
      update public.lms_modules set archived = true where id = p_id;
      update public.lms_items set archived = true where module_id = p_id;
      return 'archived';
    end if;
    delete from public.lms_modules where id = p_id;
    return 'deleted';
  else
    select course_id into cid from public.lms_items where id = p_id;
    if cid is null then raise exception 'Not found.'; end if;
    perform public._lms_require_teacher(cid);
    used := exists (select 1 from public.lms_progress where item_id = p_id)
         or exists (select 1 from public.lms_attempts where item_id = p_id)
         or exists (select 1 from public.lms_submissions where item_id = p_id);
    if used then
      update public.lms_items set archived = true where id = p_id;
      return 'archived';
    end if;
    delete from public.lms_items where id = p_id;
    return 'deleted';
  end if;
end;
$$;

-- what still needs doing before a course can go live
create or replace function public.lms_check_course(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare problems jsonb := '[]'::jsonb; warnings jsonb := '[]'::jsonb; r record; n int;
begin
  perform public._lms_require_teacher(p_course);
  select count(*) into n from public.lms_modules where course_id = p_course and not archived;
  if n = 0 then problems := problems || jsonb_build_array('The course has no modules yet.'); end if;
  for r in select i.*, m.title as mtitle from public.lms_items i join public.lms_modules m on m.id = i.module_id
            where i.course_id = p_course and not i.archived and not m.archived order by m.position, i.position loop
    if r.kind = 'quiz' and not exists (select 1 from public.lms_questions where item_id = r.id)
       and coalesce((r.settings ->> 'draw')::int, 0) = 0 then
      if r.mandatory then
        problems := problems || jsonb_build_array(format('%s → "%s" is a required quiz with no questions.', r.mtitle, r.title));
      else
        warnings := warnings || jsonb_build_array(format('%s → "%s" has no questions.', r.mtitle, r.title));
      end if;
    elsif r.kind = 'lesson' and jsonb_array_length(r.blocks) = 0 then
      warnings := warnings || jsonb_build_array(format('%s → lesson "%s" has no content yet.', r.mtitle, r.title));
    elsif r.kind in ('assignment', 'project') and jsonb_array_length(r.blocks) = 0 and coalesce(r.summary, '') = '' then
      warnings := warnings || jsonb_build_array(format('%s → "%s" has no instructions.', r.mtitle, r.title));
    elsif r.kind = 'live' and coalesce(r.settings ->> 'url', '') = '' then
      warnings := warnings || jsonb_build_array(format('%s → live class "%s" has no meeting link.', r.mtitle, r.title));
    end if;
  end loop;
  -- starter drafts written from the curriculum that the instructor has not reviewed yet
  select count(*) into n from public.lms_items i join public.lms_modules m on m.id = i.module_id
   where i.course_id = p_course and not i.archived and not m.archived and coalesce((i.settings ->> 'starter')::boolean, false);
  if n > 0 then
    warnings := warnings || jsonb_build_array(format('%s item%s still the unreviewed starter draft from the curriculum (blue dot). Review each one and press "Mark as reviewed".', n, case when n = 1 then ' is' else 's are' end));
  end if;
  return jsonb_build_object('problems', problems, 'warnings', warnings);
end;
$$;

-- move a course between draft / review (instructors) and published / archived (admin)
create or replace function public.lms_set_status(p_course text, p_status text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare chk jsonb;
begin
  perform public._lms_require_teacher(p_course);
  if p_status not in ('draft', 'review', 'published', 'archived') then raise exception 'Unknown status.'; end if;
  insert into public.lms_courses (course_id) values (p_course) on conflict do nothing;
  if p_status in ('review', 'published') then
    chk := public.lms_check_course(p_course);
    if jsonb_array_length(chk -> 'problems') > 0 then
      raise exception 'Fix these first: %', (select string_agg(x, ' ') from jsonb_array_elements_text(chk -> 'problems') x);
    end if;
  end if;
  update public.lms_courses
     set status = p_status,
         review_note = case when p_status in ('draft', 'review') and public.is_admin() then left(coalesce(p_note, ''), 2000) else review_note end,
         submitted_at = case when p_status = 'review' then now() else submitted_at end,
         published_at = case when p_status = 'published' then now() else published_at end
   where course_id = p_course;
  return jsonb_build_object('status', p_status);
end;
$$;

-- the instructor's (or admin's) list of courses with LMS status
create or replace function public.lms_my_teaching()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', co.id, 'title', co.title, 'category', co.category,
      'status', coalesce(c.status, 'draft'), 'review_note', coalesce(c.review_note, ''),
      'modules', (select count(*) from public.lms_modules m where m.course_id = co.id and not m.archived),
      'lessons', (select count(*) from public.lms_items i where i.course_id = co.id and i.kind = 'lesson' and not i.archived),
      'filled', (select count(*) from public.lms_items i where i.course_id = co.id and i.kind = 'lesson' and not i.archived and jsonb_array_length(i.blocks) > 0),
      'students', (select count(*) from public.enrollments e where e.course_id = co.id and e.status in ('paid', 'completed')),
      'to_mark', (select count(*) from public.lms_submissions s where s.course_id = co.id and s.status = 'submitted')
               + (select count(*) from public.lms_attempts a where a.course_id = co.id and a.status = 'needs_grading'),
      'updated_at', c.updated_at
    ) order by co.sort_order, co.title), '[]'::jsonb)
  from public.courses co left join public.lms_courses c on c.course_id = co.id
  where public.is_admin() or public.is_course_instructor(co.id);
$$;

-- work waiting to be marked (instructor grading queue)
create or replace function public.lms_marking_queue(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public._lms_require_teacher(p_course);
  return jsonb_build_object(
    'submissions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'item_id', s.item_id, 'item_title', i.title, 'kind', i.kind, 'student', s.student_name,
        'attempt_no', s.attempt_no, 'body', s.body, 'link_url', s.link_url, 'files', s.files, 'status', s.status,
        'late', s.late, 'score', s.score, 'max_score', s.max_score, 'feedback', s.feedback,
        'rubric', i.settings -> 'rubric', 'rubric_scores', s.rubric_scores, 'submitted_at', s.submitted_at)
        order by (s.status = 'submitted') desc, s.submitted_at)
      from public.lms_submissions s join public.lms_items i on i.id = s.item_id
      where s.course_id = p_course
        and s.attempt_no = (select max(attempt_no) from public.lms_submissions s2 where s2.item_id = s.item_id and s2.user_id = s.user_id)), '[]'::jsonb),
    'attempts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', a.id, 'item_title', i.title, 'student', coalesce(nullif(p.full_name, ''), p.email), 'submitted_at', a.submitted_at,
        'results', a.results, 'answers', a.answers,
        'questions', (select jsonb_agg(jsonb_build_object('id', q.id, 'type', q.type, 'prompt', q.prompt, 'points', q.points,
                         'answer', q.answer, 'explanation', q.explanation) order by array_position(a.question_ids, q.id))
                        from public.lms_questions q where q.id = any (a.question_ids))) order by a.submitted_at)
      from public.lms_attempts a join public.lms_items i on i.id = a.item_id left join public.profiles p on p.id = a.user_id
      where a.course_id = p_course and a.status = 'needs_grading'), '[]'::jsonb)
  );
end;
$$;

-- student progress table for the instructor
create or replace function public.lms_course_students(p_course text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare total int;
begin
  perform public._lms_require_teacher(p_course);
  select count(*) into total from public._lms_ordered_items(p_course) where mandatory;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'user_id', e.user_id, 'name', e.full_name, 'email', e.email, 'status', e.status,
      'done', (select count(*) from public._lms_ordered_items(p_course) x where x.mandatory and public._lms_item_done(e.user_id, x.id)),
      'total', total,
      'last_seen', (select max(last_seen_at) from public.lms_progress pr where pr.user_id = e.user_id and pr.course_id = p_course),
      'failed_quizzes', (select count(distinct a.item_id) from public.lms_attempts a where a.user_id = e.user_id and a.course_id = p_course
                          and a.status = 'graded' and not a.passed
                          and not exists (select 1 from public.lms_attempts b where b.user_id = a.user_id and b.item_id = a.item_id and b.passed)),
      'pending', (select count(*) from public.lms_submissions s where s.user_id = e.user_id and s.course_id = p_course and s.status = 'submitted')
    ) order by e.full_name)
    from public.enrollments e
   where e.course_id = p_course and e.user_id is not null and e.status in ('paid', 'completed')), '[]'::jsonb);
end;
$$;

-- the student's LMS courses (for the student dashboard)
create or replace function public.lms_my_learning()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x ->> 'last_seen' desc nulls last), '[]'::jsonb) from (
    select jsonb_build_object(
      'course_id', e.course_id, 'title', co.title, 'category', co.category,
      'open', coalesce(c.status, 'draft') = 'published',
      'done', (select count(*) from public._lms_ordered_items(e.course_id) x where x.mandatory and public._lms_item_done(auth.uid(), x.id)),
      'total', (select count(*) from public._lms_ordered_items(e.course_id) x where x.mandatory),
      'last_seen', (select max(last_seen_at) from public.lms_progress p where p.user_id = auth.uid() and p.course_id = e.course_id),
      'last_item', (select i.title from public.lms_progress p join public.lms_items i on i.id = p.item_id
                     where p.user_id = auth.uid() and p.course_id = e.course_id order by p.last_seen_at desc limit 1)
    ) as x
    from public.enrollments e join public.courses co on co.id = e.course_id
    left join public.lms_courses c on c.course_id = e.course_id
    where e.user_id = auth.uid() and e.status in ('paid', 'completed')
  ) t;
$$;

-- ---------- Files: private "lms" bucket (50 MB per file on the free plan) ----------
--   course/<course>/<item>/<file>               lesson files, readable once that item is unlocked
--   submissions/<course>/<student>/<file>       student work: the student and the course's instructors
insert into storage.buckets (id, name, public, file_size_limit)
values ('lms', 'lms', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

create or replace function public._lms_file_readable(p_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare parts text[] := string_to_array(p_name, '/'); item uuid;
begin
  if array_length(parts, 1) < 4 then return false; end if;
  if public.can_teach_or_admin(parts[2]) then return true; end if;
  if parts[1] = 'submissions' then
    return parts[3] = auth.uid()::text;
  elsif parts[1] = 'course' and parts[3] = 'media' then
    -- course banner / thumbnail: any student of the course
    return public._lms_is_student(auth.uid(), parts[2]);
  elsif parts[1] = 'course' then
    begin item := parts[3]::uuid; exception when others then return false; end;
    return exists (select 1 from public.lms_items where id = item and course_id = parts[2])
       and public.lms_item_unlocked(auth.uid(), item);
  end if;
  return false;
end;
$$;

create or replace function public._lms_file_writable(p_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare parts text[] := string_to_array(p_name, '/');
begin
  if array_length(parts, 1) < 4 then return false; end if;
  if parts[1] = 'course' then return public.can_teach_or_admin(parts[2]); end if;
  if parts[1] = 'submissions' then
    return parts[3] = auth.uid()::text and public._lms_is_student(auth.uid(), parts[2]);
  end if;
  return false;
end;
$$;

drop policy if exists "lms files read" on storage.objects;
create policy "lms files read" on storage.objects
  for select using (bucket_id = 'lms' and public._lms_file_readable(name));
drop policy if exists "lms files upload" on storage.objects;
create policy "lms files upload" on storage.objects
  for insert with check (bucket_id = 'lms' and public._lms_file_writable(name));
drop policy if exists "lms files change" on storage.objects;
create policy "lms files change" on storage.objects
  for update using (bucket_id = 'lms' and public._lms_file_writable(name));
drop policy if exists "lms files delete" on storage.objects;
create policy "lms files delete" on storage.objects
  for delete using (bucket_id = 'lms' and (
    (name like 'course/%' and public.can_teach_or_admin(split_part(name, '/', 2)))
    or (name like 'submissions/%' and split_part(name, '/', 3) = auth.uid()::text
        and not exists (select 1 from public.lms_submissions s, jsonb_array_elements(s.files) f where f ->> 'path' = name))));

-- ---------- Who may call what ----------
revoke execute on function public._lms_item_done(uuid, uuid) from public, anon;
revoke execute on function public._lms_item_state(uuid, uuid) from public, anon;
revoke execute on function public._lms_is_student(uuid, text) from public, anon;
grant execute on function public.lms_outline(text) to authenticated;
grant execute on function public.lms_open_item(uuid) to authenticated;
grant execute on function public.lms_save_watch(uuid, text, numeric, numeric) to authenticated;
grant execute on function public.lms_complete_lesson(uuid) to authenticated;
grant execute on function public.lms_start_quiz(uuid) to authenticated;
grant execute on function public.lms_save_answers(uuid, jsonb) to authenticated;
grant execute on function public.lms_submit_quiz(uuid, jsonb) to authenticated;
grant execute on function public.lms_grade_attempt(uuid, jsonb, text) to authenticated;
grant execute on function public.lms_submit_work(uuid, text, text, jsonb) to authenticated;
grant execute on function public.lms_grade_work(uuid, numeric, text, text, jsonb) to authenticated;
grant execute on function public.lms_builder_load(text) to authenticated;
grant execute on function public.lms_reorder(text, text, uuid[], uuid) to authenticated;
grant execute on function public.lms_duplicate_item(uuid) to authenticated;
grant execute on function public.lms_duplicate_module(uuid) to authenticated;
grant execute on function public.lms_remove(text, uuid) to authenticated;
grant execute on function public.lms_check_course(text) to authenticated;
grant execute on function public.lms_set_status(text, text, text) to authenticated;
grant execute on function public.lms_my_teaching() to authenticated;
grant execute on function public.lms_marking_queue(text) to authenticated;
grant execute on function public.lms_course_students(text) to authenticated;
grant execute on function public.lms_my_learning() to authenticated;
