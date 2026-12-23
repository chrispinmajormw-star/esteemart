import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { COURSE_CATEGORIES, COURSE_INCLUDES } from '../../data/courses';
import { Course, DEFAULT_COURSES } from '../../data/courses';
import { loadCourses, registerUrl } from '../../lib/courses';
import { Stars } from '../Stars';
import { ReviewList } from '../Reviews';
import { byRating, loadCourseRatings, loadCourseReviews, PublicReview, RatingSummary } from '../../lib/ratings';
import { assetUrl } from '../../utils/assets';
import { CourseCover } from './CourseCover';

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
        <div className="relative isolate overflow-hidden px-6 sm:px-8 pt-7 pb-7 text-white rounded-t-3xl">
          <CourseCover id={course.id} category={course.category} plain className="absolute inset-0 -z-10" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/35 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="relative z-10 pr-10">
            <p className="text-[13px] text-white/80">{course.category}</p>
            <h2 id="course-dialog-title" className="mt-2 font-display font-bold text-[24px] sm:text-[28px] leading-[1.15] tracking-[-0.02em]">
              {course.title}
            </h2>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-white/85">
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
// Catalogue: filters on the left, course cards on the right
// ---------------------------------------------------------------------
const ALL = '';
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;
type Sort = 'recommended' | 'rating' | 'price-asc' | 'price-desc' | 'title';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'recommended', label: 'Recommended' },
  { id: 'rating', label: 'Highest rated' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'title', label: 'Title A to Z' },
];
const PAGE = 12;

const priceOf = (c: Course) => Number(c.price.replace(/[^0-9]/g, '')) || 0;
const levelMatch = (c: Course, levels: string[]) =>
  levels.length === 0 || levels.some((l) => (c.level || '').toLowerCase().includes(l.toLowerCase()));

