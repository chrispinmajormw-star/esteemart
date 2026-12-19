-- =====================================================================
-- estemsol: WhatsApp alerts for the marketplace (WhatsApp Cloud API)
-- Run once in Supabase → SQL Editor, AFTER marketplace.sql and
-- marketplace-projects.sql. Safe to run again.
--
-- How it works
--   • Each event (new request, quote, payment, approval…) puts a message in
--     public.wa_outbox. A failed alert never blocks the event itself.
--   • The outbox pings the Edge Function "whatsapp-notify", which sends the
--     messages through the WhatsApp Cloud API and records sent / failed.
--   • Clients and freelancers only get messages after they switch WhatsApp
--     updates on (My marketplace). The owner's numbers are set in the
--     dashboard → WhatsApp alerts.
--   • Nothing is sent until the owner switches alerts on there.
-- =====================================================================

do $$ begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net could not be enabled here (%). Enable it in Database → Extensions.', sqlerrm;
end $$;

-- ---------- Settings (one row, owner only) ----------
create table if not exists public.notify_config (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  owner_numbers text not null default '',
  function_url text not null default 'https://lakxagvycgbnuyljhdys.supabase.co/functions/v1/whatsapp-notify',
  secret text not null default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  updated_at timestamptz not null default now()
);
insert into public.notify_config (id) values (1) on conflict (id) do nothing;
alter table public.notify_config enable row level security;
drop policy if exists "notify_config owner" on public.notify_config;
create policy "notify_config owner" on public.notify_config for all using (public.is_owner()) with check (public.is_owner());
grant select, update on public.notify_config to authenticated;

-- ---------- Message templates (must match the ones approved in Meta) ----------
create table if not exists public.wa_templates (
  name text primary key,
  lang text not null default 'en',
  audience text not null check (audience in ('owner', 'client', 'freelancer', 'test')),
  body text not null,
  active boolean not null default true,
  sort_order int not null default 0
);
alter table public.wa_templates enable row level security;
drop policy if exists "wa_templates admin read" on public.wa_templates;
create policy "wa_templates admin read" on public.wa_templates for select using (public.is_admin());
drop policy if exists "wa_templates owner write" on public.wa_templates;
create policy "wa_templates owner write" on public.wa_templates for update using (public.is_owner()) with check (public.is_owner());
grant select, update on public.wa_templates to authenticated;

insert into public.wa_templates (name, lang, audience, sort_order, body) values
  ('hello_world', 'en_US', 'test', 0, 'Hello World (Meta''s ready-made test template)'),
  ('owner_freelancer_pending', 'en', 'owner', 1, 'New freelancer profile waiting for review on estemsol: {{1}} ({{2}}). Approve or reject it in the admin dashboard.'),
  ('owner_payment_reported', 'en', 'owner', 2, 'Payment reported on estemsol: {{1}} says they paid MWK {{2}} for "{{3}}", reference {{4}}. Please check your statement and confirm it in the dashboard.'),
  ('owner_issue_reported', 'en', 'owner', 3, 'A problem was reported on the project "{{1}}" by the {{2}}: "{{3}}". The payout is on hold until you resolve it in the dashboard.'),
  ('owner_payout_due', 'en', 'owner', 4, '{{1}} approved the work on "{{2}}". MWK {{3}} is now due to {{4}}. Record the payout in the dashboard once you have paid.'),
  ('client_quote_received', 'en', 'client', 10, 'Hello {{1}}, {{2}} sent you a quote of MWK {{3}} for "{{4}}". Open My marketplace on estemsol to accept or decline it.'),
  ('client_payment_confirmed', 'en', 'client', 11, 'Hello {{1}}, we received your payment of MWK {{2}} for "{{3}}". Your receipt {{4}} is in My marketplace, and the freelancer can now start.'),
  ('client_previews_ready', 'en', 'client', 12, 'Hello {{1}}, new previews for "{{2}}" are ready in your review room on estemsol. Please comment on them or approve the work.'),
  ('client_project_complete', 'en', 'client', 13, 'Hello {{1}}, your project "{{2}}" is complete. Your final files remain available in the review room. Thank you for working with estemsol.'),
  ('freelancer_profile_approved', 'en', 'freelancer', 20, 'Hello {{1}}, your freelancer profile on estemsol has been approved and is now visible to clients.'),
  ('freelancer_new_request', 'en', 'freelancer', 21, 'Hello {{1}}, {{2}} sent you a new request on estemsol: "{{3}}". Open My marketplace to reply with a quote.'),
  ('freelancer_quote_accepted', 'en', 'freelancer', 22, 'Hello {{1}}, your quote of MWK {{2}} for "{{3}}" was accepted. Please wait until estemsol confirms the payment before you start.'),
  ('freelancer_payment_secured', 'en', 'freelancer', 23, 'Hello {{1}}, the payment for "{{2}}" (MWK {{3}}) is now held by estemsol. You can start the work.'),
  ('freelancer_changes_requested', 'en', 'freelancer', 24, 'Hello {{1}}, the client asked for changes on "{{2}}": "{{3}}". Please upload new versions in My marketplace.'),
  ('freelancer_work_approved', 'en', 'freelancer', 25, 'Hello {{1}}, the client approved your work on "{{2}}". estemsol will send your payment of MWK {{3}} shortly.'),
  ('freelancer_paid', 'en', 'freelancer', 26, 'Hello {{1}}, estemsol has sent you MWK {{2}} for "{{3}}". Payment reference {{4}}. Thank you!')
