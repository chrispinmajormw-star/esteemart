import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Save, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { DEFAULT_SETTINGS, mergeSettings, SiteSettings } from '../lib/content';
import { btnGhost, btnPrimary, Field, ImageInput, inputCls, LinesInput, Notice } from './ui';
import { DEFAULT_PRIVACY, DEFAULT_REFUND, DEFAULT_TERMS_PARTS, LEGAL_LAST_UPDATED, TERMS_PARTS } from '../data/legal';
import { TERMS_FIELD, termsHref } from '../site/legal';

type TextKey = {
  [K in keyof SiteSettings]: SiteSettings[K] extends string ? K : never;
}[keyof SiteSettings];

export type SettingsGroup = 'general' | 'hero' | 'systems' | 'training' | 'legal' | 'billing';

const GROUPS: { id: SettingsGroup; label: string }[] = [
  { id: 'general', label: 'General & Contact' },
  { id: 'hero', label: 'Hero & About' },
  { id: 'systems', label: 'Live Systems (Logos & Links)' },
  { id: 'training', label: 'Training, Services & Footer' },
  { id: 'legal', label: 'Legal Pages' },
  { id: 'billing', label: 'Invoices & Billing' },
];

type LegalField = 'termsGeneralText' | 'termsWebText' | 'termsEduText' | 'termsMarketText' | 'termsGisText' | 'privacyText' | 'refundText';
// the Terms of Service in parts (General + one per division), then Privacy and Refund
const LEGAL_DOCS: { key: LegalField; label: string; note?: string; page: string; fallback: string }[] = [
  ...TERMS_PARTS.map((t) => ({ key: TERMS_FIELD[t.key], label: `Terms of Service: ${t.label}`, note: t.covers, page: termsHref(t.key), fallback: DEFAULT_TERMS_PARTS[t.key] })),
  { key: 'privacyText', label: 'Privacy Policy (all divisions)', page: 'privacy.html', fallback: DEFAULT_PRIVACY },
  { key: 'refundText', label: 'Cancellation & Refund Policy (all divisions)', page: 'refund.html', fallback: DEFAULT_REFUND },
];

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white border border-slate-200/80 shadow-xs p-5 sm:p-6">
    <h3 className="font-display font-bold text-base text-[#0B1220] mb-4">{title}</h3>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>
  </div>
);

