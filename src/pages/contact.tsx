import type React from 'react';
import { ArrowRight, Facebook, Instagram, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { InquiryForm } from '../components/InquiryForm';
import { useSiteContent } from '../lib/SiteContentContext';
import { whatsappLink } from '../lib/content';

const Contact = () => {
  const { settings } = useSiteContent().content;
  const presetPackage = new URLSearchParams(window.location.search).get('package') || undefined;
  const wa = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I'd like to start a project.`);

  const items = [
    settings.email && { icon: Mail, label: 'Email', value: settings.email, href: `mailto:${settings.email}` },
    settings.phone && {
      icon: Phone,
      label: 'Phone',
      value: settings.phone,
      href: `tel:${settings.phone.replace(/\s+/g, '')}`,
    },
    wa && { icon: MessageCircle, label: 'WhatsApp', value: settings.whatsapp, href: wa },
    settings.facebookUrl && { icon: Facebook, label: 'Facebook', value: settings.brandName, href: settings.facebookUrl },
    settings.instagramUrl && { icon: Instagram, label: 'Instagram', value: 'Follow us', href: settings.instagramUrl },
    settings.location && { icon: MapPin, label: 'Location', value: settings.location, href: '' },
  ].filter(Boolean) as { icon: React.ElementType; label: string; value: string; href: string }[];

  return (
    <>
      <PageHeader title="Contact Us" subtitle="Tell us about your project. We reply within 24 hours." />
      <section className="py-14 sm:py-20 bg-[#F8FBFF]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-3">
            <h2 className="font-display font-extrabold text-2xl text-[#0B1220]">Get in touch</h2>
            <p className="text-sm text-slate-500">Reach us directly, or fill in the form and we&apos;ll get back to you.</p>
            <div className="pt-2 space-y-3">
              {items.map(({ icon: Icon, label, value, href }) => {
                const inner = (
                  <>
                    <span className="w-10 h-10 rounded-xl bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[11px] font-semibold text-slate-400 uppercase tracking-wide">{label}</span>
                      <span className="block text-sm font-semibold text-[#0B1220] truncate">{value}</span>
                    </span>
                  </>
                );
                const cls =
                  'flex items-center gap-3 bg-white rounded-2xl border border-slate-200 p-4 hover:border-sky-300 transition-colors';
                return href ? (
                  <a
                    key={label}
                    href={href}
                    target={href.startsWith('http') ? '_blank' : undefined}
                    rel="noopener noreferrer"
                    className={cls}
                  >
                    {inner}
                  </a>
                ) : (
                  <div key={label} className={cls}>
                    {inner}
                  </div>
                );
              })}
            </div>
            {/* not a project? send people to the right place */}
            <div className="pt-5">
              <p className="text-sm font-semibold text-[#0B1220]">Looking for something else?</p>
              <ul className="mt-2 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
                {[
                  ['Register for a course', 'training.html'],
                  ['Hire a freelancer', 'freelancers.html'],
                  ['Become a freelancer', 'account.html?as=freelancer'],
                  ['Partner with us', 'partner.html'],
                ].map(([l, h]) => (
                  <li key={h}>
                    <a href={h} className="flex items-center justify-between px-4 py-3 text-sm font-semibold text-[#071C41] hover:text-[#0690CF]">
                      {l}
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="lg:col-span-7 bg-white rounded-3xl border border-sky-100 shadow-card p-6 sm:p-8">
            <InquiryForm presetPackage={presetPackage} />
          </div>
        </div>
      </section>
    </>
  );
};

mountPage(
  <Layout page="contact" title="Contact" hideCta>
    <Contact />
  </Layout>
);