on conflict (name) do update set lang = excluded.lang, audience = excluded.audience, body = excluded.body, sort_order = excluded.sort_order;

-- ---------- Outbox ----------
create table if not exists public.wa_outbox (
  id uuid primary key default gen_random_uuid(),
  to_number text not null,
  to_user uuid,
  template text not null references public.wa_templates (name) on update cascade,
  lang text not null default 'en',
  params text[] not null default '{}',
  preview text not null default '',
  ref text not null default '',
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed')),
  attempts int not null default 0,
  wa_message_id text,
  error text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz
);
create index if not exists wa_outbox_status_idx on public.wa_outbox (status, created_at);
create index if not exists wa_outbox_dedupe_idx on public.wa_outbox (to_number, template, ref, created_at);
alter table public.wa_outbox enable row level security;
drop policy if exists "wa_outbox owner read" on public.wa_outbox;
create policy "wa_outbox owner read" on public.wa_outbox for select using (public.is_owner());
grant select on public.wa_outbox to authenticated;

-- ---------- Opt-in on each account ----------
alter table public.profiles
  add column if not exists whatsapp_number text,
  add column if not exists whatsapp_alerts boolean not null default false;

-- Malawi-friendly number cleanup: 0991 234 567 / +265 991 234 567 / 991234567 → 265991234567
create or replace function public._wa_number(p text)
returns text language plpgsql immutable as $$
declare d text := regexp_replace(coalesce(p, ''), '\D', '', 'g');
begin
  if d like '00%' then d := substr(d, 3); end if;
  if length(d) = 10 and d like '0%' then return '265' || substr(d, 2); end if;
  if length(d) = 9 and d ~ '^[1-9]' then return '265' || d; end if;
  if length(d) between 11 and 15 then return d; end if;
  return null;
end;
$$;

