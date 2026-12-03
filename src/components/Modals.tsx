import React, { useState, useEffect } from 'react';
import { X, Check, Copy, ArrowRight, CheckCircle2 } from 'lucide-react';
import { PortfolioProject } from '../data/portfolioData';

interface ProjectModalProps {
  project: PortfolioProject | null;
  onClose: () => void;
  onRequestSimilar: (projectTitle: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  project,
  onClose,
  onRequestSimilar,
}) => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (project) window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const copyColor = (hex: string) => {
    navigator.clipboard?.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1400);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={project.title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-device border border-sky-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-56 sm:h-64 bg-slate-100 overflow-hidden">
          <img src={project.image} alt={project.title} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close case study"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/95 text-[#0B1220] flex items-center justify-center shadow-md hover:bg-sky-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="absolute bottom-4 left-4 px-3.5 py-1 rounded-full bg-[#0B1220]/85 text-white text-xs font-semibold">
            {project.category} &bull; {project.year}
          </span>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-[#1E88E5] uppercase tracking-wider">
                {project.client}
              </p>
              <h3 className="mt-1 font-display font-extrabold text-2xl sm:text-3xl text-[#0B1220]">
                {project.title}
              </h3>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-[#EBF4FF] border border-[#CDE3FE] text-center shrink-0">
              <p className="font-display font-extrabold text-lg text-[#1E88E5]">
                {project.metricValue}
              </p>
              <p className="text-[10px] font-semibold text-slate-600">{project.metricLabel}</p>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-600 leading-relaxed">{project.description}</p>

          {/* Color Palette Swatches */}
          <div className="mt-6">
            <p className="text-xs font-bold text-[#0B1220] uppercase tracking-wider mb-2.5">
              Color System (Click to Copy)
            </p>
            <div className="flex flex-wrap gap-2.5">
              {project.palette.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => copyColor(hex)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-slate-200 bg-slate-50 hover:border-sky-300 text-xs font-mono text-slate-700 cursor-pointer"
                >
                  <span
                    className="w-4 h-4 rounded-full border border-slate-200"
                    style={{ backgroundColor: hex }}
                  />
                  <span>{copiedHex === hex ? 'Copied!' : hex}</span>
                  {copiedHex === hex ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 text-slate-400" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Deliverables */}
          <div className="mt-6">
            <p className="text-xs font-bold text-[#0B1220] uppercase tracking-wider mb-2.5">
              Scope &amp; Deliverables
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {project.deliverables.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F5F9FF] text-xs font-medium text-slate-700"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#1E88E5] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-full text-xs font-semibold text-slate-500 hover:text-[#0B1220] cursor-pointer"
            >
              Close Preview
            </button>
            <button
              type="button"
              onClick={() => onRequestSimilar(project.title)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#0B1220] text-white text-xs font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer"
            >
              Request a Similar Project
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface InquiryModalProps {
  open: boolean;
  presetPackage?: string;
  onClose: () => void;
}

export const InquiryModal: React.FC<InquiryModalProps> = ({ open, presetPackage, onClose }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedPkg, setSelectedPkg] = useState(presetPackage || 'Website & Brand Pro');
  const [brief, setBrief] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (presetPackage) setSelectedPkg(presetPackage);
  }, [presetPackage]);

  useEffect(() => {
    if (!open) setSubmitted(false);
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start a project inquiry"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1220]/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-device border border-sky-100 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inquiry modal"
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-sky-50 hover:text-[#1E88E5] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {submitted ? (
          <div className="py-8 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="mt-4 font-display font-extrabold text-2xl text-[#0B1220]">
              Creative Brief Received
            </h3>
            <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto leading-relaxed">
              Thanks, <span className="font-semibold text-[#0B1220]">{name || 'friend'}</span>!
              Esteemart Graphics will review your <span className="font-semibold">{selectedPkg}</span>{' '}
              brief and follow up at <span className="font-semibold">{email}</span> within 24 hours.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 px-6 py-2.5 rounded-full bg-[#0B1220] text-white text-xs font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer"
            >
              Back to Portfolio
            </button>
          </div>
        ) : (
          <>
            <span className="inline-block px-3 py-1 rounded-full bg-[#EBF4FF] text-[#1E88E5] text-[11px] font-semibold">
              Start a Project
            </span>
            <h3 className="mt-2 font-display font-extrabold text-2xl text-[#0B1220]">
              Tell us about your brand
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Share your goals and preferred scope—we reply within one business day.
            </p>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Morgan"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Work Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Package / Scope
                </label>
                <select
                  value={selectedPkg}
                  onChange={(e) => setSelectedPkg(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                >
                  <option value="Logo & Starter Kit">Logo &amp; Starter Kit (MWK 150,000)</option>
                  <option value="Website & Brand Pro">Website &amp; Brand Pro (MWK 450,000)</option>
                  <option value="Full Studio Partner">Full Studio Partner (MWK 850,000+)</option>
                  <option value="Custom Logo Creation">Custom Logo Creation</option>
                  <option value="Custom Website Design">Custom Website Design</option>
                  {presetPackage &&
                    ![
                      'Logo & Starter Kit',
                      'Website & Brand Pro',
                      'Full Studio Partner',
                      'Custom Logo Creation',
                      'Custom Website Design',
                    ].includes(presetPackage) && (
                      <option value={presetPackage}>{presetPackage}</option>
                    )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Project Brief
                </label>
                <textarea
                  rows={3}
                  required
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Describe your brand, timeline, and what you want to create..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100 resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#0B1220] text-white text-sm font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer"
              >
                Send Creative Inquiry
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
