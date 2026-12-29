import React, { useEffect, useState } from 'react';
import { mountPage } from '../../site/mount';
import { GisLayout, SectionHead, btnGreen } from '../ui/GisLayout';
import { loadCourses, type Course } from '../../lib/courses';
import { DEFAULT_COURSES } from '../../data/courses';

const isGis = (c: Course) => /GIS|Geospatial/i.test(c.category) || /\b(GIS|QGIS|ArcGIS|remote sensing|cartograph|spatial|mapping|GPS)\b/i.test(c.title);

const GUIDES = [
  ['Measure an area', 'In the explorer open Tools → Measure and draw, choose Area, click around the shape and double-click to finish. The area is geodesic, so it is correct anywhere in Malawi.'],
  ['Count facilities per district', 'Add Health facilities from the Layers tab, zoom out to cover the area, then Tools → Summary by district or TA. Download the table as CSV.'],
  ['Open your GPS points', 'Save them as a CSV with latitude and longitude columns in decimal degrees, then use Add data. Nothing is uploaded.'],
  ['Read a coordinate in UTM', 'Click anywhere on the map: the details panel shows decimal degrees, degrees-minutes-seconds and UTM zone 36S.'],
];

const Learn: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>(DEFAULT_COURSES.filter(isGis));
  useEffect(() => {
    loadCourses().then(({ courses: c }) => setCourses(c.filter(isGis)));
  }, []);
  return (
    <GisLayout page="learn">
      <section className="bg-[#071C41] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <h1 className="font-display font-extrabold text-[34px] sm:text-[48px] leading-tight">Learn GIS</h1>
          <p className="mt-4 text-[17px] text-[#C9D7E8] max-w-2xl leading-relaxed">Live online GIS courses from estemsol edu, and quick guides for getting more from the explorer.</p>
        </div>
      </section>
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
        <SectionHead kicker="estemsol edu" title="GIS courses" lead="Taught live online by practitioners, with a certificate you can verify." />
        <ul className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((c) => (
            <li key={c.id} className="bg-white border border-[#D6E4F3] flex flex-col">
              <div className="p-5 flex-1">
                <h2 className="font-display font-bold text-[17px] text-[#071C41] leading-snug">{c.title}</h2>
                <p className="mt-2 text-[14px] text-[#52627A] leading-relaxed line-clamp-4">{c.summary}</p>
                <p className="mt-3 text-[13px] text-[#33415C]">{c.level} · {c.duration} · {c.format}</p>
                <p className="text-[14px] font-semibold text-[#071C41] mt-1">{c.price}</p>
              </div>
              <a href={`/register.html?course=${encodeURIComponent(c.id)}`} className="px-5 py-3 border-t border-[#D6E4F3] font-semibold text-[#071C41] hover:bg-[#F2F6FB]">Register</a>
            </li>
          ))}
        </ul>
        <a href="/training.html" className={`mt-8 ${btnGreen}`}>All estemsol edu courses</a>
      </section>
      <section className="bg-white border-y border-[#D6E4F3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <SectionHead kicker="Explorer guides" title="Basic GIS tasks in the explorer" />
          <ul className="mt-8 grid sm:grid-cols-2 gap-6">
            {GUIDES.map(([t, d]) => (
              <li key={t} className="border-l-2 border-[#0690CF] pl-4">
                <h3 className="font-display font-bold text-[17px] text-[#071C41]">{t}</h3>
                <p className="mt-1.5 text-[15px] text-[#52627A] leading-relaxed">{d}</p>
              </li>
            ))}
          </ul>
          <a href="/estemgis/explore/" className={`mt-8 ${btnGreen}`}>Open the explorer</a>
        </div>
      </section>
    </GisLayout>
  );
};

mountPage(<Learn />);
