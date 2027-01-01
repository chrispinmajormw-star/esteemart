-- =====================================================================
-- estemsol edu: study tools.
--  * Further reading for each module (books, journal articles, websites)
--    that instructors edit in the course builder and students see at the
--    end of every module.
--  * My notes: a private note for each lesson, kept in the student's
--    account so it follows them from phone to computer.
-- Run after lms.sql (and the curriculum files), then lms-phase4.sql last.
-- Safe to run more than once.
-- =====================================================================

-- ---------- further reading on modules ----------
alter table public.lms_modules add column if not exists readings jsonb not null default '[]'::jsonb;
do $$ begin
  alter table public.lms_modules add constraint lms_modules_readings_chk
    check (jsonb_typeof(readings) = 'array' and jsonb_array_length(readings) <= 30 and pg_column_size(readings) < 60000);
exception when duplicate_object then null; end $$;

-- ---------- private notes per lesson ----------
create table if not exists public.lms_notes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.lms_items (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 20000),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.lms_notes enable row level security;
drop policy if exists "lms notes own" on public.lms_notes;
create policy "lms notes own" on public.lms_notes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create or replace function public._lms_notes_touch()
returns trigger language plpgsql as $$
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists lms_notes_touch on public.lms_notes;
create trigger lms_notes_touch before insert or update on public.lms_notes for each row execute function public._lms_notes_touch();
revoke all on public.lms_notes from anon;
grant select, insert, update, delete on public.lms_notes to authenticated;

-- ---------- the course outline now carries each module's further reading ----------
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
      'readings', coalesce(m.readings, '[]'::jsonb),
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
revoke all on function public.lms_outline(text) from public;
grant execute on function public.lms_outline(text) to authenticated;
