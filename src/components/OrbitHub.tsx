import React from 'react';
import { assetUrl } from '../utils/assets';

// =====================================================================
// The estemsol orbit: the logo's arcs drawn as network rings around the
// logo mark (the hub). Services sit on the rings as connected nodes.
// One page-load moment: rings draw in, nodes appear, one data pulse runs.
// =====================================================================

export interface OrbitNode {
  id: string;
  label: string;
  href: string;
  /** which ring: 0 = inner, 1 = middle, 2 = outer */
  ring: 0 | 1 | 2;
  /** position on the ring in degrees (0 = right, 90 = bottom) */
  angle: number;
}

const C = 300; // centre of the 600 × 600 drawing
const RINGS = [128, 194, 262];

// Each ring is an open arc, like the strokes of the logo: [radius, start°, end°]
const ARCS: [number, number, number][] = [
  [RINGS[0]!, 40, 330],
  [RINGS[1]!, 70, 380],
  [RINGS[2]!, 105, 405],
];

const polar = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C + r * Math.sin(a) };
};

const arcPath = (r: number, start: number, end: number) => {
  const s = polar(r, start);
  const e = polar(r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(1)} ${e.y.toFixed(1)}`;
};

export const OrbitHub: React.FC<{ nodes: OrbitNode[]; compact?: boolean; className?: string }> = ({
  nodes,
  compact = false,
  className = '',
}) => (
  <div className={`orbit relative aspect-square w-full ${className}`}>
    <svg viewBox="0 0 600 600" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
      <defs>
        <radialGradient id="orbit-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#0690CF" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#0690CF" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#0690CF" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={C} cy={C} r={250} fill="url(#orbit-glow)" />

      {/* faint full guide circles */}
      {RINGS.map((r) => (
        <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="rgba(110,168,230,0.14)" strokeWidth="1" />
      ))}

      {/* the logo's open arcs, drawn in on load */}
      {ARCS.map(([r, s, e], i) => (
        <path
          key={r}
          d={arcPath(r, s, e)}
          fill="none"
          stroke={i === 1 ? '#0690CF' : 'rgba(92,214,255,0.55)'}
          strokeWidth={i === 1 ? 10 : 3}
          strokeLinecap="round"
          className={`orbit-arc orbit-arc-${i}`}
          pathLength={1}
        />
      ))}

      {/* one data pulse travelling the outer ring */}
      {!compact && (
        <circle r="5" fill="#5CD6FF" className="orbit-pulse">
          <animateMotion dur="9s" repeatCount="indefinite" path={arcPath(RINGS[2]!, 105, 405)} />
        </circle>
      )}

      {/* spokes from hub to each node */}
      {nodes.map((n) => {
        const p = polar(RINGS[n.ring]!, n.angle);
        const q = polar(70, n.angle);
        return (
          <line
            key={`spoke-${n.id}`}
            x1={q.x}
            y1={q.y}
            x2={p.x}
            y2={p.y}
            stroke="rgba(110,168,230,0.18)"
            strokeWidth="1"
            strokeDasharray="2 6"
            className="orbit-spoke"
          />
        );
      })}
    </svg>

    {/* Hub: the real logo mark */}
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[23%] aspect-square rounded-full bg-[#071C41] border border-[#0690CF]/50 shadow-[0_0_60px_rgba(6,144,207,0.45)] flex items-center justify-center orbit-hub">
      <img src={assetUrl('images/brand/logo-mark-white.png')} alt="" className="w-[58%] h-auto" />
    </div>

    {/* Service nodes (HTML so labels stay crisp and clickable) */}
    {nodes.map((n, i) => {
      const p = polar(RINGS[n.ring]!, n.angle);
      const right = p.x >= C;
      return (
        <a
          key={n.id}
          href={n.href}
          className="orbit-node group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
          style={{ left: `${(p.x / 600) * 100}%`, top: `${(p.y / 600) * 100}%`, animationDelay: `${900 + i * 90}ms` }}
        >
          <span className="relative flex items-center justify-center w-4 h-4">
            <span className="absolute inset-0 rounded-full bg-[#5CD6FF]/30 group-hover:scale-150 transition-transform" />
            <span className="relative w-2.5 h-2.5 rounded-full bg-[#5CD6FF] ring-2 ring-[#040E24]" />
          </span>
          {!compact && (
            <span
              className={`absolute top-1/2 -translate-y-1/2 whitespace-nowrap px-2.5 py-1 rounded-md text-[12.5px] font-medium text-white/90 bg-[#071C41]/85 border border-white/10 backdrop-blur group-hover:border-[#5CD6FF]/70 group-hover:text-white group-focus-visible:ring-2 group-focus-visible:ring-[#5CD6FF] transition-colors ${
                right ? 'left-6' : 'right-6'
              }`}
            >
              {n.label}
            </span>
          )}
          {compact && <span className="sr-only">{n.label}</span>}
        </a>
      );
    })}
  </div>
);

/** The services shown on the home-page orbit */
export const SERVICE_NODES: OrbitNode[] = [
  { id: 'websites', label: 'Websites', href: 'services.html#view-websites', ring: 2, angle: 200 },
  { id: 'mobile', label: 'Mobile apps', href: 'services.html#view-mobile', ring: 1, angle: 245 },
  { id: 'gis', label: 'GIS & maps', href: 'services.html#view-gis', ring: 2, angle: 300 },
  { id: 'management', label: 'Management systems', href: 'services.html#view-management', ring: 1, angle: 0 },
  { id: 'dashboards', label: 'Dashboards', href: 'services.html#view-dashboards', ring: 2, angle: 45 },
  { id: 'graphics', label: 'Graphics', href: 'services.html#view-graphics', ring: 1, angle: 110 },
  { id: 'training', label: 'IT & AI training', href: 'training.html', ring: 2, angle: 150 },
];
