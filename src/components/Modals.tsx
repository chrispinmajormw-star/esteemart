import React, { useState, useEffect } from 'react';
import { X, Check, Copy, ArrowRight, CheckCircle2, ImageIcon, MessageCircle } from 'lucide-react';
import { Project, whatsappLink } from '../lib/content';
import { supabase } from '../lib/supabase';
import { useSiteContent } from '../lib/SiteContentContext';

interface ProjectModalProps {
  project: Project | null;
  onClose: () => void;
  onRequestSimilar: (projectTitle: string) => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  project,
  onClose,
  onRequestSimilar,
}) => {
  const [copiedHex, setCopiedHex] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string>('');

  useEffect(() => {
    setActiveImage(project?.image || '');
  }, [project]);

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
        <div className="relative h-64 sm:h-96 bg-slate-100 overflow-hidden">
          {activeImage ? (
            <img src={activeImage} alt={project.title} className="w-full h-full object-contain bg-slate-900" />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-slate-300">
              <ImageIcon className="w-12 h-12" />
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close case study"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/95 text-[#0B1220] flex items-center justify-center shadow-md hover:bg-sky-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="absolute bottom-4 left-4 px-3.5 py-1 rounded-full bg-[#0B1220]/85 text-white text-xs font-semibold">
            {[project.category, project.year].filter(Boolean).join(' • ')}
          </span>
        </div>

        {/* Thumbnail strip for extra images */}
        {project.gallery.length > 0 && (
          <div className="px-6 sm:px-8 pt-4 flex gap-2 overflow-x-auto">
            {[project.image, ...project.gallery].filter(Boolean).map((img) => (
              <button
                key={img}
                type="button"
                onClick={() => setActiveImage(img)}
                className={`shrink-0 w-20 h-16 rounded-xl overflow-hidden border-2 cursor-pointer ${
                  activeImage === img ? 'border-[#1E88E5]' : 'border-transparent opacity-70 hover:opacity-100'
                }`}
              >
                <img src={img} alt="" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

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
            {project.metricValue && (
              <div className="px-4 py-2 rounded-2xl bg-[#EBF4FF] border border-[#CDE3FE] text-center shrink-0">
                <p className="font-display font-extrabold text-lg text-[#1E88E5]">
                  {project.metricValue}
                </p>
                <p className="text-[10px] font-semibold text-slate-600">{project.metricLabel}</p>
              </div>
            )}
          </div>

          <p className="mt-4 text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {project.description || project.tagline}
          </p>

          {/* Color Palette Swatches */}
          {project.palette.length > 0 && (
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

          )}

          {/* Deliverables */}
          {project.deliverables.length > 0 && (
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

          )}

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
  const { content } = useSiteContent();
  const { tiers, settings } = content;
  const packageOptions = [
    ...tiers.map((t) => ({ value: t.name, label: t.projectPrice ? `${t.name} (${t.projectPrice})` : t.name })),
    { value: 'Custom Logo Creation', label: 'Custom Logo Creation' },
    { value: 'Custom Website Design', label: 'Custom Website Design' },
    { value: 'Flyers / Posters / Social Media', label: 'Flyers / Posters / Social Media' },
    { value: 'Something else', label: 'Something else' },
  ];

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedPkg, setSelectedPkg] = useState(presetPackage || packageOptions[0]?.value || '');
  const [brief, setBrief] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (presetPackage) setSelectedPkg(presetPackage);
  }, [presetPackage]);

  useEffect(() => {
    if (!open) setSubmitted(false);
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!supabase) {
      // No database configured — fall back to WhatsApp / email
      const text = `Hello, I'm ${name} (${email} ${phone}).\nPackage: ${selectedPkg}\n${brief}`;
      const wa = whatsappLink(settings.whatsapp, text);
      if (wa) window.open(wa, '_blank');
      else if (settings.email)
        window.location.href = `mailto:${settings.email}?subject=${encodeURIComponent('Project inquiry')}&body=${encodeURIComponent(text)}`;
      setSubmitted(true);
      return;
    }
    setSending(true);
    const { error: err } = await supabase
      .from('inquiries')
      .insert({ name, email, phone, package: selectedPkg, brief });
    setSending(false);
    if (err) {
      setError('Sorry, your message could not be sent. Please try WhatsApp or email instead.');
      return;
    }
    setSubmitted(true);
    setName('');
    setPhone('');
    setBrief('');
  };

  const waLink = whatsappLink(settings.whatsapp, `Hello ${settings.brandName}, I'd like to start a project.`);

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
              Thank you! {settings.brandName} will review your{' '}
              <span className="font-semibold">{selectedPkg}</span> brief and follow up at{' '}
              <span className="font-semibold">{email}</span> within 24 hours.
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
                  placeholder="Your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-sky-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / WhatsApp <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+265 ..."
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
                  {packageOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                  {presetPackage && !packageOptions.some((o) => o.value === presetPackage) && (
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

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={sending}
                className="w-full py-3 rounded-full bg-[#0B1220] text-white text-sm font-bold hover:bg-[#1E88E5] transition-colors cursor-pointer disabled:opacity-60"
              >
                {sending ? 'Sending…' : 'Send Inquiry'}
              </button>

              {waLink && (
                <a
                  href={waLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full border border-emerald-200 text-emerald-700 text-xs font-semibold hover:bg-emerald-50"
                >
                  <MessageCircle className="w-4 h-4" />
                  Or chat with us on WhatsApp
                </a>
              )}
            </form>
          </>
        )}
      </div>
    </div>
  );
};
