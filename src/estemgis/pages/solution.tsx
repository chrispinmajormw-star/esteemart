import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Check } from 'lucide-react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, SOLUTIONS, btnGold, btnGreen, btnLine } from '../ui/GisLayout';
import { InquiryForm } from '../ui/blocks';
import { solutionBySlug, SOLUTION_CONTENT } from '../data/solutions';
import { layerById } from '../data/layers';
import { Nature } from '../explore/ui';
import { loadCourses, type Course } from '../../lib/courses';

const slug = document.getElementById('root')?.dataset.solution || 'disaster-risk';
const s = solutionBySlug(slug) || SOLUTION_CONTENT[0];

const SolutionPage: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c.filter((x) => x.category.includes('GIS') || new RegExp(s.course || 'GIS', 'i').test(x.title)).slice(0, 3)));
  }, []);
  return (
    <GisLayout page="solution">
      <section className="bg-[#123B2A] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <nav aria-label="Breadcrumb" className="text-[13.5px] text-[#9DB5A8]">
            <a href="/estemgis/" className="hover:text-white underline-offset-2 hover:underline">EstemGIS</a> / Solutions
          </nav>
          <h1 className="mt-3 font-display font-extrabold text-[34px] sm:text-[48px] leading-tight max-w-3xl">{s.title}</h1>
          <p className="mt-4 text-[18px] text-[#C7D6CD] max-w-2xl">{s.short}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={`/estemgis/explore/?preset=${s.preset}`} className={btnGold}>Open the ready-made map <ArrowRight className="w-4 h-4" aria-hidden="true" /></a>
            <a href="#start" className={`${btnLine} text-white hover:bg-white hover:text-[#123B2A]`}>Talk to us about a project</a>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid lg:grid-cols-[1.2fr_1fr] gap-12">
        <div>
          <p className="text-[17px] leading-relaxed text-[#2C3A35]">{s.intro}</p>
          <h2 className="mt-10 font-display font-bold text-[22px] text-[#123B2A]">Questions you can start answering</h2>
          <ul className="mt-4 space-y-3">
            {s.questions.map((q) => (
              <li key={q} className="flex gap-3 text-[15.5px] text-[#2C3A35]"><Check className="w-5 h-5 text-[#2E8B57] shrink-0 mt-0.5" aria-hidden="true" />{q}</li>
            ))}
          </ul>
          <h2 className="mt-10 font-display font-bold text-[22px] text-[#123B2A]">Tools in the explorer</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {s.tools.map((t) => <li key={t} className="border border-[#C9D4CE] bg-white px-3 py-1.5 text-[14px]">{t}</li>)}
          </ul>
        </div>
        <aside>
          <h2 className="font-display font-bold text-[20px] text-[#123B2A]">Layers for this work</h2>
          <ul className="mt-4 border border-[#C9D4CE] bg-white divide-y divide-[#E3E9E5]">
            {s.layers.map((id) => {
              const l = layerById(id);
              if (!l) return null;
              return (
                <li key={id} className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[14.5px] font-semibold">{l.title}</span>
                    <Nature n={l.nature} />
                  </div>
                  <p className="mt-1 text-[12.5px] text-[#5B6B65]">{l.attribution} · {l.period}</p>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 border border-[#E8C982] bg-[#FBF3E2] p-4">
            <h3 className="flex items-center gap-2 font-semibold text-[15px] text-[#6B4A06]"><AlertTriangle className="w-4 h-4" aria-hidden="true" /> What this does not do</h3>
            <ul className="mt-2 space-y-2 text-[14px] text-[#6B4A06] leading-relaxed list-disc pl-5">
              {s.limits.map((x) => <li key={x}>{x}</li>)}
            </ul>
          </div>
        </aside>
      </section>

      <section className="bg-white border-y border-[#C9D4CE]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 grid lg:grid-cols-2 gap-10">
          <div>
            <SectionHead kicker="Services" title="Work the EstemGIS team can do with you" />
            <ul className="mt-6 space-y-2">
              {s.services.map((x) => <li key={x} className="flex gap-3 text-[15.5px]"><ArrowRight className="w-4 h-4 text-[#2E8B57] shrink-0 mt-1" aria-hidden="true" />{x}</li>)}
            </ul>
            <a href="/estemgis/services/" className={`mt-6 ${btnGreen}`}>All GIS services</a>
          </div>
          {courses.length > 0 && (
            <div>
              <SectionHead kicker="estemsol edu" title="Related courses" />
              <ul className="mt-6 space-y-3">
                {courses.map((c) => (
                  <li key={c.id}>
                    <a href={`/register.html?course=${encodeURIComponent(c.id)}`} className="block border border-[#C9D4CE] p-4 hover:border-[#2E8B57]">
                      <span className="block font-semibold text-[15.5px] text-[#123B2A]">{c.title}</span>
                      <span className="block text-[13.5px] text-[#5B6B65] mt-0.5">{c.level} · {c.duration} · {c.format}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section id="start" className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 scroll-mt-20">
        <SectionHead kicker="Start a project" title={`Tell us about your ${s.title.toLowerCase()} work`} />
        <div className="mt-6"><InquiryForm sourcePage={`solutions/${s.slug}`} /></div>
      </section>

      <nav aria-label="Other solutions" className="max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <h2 className="text-[14px] font-semibold text-[#55635C] mb-3">Other solutions</h2>
        <ul className="flex flex-wrap gap-2">
          {SOLUTIONS.filter((x) => x.slug !== s.slug).map((x) => (
            <li key={x.slug}><a href={`/estemgis/solutions/${x.slug}/`} className="inline-block border border-[#C9D4CE] bg-white px-3 py-2 text-[14px] font-semibold text-[#123B2A] hover:border-[#2E8B57]">{x.label}</a></li>
          ))}
        </ul>
      </nav>
    </GisLayout>
  );
};

mountPage(<SolutionPage />);
