-- =====================================================================
-- One estemsol account, a role in each area.
--
-- Until now each account had a single type (student, instructor,
-- freelancer or client). Real people are often several at once, so this
-- adds memberships: the roles a person has in each area.
--
--   estemsol edu  (edu):    student, instructor (instructor needs approval)
--   estemart      (market): client, freelancer
--   EstemGIS      (gis):    member
--
-- profiles.role stays as "the type chosen at sign-up" so nothing that
-- reads it breaks, but access now follows memberships. Instructor
-- approval still uses profiles.instructor_status; a trigger keeps the
-- estemsol edu instructor membership in step with it.
--
-- Run AFTER estemgis.sql, then run lms-phase4.sql again last.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.memberships (
  user_id uuid not null references public.profiles (id) on delete cascade,
  area text not null check (area in ('edu', 'market', 'gis')),
  role text not null,
  status text not null default 'active' check (status in ('active', 'pending', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, area, role),
  constraint memberships_area_role check (
    (area = 'edu' and role in ('student', 'instructor')) or
    (area = 'market' and role in ('client', 'freelancer')) or
    (area = 'gis' and role = 'member')
  )
);
create index if not exists memberships_area_idx on public.memberships (area, role, status);
alter table public.memberships enable row level security;

-- people read their own roles; admins read everyone's; nobody writes directly
-- (roles change only through the functions and triggers below)
drop policy if exists "memberships own read" on public.memberships;
create policy "memberships own read" on public.memberships for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "memberships owner write" on public.memberships;
create policy "memberships owner write" on public.memberships for all using (public.is_owner()) with check (public.is_owner());
grant select on public.memberships to authenticated;
grant insert, update, delete on public.memberships to authenticated; -- still limited by the owner-only policy

-- ---------- helpers ----------
create or replace function public._grant_membership(p_user uuid, p_area text, p_role text, p_status text default 'active')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then return; end if;
  insert into public.memberships (user_id, area, role, status)
  values (p_user, p_area, p_role, p_status)
  on conflict (user_id, area, role) do update
    set status = excluded.status, updated_at = now()
    where public.memberships.status is distinct from excluded.status;
end;
$$;
revoke all on function public._grant_membership(uuid, text, text, text) from public, anon, authenticated;

/** does the signed-in person have this role (active unless asked otherwise)? */
create or replace function public.has_role(p_area text, p_role text, p_status text default 'active')
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.memberships where user_id = auth.uid() and area = p_area and role = p_role and status = p_status);
$$;
grant execute on function public.has_role(text, text, text) to authenticated;

-- instructor_status → the estemsol edu instructor role
create or replace function public._instructor_membership_status(s text)
returns text language sql immutable as $$
  select case s when 'approved' then 'active' when 'rejected' then 'rejected' else 'pending' end;
$$;

-- ---------- keep memberships in step with what people do ----------
create or replace function public._sync_profile_memberships()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- the type chosen at sign-up
  if new.role = 'student' then perform public._grant_membership(new.id, 'edu', 'student');
  elsif new.role = 'client' then perform public._grant_membership(new.id, 'market', 'client');
  elsif new.role = 'freelancer' then perform public._grant_membership(new.id, 'market', 'freelancer');
  end if;
  -- teaching follows the instructor approval, whatever the sign-up type was
  if new.instructor_status is not null then
    perform public._grant_membership(new.id, 'edu', 'instructor', public._instructor_membership_status(new.instructor_status));
  elsif new.role = 'instructor' then
    perform public._grant_membership(new.id, 'edu', 'instructor', 'pending');
  end if;
  return new;
end;
$$;
drop trigger if exists sync_profile_memberships on public.profiles;
create trigger sync_profile_memberships after insert or update of role, instructor_status on public.profiles
  for each row execute function public._sync_profile_memberships();

create or replace function public._sync_usage_membership()
returns trigger language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  -- TG_ARGV: area, role, and the column holding the person
  execute format('select ($1).%I', TG_ARGV[2]) into uid using new;
  if uid is not null then perform public._grant_membership(uid, TG_ARGV[0], TG_ARGV[1]); end if;
  return new;
end;
$$;

do $$
declare t record;
begin
  for t in select * from (values
    ('enrollments', 'edu', 'student', 'user_id'),
    ('freelancers', 'market', 'freelancer', 'id'),
    ('hire_requests', 'market', 'client', 'client_id'),
    ('job_posts', 'market', 'client', 'client_id'),
    ('gis_maps', 'gis', 'member', 'owner'),
    ('gis_inquiries', 'gis', 'member', 'user_id')
  ) as v(tbl, area, role, col)
  loop
    if to_regclass('public.' || t.tbl) is not null then
      execute format('drop trigger if exists sync_membership on public.%I', t.tbl);
      execute format('create trigger sync_membership after insert or update of %I on public.%I for each row execute function public._sync_usage_membership(%L, %L, %L)', t.col, t.tbl, t.area, t.role, t.col);
    end if;
  end loop;
end $$;

