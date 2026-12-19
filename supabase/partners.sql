-- =====================================================================
-- estemsol: Partner with us (partnership applications)
-- Run once in Supabase → SQL Editor. Safe to run again.
-- Anyone can apply from partner.html; only admins can read and manage
-- applications (Dashboard → Partnerships).
-- =====================================================================

create table if not exists public.partner_applications (
  id uuid primary key default gen_random_uuid(),
  organisation text not null check (length(trim(organisation)) between 2 and 160),
  org_type text not null default '',
  website text not null default '',
  contact_name text not null check (length(trim(contact_name)) between 2 and 120),
  contact_role text not null default '',
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null default '',
  location text not null default '',
  partnership_types text[] not null default '{}',
  proposal text not null check (length(trim(proposal)) between 20 and 4000),
  heard_from text not null default '',
  status text not null default 'new' check (status in ('new', 'in_discussion', 'accepted', 'declined', 'archived')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists partner_applications_status_idx on public.partner_applications (status, created_at desc);

alter table public.partner_applications enable row level security;

-- applying: anyone, but only as a new application
drop policy if exists "partner apply" on public.partner_applications;
create policy "partner apply" on public.partner_applications for insert to anon, authenticated
  with check (status = 'new' and notes = '');
-- reading and managing: admins only
drop policy if exists "partner admin read" on public.partner_applications;
create policy "partner admin read" on public.partner_applications for select using (public.is_admin());
drop policy if exists "partner admin update" on public.partner_applications;
create policy "partner admin update" on public.partner_applications for update using (public.is_admin()) with check (public.is_admin());
drop policy if exists "partner owner delete" on public.partner_applications;
create policy "partner owner delete" on public.partner_applications for delete using (public.is_owner());

grant insert on public.partner_applications to anon, authenticated;
grant select, update, delete on public.partner_applications to authenticated;

-- simple flood protection: at most 3 applications per email per day
create or replace function public.partner_apply_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  if (select count(*) from public.partner_applications
       where email = new.email and created_at > now() - interval '1 day') >= 3 then
    raise exception 'We already have your application. We''ll be in touch soon.';
  end if;
  new.status := 'new';
  new.notes := '';
  return new;
end;
$$;
drop trigger if exists partner_apply_guard on public.partner_applications;
create trigger partner_apply_guard before insert on public.partner_applications for each row execute function public.partner_apply_guard();

-- optional WhatsApp alert to the owner (only if whatsapp-alerts.sql has been run).
-- The template starts switched OFF: create "owner_partner_application" in Meta first, then switch it on
-- in Dashboard → WhatsApp alerts.
do $$
begin
  if to_regclass('public.wa_templates') is not null then
    insert into public.wa_templates (name, lang, audience, sort_order, body, active)
    values ('owner_partner_application', 'en', 'owner', 5,
            'New partnership application on estemsol from {{1}} ({{2}}). Open the dashboard to read it and reply.', false)
    on conflict (name) do update set body = excluded.body, audience = excluded.audience, sort_order = excluded.sort_order;

    execute $f$
      create or replace function public.wa_on_partner()
      returns trigger language plpgsql security definer set search_path = public as $b$
      begin
        begin
          perform public._wa_owner('owner_partner_application',
            array[new.organisation, coalesce(nullif(array_to_string(new.partnership_types, ', '), ''), 'partnership')], 'pa-' || new.id);
        exception when others then raise warning 'WhatsApp alert skipped: %', sqlerrm;
        end;
        return null;
      end;
      $b$
    $f$;
    execute 'drop trigger if exists wa_partner on public.partner_applications';
    execute 'create trigger wa_partner after insert on public.partner_applications for each row execute function public.wa_on_partner()';
  end if;
end $$;
