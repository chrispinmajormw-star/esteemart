import React, { useState } from 'react';
import { Facebook, ExternalLink } from 'lucide-react';
import { useSiteContent } from '../lib/SiteContentContext';

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
};

/** Latest posts written in the dashboard (the same posts can be sent to Facebook). Hidden when empty. */
interface UpdatesSectionProps {
  /** Home page preview: show only the newest N posts with a "See all" link */
  limit?: number;
  /** Updates page: show the full text of every post */
  full?: boolean;
}

export const UpdatesSection: React.FC<UpdatesSectionProps> = ({ limit, full }) => {
  const { content } = useSiteContent();
  const { posts, settings } = content;
  const [showAll, setShowAll] = useState(false);
  if (posts.length === 0) {
    return full ? (
      <section className="py-20 text-center text-sm text-slate-500">No updates yet. Check back soon.</section>
    ) : null;
  }

  const visible = limit ? posts.slice(0, limit) : full || showAll ? posts : posts.slice(0, 3);

  return (
    <section id="updates" className="py-16 sm:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-5 sm:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-xs font-semibold border border-[#CDE3FE]">
              Latest Updates
            </span>
            <h2 className="mt-3 font-display font-extrabold text-3xl sm:text-4xl tracking-tight text-[#0B1220]">
              News from the studio
            </h2>
          </div>
          {settings.facebookUrl && (
            <a
              href={settings.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1877F2] text-white text-xs font-semibold hover:bg-[#145FC4] transition-colors self-start sm:self-auto"
            >
              <Facebook className="w-4 h-4" />
              More on Facebook
            </a>
          )}
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          {visible.map((post) => (
            <article
              key={post.id}
              id={`post-${post.id}`}
              className="bg-white rounded-3xl overflow-hidden border border-slate-200/80 shadow-card flex flex-col"
            >
              {post.image && (
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img src={post.image} alt={post.title} className="w-full h-full object-cover" loading="lazy" />
                </div>
              )}
              <div className="p-6 flex-1 flex flex-col">
                <span className="text-[11px] font-semibold text-slate-400">{formatDate(post.createdAt)}</span>
                {post.title && (
                  <h3 className="mt-1 font-display font-bold text-lg text-[#0B1220]">{post.title}</h3>
                )}
                <p
                  className={`mt-2 text-sm text-slate-600 leading-relaxed whitespace-pre-line ${full ? '' : 'line-clamp-6'}`}
                >
                  {post.body}
                </p>
                <div className="mt-auto pt-4 flex items-center gap-3 text-xs font-semibold">
                  {post.linkUrl && (
                    <a
                      href={post.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1E88E5] hover:underline"
                    >
                      Open link <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {post.facebookPostId && (
                    <a
                      href={`https://www.facebook.com/${post.facebookPostId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#1877F2] hover:underline"
                    >
                      <Facebook className="w-3.5 h-3.5" /> View on Facebook
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        {limit && posts.length > limit && (
          <div className="mt-8 text-center">
            <a
              href="updates.html"
              className="inline-block px-6 py-2.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:border-[#1E88E5] hover:text-[#1E88E5]"
            >
              See all {posts.length} updates
            </a>
          </div>
        )}

        {!limit && !full && posts.length > 3 && (
          <div className="mt-8 text-center">
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="px-6 py-2.5 rounded-full border border-slate-200 text-xs font-semibold text-slate-600 hover:border-[#1E88E5] hover:text-[#1E88E5] cursor-pointer"
            >
              {showAll ? 'Show fewer' : `Show all ${posts.length} updates`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