create or replace function public.set_whatsapp_alerts(p_number text, p_on boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n text := public._wa_number(p_number);
begin
  if auth.uid() is null then raise exception 'Please sign in first.'; end if;
  if coalesce(p_on, false) and n is null then raise exception 'Enter your WhatsApp number, e.g. 0991 234 567 or +265 991 234 567.'; end if;
  update public.profiles
     set whatsapp_number = coalesce(n, whatsapp_number), whatsapp_alerts = coalesce(p_on, false)
   where id = auth.uid();
  return jsonb_build_object('number', coalesce(n, (select whatsapp_number from public.profiles where id = auth.uid())), 'on', coalesce(p_on, false));
end;
$$;
grant execute on function public.set_whatsapp_alerts(text, boolean) to authenticated;

create or replace function public.my_whatsapp_alerts()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('number', p.whatsapp_number, 'on', p.whatsapp_alerts,
                            'suggested', coalesce(p.whatsapp_number, (select coalesce(nullif(f.whatsapp, ''), f.phone) from public.freelancers f where f.id = p.id), p.phone))
    from public.profiles p where p.id = auth.uid();
$$;
grant execute on function public.my_whatsapp_alerts() to authenticated;

-- ---------- Queueing (internal) ----------
create or replace function public._wa_text(p text)
returns text language sql immutable as $$
  -- WhatsApp parameters may not contain new lines, tabs or 4+ spaces in a row
  select coalesce(nullif(left(trim(regexp_replace(regexp_replace(coalesce(p, ''), '[\r\n\t]+', ' ', 'g'), ' {2,}', ' ', 'g')), 300), ''), '-');
$$;

-- typed notes go inside quotes in the message, so drop their own end punctuation
create or replace function public._wa_note(p text)
returns text language sql immutable as $$ select rtrim(trim(coalesce(p, '')), '.!? '); $$;

create or replace function public._wa_money(n numeric)
returns text language sql immutable as $$ select to_char(coalesce(n, 0), 'FM999,999,999,990'); $$;

create or replace function public._wa_first(p text)
returns text language sql immutable as $$ select coalesce(nullif(split_part(trim(coalesce(p, '')), ' ', 1), ''), 'there'); $$;

create or replace function public._wa_queue(p_to text, p_user uuid, p_template text, p_params text[], p_ref text default '', p_force boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare t public.wa_templates; ps text[]; pv text; i int;
begin
  if p_to is null then return; end if;
  if not p_force and not coalesce((select enabled from public.notify_config where id = 1), false) then return; end if;
  select * into t from public.wa_templates where name = p_template;
  if not found or (not t.active and not p_force) then return; end if;
  -- the same alert to the same person about the same thing at most once every 20 minutes
  if not p_force and p_ref <> '' and exists (
    select 1 from public.wa_outbox where to_number = p_to and template = p_template and ref = p_ref and created_at > now() - interval '20 minutes'
  ) then return; end if;
  select coalesce(array_agg(public._wa_text(x) order by o), '{}') into ps from unnest(coalesce(p_params, '{}')) with ordinality as u(x, o);
  pv := t.body;
  for i in reverse coalesce(array_length(ps, 1), 0)..1 loop
    pv := replace(pv, '{{' || i || '}}', ps[i]);
  end loop;
  insert into public.wa_outbox (to_number, to_user, template, lang, params, preview, ref)
  values (p_to, p_user, t.name, t.lang, ps, pv, coalesce(p_ref, ''));
end;
$$;

create or replace function public._wa_user(p_user uuid, p_template text, p_params text[], p_ref text default '')
returns void language plpgsql security definer set search_path = public as $$
declare n text;
begin
  select public._wa_number(whatsapp_number) into n from public.profiles where id = p_user and whatsapp_alerts;
  perform public._wa_queue(n, p_user, p_template, p_params, p_ref);
end;
$$;

create or replace function public._wa_owner(p_template text, p_params text[], p_ref text default '')
returns void language plpgsql security definer set search_path = public as $$
declare raw text; n text;
begin
  select owner_numbers into raw from public.notify_config where id = 1;
  for raw in select unnest(regexp_split_to_array(coalesce(raw, ''), '[,;/]')) loop
    n := public._wa_number(raw);
    if n is not null then perform public._wa_queue(n, null, p_template, p_params, p_ref); end if;
  end loop;
end;
$$;

revoke execute on function public._wa_queue(text, uuid, text, text[], text, boolean) from public, anon, authenticated;
revoke execute on function public._wa_user(uuid, text, text[], text) from public, anon, authenticated;
revoke execute on function public._wa_owner(text, text[], text) from public, anon, authenticated;

-- ---------- Ping the Edge Function whenever messages are queued ----------
create or replace function public._wa_ping()
returns void language plpgsql security definer set search_path = public as $$
declare c public.notify_config;
begin
  select * into c from public.notify_config where id = 1;
  perform net.http_post(
    url := c.function_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', c.secret),
    timeout_milliseconds := 10000
  );
exception when others then
  raise warning 'WhatsApp ping failed: %', sqlerrm;
end;
$$;
revoke execute on function public._wa_ping() from public, anon, authenticated;

create or replace function public.wa_outbox_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public._wa_ping();
  return null;
end;
$$;
drop trigger if exists wa_outbox_ping on public.wa_outbox;
create trigger wa_outbox_ping after insert on public.wa_outbox for each statement execute function public.wa_outbox_after_insert();

-- ---------- Used by the Edge Function (service role only) ----------
create or replace function public.wa_claim(p_limit int default 20)
returns jsonb language plpgsql security definer set search_path = public as $$
declare out jsonb;
begin
  with picked as (
    select id from public.wa_outbox
     where status = 'queued' or (status = 'sending' and claimed_at < now() - interval '5 minutes')
     order by created_at
     limit greatest(1, least(coalesce(p_limit, 20), 50))
     for update skip locked
  ), upd as (
    update public.wa_outbox o set status = 'sending', attempts = o.attempts + 1, claimed_at = now()
      from picked where o.id = picked.id
    returning o.id, o.to_number, o.template, o.lang, o.params
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'to', to_number, 'template', template, 'lang', lang, 'params', to_jsonb(params))), '[]'::jsonb)
    into out from upd;
  return out;
