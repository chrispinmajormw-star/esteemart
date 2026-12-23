import React, { useEffect, useRef, useState } from 'react';

// =====================================================================
// A YouTube lesson video (unlisted links) that remembers where the
// student stopped and how much they have really watched.
// "Watched" only grows while the video plays normally: jumping ahead
// with the slider does not count. The server keeps the highest value.
// Speed, captions and full screen are YouTube's own controls.
// =====================================================================

interface YTPlayer {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  seekTo(s: number, allow: boolean): void;
  destroy(): void;
}
interface YTNamespace {
  Player: new (el: HTMLElement, opts: Record<string, unknown>) => YTPlayer;
  PlayerState: { PLAYING: number; PAUSED: number; ENDED: number };
}
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
const loadApi = () => {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!apiPromise)
    apiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prev?.();
        resolve(window.YT!);
      };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    });
  return apiPromise;
};

interface Props {
  videoId: string;
  title?: string;
  startAt?: number;
  watchedPct?: number;
  /** called every few seconds while playing, and on pause / end */
  onProgress?: (pos: number, pct: number) => void;
}

export const YouTubePlayer: React.FC<Props> = ({ videoId, title, startAt = 0, watchedPct = 0, onProgress }) => {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const reached = useRef(0); // seconds watched continuously from the start
  const last = useRef(0);
  const report = useRef(onProgress);
  report.current = onProgress;
  const [pct, setPct] = useState(watchedPct);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    let timer = 0;
    const tick = (force = false) => {
      const p = player.current;
      if (!p) return;
      const t = p.getCurrentTime() || 0;
      const d = p.getDuration() || 0;
      // count time only when it moves forward naturally (no big jumps)
      if (t > last.current && t - last.current <= 3.5) reached.current = Math.max(reached.current, t);
      last.current = t;
      if (d > 0) {
        const now = Math.min(100, Math.max(watchedPct, (reached.current / d) * 100));
        setPct((old) => Math.max(old, Math.round(now)));
        if (force || Math.round(t) % 10 === 0) report.current?.(t, now);
      }
    };
    loadApi()
      .then((YT) => {
        if (!alive || !host.current) return;
        const div = document.createElement('div');
        host.current.innerHTML = '';
        host.current.appendChild(div);
        player.current = new YT.Player(div, {
          videoId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { rel: 0, modestbranding: 1, playsinline: 1, start: Math.floor(startAt), cc_load_policy: 0 },
          events: {
            onReady: () => {
              // pick up from the saved position; earlier watching still counts
              last.current = startAt;
              const d = player.current?.getDuration() || 0;
              if (d > 0) reached.current = (watchedPct / 100) * d;
            },
            onStateChange: (e: { data: number }) => {
              window.clearInterval(timer);
              if (e.data === YT.PlayerState.PLAYING) timer = window.setInterval(() => tick(), 1000);
              if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) tick(true);
            },
            onError: () => setFailed(true),
          },
        });
      })
      .catch(() => setFailed(true));
    const save = () => tick(true);
    window.addEventListener('pagehide', save);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('pagehide', save);
      try {
        tick(true);
        player.current?.destroy();
      } catch {
        /* player already gone */
      }
      player.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  return (
    <figure className="m-0">
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-[#071C41]">
        <div ref={host} className="absolute inset-0 [&>iframe]:w-full [&>iframe]:h-full" title={title || 'Lesson video'} />
        {failed && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-white/85 text-sm">
            This video could not load. Check your connection, or ask your instructor to check the link.
          </div>
        )}
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-3 text-[12.5px] text-slate-500">
        <span>{title}</span>
        {onProgress && (
          <span className="inline-flex items-center gap-2 shrink-0">
            <span className="w-24 h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <span className="block h-full bg-[#0690CF]" style={{ width: `${pct}%` }} />
            </span>
            {pct}% watched
          </span>
        )}
      </figcaption>
    </figure>
  );
};
