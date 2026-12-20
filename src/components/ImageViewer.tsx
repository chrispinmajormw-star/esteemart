import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

// =====================================================================
// Project pictures
//   • Gallery: the main picture with left/right arrows, a counter,
//     swipe on phones and thumbnails. Click the picture to open it big.
//   • Lightbox: full screen, zoom (buttons, wheel, double-click, pinch),
//     drag to move around when zoomed, arrows and keyboard to go through.
// =====================================================================

const MIN = 1;
const MAX = 5;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const ArrowBtn: React.FC<{ dir: 'prev' | 'next'; onClick: () => void; dark?: boolean; className?: string }> = ({ dir, onClick, dark, className = '' }) => {
  const Icon = dir === 'prev' ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      aria-label={dir === 'prev' ? 'Previous picture' : 'Next picture'}
      className={`grid place-items-center w-11 h-11 rounded-full cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[#5CD6FF] ${
        dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white/90 text-[#071C41] shadow-md hover:bg-white'
      } ${className}`}
    >
      <Icon className="w-6 h-6" />
    </button>
  );
};

// ---------------------------------------------------------------------
// Lightbox
// ---------------------------------------------------------------------
export const Lightbox: React.FC<{ images: string[]; start: number; title: string; onClose: () => void }> = ({ images, start, title, onClose }) => {
  const [i, setI] = useState(start);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startDist: number; startScale: number; startX: number; startY: number; startPos: { x: number; y: number }; moved: boolean } | null>(null);
  const many = images.length > 1;

  const reset = useCallback(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
  }, []);
  const go = useCallback(
    (d: number) => {
      setI((v) => (v + d + images.length) % images.length);
      reset();
    },
    [images.length, reset]
  );

  // keep the picture from being dragged out of view
  const bound = useCallback((p: { x: number; y: number }, s: number) => {
    const el = stage.current;
    if (!el || s <= 1) return { x: 0, y: 0 };
    const mx = ((s - 1) * el.clientWidth) / 2;
    const my = ((s - 1) * el.clientHeight) / 2;
    return { x: clamp(p.x, -mx, mx), y: clamp(p.y, -my, my) };
  }, []);

  // zoom towards a point (relative to the stage centre)
  const view = useRef({ scale: 1, pos: { x: 0, y: 0 } });
  view.current = { scale, pos };
  const zoomAt = useCallback(
    (next: number, px = 0, py = 0) => {
      const { scale: s, pos: p } = view.current;
      const ns = clamp(next, MIN, MAX);
      const np = bound({ x: px - ((px - p.x) * ns) / s, y: py - ((py - p.y) * ns) / s }, ns);
      view.current = { scale: ns, pos: np };
      setScale(ns);
      setPos(np);
    },
    [bound]
  );

  useEffect(() => {
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && many) go(-1);
      else if (e.key === 'ArrowRight' && many) go(1);
      else if (e.key === '+' || e.key === '=') zoomAt(scale * 1.5);
      else if (e.key === '-') zoomAt(scale / 1.5);
      else if (e.key === '0') reset();
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      document.body.style.overflow = prevOverflow;
    };
  }, [go, many, onClose, reset, scale, zoomAt]);

  const rel = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  };

  const onWheel = (e: React.WheelEvent) => {
    const p = rel(e);
    zoomAt(scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2), p.x, p.y);
  };

  const onDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    gesture.current = {
      startDist: pts.length === 2 ? Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) : 0,
      startScale: scale,
      startX: e.clientX,
      startY: e.clientY,
      startPos: pos,
      moved: false,
    };
  };

  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const pts = [...pointers.current.values()];
    if (pts.length === 2 && g.startDist) {
      // pinch
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = rel({ clientX: (pts[0].x + pts[1].x) / 2, clientY: (pts[0].y + pts[1].y) / 2 });
      zoomAt(g.startScale * (d / g.startDist), mid.x, mid.y);
      g.moved = true;
      return;
    }
    const dx = e.clientX - g.startX;
    const dy = e.clientY - g.startY;
    if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
    if (scale > 1) setPos(bound({ x: g.startPos.x + dx, y: g.startPos.y + dy }, scale));
  };

  const onUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (!g) return;
    // swipe to the next/previous picture when not zoomed
    const dx = e.clientX - g.startX;
    if (scale === 1 && many && pointers.current.size === 0 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - g.startY)) go(dx < 0 ? 1 : -1);
    if (pointers.current.size === 0) gesture.current = null;
  };

  const onDouble = (e: React.MouseEvent) => {
    const p = rel(e);
    if (scale > 1) reset();
    else zoomAt(2.5, p.x, p.y);
  };

  const tool = 'grid place-items-center w-10 h-10 rounded-full bg-white/10 text-white hover:bg-white/20 disabled:opacity-35 cursor-pointer disabled:cursor-default';

  return (
    <div role="dialog" aria-modal="true" aria-label={`${title}: picture ${i + 1} of ${images.length}`} className="fixed inset-0 z-[200] bg-[#030A18] flex flex-col select-none">
      {/* top bar */}
      <div className="flex items-center gap-2 px-3 sm:px-5 py-3 text-white">
        <p className="min-w-0 flex-1 truncate text-[14px] font-semibold">
          {title}
          {many && <span className="ml-2 font-normal text-white/60">{i + 1} / {images.length}</span>}
        </p>
        <button type="button" className={tool} onClick={() => zoomAt(scale / 1.5)} disabled={scale <= MIN} aria-label="Zoom out">
          <ZoomOut className="w-5 h-5" />
        </button>
        <span className="w-12 text-center text-[13px] tabular-nums text-white/70" aria-live="polite">
          {Math.round(scale * 100)}%
        </span>
        <button type="button" className={tool} onClick={() => zoomAt(scale * 1.5)} disabled={scale >= MAX} aria-label="Zoom in">
          <ZoomIn className="w-5 h-5" />
        </button>
        <button type="button" className={`${tool} hidden sm:grid`} onClick={reset} disabled={scale === 1} aria-label="Reset zoom">
          <RotateCcw className="w-4 h-4" />
        </button>
        <button ref={closeRef} type="button" className={`${tool} ml-1 sm:ml-3`} onClick={onClose} aria-label="Close">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* picture */}
      <div
        ref={stage}
        className={`relative flex-1 min-h-0 overflow-hidden touch-none ${scale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'}`}
        onWheel={onWheel}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={onDouble}
      >
        <img
          key={images[i]}
          src={images[i]}
          alt={`${title}, picture ${i + 1}`}
          draggable={false}
          className="absolute inset-0 m-auto max-w-full max-h-full object-contain will-change-transform"
          style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`, transition: gesture.current ? 'none' : 'transform 160ms ease-out' }}
        />
        {many && (
          <>
            <ArrowBtn dir="prev" dark onClick={() => go(-1)} className="absolute left-2 sm:left-5 top-1/2 -translate-y-1/2" />
            <ArrowBtn dir="next" dark onClick={() => go(1)} className="absolute right-2 sm:right-5 top-1/2 -translate-y-1/2" />
          </>
        )}
      </div>

      {/* thumbnails */}
      {many && (
        <div className="flex justify-center gap-2 overflow-x-auto px-3 py-3">
          {images.map((src, n) => (
            <button
              key={src + n}
              type="button"
              onClick={() => {
                setI(n);
                reset();
              }}
              aria-label={`Picture ${n + 1}`}
              aria-current={n === i}
              className={`shrink-0 w-16 h-12 rounded-lg overflow-hidden border-2 cursor-pointer ${n === i ? 'border-[#5CD6FF]' : 'border-transparent opacity-50 hover:opacity-90'}`}
            >
              <img src={src} alt="" className="w-full h-full object-cover" draggable={false} />
            </button>
          ))}
        </div>
      )}
      <p className="hidden sm:block pb-3 text-center text-[12px] text-white/45">Scroll or double-click to zoom • drag to move • ← → to browse • Esc to close</p>
    </div>
  );
};

// ---------------------------------------------------------------------
// Gallery on the project page
// ---------------------------------------------------------------------
export const Gallery: React.FC<{ images: string[]; title: string }> = ({ images, title }) => {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const many = images.length > 1;
  const go = (d: number) => setI((v) => (v + d + images.length) % images.length);

  // ← → also work on the page (when the viewer isn't open and nobody is typing)
  useEffect(() => {
    if (!many || open) return;
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select, [contenteditable]')) return;
      if (e.key === 'ArrowLeft') setI((v) => (v - 1 + images.length) % images.length);
      if (e.key === 'ArrowRight') setI((v) => (v + 1) % images.length);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [many, open, images.length]);

  if (!images.length) return null;

  return (
    <div>
      <div
        className="group relative rounded-3xl overflow-hidden bg-slate-50 border border-slate-200 aspect-[4/3]"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={(e) => {
          const s = touch.current;
          touch.current = null;
          if (!s || !many) return;
          const dx = e.changedTouches[0].clientX - s.x;
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.changedTouches[0].clientY - s.y)) go(dx < 0 ? 1 : -1);
        }}
      >
        <button type="button" onClick={() => setOpen(true)} className="absolute inset-0 w-full h-full cursor-zoom-in" aria-label={`Open picture ${i + 1} full screen and zoom`}>
          <img src={images[i]} alt={`${title}, picture ${i + 1}`} className="w-full h-full object-contain" />
        </button>

        <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#071C41]/75 text-white text-[12px] font-semibold opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <Maximize2 className="w-3.5 h-3.5" /> Click to zoom
        </span>

        {many && (
          <>
            <ArrowBtn dir="prev" onClick={() => go(-1)} className="absolute left-3 top-1/2 -translate-y-1/2" />
            <ArrowBtn dir="next" onClick={() => go(1)} className="absolute right-3 top-1/2 -translate-y-1/2" />
            <span className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-3 px-3 py-1 rounded-full bg-[#071C41]/75 text-white text-[12px] font-semibold tabular-nums">
              {i + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {many && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {images.map((img, n) => (
            <button
              key={img + n}
              type="button"
              onClick={() => setI(n)}
              aria-label={`Show picture ${n + 1}`}
              aria-current={n === i}
              className={`shrink-0 w-24 h-20 rounded-xl overflow-hidden border-2 cursor-pointer ${n === i ? 'border-[#1E88E5]' : 'border-transparent opacity-70 hover:opacity-100'}`}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {open && <Lightbox images={images} start={i} title={title} onClose={() => setOpen(false)} />}
    </div>
  );
};
