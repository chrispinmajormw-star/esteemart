import React from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead } from '../ui/GisLayout';
import { InquiryForm, useSiteContact, whatsappLink } from '../ui/blocks';

const Contact: React.FC = () => {
  const s = useSiteContact();
  return (
    <GisLayout page="contact">
      <section className="bg-[#071C41] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <h1 className="font-display font-extrabold text-[34px] sm:text-[44px]">Contact EstemGIS</h1>
          <p className="mt-3 text-[17px] text-[#C9D7E8] max-w-2xl">Questions about a map, a dataset, the explorer or a project. EstemGIS is the geospatial division of estemsol.</p>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid lg:grid-cols-[320px_1fr] gap-10">
        <aside className="space-y-4">
          <h2 className="font-display font-bold text-[20px] text-[#071C41]">Reach us directly</h2>
          <ul className="space-y-3 text-[15px]">
            {s.email && <li className="flex gap-3"><Mail className="w-5 h-5 text-accent-ink shrink-0" aria-hidden="true" /><a className="underline break-all" href={`mailto:${s.email}?subject=EstemGIS`}>{s.email}</a></li>}
            {s.phone && <li className="flex gap-3"><Phone className="w-5 h-5 text-accent-ink shrink-0" aria-hidden="true" /><a className="underline" href={`tel:${s.phone.replace(/\s/g, '')}`}>{s.phone}</a></li>}
            {s.whatsapp && <li className="flex gap-3"><MessageCircle className="w-5 h-5 text-accent-ink shrink-0" aria-hidden="true" /><a className="underline" href={whatsappLink(s.whatsapp, 'Hello EstemGIS, I have a question about a GIS project.')} target="_blank" rel="noopener noreferrer">WhatsApp</a></li>}
            {s.location && <li className="flex gap-3"><MapPin className="w-5 h-5 text-accent-ink shrink-0" aria-hidden="true" />{s.location}</li>}
          </ul>
          <p className="text-[14px] text-[#52627A]">Found a problem with a layer or a source that is out of date? Tell us with the layer name and what you saw.</p>
        </aside>
        <div>
          <SectionHead title="Send a project request" />
          <div className="mt-6"><InquiryForm sourcePage="contact" /></div>
        </div>
      </section>
    </GisLayout>
  );
};

mountPage(<Contact />);
