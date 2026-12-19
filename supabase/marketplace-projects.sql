-- =====================================================================
-- estemsol: Marketplace Stage 2 (projects, protected payment, receipts)
-- Run once in Supabase → SQL Editor, AFTER:
--   billing-and-reviews.sql, final-files.sql, admin-roles.sql, marketplace.sql
-- Safe to run again.
--
-- When a client accepts a freelancer's quote:
--   1. an invoice (INV-…) and a review room are created automatically
--   2. the client pays estemsol and reports the payment reference
--   3. an admin confirms the payment → a receipt (RCT-…) is issued
--   4. the freelancer uploads watermarked previews to the review room
--   5. the client approves → final files unlock (approved AND paid)
--   6. the owner releases the payout to the freelancer → completed
-- Either side can report a problem; that holds the payout until resolved.
-- =====================================================================

-- ---------- Link invoices and receipts to review rooms ----------
-- (also used by the dashboard's "Documents" box in each review room)
alter table public.documents add column if not exists review_id uuid references public.review_projects (id) on delete set null;
create index if not exists documents_review_idx on public.documents (review_id);

-- ---------- Review rooms that belong to a marketplace project ----------
alter table public.review_projects
  add column if not exists market_request_id uuid,
  add column if not exists freelancer_id uuid references public.freelancers (id) on delete set null;
create unique index if not exists review_projects_market_idx on public.review_projects (market_request_id) where market_request_id is not null;

-- ---------- Project state on each hire request ----------
alter table public.hire_requests
  add column if not exists stage text,
  add column if not exists quote_id uuid references public.market_quotes (id) on delete set null,
  add column if not exists invoice_id uuid references public.documents (id) on delete set null,
  add column if not exists review_id uuid references public.review_projects (id) on delete set null,
  add column if not exists payment_report jsonb,
  add column if not exists payout jsonb,
  add column if not exists issue jsonb,
  add column if not exists closed_note text default '';

alter table public.hire_requests drop constraint if exists hire_requests_status_check;
alter table public.hire_requests add constraint hire_requests_status_check
  check (status in ('new', 'quoted', 'accepted', 'declined', 'cancelled', 'completed'));

alter table public.hire_requests drop constraint if exists hire_requests_stage_check;
alter table public.hire_requests add constraint hire_requests_stage_check
  check (stage is null or stage in ('awaiting_payment', 'in_progress', 'completed', 'refunded', 'cancelled'));

do $$ begin
  alter table public.review_projects
    add constraint review_projects_market_fk foreign key (market_request_id) references public.hire_requests (id) on delete set null;
exception when duplicate_object then null;
end $$;

-- ---------- Document numbers without the admin check (internal only) ----------
create or replace function public._doc_number(p_type text)
returns text language plpgsql security definer set search_path = public as $$
declare pfx text; yr int := extract(year from now())::int; n int;
begin
  pfx := case p_type when 'quote' then 'Q' when 'invoice' then 'INV' when 'receipt' then 'RCT' end;
  if pfx is null then raise exception 'Unknown document type %', p_type; end if;
  insert into public.doc_counters (prefix, year, last) values (pfx, yr, 1)
  on conflict (prefix, year) do update set last = public.doc_counters.last + 1
  returning last into n;
  return pfx || '-' || yr || '-' || lpad(n::text, 3, '0');
end;
$$;
revoke execute on function public._doc_number(text) from public, anon, authenticated;

-- ---------- Paid = confirmed by hand OR invoices (by inquiry or by room) fully paid ----------
create or replace function public._review_access(p_project uuid)
returns jsonb language plpgsql security definer set search_path = public stable as $$
declare
  p public.review_projects;
  inv_count int := 0;
  balance numeric := 0;
  approved boolean;
  paid boolean;
  unlocked boolean;
begin
  select * into p from public.review_projects where id = p_project;
  if not found then return null; end if;

  select count(*), coalesce(sum(greatest(d.total - d.amount_paid, 0)), 0)
    into inv_count, balance
    from public.documents d
   where d.doc_type = 'invoice'
     and d.status <> 'cancelled'
     and (d.review_id = p.id or (p.inquiry_id is not null and d.inquiry_id = p.inquiry_id));

  approved := p.status = 'approved';
  paid := p.payment_confirmed or (inv_count > 0 and balance <= 0);
  unlocked := p.release_mode = 'released' or (p.release_mode = 'auto' and approved and paid);

  return jsonb_build_object('approved', approved, 'paid', paid, 'has_invoice', inv_count > 0,
                            'balance', balance, 'mode', p.release_mode, 'unlocked', unlocked);
end;
$$;
revoke execute on function public._review_access(uuid) from public, anon, authenticated;

-- ---------- Review portal: also lists this room's invoices and receipts ----------
create or replace function public.review_open(p_token text, p_pin text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.review_projects;
begin
  p := public.review_project_for(p_token, p_pin);
  return jsonb_build_object(
    'project', jsonb_build_object(
      'id', p.id, 'title', p.title, 'client_name', p.client_name, 'description', p.description,
      'status', p.status, 'decision_note', p.decision_note, 'decided_by', p.decided_by,
      'decided_at', p.decided_at, 'created_at', p.created_at,
      'freelancer', (select display_name from public.freelancers where id = p.freelancer_id)
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'kind', i.kind, 'title', i.title, 'note', i.note, 'preview_url', i.preview_url,
        'link_url', i.link_url, 'width', i.width, 'height', i.height, 'version', i.version
      ) order by i.sort_order, i.created_at)
      from public.review_items i where i.project_id = p.id
    ), '[]'::jsonb),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'item_id', c.item_id, 'author', c.author, 'body', c.body, 'x', c.x, 'y', c.y,
        'from_client', c.from_client, 'resolved', c.resolved, 'created_at', c.created_at
      ) order by c.created_at)
      from public.review_comments c where c.project_id = p.id
    ), '[]'::jsonb),
    'files', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'size', f.size, 'mime', f.mime, 'note', f.note)
                       order by f.sort_order, f.created_at)
      from public.review_files f where f.project_id = p.id
    ), '[]'::jsonb),
    'access', public._review_access(p.id),
    'documents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'doc_type', d.doc_type, 'number', d.number, 'status', d.status, 'title', d.title,
        'total', d.total, 'amount_paid', d.amount_paid, 'currency', d.currency, 'issue_date', d.issue_date,
        'due_date', d.due_date, 'share_token', d.share_token
      ) order by d.issue_date, d.created_at)
      from public.documents d where d.review_id = p.id and d.doc_type in ('invoice', 'receipt') and d.status <> 'cancelled'
    ), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.review_open(text, text) to anon, authenticated;