end;
$$;

create or replace function public.wa_mark(p_id uuid, p_ok boolean, p_message_id text default null, p_error text default null)
returns void language sql security definer set search_path = public as $$
  update public.wa_outbox
     set status = case when p_ok then 'sent' else 'failed' end,
         wa_message_id = p_message_id, error = left(p_error, 1000),
         sent_at = case when p_ok then now() end
   where id = p_id;
$$;

create or replace function public.wa_check_secret(p_secret text)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(p_secret, '') <> '' and p_secret = (select secret from public.notify_config where id = 1);
$$;

revoke execute on function public.wa_claim(int) from public, anon, authenticated;
revoke execute on function public.wa_mark(uuid, boolean, text, text) from public, anon, authenticated;
revoke execute on function public.wa_check_secret(text) from public, anon, authenticated;
do $$ begin
  grant execute on function public.wa_claim(int) to service_role;
  grant execute on function public.wa_mark(uuid, boolean, text, text) to service_role;
  grant execute on function public.wa_check_secret(text) to service_role;
exception when undefined_object then null;
end $$;

-- ---------- Owner tools ----------
create or replace function public.wa_send_test(p_number text)
returns void language plpgsql security definer set search_path = public as $$
declare n text := public._wa_number(p_number);
begin
  if not public.is_owner() then raise exception 'Only the owner can send test messages.'; end if;
  if n is null then raise exception 'Enter a WhatsApp number, e.g. 0991 234 567.'; end if;
  perform public._wa_queue(n, auth.uid(), 'hello_world', '{}', '', true);
end;
$$;
grant execute on function public.wa_send_test(text) to authenticated;

