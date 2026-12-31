import React, { useEffect, useRef, useState } from 'react';
import { getDistance } from 'ol/sphere';
import { toLonLat } from 'ol/proj';
import { Crop } from 'lucide-react';
import type { MapEngine } from './engine';

// =====================================================================
// Screenshot-style area picker for export: the map dims, the person
// presses and drags a box (mouse, pen or finger), and what is inside the
// box is what gets exported. Esc or Cancel stops without choosing.
// =====================================================================

export const kmLabel = (m: number) => (m >= 10000 ? `${Math.round(m / 1000)} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`);

/** an extent in EPSG:3857 as "about 12 km × 8 km" */
export function extentSize(a: number[]): string {
  const sw = toLonLat([a[0], a[1]]);
  return `${kmLabel(getDistance(sw, toLonLat([a[2], a[1]])))} × ${kmLabel(getDistance(sw, toLonLat([a[0], a[3]])))}`;
}

export const SnipOverlay: React.FC<{ engine: MapEngine; onDone: (extent: number[] | null) => void }> = ({ engine, onDone }) => {
  const vp = engine.map.getViewport() as HTMLElement;
  const [rect, setRect] = useState(() => vp.getBoundingClientRect());
  const [a, setA] = useState<number[] | null>(null);
  const [b, setB] = useState<number[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onDone(null);
      }
    };
    const resize = () => setRect(vp.getBoundingClientRect());
    window.addEventListener('keydown', esc, true);
    window.addEventListener('resize', resize);
    box.current?.focus();
    return () => {
      window.removeEventListener('keydown', esc, true);
      window.removeEventListener('resize', resize);
    };
  }, [vp, onDone]);

  const local = (e: React.PointerEvent) => [Math.min(Math.max(e.clientX - rect.left, 0), rect.width), Math.min(Math.max(e.clientY - rect.top, 0), rect.height)];
  const sel = a && b ? { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) } : null;
  const toExtent = (s: { x: number; y: number; w: number; h: number }) => {
    const corners = [
      [s.x, s.y],
      [s.x + s.w, s.y],
      [s.x, s.y + s.h],
      [s.x + s.w, s.y + s.h],
    ].map((p) => engine.map.getCoordinateFromPixel(p));
    const xs = corners.map((c) => c[0]);
    const ys = corners.map((c) => c[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="application"
      aria-label="Drag a box over the part of the map to export. Press Escape to cancel."
      className="fixed z-[75] overflow-hidden outline-none select-none"
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, cursor: 'crosshair', touchAction: 'none' }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        const p = local(e);
        setA(p);
        setB(p);
      }}
      onPointerMove={(e) => a && setB(local(e))}
      onPointerUp={() => {
        if (sel && sel.w >= 12 && sel.h >= 12) onDone(toExtent(sel));
        else {
          setA(null);
          setB(null);
        }
      }}
    >
      {sel ? (
        <div className="absolute border-2 border-dashed border-white" style={{ left: sel.x, top: sel.y, width: sel.w, height: sel.h, boxShadow: '0 0 0 9999px rgba(4,14,36,0.5)' }}>
          {sel.w > 40 && sel.h > 20 && (
            <span className="absolute left-0 -top-7 whitespace-nowrap bg-[#071C41] text-white text-[12px] font-semibold px-2 py-1">{extentSize(toExtent(sel))}</span>
          )}
        </div>
      ) : (
        <div className="absolute inset-0 bg-[#040E24]/50" />
      )}
      {!a && (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 flex items-center gap-3 bg-[#071C41] text-white px-4 py-2.5 shadow-xl text-[13.5px] max-w-[92%]" role="status">
          <Crop className="w-4 h-4 shrink-0 text-accent-bright" aria-hidden="true" />
          <span>Drag a box over what you want to export.</span>
          <button type="button" className="font-semibold underline underline-offset-2" onClick={() => onDone(null)}>Cancel</button>
        </div>
      )}
    </div>
  );
};