/** Pick a category from anywhere on the training page (category tiles, hero) and jump to the list */
export const showCategory = (cat: string) => {
  window.dispatchEvent(new CustomEvent('edu:category', { detail: cat }));
  document.getElementById('courses')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const readParams = () => {
  const p = new URLSearchParams(window.location.search);
  return {
    q: p.get('q') || '',
    cat: p.get('cat') || ALL,
    levels: (p.get('level') || '').split(',').filter((l) => (LEVELS as readonly string[]).includes(l)),
  };
};

export const CourseCard: React.FC<{ course: Course; rating?: RatingSummary; onOpen: () => void }> = ({ course: c, rating, onOpen }) => (
  <article className="group relative flex flex-col rounded-2xl border border-[#DCE6F2] bg-white overflow-hidden hover:shadow-[0_18px_40px_-22px_rgba(7,28,65,0.5)] hover:-translate-y-0.5 transition-[box-shadow,transform]">
    <CourseCover id={c.id} category={c.category} className="aspect-[16/9]" />
    <div className="flex-1 flex flex-col p-4">
      <p className="flex items-center gap-1.5 text-[12.5px] text-slate-500">
        <img src={assetUrl('images/brand/logo-mark-blue.png')} alt="" className="w-4 h-4" />
        estemsol edu
      </p>
      <h3 className="mt-1.5 font-display font-semibold text-[16px] leading-snug text-[#071C41]">
        {/* the whole card opens the course */}
        <button type="button" onClick={onOpen} className="text-left after:absolute after:inset-0 cursor-pointer focus:outline-none focus-visible:underline">
          {c.title}
        </button>
      </h3>
      <p className="mt-1.5 text-[13.5px] leading-[1.55] text-slate-600 line-clamp-2">{c.summary}</p>
      {!!rating?.count && <Stars value={rating.avg} count={rating.count} className="mt-2" />}
      <p className="mt-auto pt-3 text-[12.5px] text-slate-500">{[c.level, 'Course', c.duration].filter(Boolean).join(' · ')}</p>
      <p className="mt-1 font-display font-bold text-[15.5px] text-[#071C41]">{c.price}</p>
    </div>
  </article>
);

export const CourseCatalog: React.FC<{ courses?: Course[]; ratings?: Record<string, RatingSummary> }> = (props) => {
  const [ownCourses, setCourses] = useState<Course[]>(DEFAULT_COURSES);
  const [ownRatings, setRatings] = useState<Record<string, RatingSummary>>({});
  const courses = props.courses ?? ownCourses;
  const ratings = props.ratings ?? ownRatings;
  const initial = useMemo(readParams, []);
  const [cat, setCat] = useState(initial.cat);
  const [levels, setLevels] = useState<string[]>(initial.levels);
  const [query, setQuery] = useState(initial.q);
  const [sort, setSort] = useState<Sort>('recommended');
  const [limit, setLimit] = useState(PAGE);
  const [viewing, setViewing] = useState<Course | null>(null);

  useEffect(() => {
    if (props.courses) return;
    loadCourses().then(({ courses: c }) => setCourses(c));
    loadCourseRatings().then(setRatings);
  }, [props.courses]);

  // open a course from a link like training.html#course-qgis-... (also when the hash changes on this page)
  useEffect(() => {
    const open = () => {
      const m = window.location.hash.match(/^#course-(.+)$/);
      if (!m) return;
      const c = courses.find((x) => x.id === decodeURIComponent(m[1]!));
      if (c) setViewing(c);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [courses]);

  useEffect(() => {
    const on = (e: Event) => {
      setCat((e as CustomEvent<string>).detail);
      setQuery('');
    };
    window.addEventListener('edu:category', on);
    return () => window.removeEventListener('edu:category', on);
  }, []);

  // keep the address bar in step, so a filtered list can be shared
  useEffect(() => {
    const p = new URLSearchParams();
    if (query.trim()) p.set('q', query.trim());
    if (cat) p.set('cat', cat);
    if (levels.length) p.set('level', levels.join(','));
    const qs = p.toString();
    const hash = window.location.hash.startsWith('#course-') ? '' : window.location.hash;
    history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${hash}`);
    setLimit(PAGE);
  }, [query, cat, levels]);

  const categories = useMemo(() => {
    const used = new Set(courses.map((c) => c.category));
    return [...COURSE_CATEGORIES.filter((c) => used.has(c)), ...[...used].filter((c) => c && !COURSE_CATEGORIES.includes(c))];
  }, [courses]);

  const shown = useMemo(() => {
    const ws = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = courses.filter(
      (c) =>
        (!cat || c.category === cat) &&
        levelMatch(c, levels) &&
        ws.every((w) => `${c.title} ${c.summary} ${c.category}`.toLowerCase().includes(w))
    );
    switch (sort) {
      case 'rating':
        return byRating(list, (c) => ratings[c.id]?.score, (c) => ratings[c.id]?.count);
      case 'price-asc':
        return [...list].sort((a, b) => priceOf(a) - priceOf(b));
      case 'price-desc':
        return [...list].sort((a, b) => priceOf(b) - priceOf(a));
      case 'title':
        return [...list].sort((a, b) => a.title.localeCompare(b.title));
      default: {
        // featured first, then the fair rating score
        const rated = byRating(list, (c) => ratings[c.id]?.score, (c) => ratings[c.id]?.count);
        return [...rated.filter((c) => c.featured), ...rated.filter((c) => !c.featured)];
      }
    }
  }, [courses, cat, levels, query, sort, ratings]);

  const countIn = (c: string) => courses.filter((x) => x.category === c && levelMatch(x, levels)).length;
  const countLevel = (l: string) => courses.filter((x) => (!cat || x.category === cat) && levelMatch(x, [l])).length;
  const toggleLevel = (l: string) => setLevels((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]));
  const filtered = !!cat || levels.length > 0 || !!query.trim();
  const clearAll = () => {
    setCat(ALL);
    setLevels([]);
    setQuery('');
  };

  const radio = (value: string, label: string, count: number) => {
    const on = cat === value;
    return (
      <button
        key={value || 'all'}
        type="button"
        onClick={() => setCat(value)}
        aria-pressed={on}
        className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left text-[13.5px] transition-colors cursor-pointer ${
          on ? 'bg-[#071C41] text-white font-semibold' : 'text-[#1F2E4A] hover:bg-[#F2F6FB]'
        }`}
      >
        <span>{label}</span>
        <span className={`text-[12px] ${on ? 'text-white/75' : 'text-slate-400'}`}>{count}</span>
      </button>
    );
  };

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
      {/* Filters (desktop) */}
      <aside aria-label="Filter courses" className="hidden lg:block">
        <div className="sticky top-[7.5rem] space-y-7">
          <div>
            <h3 className="px-3 font-display font-semibold text-[15px] text-[#071C41]">Category</h3>
            <div className="mt-2 space-y-0.5">
              {radio(ALL, 'All categories', courses.filter((x) => levelMatch(x, levels)).length)}
              {categories.map((c) => radio(c, c, countIn(c)))}
            </div>
          </div>
          <div>
            <h3 className="px-3 font-display font-semibold text-[15px] text-[#071C41]">Level</h3>
            <div className="mt-2 space-y-0.5">
              {LEVELS.map((l) => (
                <label key={l} className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] text-[#1F2E4A] hover:bg-[#F2F6FB] cursor-pointer">
                  <input type="checkbox" checked={levels.includes(l)} onChange={() => toggleLevel(l)} className="w-4 h-4 accent-[#0690CF]" />
                  <span className="flex-1">{l}</span>
                  <span className="text-[12px] text-slate-400">{countLevel(l)}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="mx-3 rounded-xl bg-[#F2F6FB] p-4">
            <p className="font-display font-semibold text-[14px] text-[#071C41]">Every course includes</p>
            <ul className="mt-2 space-y-1.5">
              {COURSE_INCLUDES.map((t) => (
                <li key={t} className="flex gap-2 text-[12.5px] leading-snug text-slate-600">
                  <Check className="w-3.5 h-3.5 mt-0.5 text-[#0690CF] shrink-0" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      <div>
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-[24px] sm:text-[28px] tracking-[-0.02em] text-[#071C41]">
              {query.trim() ? `Results for “${query.trim()}”` : cat || 'All courses'}
            </h2>
            <p className="mt-1 text-[14px] text-slate-500">
              {shown.length} course{shown.length === 1 ? '' : 's'}
              {levels.length ? ` · ${levels.join(', ')}` : ''}
            </p>
          </div>
          <div className="flex gap-2.5">
            <label className="relative flex-1 sm:w-56">
              <span className="sr-only">Search courses</span>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search in courses"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#D6E4F3] text-[14px] focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-sky-100"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Sort by</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as Sort)}
                className="appearance-none h-full pl-3 pr-9 py-2.5 rounded-lg border border-[#D6E4F3] bg-white text-[14px] text-[#071C41] focus:outline-none focus:border-[#0690CF] cursor-pointer"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
            </label>
          </div>
        </div>

        {/* Filters (phone and tablet) */}
        <div className="lg:hidden mt-4 space-y-2.5">
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {[ALL, ...categories].map((c) => (
              <button
                key={c || 'all'}
                type="button"
                onClick={() => setCat(c)}
                className={`shrink-0 px-3.5 py-2 rounded-full text-[13px] font-medium cursor-pointer ${
                  cat === c ? 'bg-[#071C41] text-white' : 'bg-[#F2F6FB] text-[#1F2E4A]'
                }`}
              >
                {c || 'All'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal className="w-4 h-4 text-slate-400" />
            {LEVELS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => toggleLevel(l)}
                aria-pressed={levels.includes(l)}
                className={`px-3 py-1.5 rounded-full border text-[12.5px] font-medium cursor-pointer ${
                  levels.includes(l) ? 'border-[#0690CF] bg-[#EBF4FF] text-[#0690CF]' : 'border-[#D6E4F3] text-slate-600'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {filtered && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {cat && (
              <button type="button" onClick={() => setCat(ALL)} className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full bg-[#EBF4FF] text-[12.5px] font-medium text-[#071C41] cursor-pointer">
                {cat}
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            {levels.map((l) => (
              <button key={l} type="button" onClick={() => toggleLevel(l)} className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1 rounded-full bg-[#EBF4FF] text-[12.5px] font-medium text-[#071C41] cursor-pointer">
                {l}
                <X className="w-3.5 h-3.5" />
              </button>
            ))}
            <button type="button" onClick={clearAll} className="px-2 py-1 text-[12.5px] font-semibold text-[#0690CF] cursor-pointer">
              Clear all
            </button>
          </div>
        )}

        {shown.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#C9D7E8] p-10 text-center">
            <p className="font-display font-semibold text-[#071C41]">No course matches these filters.</p>
            <p className="mt-1 text-sm text-slate-500">Try another word, or clear the filters to see every course.</p>
            <button type="button" onClick={clearAll} className="mt-4 text-sm font-semibold text-[#0690CF] cursor-pointer">
              Clear filters
            </button>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {shown.slice(0, limit).map((c) => (
                <CourseCard key={c.id} course={c} rating={ratings[c.id]} onOpen={() => setViewing(c)} />
              ))}
            </div>
            {shown.length > limit && (
              <div className="mt-8 text-center">
                <button
                  type="button"
                  onClick={() => setLimit((n) => n + PAGE)}
                  className="px-6 py-3 rounded-lg border border-[#0690CF] text-[#0690CF] text-[14px] font-semibold hover:bg-[#0690CF] hover:text-white transition-colors cursor-pointer"
                >
                  Show {Math.min(PAGE, shown.length - limit)} more courses
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {viewing && (
        <CourseDialog
          course={viewing}
          rating={ratings[viewing.id]}
          onClose={() => {
            setViewing(null);
            if (window.location.hash.startsWith('#course-')) history.replaceState(null, '', `${window.location.pathname}${window.location.search}#courses`);
          }}
        />
      )}
    </div>
  );
};