create or replace function public.wa_retry(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_owner() then raise exception 'Only the owner can resend messages.'; end if;
  update public.wa_outbox set status = 'queued', error = null, claimed_at = null where id = p_id and status = 'failed';
  perform public._wa_ping();
end;
$$;
grant execute on function public.wa_retry(uuid) to authenticated;

-- ---------- Events ----------
-- A failed alert must never undo the step that caused it, so every trigger swallows its own errors.

-- new freelancer profile → owner; approved → freelancer
create or replace function public.wa_on_freelancer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.status = 'pending' and (tg_op = 'INSERT' or old.status is distinct from 'pending') then
      perform public._wa_owner('owner_freelancer_pending', array[new.display_name, new.category], 'fl-' || new.id);
    elsif tg_op = 'UPDATE' and new.status = 'approved' and old.status is distinct from 'approved' then
      perform public._wa_user(new.id, 'freelancer_profile_approved', array[public._wa_first(new.display_name)], 'fl-' || new.id);
    end if;
  exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists wa_freelancers on public.freelancers;
create trigger wa_freelancers after insert or update of status on public.freelancers for each row execute function public.wa_on_freelancer();

-- new request → freelancer
create or replace function public.wa_on_request_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare fname text;
begin
  begin
    select display_name into fname from public.freelancers where id = new.freelancer_id;
    perform public._wa_user(new.freelancer_id, 'freelancer_new_request', array[public._wa_first(fname), new.client_name, new.title], 'rq-' || new.id);
  exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists wa_requests_insert on public.hire_requests;
create trigger wa_requests_insert after insert on public.hire_requests for each row execute function public.wa_on_request_insert();

-- quote sent → client
create or replace function public.wa_on_quote()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; fname text;
begin
  begin
    if new.status = 'sent' then
      select * into r from public.hire_requests where id = new.request_id;
      select display_name into fname from public.freelancers where id = new.freelancer_id;
      perform public._wa_user(new.client_id, 'client_quote_received',
        array[public._wa_first(r.client_name), fname, public._wa_money(new.total), r.title], 'qt-' || new.id);
    end if;
  exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists wa_quotes on public.market_quotes;
create trigger wa_quotes after insert on public.market_quotes for each row execute function public.wa_on_quote();

-- project steps on the request
create or replace function public.wa_on_request_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  fname text; total numeric; paid numeric; rct text; ref text := 'rq-' || new.id;
begin
  begin
    select display_name into fname from public.freelancers where id = new.freelancer_id;
    select d.total, d.amount_paid into total, paid from public.documents d where d.id = new.invoice_id;

    if new.stage = 'awaiting_payment' and old.stage is null then
      perform public._wa_user(new.freelancer_id, 'freelancer_quote_accepted', array[public._wa_first(fname), public._wa_money(total), new.title], ref);
    end if;

    if new.payment_report is not null and new.payment_report is distinct from old.payment_report then
      perform public._wa_owner('owner_payment_reported',
        array[new.client_name, public._wa_money(total - paid), new.title, new.payment_report ->> 'reference'], ref || '-pay');
    end if;

    if new.stage = 'in_progress' and old.stage = 'awaiting_payment' then
      select number into rct from public.documents where review_id = new.review_id and doc_type = 'receipt' order by created_at desc limit 1;
      perform public._wa_user(new.client_id, 'client_payment_confirmed', array[public._wa_first(new.client_name), public._wa_money(paid), new.title, coalesce(rct, '-')], ref);
      perform public._wa_user(new.freelancer_id, 'freelancer_payment_secured', array[public._wa_first(fname), new.title, public._wa_money(paid)], ref);
    end if;

    if new.issue is not null and old.issue is null then
      perform public._wa_owner('owner_issue_reported', array[new.title, new.issue ->> 'by', public._wa_note(new.issue ->> 'note')], ref || '-issue');
    end if;

    if new.stage = 'completed' and old.stage is distinct from 'completed' then
      perform public._wa_user(new.freelancer_id, 'freelancer_paid',
        array[public._wa_first(fname), public._wa_money((new.payout ->> 'amount')::numeric), new.title, coalesce(new.payout ->> 'reference', '-')], ref);
      perform public._wa_user(new.client_id, 'client_project_complete', array[public._wa_first(new.client_name), new.title], ref);
    end if;
  exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists wa_requests_update on public.hire_requests;
create trigger wa_requests_update after update on public.hire_requests for each row execute function public.wa_on_request_update();

-- review room decisions → freelancer (and owner when a payout is due)
create or replace function public.wa_on_room()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; fname text; paid numeric;
begin
  begin
    if new.market_request_id is null or new.status is not distinct from old.status then return null; end if;
    select * into r from public.hire_requests where id = new.market_request_id;
    select display_name into fname from public.freelancers where id = r.freelancer_id;
    select amount_paid into paid from public.documents where id = r.invoice_id;
    if new.status = 'changes_requested' then
      perform public._wa_user(r.freelancer_id, 'freelancer_changes_requested',
        array[public._wa_first(fname), r.title, coalesce(nullif(public._wa_note(new.decision_note), ''), 'see the comments in the review room')], 'room-' || new.id || '-' || extract(epoch from new.decided_at)::bigint);
    elsif new.status = 'approved' then
      perform public._wa_user(r.freelancer_id, 'freelancer_work_approved', array[public._wa_first(fname), r.title, public._wa_money(paid)], 'room-' || new.id);
      perform public._wa_owner('owner_payout_due', array[r.client_name, r.title, public._wa_money(paid), fname], 'room-' || new.id);
    end if;
  exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists wa_review_rooms on public.review_projects;
create trigger wa_review_rooms after update of status on public.review_projects for each row execute function public.wa_on_room();

-- new previews from the freelancer → client (at most once every 20 minutes per project)
create or replace function public.wa_on_preview()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.hire_requests;
begin
  begin
    select h.* into r from public.review_projects p join public.hire_requests h on h.id = p.market_request_id
     where p.id = new.project_id and p.freelancer_id = auth.uid();
    if found and r.stage = 'in_progress' then
      perform public._wa_user(r.client_id, 'client_previews_ready', array[public._wa_first(r.client_name), r.title], 'room-' || new.project_id || '-previews');
    end if;
  exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
  end;
  return null;
end;
$$;
drop trigger if exists wa_review_items on public.review_items;
create trigger wa_review_items after insert or update of preview_url on public.review_items for each row execute function public.wa_on_preview();