-- ---------- Marketplace rooms: nothing to approve until there is work to see ----------
create or replace function public.review_decide(p_token text, p_pin text, p_decision text, p_name text, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.review_projects;
begin
  p := public.review_project_for(p_token, p_pin);
  if p_decision not in ('approved', 'changes_requested') then raise exception 'Invalid decision'; end if;
  if coalesce(trim(p_name), '') = '' or length(p_name) > 80 then raise exception 'Please type your name.'; end if;
  if length(coalesce(p_note, '')) > 2000 then raise exception 'Note is too long.'; end if;
  if p.market_request_id is not null then
    if not exists (select 1 from public.review_items where project_id = p.id) then
      raise exception 'There is no work to review yet. The freelancer will upload previews here.';
    end if;
    if (select stage from public.hire_requests where id = p.market_request_id) <> 'in_progress' then
      raise exception 'The project opens for approval once your payment to estemsol is confirmed.';
    end if;
  end if;
  update public.review_projects
     set status = p_decision, decided_by = trim(p_name), decision_note = coalesce(trim(p_note), ''),
         decided_at = now(), updated_at = now()
   where id = p.id;
  return public.review_open(p_token, p_pin);
end;
$$;
grant execute on function public.review_decide(text, text, text, text, text) to anon, authenticated;

-- ---------- Accepting a quote starts the project ----------
create or replace function public._start_market_project(p_quote uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  q public.market_quotes;
  r public.hire_requests;
  f public.freelancers;
  cname text; cemail text; cphone text;
  inv uuid; room uuid;
begin
  select * into q from public.market_quotes where id = p_quote;
  select * into r from public.hire_requests where id = q.request_id;
  select * into f from public.freelancers where id = r.freelancer_id;
  select coalesce(nullif(p.full_name, ''), r.client_name, 'Client'), coalesce(u.email, ''), coalesce(p.phone, '')
    into cname, cemail, cphone
    from auth.users u left join public.profiles p on p.id = u.id where u.id = r.client_id;

  insert into public.review_projects (title, client_name, client_email, client_phone, description, status,
                                      release_mode, watermark_text, market_request_id, freelancer_id)
  values (r.title, cname, cemail, cphone, r.details, 'in_review', 'auto',
          '© estemsol • ' || cname || ' • PREVIEW', r.id, r.freelancer_id)
  returning id into room;

  insert into public.documents (doc_type, number, status, client_name, client_email, client_phone, title, items,
                                total, currency, issue_date, due_date, notes, meta, review_id)
  values ('invoice', public._doc_number('invoice'), 'sent', cname, cemail, cphone, r.title,
          (select coalesce(jsonb_agg(jsonb_build_object('description', i->>'description', 'qty', 1,
                                                        'unit_price', (i->>'amount')::numeric)), '[]'::jsonb)
             from jsonb_array_elements(q.items) i),
          q.total, coalesce(q.currency, 'MWK'), current_date, current_date + 7,
          'Freelancer: ' || f.display_name || '. Pay estemsol; we hold the payment and release it to the freelancer when you approve the final work.',
          jsonb_build_object('market_request_id', r.id, 'freelancer', f.display_name, 'quote_id', q.id),
          room)
  returning id into inv;

  update public.hire_requests
     set stage = 'awaiting_payment', quote_id = q.id, invoice_id = inv, review_id = room, updated_at = now()
   where id = r.id;
end;
$$;
revoke execute on function public._start_market_project(uuid) from public, anon, authenticated;

create or replace function public.respond_market_quote(p_quote uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare q public.market_quotes;
begin
  select * into q from public.market_quotes where id = p_quote;
  if not found then raise exception 'Quote not found.'; end if;
  if q.client_id <> auth.uid() then raise exception 'Only the client can respond to this quote.'; end if;
  if q.status <> 'sent' then raise exception 'This quote is no longer open.'; end if;
  if q.valid_until is not null and q.valid_until < current_date then raise exception 'This quote has expired. Ask the freelancer for a new one.'; end if;
  update public.market_quotes set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now() where id = q.id;
  if p_accept then
    update public.hire_requests set status = 'accepted', updated_at = now() where id = q.request_id;
    perform public._start_market_project(q.id);
  end if;
end;
$$;

-- ---------- What each side sees about a project ----------
create or replace function public.market_project(p_request uuid)
returns jsonb language plpgsql security definer set search_path = public stable as $$
declare
  r public.hire_requests; p public.review_projects; inv public.documents;
  side text; acc jsonb;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found or r.stage is null then return null; end if;
  side := case when r.client_id = auth.uid() then 'client' when r.freelancer_id = auth.uid() then 'freelancer'
               when public.is_admin() then 'admin' end;
  if side is null then raise exception 'You are not part of this project.'; end if;
  select * into p from public.review_projects where id = r.review_id;
  select * into inv from public.documents where id = r.invoice_id;
  acc := case when p.id is not null then public._review_access(p.id) end;

  return jsonb_build_object(
    'side', side,
    'stage', r.stage,
    'total', inv.total,
    'paid', coalesce(inv.amount_paid, 0),
    'currency', coalesce(inv.currency, 'MWK'),
    'invoice_number', inv.number,
    'due_date', inv.due_date,
    'payment_report', r.payment_report,
    'payout', r.payout,
    'issue', r.issue,
    'closed_note', r.closed_note,
    'review', jsonb_build_object(
      'id', p.id, 'status', p.status, 'decision_note', p.decision_note, 'decided_at', p.decided_at,
      'watermark_text', p.watermark_text,
      'items', (select count(*) from public.review_items where project_id = p.id),
      'open_comments', (select count(*) from public.review_comments where project_id = p.id and from_client and not resolved),
      'files', (select count(*) from public.review_files where project_id = p.id),
      'unlocked', coalesce((acc ->> 'unlocked')::boolean, false),
      -- the review link lets its holder approve the work, so only the client (and admins) get it
      'access_token', case when side <> 'freelancer' then p.access_token end
    ),
    'documents', case when side <> 'freelancer' then coalesce((
      select jsonb_agg(jsonb_build_object('doc_type', d.doc_type, 'number', d.number, 'total', d.total,
                                          'amount_paid', d.amount_paid, 'issue_date', d.issue_date,
                                          'share_token', d.share_token) order by d.created_at)
      from public.documents d where d.review_id = p.id and d.doc_type in ('invoice', 'receipt') and d.status <> 'cancelled'
    ), '[]'::jsonb) end
  );
end;
$$;
grant execute on function public.market_project(uuid) to authenticated;

-- ---------- Client: "I have paid" ----------
create or replace function public.report_market_payment(p_request uuid, p_method text, p_reference text, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found or r.client_id <> auth.uid() then raise exception 'Project not found.'; end if;
  if r.stage <> 'awaiting_payment' then raise exception 'This project is not waiting for payment.'; end if;
  if length(trim(coalesce(p_method, ''))) = 0 then raise exception 'Choose how you paid.'; end if;
  if length(trim(coalesce(p_reference, ''))) < 3 then raise exception 'Enter the transaction reference from your payment.'; end if;
  update public.hire_requests
     set payment_report = jsonb_build_object('method', left(trim(p_method), 60), 'reference', left(trim(p_reference), 120),
                                             'note', left(coalesce(trim(p_note), ''), 500), 'at', now()),
         updated_at = now()
   where id = r.id;
end;
$$;
grant execute on function public.report_market_payment(uuid, text, text, text) to authenticated;

-- ---------- Admin: confirm money received → receipt ----------
create or replace function public.confirm_market_payment(p_request uuid, p_amount numeric, p_method text, p_reference text, p_date date default current_date)
returns uuid language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; inv public.documents; rid uuid; paid_now numeric; bal numeric;
begin
  if not public.is_admin() then raise exception 'Only admins can confirm payments.'; end if;
  select * into r from public.hire_requests where id = p_request;
  if not found or r.stage is null then raise exception 'Project not found.'; end if;
  if r.stage not in ('awaiting_payment', 'in_progress') then raise exception 'This project is closed.'; end if;
  select * into inv from public.documents where id = r.invoice_id;
  if coalesce(p_amount, 0) <= 0 then raise exception 'Enter the amount received.'; end if;
  if p_amount > inv.total - inv.amount_paid then raise exception 'That is more than the balance of MWK %.', inv.total - inv.amount_paid; end if;
  paid_now := inv.amount_paid + p_amount;
  bal := inv.total - paid_now;

  insert into public.documents (doc_type, number, source_id, status, client_name, client_email, client_phone, title, items,
                                total, currency, issue_date, amount_paid, payment_method, payment_ref, meta, review_id)
  values ('receipt', public._doc_number('receipt'), inv.id, 'issued', inv.client_name, inv.client_email, inv.client_phone, inv.title,
          jsonb_build_array(jsonb_build_object('description', 'Payment for Invoice ' || inv.number || ' — ' || inv.title, 'qty', 1, 'unit_price', p_amount)),
          p_amount, inv.currency, coalesce(p_date, current_date), p_amount, coalesce(p_method, ''), coalesce(p_reference, ''),
          jsonb_build_object('invoice_number', inv.number, 'invoice_total', inv.total, 'paid_to_date', paid_now,
                             'balance_after', bal, 'source_number', inv.number, 'held_for_freelancer', true),
          inv.review_id)
  returning id into rid;

  update public.documents set amount_paid = paid_now, status = case when bal <= 0 then 'paid' else 'partially paid' end,
         updated_at = now() where id = inv.id;
  if bal <= 0 then
    update public.hire_requests set stage = 'in_progress', updated_at = now() where id = r.id;
  end if;
  return rid;
end;
$$;
grant execute on function public.confirm_market_payment(uuid, numeric, text, text, date) to authenticated;

-- ---------- Either side: report a problem (holds the payout) ----------
create or replace function public.raise_market_issue(p_request uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; who text;
begin
  select * into r from public.hire_requests where id = p_request;
  if not found or r.stage is null then raise exception 'Project not found.'; end if;
  who := case when r.client_id = auth.uid() then 'client' when r.freelancer_id = auth.uid() then 'freelancer' end;
  if who is null then raise exception 'You are not part of this project.'; end if;
  if r.stage not in ('awaiting_payment', 'in_progress') then raise exception 'This project is closed.'; end if;
  if length(trim(coalesce(p_note, ''))) < 10 then raise exception 'Describe the problem in a sentence or two.'; end if;
  update public.hire_requests
     set issue = jsonb_build_object('by', who, 'note', left(trim(p_note), 2000), 'at', now()), updated_at = now()
   where id = r.id;
end;
$$;
grant execute on function public.raise_market_issue(uuid, text) to authenticated;

create or replace function public.resolve_market_issue(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only admins can resolve problems.'; end if;
  update public.hire_requests set issue = null, updated_at = now() where id = p_request;
end;
$$;
grant execute on function public.resolve_market_issue(uuid) to authenticated;

-- ---------- Owner: pay the freelancer ----------
create or replace function public.release_market_payout(p_request uuid, p_method text, p_reference text, p_note text default '')
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests; inv public.documents; acc jsonb;
begin
  if not public.is_owner() then raise exception 'Only the owner can pay freelancers.'; end if;
  select * into r from public.hire_requests where id = p_request;
  if not found or r.stage is null then raise exception 'Project not found.'; end if;
  if r.stage <> 'in_progress' then raise exception 'This project is not ready for payout.'; end if;
  if r.issue is not null then raise exception 'Resolve the reported problem first.'; end if;
  acc := public._review_access(r.review_id);
  if not (acc ->> 'approved')::boolean then raise exception 'The client has not approved the work yet.'; end if;
  if not (acc ->> 'paid')::boolean then raise exception 'The client''s payment is not complete.'; end if;
  if length(trim(coalesce(p_reference, ''))) < 3 then raise exception 'Enter the payout transaction reference.'; end if;
  select * into inv from public.documents where id = r.invoice_id;
  update public.hire_requests
     set stage = 'completed', status = 'completed',
         payout = jsonb_build_object('amount', inv.amount_paid, 'method', left(trim(coalesce(p_method, '')), 60),
                                     'reference', left(trim(p_reference), 120), 'note', left(coalesce(trim(p_note), ''), 500), 'at', now()),
         updated_at = now()
   where id = r.id;
  -- the review room stays open so the client can keep downloading the final files
end;
$$;
grant execute on function public.release_market_payout(uuid, text, text, text) to authenticated;

-- ---------- Owner: end a project without a payout (refund or cancel) ----------
create or replace function public.close_market_project(p_request uuid, p_outcome text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.hire_requests;
begin
  if not public.is_owner() then raise exception 'Only the owner can close projects.'; end if;
  if p_outcome not in ('refunded', 'cancelled') then raise exception 'Choose refunded or cancelled.'; end if;
  select * into r from public.hire_requests where id = p_request;
  if not found or r.stage not in ('awaiting_payment', 'in_progress') then raise exception 'This project is already closed.'; end if;
  if length(trim(coalesce(p_note, ''))) < 5 then raise exception 'Add a short note explaining why.'; end if;
  update public.hire_requests set stage = p_outcome, status = 'cancelled', issue = null,
         closed_note = left(trim(p_note), 1000), updated_at = now() where id = r.id;
  update public.documents set status = 'cancelled', updated_at = now()
   where id = r.invoice_id and amount_paid = 0;
  update public.review_projects set status = 'closed', updated_at = now() where id = r.review_id;
end;
$$;
grant execute on function public.close_market_project(uuid, text, text) to authenticated;

-- ---------- The freelancer works inside their project's review room ----------
create or replace function public.is_room_freelancer(p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.review_projects p join public.hire_requests r on r.id = p.market_request_id
     where p.id = p_project and p.freelancer_id = auth.uid() and r.stage in ('awaiting_payment', 'in_progress')
  );
$$;
-- folder names that are not room ids simply do not match (never an error)
create or replace function public._try_uuid(p text)
returns uuid language plpgsql immutable as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

-- read access to their rooms stays available after completion
create or replace function public.is_room_freelancer_any(p_project uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.review_projects p where p.id = p_project and p.freelancer_id = auth.uid() and p.market_request_id is not null);
$$;
grant execute on function public.is_room_freelancer(uuid) to authenticated;
grant execute on function public.is_room_freelancer_any(uuid) to authenticated;

drop policy if exists "review_items freelancer read" on public.review_items;
create policy "review_items freelancer read" on public.review_items for select using (public.is_room_freelancer_any(project_id));
drop policy if exists "review_items freelancer write" on public.review_items;
create policy "review_items freelancer write" on public.review_items for insert with check (public.is_room_freelancer(project_id));
drop policy if exists "review_items freelancer update" on public.review_items;
create policy "review_items freelancer update" on public.review_items for update
  using (public.is_room_freelancer(project_id)) with check (public.is_room_freelancer(project_id));
drop policy if exists "review_items freelancer delete" on public.review_items;
create policy "review_items freelancer delete" on public.review_items for delete using (public.is_room_freelancer(project_id));

drop policy if exists "review_comments freelancer read" on public.review_comments;
create policy "review_comments freelancer read" on public.review_comments for select using (public.is_room_freelancer_any(project_id));
drop policy if exists "review_comments freelancer reply" on public.review_comments;
create policy "review_comments freelancer reply" on public.review_comments for insert
  with check (public.is_room_freelancer(project_id) and from_client = false and resolved = false
              and author = (select display_name from public.freelancers where id = auth.uid()));
drop policy if exists "review_comments freelancer resolve" on public.review_comments;

-- the freelancer can tick a client comment as done (but never change its words)
create or replace function public.resolve_room_comment(p_comment uuid, p_resolved boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c public.review_comments;
begin
  select * into c from public.review_comments where id = p_comment;
  if not found or not public.is_room_freelancer(c.project_id) then raise exception 'Comment not found.'; end if;
  update public.review_comments set resolved = coalesce(p_resolved, true) where id = c.id;
end;
$$;
grant execute on function public.resolve_room_comment(uuid, boolean) to authenticated;

-- final files: freelancer may add and see them; removing them is blocked once the work is approved
drop policy if exists "review_files freelancer read" on public.review_files;
create policy "review_files freelancer read" on public.review_files for select using (public.is_room_freelancer_any(project_id));
drop policy if exists "review_files freelancer add" on public.review_files;
create policy "review_files freelancer add" on public.review_files for insert
  with check (public.is_room_freelancer(project_id) and path like project_id::text || '/%' and downloads = 0);
drop policy if exists "review_files freelancer remove" on public.review_files;
create policy "review_files freelancer remove" on public.review_files for delete
  using (public.is_room_freelancer(project_id)
         and (select status from public.review_projects where id = project_id) <> 'approved');

grant select, insert, update, delete on public.review_items, public.review_comments, public.review_files to authenticated;

-- a new upload after "changes requested" puts the room back into review
create or replace function public.market_room_back_to_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.review_projects set status = 'in_review', updated_at = now()
   where id = new.project_id and market_request_id is not null and status = 'changes_requested'
     and freelancer_id = auth.uid();
  return new;
end;
$$;
drop trigger if exists review_items_market_back on public.review_items;
create trigger review_items_market_back after insert or update of preview_url on public.review_items
  for each row execute function public.market_room_back_to_review();

-- storage: previews ('reviews' bucket, public) and final files ('deliverables', private)
-- live in <room id>/... ; the freelancer of that room may add files there
drop policy if exists "reviews freelancer insert" on storage.objects;
create policy "reviews freelancer insert" on storage.objects for insert
  with check (bucket_id = 'reviews' and public.is_room_freelancer(public._try_uuid((storage.foldername(name))[1])));
drop policy if exists "reviews freelancer delete" on storage.objects;
create policy "reviews freelancer delete" on storage.objects for delete
  using (bucket_id = 'reviews' and public.is_room_freelancer(public._try_uuid((storage.foldername(name))[1])));
drop policy if exists "deliverables freelancer insert" on storage.objects;
create policy "deliverables freelancer insert" on storage.objects for insert
  with check (bucket_id = 'deliverables' and public.is_room_freelancer(public._try_uuid((storage.foldername(name))[1])));
drop policy if exists "deliverables freelancer select" on storage.objects;
create policy "deliverables freelancer select" on storage.objects for select
  using (bucket_id = 'deliverables' and public.is_room_freelancer_any(public._try_uuid((storage.foldername(name))[1])));
drop policy if exists "deliverables freelancer delete" on storage.objects;
create policy "deliverables freelancer delete" on storage.objects for delete
  using (bucket_id = 'deliverables' and public.is_room_freelancer(public._try_uuid((storage.foldername(name))[1]))
         and (select status from public.review_projects where id = public._try_uuid((storage.foldername(name))[1])) <> 'approved');
