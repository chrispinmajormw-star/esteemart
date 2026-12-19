-- =====================================================================
-- estemsol: star ratings for courses and freelancers
-- Run once in Supabase → SQL Editor, AFTER training-academy.sql,
-- accounts-classroom.sql, marketplace.sql and marketplace-projects.sql.
-- Safe to run again.
--
-- Who can rate
--   • a course: a student whose registration for it is paid or completed
--   • a freelancer: the client of a project, once the client has approved
--     the work (one rating per project)
-- Ratings can be changed later. Admins can hide a review (its stars stop
-- counting too).
--
-- Ranking: a fair score that blends each average with the overall
-- average until enough ratings come in:
--   score = (3 × overall average + sum of stars) / (3 + number of ratings)
-- so one 5★ rating doesn't outrank twenty 4.8★ ratings.
-- =====================================================================

create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  course_id text not null references public.courses (id) on delete cascade,
  user_id uuid not null default auth.uid(),
  author_name text not null default '',
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (length(comment) <= 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, user_id)
);
create index if not exists course_reviews_course_idx on public.course_reviews (course_id) where not hidden;

create table if not exists public.freelancer_reviews (
  id uuid primary key default gen_random_uuid(),
  freelancer_id uuid not null references public.freelancers (id) on delete cascade,
  client_id uuid not null default auth.uid(),
  request_id uuid not null unique references public.hire_requests (id) on delete cascade,
  project_title text not null default '',
  author_name text not null default '',
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (length(comment) <= 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists freelancer_reviews_fl_idx on public.freelancer_reviews (freelancer_id) where not hidden;

alter table public.course_reviews enable row level security;
alter table public.freelancer_reviews enable row level security;

-- your own reviews and admins; everyone else reads through the functions below
drop policy if exists "course_reviews own or admin" on public.course_reviews;
create policy "course_reviews own or admin" on public.course_reviews for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "freelancer_reviews own or admin" on public.freelancer_reviews;
create policy "freelancer_reviews own or admin" on public.freelancer_reviews for select
  using (client_id = auth.uid() or freelancer_id = auth.uid() or public.is_admin());
grant select on public.course_reviews, public.freelancer_reviews to authenticated;

-- "John Phiri" → "John P."
create or replace function public._review_name(p text)
returns text language sql immutable as $$
  with t as (select string_to_array(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'), ' ') w)
  select case
    when coalesce(trim(p), '') = '' then 'Verified client'
    when array_length(w, 1) = 1 then w[1]
    else w[1] || ' ' || upper(left(w[array_length(w, 1)], 1)) || '.'
  end from t;
$$;

-- ---------- Rate a course ----------
create or replace function public.rate_course(p_course text, p_rating int, p_comment text default '')
returns void language plpgsql security definer set search_path = public as $$
declare nm text;
begin
  if auth.uid() is null then raise exception 'Please sign in to rate this course.'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose from 1 to 5 stars.'; end if;
  if length(coalesce(p_comment, '')) > 1000 then raise exception 'Please keep your review under 1,000 characters.'; end if;
  if not exists (select 1 from public.enrollments where course_id = p_course and user_id = auth.uid() and status in ('paid', 'completed')) then
    raise exception 'Only students who have taken this course can rate it.';
  end if;
  select full_name into nm from public.profiles where id = auth.uid();
  insert into public.course_reviews (course_id, user_id, author_name, rating, comment)
  values (p_course, auth.uid(), public._review_name(nm), p_rating, trim(coalesce(p_comment, '')))
  on conflict (course_id, user_id) do update
    set rating = excluded.rating, comment = excluded.comment, author_name = excluded.author_name, updated_at = now();
end;
$$;
grant execute on function public.rate_course(text, int, text) to authenticated;

-- ---------- Rate a freelancer (per project) ----------
create or replace function public.rate_freelancer(p_request uuid, p_rating int, p_comment text default '')
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; approved boolean; nm text;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found or r.client_id is distinct from auth.uid() then raise exception 'Only the client of this project can rate it.'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Choose from 1 to 5 stars.'; end if;
  if length(coalesce(p_comment, '')) > 1000 then raise exception 'Please keep your review under 1,000 characters.'; end if;
  select status = 'approved' into approved from public.review_projects where id = r.review_id;
  if not (r.stage = 'completed' or (r.stage = 'in_progress' and coalesce(approved, false))) then
    raise exception 'You can rate the freelancer once you have approved the work.';
  end if;
  select full_name into nm from public.profiles where id = auth.uid();
  insert into public.freelancer_reviews (freelancer_id, client_id, request_id, project_title, author_name, rating, comment)
  values (r.freelancer_id, r.client_id, r.id, r.title, public._review_name(coalesce(nm, r.client_name)), p_rating, trim(coalesce(p_comment, '')))
  on conflict (request_id) do update
    set rating = excluded.rating, comment = excluded.comment, author_name = excluded.author_name, updated_at = now();
end;
$$;
grant execute on function public.rate_freelancer(uuid, int, text) to authenticated;

-- ---------- Scores ----------
create or replace function public._fair_score(p_sum numeric, p_count bigint, p_mean numeric)
returns numeric language sql immutable as $$
  select round((3 * coalesce(p_mean, 4) + coalesce(p_sum, 0)) / (3 + coalesce(p_count, 0)), 4);
$$;

-- { "<course id>": { "avg": 4.6, "count": 12, "score": 4.41 }, ... } for every published course
create or replace function public.course_ratings()
returns jsonb language sql stable security definer set search_path = public as $$
  with mean as (select avg(rating)::numeric m from public.course_reviews where not hidden),
       agg as (select course_id, sum(rating)::numeric s, count(*) n, round(avg(rating)::numeric, 1) a
                 from public.course_reviews where not hidden group by course_id)
  select coalesce(jsonb_object_agg(c.id, jsonb_build_object(
           'avg', coalesce(agg.a, 0), 'count', coalesce(agg.n, 0),
           'score', public._fair_score(agg.s, agg.n, (select m from mean)))), '{}'::jsonb)
    from public.courses c left join agg on agg.course_id = c.id
   where c.published;
$$;
grant execute on function public.course_ratings() to anon, authenticated;

create or replace function public.course_reviews_public(p_course text, p_limit int default 20)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('author', author_name, 'rating', rating, 'comment', comment, 'date', coalesce(updated_at, created_at))
                            order by (comment <> '') desc, updated_at desc), '[]'::jsonb)
    from (select * from public.course_reviews where course_id = p_course and not hidden
           order by (comment <> '') desc, updated_at desc limit greatest(1, least(coalesce(p_limit, 20), 50))) x;
$$;
grant execute on function public.course_reviews_public(text, int) to anon, authenticated;

-- ---------- Public freelancer directory: now with ratings, best first ----------
create or replace function public.freelancer_directory(p_id uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  with mean as (select avg(rating)::numeric m from public.freelancer_reviews where not hidden),
       agg as (select freelancer_id, sum(rating)::numeric s, count(*) n, round(avg(rating)::numeric, 1) a
                 from public.freelancer_reviews where not hidden group by freelancer_id),
       rows as (
         select f.*, coalesce(agg.a, 0) r_avg, coalesce(agg.n, 0) r_count,
                public._fair_score(agg.s, agg.n, (select m from mean)) r_score
           from public.freelancers f left join agg on agg.freelancer_id = f.id
          where f.status = 'approved' and (p_id is null or f.id = p_id)
       )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', f.id, 'display_name', f.display_name, 'headline', f.headline, 'category', f.category,
    'skills', f.skills, 'services', f.services, 'bio', f.bio, 'location', f.location,
    'photo_url', f.photo_url, 'portfolio_url', f.portfolio_url, 'created_at', f.created_at,
    'contacts_visible', auth.uid() is not null,
    'phone', case when auth.uid() is not null then f.phone else '' end,
    'email', case when auth.uid() is not null then f.email else '' end,
    'whatsapp', case when auth.uid() is not null then f.whatsapp else '' end,
    'website', case when auth.uid() is not null then f.website else '' end,
    'rating_avg', f.r_avg, 'rating_count', f.r_count, 'rating_score', f.r_score,
    'completed_projects', (select count(*) from public.hire_requests h where h.freelancer_id = f.id and h.stage = 'completed'),
    'reviews', case when p_id is not null then coalesce((
      select jsonb_agg(jsonb_build_object('author', v.author_name, 'project', v.project_title, 'rating', v.rating,
                                          'comment', v.comment, 'date', v.updated_at) order by (v.comment <> '') desc, v.updated_at desc)
        from (select * from public.freelancer_reviews where freelancer_id = f.id and not hidden order by updated_at desc limit 30) v
    ), '[]'::jsonb) end
  ) order by f.r_score desc, f.r_count desc, f.updated_at desc), '[]'::jsonb)
  from rows f;
$$;
grant execute on function public.freelancer_directory(uuid) to anon, authenticated;

-- ---------- Admin: hide or show a review ----------
create or replace function public.set_review_hidden(p_kind text, p_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can hide reviews.'; end if;
  if p_kind = 'course' then
    update public.course_reviews set hidden = coalesce(p_hidden, true) where id = p_id;
  elsif p_kind = 'freelancer' then
    update public.freelancer_reviews set hidden = coalesce(p_hidden, true) where id = p_id;
  else
    raise exception 'Unknown review type.';
  end if;
end;
$$;
grant execute on function public.set_review_hidden(text, uuid, boolean) to authenticated;
