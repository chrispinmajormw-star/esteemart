import React, { useEffect, useState } from 'react';
import { ArrowRight, Award, Building2, Laptop, Linkedin, Package, Printer, QrCode, Users } from 'lucide-react';
import { CertificateSample } from '../site/CertificateSample';
import { supabase } from '../lib/supabase';
import { mountPage } from '../site/mount';
import { Layout } from '../site/Layout';
import { TermsNotice } from '../site/legal';
import { COURSE_CATEGORIES, Course, DEFAULT_COURSES } from '../data/courses';
import { loadCourses } from '../lib/courses';
import { loadCourseRatings, RatingSummary } from '../lib/ratings';
import { CourseCatalog, showCategory } from '../components/training/CourseCatalog';
import { CourseCover, colorFor } from '../components/training/CourseCover';
import { COURSE_CATEGORY_ICONS } from '../components/SideNavbar';
import { TrainingSection } from '../components/TrainingSection';
import { useAccount } from '../site/useAccount';

// =====================================================================
// estemsol edu home (training.html): hero, categories, the course
// catalogue (#courses) and training for organisations (#corporate).
// Old links still work: training.html#corporate, training.html#course-<id>
// =====================================================================

const EduHome: React.FC = () => {
  const account = useAccount();
  const [courses, setCourses] = useState<Course[]>(DEFAULT_COURSES);
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  const [bundles, setBundles] = useState<{ id: string; title: string; description: string; course_ids: string[]; price: number }[]>([]);

  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c));
    loadCourseRatings().then(setRatings);
    supabase
      ?.from('lms_bundles')
      .select('id,title,description,course_ids,price')
      .eq('active', true)
      .then(({ data }) => setBundles((data as typeof bundles) || []));
  }, []);

  // the page is drawn after load, so jump to #courses / #corporate ourselves
  useEffect(() => {
    const h = window.location.hash;
    const id = h === '#corporate' || h === '#individual' ? (h === '#individual' ? 'courses' : 'corporate') : h === '#courses' ? 'courses' : '';
    if (id) window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }), 60);
  }, []);

  // four courses for the hero, from different categories so the covers vary
  const featured = (() => {
    const pool = [...courses.filter((c) => c.featured), ...courses.filter((c) => !c.featured)];
    const pick: Course[] = [];
    for (const c of pool) if (pick.length < 4 && !pick.some((p) => p.category === c.category)) pick.push(c);
    return pick;
  })();
  const categories = COURSE_CATEGORIES.filter((c) => courses.some((x) => x.category === c));
  const facts = [
    { icon: Laptop, text: 'Live online, instructor-led' },
    { icon: Award, text: 'Certificate of completion' },
    { icon: Users, text: 'Real assignments and projects' },
  ];

  return (
    <>
      {/* Hero */}
      <section className="bg-[#EEF4FB] pt-[100px] overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <h1 className="font-display font-bold text-[34px] sm:text-[46px] leading-[1.08] tracking-[-0.03em] text-[#071C41] text-balance">
              Practical skills, taught live by people who use them at work
            </h1>
            <p className="mt-5 text-[17px] leading-[1.65] text-[#1F2E4A] max-w-xl">
              {courses.length} courses in GIS, remote sensing, data analysis, disaster risk, design and digital technology. Learn with a live
              instructor, do real assignments, and finish with a certificate.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <a href="#courses" className="inline-flex items-center gap-2 px-6 py-3.5 bg-accent text-on-accent text-[15px] font-semibold hover:bg-[#057bb1] transition-colors">
                Explore courses
                <ArrowRight className="w-4 h-4" />
              </a>
              <a href="#corporate" className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#071C41]/20 bg-white text-[#071C41] text-[15px] font-semibold hover:border-[#071C41] transition-colors">
                <Building2 className="w-4 h-4" />
                Train your team
              </a>
            </div>
            {!account.signedIn && (
              <p className="mt-5 text-[15px] text-[#1F2E4A]">
                New to estemsol edu?{' '}
                <a href="account.html?as=student" className="font-semibold text-accent-ink underline underline-offset-4 hover:text-[#071C41]">
                  Create your free account
                </a>{' '}
                or{' '}
                <a href="account.html?side=edu" className="font-semibold text-accent-ink underline underline-offset-4 hover:text-[#071C41]">
                  log in
                </a>
                .
              </p>
            )}
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2.5">
              {facts.map((f) => (
                <li key={f.text} className="inline-flex items-center gap-2 text-[14px] text-[#1F2E4A]">
                  <f.icon className="w-4 h-4 text-accent-ink" />
                  {f.text}
                </li>
              ))}
            </ul>
          </div>

          {/* Featured courses mosaic */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3 sm:gap-5 pb-6 lg:pb-0">
            {featured.map((c, i) => (
              <a
                key={c.id}
                href={`#course-${encodeURIComponent(c.id)}`}
                className={`group bg-white overflow-hidden shadow-[0_18px_40px_-24px_rgba(7,28,65,0.55)] hover:-translate-y-0.5 transition-transform ${i % 2 === 1 ? 'translate-y-6' : ''}`}
              >
                <CourseCover id={c.id} category={c.category} className="aspect-[16/10]" />
                <div className="p-3.5">
                  <p className="font-display font-semibold text-[14px] leading-snug text-[#071C41] line-clamp-2 group-hover:text-accent-ink">{c.title}</p>
                  <p className="mt-1 text-[12px] text-slate-500">{[c.level, c.duration].filter(Boolean).join(' · ')}</p>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-14 pb-4">
        <h2 className="font-display font-bold text-[24px] sm:text-[28px] tracking-[-0.02em] text-[#071C41]">Explore by category</h2>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {categories.map((cat) => {
            const Icon = COURSE_CATEGORY_ICONS[cat] ?? Users;
            const n = courses.filter((c) => c.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => showCategory(cat)}
                className="group flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-3.5 text-left p-3.5 sm:p-4 border border-[#DCE6F2] bg-white hover:border-transparent hover:shadow-[0_14px_34px_-20px_rgba(7,28,65,0.5)] transition-[box-shadow,border-color] cursor-pointer"
              >
                <span className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center text-white shrink-0" style={{ backgroundColor: colorFor(cat) }}>
                  <Icon className="w-5 h-5" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display font-semibold text-[13px] sm:text-[14px] leading-snug text-[#071C41]">{cat}</span>
                  <span className="block text-[12.5px] text-slate-500 mt-0.5">{n} course{n === 1 ? '' : 's'}</span>
                </span>
              </button>
            );
          })}
          <a href="#corporate" className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 sm:gap-3.5 p-3.5 sm:p-4 bg-[#071C41] text-white hover:bg-[#0B2A5C] transition-colors">
            <span className="w-9 h-9 sm:w-11 sm:h-11 bg-white/10 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-display font-semibold text-[13px] sm:text-[14px] leading-snug">Training for organisations</span>
              <span className="block text-[12.5px] text-white/70 mt-0.5">Groups of more than 10</span>
            </span>
          </a>
        </div>
      </section>

      {/* Bundles: several courses together at a lower price (set up in Admin → Academy) */}
      {bundles.length > 0 && (
        <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-12">
          <h2 className="font-display font-bold text-[24px] sm:text-[28px] tracking-[-0.02em] text-[#071C41]">Course bundles</h2>
          <p className="mt-1 text-[15px] text-slate-600">Take related courses together and pay less than for each one on its own.</p>
          <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bundles.map((b) => {
              const inc = courses.filter((c) => b.course_ids.includes(c.id));
              const separate = inc.reduce((sum, c) => sum + (Number(c.price.replace(/[^0-9.]/g, '')) || 0), 0);
              return (
                <article key={b.id} className="border border-[#DCE6F2] bg-white p-5 flex flex-col">
                  <p className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-accent-ink">
                    <Package className="w-4 h-4" /> {inc.length} courses
                  </p>
                  <h3 className="mt-1 font-display font-semibold text-[17px] text-[#071C41]">{b.title}</h3>
                  {b.description && <p className="mt-1 text-[13.5px] text-slate-600">{b.description}</p>}
                  <ul className="mt-3 space-y-1 text-[13.5px] text-[#1F2E4A]">
                    {inc.map((c) => (
                      <li key={c.id}>· {c.title}</li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-4 flex items-end justify-between gap-3">
                    <p>
                      <span className="block font-display font-bold text-[20px] text-[#071C41]">MWK {Math.round(b.price).toLocaleString('en-US')}</span>
                      {separate > b.price && <span className="text-[12.5px] text-slate-400 line-through">MWK {separate.toLocaleString('en-US')} separately</span>}
                    </p>
                    <a href={`register.html?bundle=${b.id}`} className="px-4 py-2.5 bg-accent text-on-accent text-[14px] font-semibold">
                      Register
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Catalogue */}
      <section id="courses" className="scroll-mt-[6.5rem] max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-16 sm:pb-20">
        <CourseCatalog courses={courses} ratings={ratings} />
      </section>

      {/* The certificate */}
      <section id="certificate" aria-labelledby="cert-h" className="scroll-mt-[6.5rem] bg-[#071C41] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20 grid lg:grid-cols-[1fr_1.15fr] gap-10 lg:gap-14 items-center">
          <div>
            <p className="text-[13.5px] font-semibold text-accent-bright">Your certificate</p>
            <h2 id="cert-h" className="mt-2 font-display font-bold text-[30px] sm:text-[38px] leading-[1.12]">Finish a course, and show it.</h2>
            <p className="mt-4 text-[16px] text-[#C9D7E8] leading-relaxed max-w-xl">
              When you complete your course, you get an estemsol edu certificate with your name, the course and a number of its own.
            </p>
            <ul className="mt-7 space-y-4 text-[15px]">
              {([
                [QrCode, 'Checked in seconds', 'Employers scan the QR code or open the link to see that it is real. Certificates that are withdrawn show as revoked.'],
                [Linkedin, 'Add it to LinkedIn', 'One click puts it in the Licences and certifications part of your profile.'],
                [Printer, 'Download or print', 'Save it as an A4 PDF, ready to print or attach to job applications.'],
              ] as [React.ElementType, string, string][]).map(([Icon, t, d]) => (
                <li key={t} className="flex gap-3.5">
                  <span className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0"><Icon className="w-5 h-5 text-accent-bright" aria-hidden="true" /></span>
                  <span><b className="block font-semibold text-white">{t}</b><span className="text-[14.5px] text-[#C9D7E8] leading-relaxed">{d}</span></span>
                </li>
              ))}
            </ul>
            <a href="#courses" className="mt-8 inline-flex items-center gap-2 px-6 py-3 bg-accent text-on-accent font-semibold hover:bg-accent-strong transition-colors">
              Find your course <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
          <div className="relative">
            <div aria-hidden="true" className="absolute -inset-10 rounded-full bg-accent/20 blur-3xl" />
            <div className="relative rotate-[-2deg] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.65)] ring-1 ring-white/10">
              <CertificateSample />
            </div>
            <p className="relative mt-4 text-center text-[12.5px] text-[#9FB3CC]">A sample. Yours carries your name, course, date and certificate number.</p>
          </div>
        </div>
      </section>

      {/* Organisations */}
      <section id="corporate" className="scroll-mt-[6.5rem] bg-[#F7FAFD] border-t border-[#E3EBF5] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <TrainingSection />
        </div>
      </section>
    </>
  );
};

mountPage(
  <Layout page="training" title="Courses and training">
    <EduHome />
    <TermsNotice variant="training" />
  </Layout>
);
