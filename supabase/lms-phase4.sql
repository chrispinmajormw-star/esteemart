-- =====================================================================
-- estemsol edu LMS: Phase 4 (security hardening, error log, rate limits,
-- backup record and the owner's System health page).
--
-- Run AFTER every other .sql file, and run it again whenever you re-run
-- any other .sql file: Supabase gives new functions to everyone by
-- default, and the last section of this file takes the internal ones
-- back. It is safe to run as many times as you like.
-- =====================================================================

-- ---------- 1. Rate limits ----------
-- One row per attempt; nobody can read this table through the website.
create table if not exists public.app_rate_hits (
  key text not null,
  at timestamptz not null default now()
);
create index if not exists app_rate_hits_key_at on public.app_rate_hits (key, at);
alter table public.app_rate_hits enable row level security;

-- who is asking: the signed-in account, otherwise the visitor's IP address
create or replace function public._client_key()
returns text language plpgsql stable set search_path = public as $$
declare h json; ip text;
begin
  if auth.uid() is not null then return 'u:' || auth.uid()::text; end if;
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then h := null;
  end;
  ip := coalesce(h ->> 'cf-connecting-ip', h ->> 'x-real-ip', split_part(h ->> 'x-forwarded-for', ',', 1));
  ip := nullif(trim(coalesce(ip, '')), '');
  return case when ip is null then null else 'ip:' || ip end;
end;
$$;

-- p_fallback: used when there is no account and no IP (e.g. the email typed)
create or replace function public._rate_limit(p_action text, p_max int, p_window interval, p_fallback text default null)
returns void language plpgsql security definer set search_path = public as $$
declare k text; n int;
begin
  if public.is_admin() then return; end if;
  k := coalesce(public._client_key(), case when nullif(trim(coalesce(p_fallback, '')), '') is not null then 'f:' || lower(trim(p_fallback)) end);
  if k is null then return; end if;
  k := p_action || '|' || k;
  select count(*) into n from public.app_rate_hits where key = k and at > now() - p_window;
  if n >= p_max then
    raise exception 'Too many attempts. Please wait a few minutes and try again.' using errcode = 'P0001';
  end if;
  insert into public.app_rate_hits (key) values (k);
  if random() < 0.02 then delete from public.app_rate_hits where at < now() - interval '2 days'; end if;
end;
$$;

-- public forms: limits are generous for real people and stop scripts
create or replace function public._rl_insert_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(new);
begin
  perform public._rate_limit(tg_table_name, tg_argv[0]::int, tg_argv[1]::interval, coalesce(j ->> 'email', j ->> 'phone'));
  return new;
end;
$$;

do $$
declare t record;
begin
  for t in select * from (values
      ('inquiries', '6', '10 minutes'),
      ('partner_applications', '4', '1 hour'),
      ('gis_inquiries', '4', '1 hour'),
      ('enrollments', '12', '1 hour'),
      ('hire_requests', '10', '1 hour'),
      ('job_applications', '20', '1 hour'),
      ('lms_submissions', '60', '1 hour')
    ) v(tbl, mx, win)
  loop
    if to_regclass('public.' || t.tbl) is not null then
      execute format('drop trigger if exists _rl_insert on public.%I', t.tbl);
      execute format('create trigger _rl_insert before insert on public.%I for each row execute function public._rl_insert_trigger(%L, %L)', t.tbl, t.mx, t.win);
    end if;
  end loop;
end $$;

-- ---------- 2. Error log ----------
create table if not exists public.app_errors (
  id bigserial primary key,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  count int not null default 1,
  source text not null default 'browser',
  page text not null default '',
  message text not null default '',
  detail text not null default '',
  user_agent text not null default '',
  user_id uuid,
  resolved boolean not null default false
);
create index if not exists app_errors_open on public.app_errors (resolved, last_at desc);
alter table public.app_errors enable row level security;
drop policy if exists "app_errors admin read" on public.app_errors;
create policy "app_errors admin read" on public.app_errors for select using (public.is_admin());
drop policy if exists "app_errors admin update" on public.app_errors;
create policy "app_errors admin update" on public.app_errors for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "app_errors owner delete" on public.app_errors;
create policy "app_errors owner delete" on public.app_errors for delete using (public.is_owner());

-- the website reports its own errors here; the same error is counted, not repeated
create or replace function public.log_client_error(p_page text, p_message text, p_detail text default '', p_agent text default '')
returns void language plpgsql security definer set search_path = public as $$
declare msg text := left(coalesce(p_message, ''), 500); pg text := left(regexp_replace(coalesce(p_page, ''), '[?#].*$', ''), 200);
begin
  if msg = '' then return; end if;
  perform public._rate_limit('error_log', 30, interval '10 minutes');
  update public.app_errors set count = count + 1, last_at = now(), resolved = false,
         detail = case when detail = '' then left(coalesce(p_detail, ''), 4000) else detail end
   where page = pg and message = msg and source = 'browser';
  if not found then
    insert into public.app_errors (page, message, detail, user_agent, user_id)
    values (pg, msg, left(coalesce(p_detail, ''), 4000), left(coalesce(p_agent, ''), 300), auth.uid());
  end if;
  -- keep the table small (Free plan)
  if random() < 0.05 then
    delete from public.app_errors where id in (select id from public.app_errors order by resolved desc, last_at asc offset 2000);
  end if;
end;
$$;

-- ---------- 3. Backup record ----------
create table if not exists public.app_backups (
  id bigserial primary key,
  at timestamptz not null default now(),
  kind text not null default 'github',
  ok boolean not null default true,
  size_bytes bigint,
  note text not null default ''
);
alter table public.app_backups enable row level security;
drop policy if exists "app_backups admin read" on public.app_backups;
create policy "app_backups admin read" on public.app_backups for select using (public.is_admin());

-- ---------- 4. System health (owner and admins) ----------
create or replace function public.app_health()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare files jsonb; exposed jsonb; storage jsonb; tables jsonb; lms_ok boolean;
begin
  if not public.is_admin() then raise exception 'Only the admin can see this.'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('file', f, 'what', w, 'ok', ok) order by ord), '[]') into files from (values
    (1, 'schema.sql', 'Website content, inquiries, settings', to_regclass('public.inquiries') is not null),
    (2, 'training-academy.sql', 'Courses and registrations', to_regclass('public.enrollments') is not null),
    (3, 'accounts-classroom.sql', 'Accounts and classroom', to_regclass('public.profiles') is not null),
    (4, 'marketplace.sql', 'Marketplace', to_regclass('public.freelancers') is not null),
    (5, 'whatsapp-alerts.sql', 'WhatsApp alerts', to_regclass('public.wa_templates') is not null),
    (6, 'lms.sql', 'Online courses (Phase 1)', to_regclass('public.lms_items') is not null),
    (7, 'lms-curriculum-1/2/3.sql', 'The 42 course outlines', (select count(*) >= 42 from public.lms_courses)),
    (8, 'lms-phase2.sql', 'Live classes, notifications, discussions', to_regclass('public.lms_notifications') is not null),
    (9, 'lms-phase3.sql', 'Certificates, payments, coupons, audit log', to_regclass('public.lms_settings') is not null),
    (10, 'lms.sql (run again after Phase 3)', 'Registration approval check', coalesce((select prosrc like '%approval%' from pg_proc where oid = to_regprocedure('public._lms_is_student(uuid,text)')), false)),
    (11, 'lms-phase4.sql', 'Security, error log, backups', to_regclass('public.app_errors') is not null)
  ) v(ord, f, w, ok);

  -- internal helpers that should not be callable from the website
  select coalesce(jsonb_agg(p.proname order by p.proname), '[]') into exposed
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname like '\_%' and p.prorettype <> 'trigger'::regtype
     and p.proname not in ('_lms_file_readable', '_lms_file_writable', '_lms_published', '_try_uuid')
     and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'));

  begin
    execute $q$select coalesce(jsonb_agg(jsonb_build_object('bucket', bucket_id, 'files', n, 'bytes', b) order by b desc), '[]')
      from (select bucket_id, count(*) n, coalesce(sum((to_jsonb(o) -> 'metadata' ->> 'size')::bigint), 0) b from storage.objects o group by bucket_id) s$q$ into storage;
  exception when others then storage := '[]';
  end;

  select coalesce(jsonb_agg(jsonb_build_object('table', relname, 'bytes', b, 'rows', r) order by b desc), '[]') into tables from (
    select c.relname, pg_total_relation_size(c.oid) b, c.reltuples::bigint r
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' order by 2 desc limit 10) t;

  return jsonb_build_object(
    'checked_at', now(),
    'files', files,
    'exposed_functions', exposed,
    'tables_without_rls', (select coalesce(jsonb_agg(c.relname), '[]') from pg_class c join pg_namespace n on n.oid = c.relnamespace
                            where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
    'db_bytes', pg_database_size(current_database()),
    'db_limit_bytes', 500 * 1024 * 1024,
    'storage', storage,
    'storage_limit_bytes', 1024 * 1024 * 1024,
    'largest_tables', tables,
    'accounts', (select count(*) from auth.users),
    'errors_open', (select count(*) from public.app_errors where not resolved),
    'errors_24h', (select coalesce(sum(count), 0) from public.app_errors where last_at > now() - interval '24 hours'),
    'rate_hits_24h', (select count(*) from public.app_rate_hits where at > now() - interval '24 hours'),
    'last_backup', (select to_jsonb(b) from public.app_backups b where ok order by at desc limit 1),
    'backups', (select coalesce(jsonb_agg(to_jsonb(b) order by b.at desc), '[]') from (select * from public.app_backups order by at desc limit 14) b)
  );
end;
$$;

-- ---------- 5. Rate limits inside the public LMS functions ----------
-- (lms-phase3.sql calls _rate_limit when it exists; nothing more to do here)

-- ---------- 6. Lock internal functions ----------
-- Supabase lets anyone call every function in "public" by default. The
-- ones starting with "_" are internal (some take another person's id and
-- return their marks), so only the database itself may call them. The four
-- kept open are used inside access rules and only answer for the caller.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and (p.proname like '\_%' or p.proname in ('lms_item_unlocked', 'lms_send_reminders'))
       and p.proname not in ('_lms_file_readable', '_lms_file_writable', '_lms_published', '_try_uuid')
       and p.prokind = 'f'
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

grant execute on function public.log_client_error(text, text, text, text) to anon, authenticated;
grant execute on function public.app_health() to authenticated;
revoke execute on function public.app_health() from anon;