-- ---------- fill in roles for existing accounts ----------
insert into public.memberships (user_id, area, role, status)
select id, 'edu', 'student', 'active' from public.profiles where role = 'student'
union select id, 'market', 'client', 'active' from public.profiles where role = 'client'
union select id, 'market', 'freelancer', 'active' from public.profiles where role = 'freelancer'
union select id, 'edu', 'instructor', public._instructor_membership_status(instructor_status) from public.profiles where instructor_status is not null or role = 'instructor'
union select distinct e.user_id, 'edu', 'student', 'active' from public.enrollments e join public.profiles p on p.id = e.user_id
union select f.id, 'market', 'freelancer', 'active' from public.freelancers f join public.profiles p on p.id = f.id
union select distinct h.client_id, 'market', 'client', 'active' from public.hire_requests h join public.profiles p on p.id = h.client_id
union select distinct j.client_id, 'market', 'client', 'active' from public.job_posts j join public.profiles p on p.id = j.client_id
on conflict (user_id, area, role) do nothing;

do $$ begin
  if to_regclass('public.gis_maps') is not null then
    insert into public.memberships (user_id, area, role)
    select distinct m.owner, 'gis', 'member' from public.gis_maps m join public.profiles p on p.id = m.owner
    union select distinct g.user_id, 'gis', 'member' from public.gis_inquiries g join public.profiles p on p.id = g.user_id
    on conflict do nothing;
  end if;
end $$;

-- ---------- join an area, or take on another role ----------
create or replace function public.join_area(p_area text, p_role text)
returns text language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur text;
begin
  if uid is null then raise exception 'Please sign in first.'; end if;
  perform public.ensure_profile();
  if (p_area, p_role) not in (('edu', 'student'), ('edu', 'instructor'), ('market', 'client'), ('market', 'freelancer'), ('gis', 'member')) then
    raise exception 'That role does not exist.';
  end if;
  if p_area = 'edu' and p_role = 'instructor' then
    select instructor_status into cur from public.profiles where id = uid;
    if cur = 'approved' then return 'active'; end if;
    -- applying (or applying again) to teach: the admin approves it
    update public.profiles set instructor_status = 'pending' where id = uid;
    return 'pending';
  end if;
  perform public._grant_membership(uid, p_area, p_role);
  return 'active';
end;
$$;
revoke all on function public.join_area(text, text) from public, anon;
grant execute on function public.join_area(text, text) to authenticated;

-- ---------- functions that used to read the single account type ----------
-- teaching depends on the approved instructor role, not on the sign-up type
create or replace function public.is_course_instructor(p_course text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.course_instructors ci
    join public.profiles p on p.id = ci.instructor_id
    where ci.course_id = p_course and ci.instructor_id = auth.uid() and ci.status = 'approved'
      and p.instructor_status = 'approved'
  );
$$;

create or replace function public.request_courses(p_courses text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and instructor_status in ('pending', 'approved')) then
    raise exception 'Apply to teach first (Account settings → Your roles).';
  end if;
  insert into public.course_instructors (course_id, instructor_id, status)
  select c.id, auth.uid(), 'pending' from public.courses c where c.id = any (p_courses)
  on conflict do nothing;
end;
$$;

-- everything the account pages need, now with the roles in each area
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
    ), '[]'::jsonb),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object('area', m.area, 'role', m.role, 'status', m.status) order by m.area, m.role)
      from public.memberships m where m.user_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p where p.id = auth.uid();
$$;

-- sign-up: also remember which area the person joined from (EstemGIS sign-ups)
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
    if meta->>'area' = 'gis' then perform public._grant_membership(new.id, 'gis', 'member'); end if;
  exception when others then
    null; -- never block a sign-up
  end;
  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- the owner's People list shows every role
create or replace function public.owner_people()
returns jsonb language plpgsql security definer set search_path = public stable as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can see this.'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', u.id,
      'email', u.email,
      'full_name', coalesce(p.full_name, ''),
      'phone', coalesce(p.phone, ''),
      'role', case when a.role = 'owner' then 'owner' when a.user_id is not null then 'admin'
                   when p.instructor_status is not null then 'instructor' else 'student' end,
      'instructor_status', p.instructor_status,
      'memberships', coalesce((select jsonb_agg(jsonb_build_object('area', m.area, 'role', m.role, 'status', m.status) order by m.area, m.role)
                               from public.memberships m where m.user_id = u.id), '[]'::jsonb),
      'created_at', u.created_at,
      'last_sign_in_at', u.last_sign_in_at,
      'active', u.banned_until is null or u.banned_until < now(),
      'courses', (select count(*) from public.enrollments e where e.user_id = u.id),
      'teaching', (select count(*) from public.course_instructors ci where ci.instructor_id = u.id and ci.status = 'approved')
    ) order by u.last_sign_in_at desc nulls last, u.created_at desc)
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.admins a on a.user_id = u.id
  ), '[]'::jsonb);
end;
$$;

-- Reminder: now run lms-phase4.sql again so the security checks include this file.
