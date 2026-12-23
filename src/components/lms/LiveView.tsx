import React, { useEffect, useState } from 'react';
import { CalendarPlus, CheckCircle2, Clock, Loader2, Video, XCircle } from 'lucide-react';
import { downloadIcs, fmtWhen, joinLive, LiveProvider, LiveWindow, lmsError, OpenItem, PROVIDER_LABEL, safeHttpUrl, youTubeId } from '../../lib/lms';
import { BlockView } from './BlockView';
import { YouTubePlayer } from './YouTubePlayer';

// =====================================================================
// A live class in the course player: time, Join button (opens 15
// minutes before by default; the link comes from the database only
// then), add to calendar, instructions, recording and notes after.
// =====================================================================

const until = (iso?: string) => {
  if (!iso) return '';
  const s = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  if (s <= 0) return '';
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return d ? `${d} day${d > 1 ? 's' : ''} ${h} h` : h ? `${h} h ${m} min` : `${m} min ${s % 60} s`;
};

export const LiveView: React.FC<{ item: OpenItem; courseTitle: string; onJoined: () => void }> = ({ item, courseTitle, onJoined }) => {
  const s = item.settings as OpenItem['settings'] & { provider?: LiveProvider; url?: string; starts_at?: string; duration_min?: number; recording_url?: string; status?: string; join?: LiveWindow };
  const w = s.join || ({ scheduled: false, cancelled: false, open: false } as LiveWindow);
  const [, tick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const teacher = item.role === 'teacher';
  const opensAt = w.opens_at ? new Date(w.opens_at).getTime() : 0;
  const openNow = w.open || (!!opensAt && Date.now() >= opensAt && !w.over && !w.cancelled);

  // tick every second near the start, so the button opens on time
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), opensAt && opensAt - Date.now() < 3600000 ? 1000 : 30000);
    return () => window.clearInterval(t);
  }, [opensAt]);

  const join = async () => {
    setBusy(true);
    setError('');
    try {
      const { url } = await joinLive(item.id);
      const safe = safeHttpUrl(url);
      if (!safe) throw new Error('The meeting link is not valid. Please tell your instructor.');
      window.open(safe, '_blank', 'noopener');
      onJoined();
    } catch (e) {
      setError(lmsError(e));
    } finally {
      setBusy(false);
    }
  };

  const rec = s.recording_url ? youTubeId(s.recording_url) : '';
  const provider = PROVIDER_LABEL[(s.provider as LiveProvider) || 'other'];
  return (
    <div className="space-y-6">
      <div className={`rounded-2xl border p-6 ${w.cancelled ? 'bg-rose-50 border-rose-100' : 'bg-white border-[#DCE6F2]'}`}>
        <div className="flex flex-wrap items-start gap-4">
          <span className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${w.cancelled ? 'bg-rose-100 text-rose-600' : 'bg-violet-50 text-violet-600'}`}>
            {w.cancelled ? <XCircle className="w-6 h-6" /> : <Video className="w-6 h-6" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-slate-500">{provider} · {s.duration_min || 60} minutes</p>
            <p className="mt-0.5 font-display font-bold text-[20px] text-[#071C41]">{s.starts_at ? fmtWhen(s.starts_at) : 'Date to be announced'}</p>
            {w.cancelled && <p className="mt-1 text-[14.5px] font-semibold text-rose-700">This live class was cancelled.</p>}
            {!w.cancelled && !w.over && !openNow && w.opens_at && <p className="mt-1 text-[14px] text-slate-600">Joining opens in {until(w.opens_at)}</p>}
            {!w.cancelled && openNow && <p className="mt-1 text-[14px] font-semibold text-emerald-700">Joining is open now.</p>}
            {w.over && !w.cancelled && <p className="mt-1 text-[14px] text-slate-600">This class has ended.{rec || s.recording_url ? ' The recording is below.' : ''}</p>}
          </div>
        </div>
        {!w.cancelled && !w.over && (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={join}
              disabled={busy || (!openNow && !teacher)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-violet-600 text-white text-[15px] font-semibold hover:bg-violet-700 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
              {teacher && !openNow ? 'Open meeting (instructor)' : 'Join meeting'}
            </button>
            {s.starts_at && (
              <button
                type="button"
                onClick={() => downloadIcs(item.title, courseTitle, s.starts_at!, s.duration_min || 60, window.location.href)}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#DCE6F2] text-[14px] font-semibold text-[#071C41] cursor-pointer hover:border-[#0690CF]"
              >
                <CalendarPlus className="w-4 h-4" /> Add to my calendar
              </button>
            )}
            {!openNow && !teacher && (
              <span className="inline-flex items-center gap-1.5 text-[13px] text-slate-500">
                <Clock className="w-4 h-4" /> The button opens {w.opens_at ? `at ${new Date(w.opens_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : 'before the class'}.
              </span>
            )}
          </div>
        )}
        {item.done && (
          <p className="mt-4 inline-flex items-center gap-2 text-[14px] text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4" /> Your attendance is recorded.
          </p>
        )}
        {error && <p className="mt-3 text-[14px] text-rose-600">{error}</p>}
      </div>

      {item.summary && <p className="text-[15px] leading-relaxed text-[#1F2E4A]">{item.summary}</p>}
      {item.blocks.length > 0 && <BlockView blocks={item.blocks} />}

      {s.recording_url && (
        <section>
          <h3 className="font-display font-semibold text-[17px] text-[#071C41] mb-3">Recording</h3>
          {rec ? (
            <YouTubePlayer videoId={rec} title={item.title} />
          ) : safeHttpUrl(s.recording_url) ? (
            <a href={safeHttpUrl(s.recording_url)} target="_blank" rel="noopener noreferrer" className="text-[#0690CF] font-semibold break-all">
              Watch the recording
            </a>
          ) : null}
        </section>
      )}
    </div>
  );
};