export const SettingsEditor: React.FC<{
  initialGroup?: SettingsGroup;
  onGroupChange?: (g: SettingsGroup) => void;
}> = ({ initialGroup = 'general', onGroupChange }) => {
  const [group, setGroup] = useState<SettingsGroup>(initialGroup);
  const [s, setS] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setGroup(initialGroup);
  }, [initialGroup]);

  const selectGroup = (g: SettingsGroup) => {
    setGroup(g);
    onGroupChange?.(g);
  };

  useEffect(() => {
    (async () => {
      if (!supabase) return;
      const { data, error } = await supabase.from('site_settings').select('data').eq('id', 1).maybeSingle();
      if (error) setMsg({ kind: 'error', text: error.message });
      setS(mergeSettings(data?.data));
      setLoading(false);
    })();
  }, []);

  const set = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) =>
    setS((prev) => ({ ...prev, [key]: value }));

  const text = (key: TextKey, label: string, hint?: string, wide = false) => (
    <div className={wide ? 'md:col-span-2' : ''}>
      <Field label={label} hint={hint}>
        <input className={inputCls} value={s[key]} onChange={(e) => set(key, e.target.value)} />
      </Field>
    </div>
  );

  const area = (key: TextKey, label: string, hint?: string) => (
    <div className="md:col-span-2">
      <Field label={label} hint={hint}>
        <textarea className={inputCls} rows={3} value={s[key]} onChange={(e) => set(key, e.target.value)} />
      </Field>
    </div>
  );

  const image = (key: TextKey, label: string) => (
    <div className="md:col-span-2">
      <Field label={label}>
        <ImageInput value={s[key]} onChange={(url) => set(key, url)} folder="site" />
      </Field>
    </div>
  );

  const save = async () => {
    if (!supabase) return;
    setSaving(true);
    const { error } = await supabase
      .from('site_settings')
      .upsert({ id: 1, data: s, updated_at: new Date().toISOString() });
    setSaving(false);
    if (error) setMsg({ kind: 'error', text: error.message });
    else {
      setMsg({ kind: 'ok', text: 'Settings saved. Refresh the website to see the changes.' });
      setTimeout(() => setMsg(null), 4000);
    }
  };

  if (loading) {
    return (
      <div className="text-sm text-slate-400 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading settings…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200/80 p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => selectGroup(g.id)}
              className={`px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                group === g.id
                  ? 'bg-[#0B1220] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-accent-ink'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
        <button type="button" className={btnPrimary} onClick={save} disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save settings
        </button>
      </div>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {group === 'general' && (
      <>
      <Section title="Contact & social media">
        {text('brandName', 'Business name')}
        {text('location', 'Location', 'e.g. Blantyre, Malawi')}
        {text('email', 'Email address')}
        {text('phone', 'Phone number', 'e.g. +265 99 123 4567')}
        {text('whatsapp', 'WhatsApp number', 'With country code, e.g. +265991234567. Adds “Chat on WhatsApp” buttons.')}
        {text('facebookUrl', 'Facebook Page link', 'Copy the address from your browser when your Page is open.')}
        {text('instagramUrl', 'Instagram link (optional)')}
      </Section>
      </>
      )}

      {group === 'hero' && (
      <>
      <Section title="Top banner (hero)">
        {text('heroEyebrow', 'Small label above the title', undefined, true)}
        {text('heroTitleLine1', 'Title — line 1')}
        {text('heroTitleLine2', 'Title — line 2')}
        {area('heroSubtitle', 'Subtitle')}
        {image('heroImage', 'Background picture')}
        {text('reviewsCount', 'Happy clients number', 'e.g. 120+. Leave empty to hide the star badge.')}
        {text('reviewsLabel', 'Label next to that number', 'e.g. Happy Clients')}
      </Section>

      </>
      )}

      {group === 'general' && (
      <>
      <Section title="Numbers / achievements">
        <div className="md:col-span-2 space-y-2">
          <p className="text-[11px] text-slate-400">Up to 3, e.g. “5+ / Years Experience”. Leave empty to hide.</p>
          {s.stats.map((st, i) => (
            <div key={i} className="flex gap-2">
              <input
                className={inputCls + ' max-w-[120px]'}
                placeholder="200+"
                value={st.value}
                onChange={(e) => set('stats', s.stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
              />
              <input
                className={inputCls}
                placeholder="Projects Completed"
                value={st.label}
                onChange={(e) => set('stats', s.stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              />
              <button type="button" className={btnGhost} onClick={() => set('stats', s.stats.filter((_, j) => j !== i))}>
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          {s.stats.length < 3 && (
            <button type="button" className={btnGhost} onClick={() => set('stats', [...s.stats, { value: '', label: '' }])}>
              <Plus className="w-4 h-4" /> Add number
            </button>
          )}
        </div>
      </Section>

      <Section title="Clients (“Trusted by” strip)">
        <div className="md:col-span-2">
          <Field label="Client / business names" hint="One per line. Leave empty to hide this strip.">
            <LinesInput value={s.clients} onChange={(v) => set('clients', v)} rows={4} />
          </Field>
        </div>
      </Section>
      </>
      )}

      {group === 'systems' && (
      <Section title="Live Systems & Running Platforms (Logo + Link)">
        <div className="md:col-span-2 space-y-4">
          <p className="text-[11px] text-slate-400">
            Showcase websites, mobile apps, GIS maps, management systems, or dashboards you created that are currently running. Leave empty to hide the section.
          </p>
          {(s.liveSystems || []).map((sys, i) => (
            <div key={i} className="border border-slate-200 p-4 space-y-3 bg-slate-50/60">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">System #{i + 1}</span>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => set('liveSystems', s.liveSystems.filter((_, j) => j !== i))}
                >
                  <X className="w-4 h-4" /> Remove
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="System / Product Name">
                  <input
                    className={inputCls}
                    placeholder="e.g. Malawi GIS Portal"
                    value={sys.name}
                    onChange={(e) =>
                      set(
                        'liveSystems',
                        s.liveSystems.map((x, j) => (j === i ? { ...x, name: e.target.value } : x))
                      )
                    }
                  />
                </Field>
                <Field label="Category">
                  <input
                    className={inputCls}
                    placeholder="e.g. GIS & Mapping, Web App, Dashboard"
                    value={sys.category}
                    onChange={(e) =>
                      set(
                        'liveSystems',
                        s.liveSystems.map((x, j) => (j === i ? { ...x, category: e.target.value } : x))
                      )
                    }
                  />
                </Field>
              </div>
              <Field label="Live URL (Link)">
                <input
                  className={inputCls}
                  placeholder="https://example.com"
                  value={sys.url}
                  onChange={(e) =>
                    set(
                      'liveSystems',
                      s.liveSystems.map((x, j) => (j === i ? { ...x, url: e.target.value } : x))
                    )
                  }
                />
              </Field>
              <Field label="Short Description">
                <textarea
                  className={inputCls}
                  rows={2}
                  placeholder="What does this system do?"
                  value={sys.description}
                  onChange={(e) =>
                    set(
                      'liveSystems',
                      s.liveSystems.map((x, j) => (j === i ? { ...x, description: e.target.value } : x))
                    )
                  }
                />
              </Field>
              <Field label="System Logo">
                <ImageInput
                  value={sys.logo}
                  onChange={(url) =>
                    set(
                      'liveSystems',
                      s.liveSystems.map((x, j) => (j === i ? { ...x, logo: url } : x))
                    )
                  }
                  folder="systems"
                />
              </Field>
            </div>
          ))}
          <button
            type="button"
            className={btnGhost}
            onClick={() =>
              set('liveSystems', [
                ...(s.liveSystems || []),
                { name: '', category: '', description: '', url: '', logo: '' },
              ])
            }
          >
            <Plus className="w-4 h-4" /> Add running system
          </button>
        </div>
      </Section>
      )}

      {group === 'training' && (
      <>
      <Section title="Corporate workshops (Training → Corporate)">
        <div className="md:col-span-2 space-y-4">
          <p className="text-[11px] text-slate-400">
            Workshops for organisations training groups of more than 10 people. Prices are per group. Individual online
            courses are managed in the Online Courses tab.
          </p>
          {(s.trainingPrograms || []).map((prog, i) => (
            <div key={i} className="border border-slate-200 p-4 space-y-3 bg-slate-50/60">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">Program #{i + 1}</span>
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() =>
                    set('trainingPrograms', s.trainingPrograms.filter((_, j) => j !== i))
                  }
                >
                  <X className="w-4 h-4" /> Remove
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Program Title">
                  <input
                    className={inputCls}
                    placeholder="e.g. Applied AI & Automation for Teams"
                    value={prog.title}
                    onChange={(e) =>
                      set(
                        'trainingPrograms',
                        s.trainingPrograms.map((x, j) => (j === i ? { ...x, title: e.target.value } : x))
                      )
                    }
                  />
                </Field>
                <Field label="Track">
                  <input
                    className={inputCls}
                    placeholder="e.g. AI & Automation, GIS & Mapping"
                    value={prog.track}
                    onChange={(e) =>
                      set(
                        'trainingPrograms',
                        s.trainingPrograms.map((x, j) => (j === i ? { ...x, track: e.target.value } : x))
                      )
                    }
                  />
                </Field>
                <Field label="Duration">
                  <input
                    className={inputCls}
                    placeholder="e.g. 2-Day Workshop or 60–90 Min Session"
                    value={prog.duration}
                    onChange={(e) =>
                      set(
                        'trainingPrograms',
                        s.trainingPrograms.map((x, j) => (j === i ? { ...x, duration: e.target.value } : x))
                      )
                    }
                  />
                </Field>
                <Field label="Format">
                  <input
                    className={inputCls}
                    placeholder="e.g. Online / In-Person"
                    value={prog.format}
                    onChange={(e) =>
                      set(
                        'trainingPrograms',
                        s.trainingPrograms.map((x, j) => (j === i ? { ...x, format: e.target.value } : x))
                      )
                    }
                  />
                </Field>
                <Field label="Price (MWK)">
                  <input
                    className={inputCls}
                    placeholder="e.g. MWK 650,000"
                    value={prog.price}
                    onChange={(e) =>
                      set(
                        'trainingPrograms',
                        s.trainingPrograms.map((x, j) => (j === i ? { ...x, price: e.target.value } : x))
                      )
                    }
                  />
                </Field>
                <Field label="Schedule / Next Date">
                  <input
                    className={inputCls}
                    placeholder="e.g. Flexible / On-Demand or Weekly Slots Open"
                    value={prog.nextDate}
                    onChange={(e) =>
                      set(
                        'trainingPrograms',
                        s.trainingPrograms.map((x, j) => (j === i ? { ...x, nextDate: e.target.value } : x))
                      )
                    }
                  />
                </Field>
              </div>
              <Field label="Summary">
                <textarea
                  className={inputCls}
                  rows={2}
                  placeholder="What will participants learn?"
                  value={prog.summary}
                  onChange={(e) =>
                    set(
                      'trainingPrograms',
                      s.trainingPrograms.map((x, j) => (j === i ? { ...x, summary: e.target.value } : x))
                    )
                  }
                />
              </Field>
            </div>
          ))}
          <button
            type="button"
            className={btnGhost}
            onClick={() =>
              set('trainingPrograms', [
                ...(s.trainingPrograms || []),
                {
                  title: '',
                  track: '',
                  duration: '',
                  format: 'Online / In-Person',
                  price: '',
                  nextDate: 'Flexible / On-Demand',
                  summary: '',
                },
              ])
            }
          >
            <Plus className="w-4 h-4" /> Add training program
          </button>
        </div>
      </Section>
      </>
      )}

      {group === 'hero' && (
      <>
      <Section title="About section">
        {text('aboutBadge', 'Small label')}
        {text('aboutTitle', 'Heading')}
        {area('aboutText', 'About text')}
        {image('aboutImage', 'About picture')}
      </Section>

      <Section title="Vision, mission & values (About page)">
        {area('visionText', 'Our vision', 'Where you want the world to be. One or two sentences.')}
        {area('missionText', 'Our mission', 'What you do every day to get there.')}
        <div className="md:col-span-2 space-y-3">
          <p className="text-sm font-semibold text-slate-700">What we stand for</p>
          <p className="text-xs text-slate-500 -mt-2">Short title plus one sentence each. Up to 6. Remove all to hide this part.</p>
          {s.values.map((v, i) => (
            <div key={i} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start">
              <input
                className={`${inputCls} sm:col-span-4`}
                placeholder="Title, e.g. Skills that stay"
                value={v.title}
                onChange={(e) => set('values', s.values.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))}
              />
              <textarea
                className={`${inputCls} sm:col-span-7 min-h-[64px]`}
                placeholder="One sentence"
                value={v.text}
                onChange={(e) => set('values', s.values.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
              />
              <button type="button" className={`${btnGhost} sm:col-span-1`} aria-label="Remove value" onClick={() => set('values', s.values.filter((_, j) => j !== i))}>
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          {s.values.length < 6 && (
            <button type="button" className={btnGhost} onClick={() => set('values', [...s.values, { title: '', text: '' }])}>
              <Plus className="w-4 h-4" /> Add value
            </button>
          )}
        </div>
      </Section>

      <Section title="Our team (About page)">
        <div className="md:col-span-2 space-y-4">
          <p className="text-[11px] text-slate-400">
            Each person shows with their photo, role and a short bio. Portrait photos work best (4:5, at least 800 px tall).
          </p>
          {(s.team || []).map((m, i) => {
            const update = (patch: Partial<typeof m>) => set('team', s.team.map((x, j) => (j === i ? { ...x, ...patch } : x)));
            const move = (dir: -1 | 1) => {
              const next = [...s.team];
              const [item] = next.splice(i, 1);
              next.splice(i + dir, 0, item!);
              set('team', next);
            };
            return (
              <div key={i} className="border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-700">{m.name || `Team member ${i + 1}`}</p>
                  <div className="flex gap-1">
                    <button type="button" className={btnGhost} disabled={i === 0} onClick={() => move(-1)} aria-label="Move up">
                      ↑
                    </button>
                    <button type="button" className={btnGhost} disabled={i === s.team.length - 1} onClick={() => move(1)} aria-label="Move down">
                      ↓
                    </button>
                    <button type="button" className={btnGhost} onClick={() => set('team', s.team.filter((_, j) => j !== i))} aria-label="Remove">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input className={inputCls} placeholder="Full name" value={m.name} onChange={(e) => update({ name: e.target.value })} />
                  <input className={inputCls} placeholder="Role, e.g. Director of Operations" value={m.role} onChange={(e) => update({ role: e.target.value })} />
                </div>
                <textarea className={`${inputCls} min-h-[96px]`} placeholder="Short bio" value={m.bio} onChange={(e) => update({ bio: e.target.value })} />
                <ImageInput value={m.photo} onChange={(url) => update({ photo: url })} folder="site" />
              </div>
            );
          })}
          <button type="button" className={btnGhost} onClick={() => set('team', [...(s.team || []), { name: '', role: '', bio: '', photo: '' }])}>
            <Plus className="w-4 h-4" /> Add team member
          </button>
        </div>
      </Section>

      <Section title="Certificate signature">
        <p className="md:col-span-2 text-[11px] text-slate-400 -mb-1">
          The name and title printed on course certificates, and a picture of your signature (sign in black or dark blue ink on white paper, photograph or scan it, and upload it; a PNG with a clear background looks best). The photo is used for the first team member if they have none.
        </p>
        {text('ownerName', 'Name')}
        {text('ownerRole', 'Role / title')}
        {image('certificateSignature', 'Signature on certificates')}
        {image('ownerImage', 'Photo')}
      </Section>
      </>
      )}

      {group === 'training' && (
      <>
      <Section title="Services">
        {text('servicesTitle', 'Heading', undefined, true)}
        {area('servicesText', 'Intro text')}
        <div className="md:col-span-2">
          <Field label="Services list" hint="One per line.">
            <LinesInput value={s.services} onChange={(v) => set('services', v)} rows={5} />
          </Field>
        </div>
      </Section>

      <Section title="Bottom banner & footer">
        {text('ctaTitle', 'Banner heading', undefined, true)}
        {area('ctaText', 'Banner text')}
        {area('footerTagline', 'Footer description')}
      </Section>
      </>
      )}

      {group === 'billing' && (
        <>
          <Notice kind="info">
            These details are printed on every quotation, invoice and receipt. Your business name, email and phone come
            from General &amp; Contact.
          </Notice>
          <Section title="Business details">
            {area('businessAddress', 'Business address', 'e.g. P.O. Box 123, Blantyre, Malawi')}
            {text('registrationNo', 'Registration / TPIN number (optional)', 'Shown under your address if filled in.')}
          </Section>
          <Section title="How clients pay you">
            <div className="md:col-span-2">
              <Field
                label="Payment details"
                hint="Printed on quotations and invoices. One per line, e.g. bank name, account name and number, Airtel Money / TNM Mpamba numbers."
              >
                <textarea
                  className={inputCls}
                  rows={5}
                  value={s.paymentDetails}
                  placeholder={'National Bank of Malawi — Account: 1234567 — Name: estemsol\nAirtel Money: 099 xxx xxxx (Name)\nTNM Mpamba: 088 xxx xxxx (Name)'}
                  onChange={(e) => set('paymentDetails', e.target.value)}
                />
              </Field>
            </div>
          </Section>
          <Section title="Defaults for new documents">
            {text('defaultTaxRate', 'Tax / VAT rate %', 'Use 0 if you do not charge VAT. Malawi standard VAT is 16.5% if you are VAT-registered.')}
            {text('quoteValidDays', 'Quotation valid for (days)')}
            {text('invoiceDueDays', 'Invoice due after (days)')}
            {area('documentFooter', 'Footer message', 'Printed at the bottom of every document.')}
          </Section>
        </>
      )}

      {group === 'legal' && (
        <>
          <Notice kind="info">
            These texts appear on the Terms, Privacy and Refund pages. The Terms of Service are in parts: the General terms apply
            everywhere, and each division (estemsol, estemsol edu, estemart, EstemGIS) has its own part, shown on its own tab of the
            Terms page and linked from that division's footer. Formatting: start a line with{' '}
            <code>## </code> for a heading, <code>- </code> for a bullet, and wrap words in <code>**double stars**</code>{' '}
            for bold. <code>{'{{brand}}'}</code>, <code>{'{{email}}'}</code>, <code>{'{{phone}}'}</code>,{' '}
            <code>{'{{whatsapp}}'}</code> and <code>{'{{location}}'}</code> are filled in automatically from General &amp;
            Contact. When you change something important, update the date below.
          </Notice>

          <Section title="Version">
            <div className="md:col-span-2">
              <Field
                label="Last updated date"
                hint={`Shown at the top of each legal page and recorded with every inquiry. Leave empty to use ${LEGAL_LAST_UPDATED}.`}
              >
                <input
                  className={inputCls + ' max-w-xs'}
                  placeholder={LEGAL_LAST_UPDATED}
                  value={s.legalUpdated}
                  onChange={(e) => set('legalUpdated', e.target.value)}
                />
              </Field>
            </div>
          </Section>

          {s.termsText?.trim() && (
            <Notice kind="info">
              <span className="block font-semibold">Your earlier single Terms text</span>
              The Terms are now in parts, so the single Terms text you edited before is no longer shown on the website. Copy anything
              you still need into the right part below, then remove it.{' '}
              <button type="button" className="underline font-semibold" onClick={() => navigator.clipboard?.writeText(s.termsText)}>
                Copy it
              </button>{' '}
              ·{' '}
              <button type="button" className="underline font-semibold" onClick={() => window.confirm('Remove the earlier single Terms text?') && set('termsText', '')}>
                Remove it
              </button>
            </Notice>
          )}

          {LEGAL_DOCS.map((doc) => (
            <Section key={doc.key} title={doc.label}>
              <div className="md:col-span-2 space-y-2">
                {doc.note && <p className="text-[12.5px] text-slate-500 -mt-2">{doc.note}</p>}
                <textarea
                  className={inputCls + ' font-mono text-xs leading-relaxed'}
                  rows={18}
                  value={s[doc.key] || doc.fallback}
                  onChange={(e) => set(doc.key, e.target.value === doc.fallback ? '' : e.target.value)}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <a className={btnGhost} href={doc.page} target="_blank" rel="noopener noreferrer">
                    View page
                  </a>
                  {s[doc.key] && (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => {
                        if (window.confirm(`Reset the ${doc.label} to the original text?`)) set(doc.key, '');
                      }}
                    >
                      Reset to original text
                    </button>
                  )}
                  <span className="text-[11px] text-slate-400">
                    {s[doc.key] ? 'Custom text (edited)' : 'Using the original text'}
                  </span>
                </div>
              </div>
            </Section>
          ))}
        </>
      )}

      <div className="flex justify-end">
        <button type="button" className={btnPrimary} onClick={save} disabled={saving}>
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save settings
        </button>
      </div>
    </div>
  );
};
