-- =====================================================================
-- New contact details: estemsol.cc.cd, Facebook page /estemsol, new email.
-- Updates the settings saved by the dashboard (Settings → Contact & Social).
-- Run once in Supabase → SQL Editor → New query → Run.
-- =====================================================================
update public.site_settings
   set data = coalesce(data, '{}'::jsonb)
              || jsonb_build_object(
                   'email', 'estemsolmw@yahoo.com',
                   'facebookUrl', 'https://www.facebook.com/estemsol/'
                 )
 where id = 1;

select data->>'email' as email, data->>'facebookUrl' as facebook from public.site_settings where id = 1;
