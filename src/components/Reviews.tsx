import React, { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { StarPicker, Stars } from './Stars';
import { PublicReview, ratingError, reviewDate } from '../lib/ratings';

// =====================================================================
// Public reviews list + "rate this" box (courses and freelancers)
// =====================================================================

export const ReviewList: React.FC<{ reviews: PublicReview[]; empty?: string; showProject?: boolean }> = ({ reviews, empty, showProject }) => {
  const [all, setAll] = useState(false);
  if (!reviews.length) return empty ? <p className="text-[14px] text-slate-500">{empty}</p> : null;
  const shown = all ? reviews : reviews.slice(0, 4);
  return (
    <div>
      <ul className="space-y-3">
        {shown.map((r, i) => (
          <li key={i} className="rounded-xl bg-[#F7FAFD] border border-[#E3ECF6] p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Stars value={r.rating} showNumber={false} size={13} />
              <span className="text-[13.5px] font-semibold text-[#071C41]">{r.author}</span>
              <span className="text-[12.5px] text-slate-400">{reviewDate(r.date)}</span>
            </div>
            {showProject && r.project && <p className="mt-1 text-[12.5px] text-slate-500">Project: {r.project}</p>}
            {r.comment && <p className="mt-1.5 text-[14.5px] leading-[1.6] text-[#1F2E4A] whitespace-pre-line">{r.comment}</p>}
          </li>
        ))}
      </ul>
      {reviews.length > 4 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-[13.5px] font-semibold text-[#0690CF] hover:underline cursor-pointer">
          {all ? 'Show fewer reviews' : `Show all ${reviews.length} reviews`}
        </button>
      )}
    </div>
  );
};

export const RateBox: React.FC<{
  id: string;
  title: string;
  hint: string;
  existing: { rating: number; comment: string; hidden?: boolean } | null;
  placeholder: string;
  onSave: (rating: number, comment: string) => Promise<string | null>;
}> = ({ id, title, hint, existing, placeholder, onSave }) => {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [comment, setComment] = useState(existing?.comment || '');
  const [editing, setEditing] = useState(!existing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setRating(existing?.rating || 0);
    setComment(existing?.comment || '');
    setEditing(!existing);
  }, [existing]);

  const save = async () => {
    if (!rating) return setError('Choose from 1 to 5 stars.');
    setBusy(true);
    setError('');
    const err = await onSave(rating, comment.trim());
    setBusy(false);
    if (err) return setError(ratingError(err));
    setSaved(true);
    setEditing(false);
    window.setTimeout(() => setSaved(false), 3000);
  };

  if (!editing && existing) {
    return (
      <div className="rounded-2xl border border-[#D6E4F3] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold text-[#071C41]">{saved ? 'Thank you for your review' : 'Your review'}</p>
            <div className="mt-1 flex items-center gap-2">
              <Stars value={rating} showNumber={false} size={16} />
              {saved && <Check className="w-4 h-4 text-emerald-600" />}
            </div>
          </div>
          <button type="button" onClick={() => setEditing(true)} className="text-[13.5px] font-semibold text-[#0690CF] hover:underline cursor-pointer">
            Change
          </button>
        </div>
        {comment && <p className="mt-2 text-[14px] text-slate-600 whitespace-pre-line">{comment}</p>}
        {existing.hidden && <p className="mt-2 text-[12.5px] text-amber-700">This review is hidden by estemsol and isn't shown publicly.</p>}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#F2A900]/40 bg-[#FFFBF0] p-5 space-y-3">
      <div>
        <p className="font-display font-semibold text-[16px] text-[#071C41]">{title}</p>
        <p className="text-[13.5px] text-slate-600">{hint}</p>
      </div>
      <StarPicker
        value={rating}
        onChange={(n) => {
          setRating(n);
          setError('');
        }}
        name={`rate-${id}`}
      />
      <textarea
        aria-label="Your review (optional)"
        rows={3}
        maxLength={1000}
        className="w-full rounded-xl border border-[#D6E4F3] bg-white px-3.5 py-2.5 text-[14.5px] focus:outline-none focus:border-[#0690CF] focus:ring-2 focus:ring-[#0690CF]/20 resize-y"
        placeholder={placeholder}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      {error && <p className="text-[13.5px] text-rose-600">{error}</p>}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#071C41] text-white text-[14px] font-semibold hover:bg-[#0690CF] transition-colors disabled:opacity-60 cursor-pointer"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} {existing ? 'Save review' : 'Post review'}
        </button>
        {existing && (
          <button type="button" onClick={() => setEditing(false)} className="px-3 text-[14px] font-semibold text-slate-500 cursor-pointer">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
};
