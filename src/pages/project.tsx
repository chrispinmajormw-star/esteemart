import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, ImageIcon, Share2 } from 'lucide-react';
import { mountPage } from '../site/mount';
import { Layout, useInquiry } from '../site/Layout';
import { PageHeader } from '../site/PageHeader';
import { useSiteContent } from '../lib/SiteContentContext';
import { projectUrl } from '../site/pages';
import { graphicsServiceFor, youtubeId } from '../data/graphicsServices';
import { Gallery } from '../components/ImageViewer';

const ProjectPage = () => {
  const { projects } = useSiteContent().content;
  const openInquiry = useInquiry();
  const id = new URLSearchParams(window.location.search).get('id');
  const index = projects.findIndex((p) => p.id === id);
  const project = index >= 0 ? projects[index] : undefined;

  const images = project ? [project.image, ...project.gallery].filter(Boolean) : [];
  const [copied, setCopied] = useState<string | null>(null);
  const [shared, setShared] = useState(false);

  useEffect(() => {
    if (project) document.title = `${project.title} | Portfolio`;
  }, [project]);

  if (!project) {
    return (
      <>
        <PageHeader title="Project not found" parent={{ label: 'Portfolio', href: 'portfolio.html' }} />
        <section className="py-20 text-center">
          <p className="text-sm text-slate-500">This project may have been removed.</p>
          <a href="portfolio.html" className="mt-4 inline-block text-sm font-semibold text-[#1E88E5] hover:underline">
            Back to portfolio
          </a>
        </section>
      </>
    );
  }

  const svc = graphicsServiceFor(project.category);
  const form = svc?.form;
  const detailRows = (form?.details ?? [])
    .map((d) => ({ label: d.label, value: (project.details?.[d.key] ?? '').trim() }))
    .filter((d) => d.value);
  const ytId = youtubeId(project.linkUrl);
  const isVideo = svc?.id === 'videos';

  const prev = projects[index - 1];
  const next = projects[index + 1];

  const copy = (hex: string) => {
    navigator.clipboard?.writeText(hex);
    setCopied(hex);
    setTimeout(() => setCopied(null), 1500);
  };

  const shareProject = () => {
    navigator.clipboard?.writeText(window.location.href);
    setShared(true);
    setTimeout(() => setShared(false), 1800);
  };

  return (
    <>
      <PageHeader
        title={project.title}
        subtitle={project.tagline}
        parent={{ label: 'Portfolio', href: 'portfolio.html' }}
      >
        <p className="mt-4 text-xs font-semibold text-white/85 flex flex-wrap items-center gap-x-2 gap-y-1">
          {project.client && <span>{project.client}</span>}
          {project.client && project.category && <span>&bull;</span>}
          {project.category && (
            <a
              href={`portfolio.html?category=${encodeURIComponent(project.category)}`}
              className="underline decoration-white/40 hover:decoration-white"
            >
              {project.category}
            </a>
          )}
          {project.year && (
            <>
              <span>&bull;</span>
              <span>{project.year}</span>
            </>
          )}
        </p>
      </PageHeader>

      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Pictures */}
          <div className="lg:col-span-8">
            {isVideo && ytId ? (
              <div className="rounded-3xl overflow-hidden bg-black border border-slate-200 aspect-video">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${ytId}`}
                  title={project.title}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : images.length ? (
              <Gallery images={images} title={project.title} />
            ) : (
              <div className="rounded-3xl bg-slate-100 border border-slate-200 aspect-[4/3] grid place-items-center">
                <ImageIcon className="w-12 h-12 text-slate-300" />
              </div>
            )}
          </div>

          {/* Details */}
          <aside className="lg:col-span-4 space-y-6">
            {project.metricValue && (
              <div className="px-5 py-4 rounded-2xl bg-[#EBF4FF] border border-[#CDE3FE]">
                <p className="font-display font-extrabold text-2xl text-[#1E88E5]">{project.metricValue}</p>
                <p className="text-xs font-semibold text-slate-600">{project.metricLabel}</p>
              </div>
            )}

            {project.description && (
              <div>
                <h2 className="font-display font-bold text-lg text-[#0B1220]">About this project</h2>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line">{project.description}</p>
              </div>
            )}

            {detailRows.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Project details</h3>
                <dl className="mt-2 divide-y divide-slate-100 rounded-2xl border border-slate-200 overflow-hidden">
                  {detailRows.map((d) => (
                    <div key={d.label} className="flex justify-between gap-4 px-4 py-2.5 text-sm">
                      <dt className="text-slate-500">{d.label}</dt>
                      <dd className="font-semibold text-[#071C41] text-right">{d.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {project.deliverables.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {form?.deliverablesLabel?.replace(/\s*\(optional\)/i, '') ?? 'Delivered'}
                </h3>
                <ul className="mt-2 space-y-1.5">
                  {project.deliverables.map((d) => (
                    <li key={d} className="flex items-start gap-2 text-sm text-slate-700">
                      <Check className="w-4 h-4 text-[#1E88E5] mt-0.5 shrink-0" />
                      {d}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {project.palette.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  {form?.paletteLabel ?? 'Colour palette'}
                </h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {project.palette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => copy(hex)}
                      className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full border border-slate-200 hover:border-sky-300 cursor-pointer"
                      title="Copy colour code"
                    >
                      <span className="w-6 h-6 rounded-full border border-slate-200" style={{ backgroundColor: hex }} />
                      <span className="text-[11px] font-mono text-slate-600">{hex}</span>
                      {copied === hex ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3 text-slate-400" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {project.linkUrl && (
              <a
                href={project.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0690CF] text-white text-sm font-semibold hover:bg-[#071C41] transition-colors shadow-sm"
              >
                {form?.linkButton ?? 'Visit Live Work'}
                <ExternalLink className="w-4 h-4" />
              </a>
            )}

            <button
              type="button"
              onClick={() => openInquiry(`Similar to ${project.title}`)}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#071C41] text-white text-sm font-semibold hover:bg-[#0690CF] transition-colors cursor-pointer"
            >
              I want something similar
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={shareProject}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl border border-[#D6E4F3] text-[#071C41] text-xs font-semibold hover:border-[#0690CF] transition-colors cursor-pointer"
            >
              {shared ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5 text-[#0690CF]" />}
              {shared ? 'Project link copied' : 'Copy project link'}
            </button>
          </aside>
        </div>

        {/* Previous / next */}
        <div className="max-w-6xl mx-auto px-5 sm:px-8 mt-14 pt-6 border-t border-slate-100 flex items-center justify-between gap-4">
          {prev ? (
            <a href={projectUrl(prev.id)} className="group flex items-center gap-2 text-sm min-w-0">
              <ArrowLeft className="w-4 h-4 text-slate-400 group-hover:text-[#1E88E5] shrink-0" />
              <span className="truncate">
                <span className="block text-[11px] text-slate-400">Previous</span>
                <span className="font-semibold text-[#0B1220] group-hover:text-[#1E88E5]">{prev.title}</span>
              </span>
            </a>
          ) : (
            <span />
          )}
          {next && (
            <a href={projectUrl(next.id)} className="group flex items-center gap-2 text-sm text-right min-w-0">
              <span className="truncate">
                <span className="block text-[11px] text-slate-400">Next</span>
                <span className="font-semibold text-[#0B1220] group-hover:text-[#1E88E5]">{next.title}</span>
              </span>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#1E88E5] shrink-0" />
            </a>
          )}
        </div>
      </section>
    </>
  );
};

mountPage(
  <Layout page="project" title="Project">
    <ProjectPage />
  </Layout>
);
