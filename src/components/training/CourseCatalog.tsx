import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, Check, Clock, Search, Signal, Video, X } from 'lucide-react';
import { COURSE_CATEGORIES, COURSE_INCLUDES } from '../../data/courses';
import { Course, DEFAULT_COURSES } from '../../data/courses';
import { loadCourses, registerUrl } from '../../lib/courses';
import { NodeLabel } from '../VisionMission';
import { Stars } from '../Stars';
import { ReviewList } from '../Reviews';
import { byRating, loadCourseRatings, loadCourseReviews, PublicReview, RatingSummary } from '../../lib/ratings';

const RECOMMENDED = 'Recommended';
const ALL = 'All courses';

const Meta: React.FC<{ icon: React.ElementType; children: React.ReactNode }> = ({ icon: Icon, children }) => (
  <span className="inline-flex items-center gap-1.5">
    <Icon className="w-3.5 h-3.5 text-[#0690CF]" />
    {children}
  </span>
);

// ---------------------------------------------------------------------
// View: full course details in a dialog
// ---------------------------------------------------------------------
const CourseDialog: React.FC<{ course: Course; rating?: RatingSummary; onClose: () => void }> = ({ course, rating, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  useEffect(() => {
    if (rating?.count) loadCourseReviews(course.id).then(setReviews);
  }, [course.id, rating?.count]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-6" role="presentation">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#040E24]/60 backdrop-blur-sm cursor-default" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="course-dialog-title"
        className="relative w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl focus:outline-none"
      >
        <div className="tech-surface relative isolate overflow-hidden px-6 sm:px-8 pt-7 pb-7 text-white rounded-t-3xl">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="relative z-10 pr-10">
            <p className="text-[13px] text-[#9CC9F0]">{course.category}</p>
            <h2 id="course-dialog-title" className="mt-2 font-display font-bold text-[24px] sm:text-[28px] leading-[1.15] tracking-[-0.02em]">
              {course.title}
            </h2>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[#B9CCE6]">
              {course.level && <span>{course.level}</span>}
              {course.duration && <span>{course.duration}</span>}
              {course.format && <span>{course.format}</span>}
            </div>
            {!!rating?.count && (
              <div className="mt-3 [&_span]:!text-white">
                <Stars value={rating.avg} count={rating.count} size={15} />
              </div>
            )}
          </div>
        </div>

        <div className="px-6 sm:px-8 py-7 space-y-7">
          <p className="text-[16px] leading-[1.7] text-[#1F2E4A]">{course.summary}</p>

          {course.outcomes.length > 0 && (
            <div>
              <h3 className="font-display font-semibold text-[16px] text-[#071C41]">What you'll learn</h3>
              <ul className="mt-3 space-y-2">
                {course.outcomes.map((o) => (
                  <li key={o} className="flex gap-2.5 text-[14.5px] text-slate-700">
                    <Check className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />
                    {o}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="font-display font-semibold text-[16px] text-[#071C41]">Every course includes</h3>
            <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {COURSE_INCLUDES.map((o) => (
                <li key={o} className="flex gap-2.5 text-[14.5px] text-slate-700">
                  <Check className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />
                  {o}
                </li>
              ))}
            </ul>
          </div>

          {!!rating?.count && (
            <div>
              <h3 className="font-display font-semibold text-[16px] text-[#071C41]">What students say</h3>
              <div className="mt-3">
                <ReviewList reviews={reviews} />
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#D6E4F3] pt-6">
            <div>
              <p className="text-[13px] text-slate-500">Course fee, per person</p>
              <p className="font-display font-bold text-[24px] text-[#071C41]">{course.price}</p>
            </div>
            <a
              href={registerUrl(course.id)}
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#0690CF] text-white text-[15px] font-semibold hover:bg-[#057bb1] transition-colors"
            >
              Register for this course
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------
export const CourseCatalog: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>(DEFAULT_COURSES);
  const [ratings, setRatings] = useState<Record<string, RatingSummary>>({});
  const [filter, setFilter] = useState(RECOMMENDED);
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Course | null>(null);

  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c));
    loadCourseRatings().then(setRatings);
  }, []);

  // open a course from a link like training.html#course-qgis-...
  useEffect(() => {
    const m = window.location.hash.match(/^#course-(.+)$/);
    if (m) {
      const c = courses.find((x) => x.id === decodeURIComponent(m[1]!));
      if (c) setViewing(c);
    }
  }, [courses]);

  const categories = useMemo(() => {
    const used = new Set(courses.map((c) => c.category));
    const ordered = COURSE_CATEGORIES.filter((c) => used.has(c));
    const extra = [...used].filter((c) => c && !COURSE_CATEGORIES.includes(c));
    return [...ordered, ...extra];
  }, [courses]);

  const hasFeatured = courses.some((c) => c.featured);
  const activeFilter = filter === RECOMMENDED && !hasFeatured ? ALL : filter;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = courses.filter((c) => {
      if (q) return `${c.title} ${c.summary} ${c.category}`.toLowerCase().includes(q);
      if (activeFilter === RECOMMENDED) return c.featured;
      if (activeFilter === ALL) return true;
      return c.category === activeFilter;
    });
    // best rated first (a fair score, so a single 5-star rating doesn't jump the queue)
    return byRating(list, (c) => ratings[c.id]?.score, (c) => ratings[c.id]?.count);
  }, [courses, activeFilter, query, ratings]);

  // group by category when showing everything
  const groups = useMemo(() => {
    if (activeFilter !== ALL || query.trim()) return [{ name: '', items: shown }];
    return categories.map((name) => ({ name, items: shown.filter((c) => c.category === name) })).filter((g) => g.items.length);
  }, [shown, categories, activeFilter, query]);

  const prices = courses
    .map((c) => Number(c.price.replace(/[^0-9]/g, '')))
    .filter((n) => n > 0);
  const priceRange =
    prices.length > 0
      ? `MWK ${Math.min(...prices).toLocaleString('en-US')} to ${Math.max(...prices).toLocaleString('en-US')}`
      : '';

  return (
    <div>
      {/* Intro */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
        <div className="lg:col-span-7">
          <NodeLabel>Professional Training Academy</NodeLabel>
          <h2 className="mt-4 font-display font-bold text-[28px] sm:text-[36px] leading-[1.15] tracking-[-0.02em] text-[#071C41] text-balance">
            Learn practical skills that create opportunities
          </h2>
          <p className="mt-4 text-[16.5px] leading-[1.7] text-[#1F2E4A] max-w-2xl">
            Live online courses in GIS, remote sensing, data analysis, disaster risk, graphic design and digital
            technology, for students, researchers and professionals. Register on your own, learn with a live instructor,
            and finish with a certificate.
          </p>
        </div>
        <ul className="lg:col-span-5 grid grid-cols-2 gap-x-6 gap-y-3 text-[14px] text-slate-700">
          {COURSE_INCLUDES.map((t) => (
            <li key={t} className="flex gap-2">
              <Check className="w-4 h-4 mt-0.5 text-[#0690CF] shrink-0" />
              {t}
            </li>
          ))}
        </ul>
      </div>

      {/* Filters */}
      <div className="mt-10 flex flex-col lg:flex-row lg:items-center gap-4 justify-between border-y border-[#D6E4F3] py-4">
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 lg:flex-wrap" role="tablist" aria-label="Course categories">
          {[...(hasFeatured ? [RECOMMENDED] : []), ALL, ...categories].map((name) => {
            const active = !query.trim() && activeFilter === name;
            return (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setFilter(name);
                  setQuery('');
                }}
                className={`shrink-0 px-3.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                  active ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-[#1F2E4A] hover:bg-[#E3EEF9]'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
        <label className="relative shrink-0 lg:w-64">
          <span className="sr-only">Search courses</span>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses"
            className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100"
          />
        </label>
      </div>

      <p className="mt-4 text-[13.5px] text-slate-500">
        {query.trim()
          ? `${shown.length} course${shown.length === 1 ? '' : 's'} found`
          : activeFilter === RECOMMENDED
            ? `Our strongest courses to start with. ${courses.length} courses in total${priceRange ? `, ${priceRange} per person` : ''}.`
            : `${shown.length} course${shown.length === 1 ? '' : 's'}${priceRange && activeFilter === ALL ? `, ${priceRange} per person` : ''}`}
      </p>

      {/* Courses */}
      {shown.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#C9D7E8] p-10 text-center">
          <p className="font-display font-semibold text-[#071C41]">No course matches “{query}”.</p>
          <p className="mt-1 text-sm text-slate-500">Try another word, or browse all courses.</p>
          <button type="button" onClick={() => { setQuery(''); setFilter(ALL); }} className="mt-4 text-sm font-semibold text-[#0690CF] cursor-pointer">
            Show all courses
          </button>
        </div>
      ) : (
        groups.map((g) => (
          <div key={g.name || 'list'} className={g.name ? 'mt-10' : 'mt-6'}>
            {g.name && <h3 className="font-display font-semibold text-[19px] text-[#071C41] mb-4">{g.name}</h3>}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {g.items.map((c) => (
                <article
                  key={c.id}
                  className="group flex flex-col rounded-2xl border border-[#D6E4F3] bg-white p-5 hover:border-[#0690CF]/60 hover:shadow-[0_14px_30px_-18px_rgba(7,28,65,0.35)] transition-[border-color,box-shadow]"
                >
                  <p className="text-[12.5px] text-[#0690CF] font-medium">{c.category}</p>
                  <h4 className="mt-2 font-display font-semibold text-[17px] leading-snug text-[#071C41]">{c.title}</h4>
                  {!!ratings[c.id]?.count && <Stars value={ratings[c.id]!.avg} count={ratings[c.id]!.count} className="mt-1.5" />}
                  <p className="mt-2 text-[14px] leading-[1.6] text-slate-600 line-clamp-3">{c.summary}</p>

                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12.5px] text-slate-600">
                    {c.level && <Meta icon={Signal}>{c.level}</Meta>}
                    {c.duration && <Meta icon={Clock}>{c.duration}</Meta>}
                    {c.format && <Meta icon={Video}>{c.format}</Meta>}
                    <Meta icon={Award}>Certificate</Meta>
                  </div>

                  <div className="mt-auto pt-5 flex items-center justify-between gap-3">
                    <p className="font-display font-bold text-[18px] text-[#071C41]">{c.price}</p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setViewing(c)}
                        className="px-3.5 py-2 rounded-lg border border-[#D6E4F3] text-[13.5px] font-semibold text-[#071C41] hover:border-[#0690CF] hover:text-[#0690CF] transition-colors cursor-pointer"
                      >
                        View
                      </button>
                      <a
                        href={registerUrl(c.id)}
                        className="px-3.5 py-2 rounded-lg bg-[#0690CF] text-white text-[13.5px] font-semibold hover:bg-[#057bb1] transition-colors"
                      >
                        Register
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ))
      )}

      {viewing && <CourseDialog course={viewing} rating={ratings[viewing.id]} onClose={() => setViewing(null)} />}
    </div>
  );
};
