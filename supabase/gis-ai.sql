-- =====================================================================
-- EstemGIS AI map maker: daily allowance per person.
--
-- Only counts are kept (who, which day, how many). The text people type is
-- never stored. Signed-in people get 10 AI maps a day, admins 50.
--
-- Run in Supabase → SQL Editor, then run lms-phase4.sql again last.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.gis_ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Africa/Blantyre')::date,
  used int not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.gis_ai_usage enable row level security;

drop policy if exists "gis ai usage own read" on public.gis_ai_usage;
create policy "gis ai usage own read" on public.gis_ai_usage for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke all on public.gis_ai_usage from anon;
grant select on public.gis_ai_usage to authenticated;   -- changes only through the functions below

create or replace function public._gis_ai_limit()
returns int language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then 50 else 10 end;
$$;
revoke all on function public._gis_ai_limit() from public, anon, authenticated;

-- take one AI map from today's allowance (called by the gis-ai function as the signed-in person)
create or replace function public.gis_ai_take()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  today date := (now() at time zone 'Africa/Blantyre')::date;
  lim int := public._gis_ai_limit();
  n int;
begin
  if uid is null then raise exception 'Sign in to use the AI map maker.'; end if;
  insert into public.gis_ai_usage (user_id, day, used) values (uid, today, 1)
  on conflict (user_id, day) do update set used = public.gis_ai_usage.used + 1
    where public.gis_ai_usage.used < lim
  returning used into n;
  if n is null then
    return jsonb_build_object('allowed', false, 'used', lim, 'limit', lim, 'remaining', 0);
  end if;
  -- keep the table small: counts older than 60 days are not needed
  if random() < 0.02 then delete from public.gis_ai_usage where day < today - 60; end if;
  return jsonb_build_object('allowed', true, 'used', n, 'limit', lim, 'remaining', lim - n);
end;
$$;
revoke all on function public.gis_ai_take() from public, anon;
grant execute on function public.gis_ai_take() to authenticated;

-- give one back when the AI could not answer (busy, over its free limit), so it costs nothing
create or replace function public.gis_ai_refund()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  update public.gis_ai_usage set used = greatest(used - 1, 0)
  where user_id = auth.uid() and day = (now() at time zone 'Africa/Blantyre')::date;
end;
$$;
revoke all on function public.gis_ai_refund() from public, anon;
grant execute on function public.gis_ai_refund() to authenticated;

-- what is left today (shown under the "Describe your map" box)
create or replace function public.gis_ai_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare lim int := public._gis_ai_limit(); n int;
begin
  if auth.uid() is null then return null; end if;
  select used into n from public.gis_ai_usage where user_id = auth.uid() and day = (now() at time zone 'Africa/Blantyre')::date;
  return jsonb_build_object('used', coalesce(n, 0), 'limit', lim, 'remaining', greatest(lim - coalesce(n, 0), 0));
end;
$$;
revoke all on function public.gis_ai_status() from public, anon;
grant execute on function public.gis_ai_status() to authenticated;
