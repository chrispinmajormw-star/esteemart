import React, { useEffect, useRef } from 'react';
import { assetUrl } from '../utils/assets';

// =====================================================================
// The estemsol orbit: the logo's arcs drawn as network rings around the
// logo mark (the hub). Services ride on the rings, which slowly rotate
// (each ring at its own pace and direction). The hub responds to the
// cursor when it comes close: it leans towards it and glows brighter.
// Rotation pauses while a service is hovered/focused so it's easy to click.
// =====================================================================

export interface OrbitNode {
  id: string;
  label: string;
  href: string;
  /** which ring: 0 = inner, 1 = middle, 2 = outer */
  ring: 0 | 1 | 2;
  /** starting position on the ring in degrees (0 = right, 90 = bottom) */
  angle: number;
}

const C = 300; // centre of the 600 × 600 drawing
const RINGS = [128, 194, 262];
/** degrees per second for each ring; opposite signs = opposite directions */
const SPEEDS = [7, -4.5, 3];
/** the services travel together as one constellation, so their labels never collide */
const NODE_SPEED = 4;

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

/** label sits just outside its node, anchored on the side facing away from the hub */
const labelTransform = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  const cx = Math.cos(a);
  const sy = Math.sin(a);
  return `translate(calc(-50% + ${(cx * 50).toFixed(1)}% + ${(cx * 18).toFixed(1)}px), calc(-50% + ${(sy * 50).toFixed(1)}% + ${(sy * 18).toFixed(1)}px))`;
};

export const OrbitHub: React.FC<{ nodes: OrbitNode[]; compact?: boolean; className?: string }> = ({
  nodes,
  compact = false,
  className = '',
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const ringRefs = useRef<(SVGGElement | null)[]>([]);
  const spokeRefs = useRef<(SVGLineElement | null)[]>([]);
  const nodeRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hubRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLImageElement>(null);
  const paused = useRef(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const offsets = [0, 0, 0];
    let nodeOffset = 0;
    // cursor-follow state for the hub (current and target)
    const hub = { x: 0, y: 0, s: 1, g: 0, tx: 0, ty: 0, ts: 1, tg: 0 };
    let last = performance.now();
    let raf = 0;
    let visible = true;

    const place = () => {
      for (let r = 0; r < 3; r++) {
        ringRefs.current[r]?.setAttribute('transform', `rotate(${offsets[r]!.toFixed(2)} ${C} ${C})`);
      }
      nodes.forEach((n, i) => {
        const deg = n.angle + nodeOffset;
        const p = polar(RINGS[n.ring]!, deg);
        const q = polar(70, deg);
        const el = nodeRefs.current[i];
        if (el) {
          el.style.left = `${(p.x / 600) * 100}%`;
          el.style.top = `${(p.y / 600) * 100}%`;
        }
        const lab = labelRefs.current[i];
        if (lab) lab.style.transform = labelTransform(deg);
        const sp = spokeRefs.current[i];
        if (sp) {
          sp.setAttribute('x1', q.x.toFixed(1));
          sp.setAttribute('y1', q.y.toFixed(1));
          sp.setAttribute('x2', p.x.toFixed(1));
          sp.setAttribute('y2', p.y.toFixed(1));
        }
      });
    };

    const drawHub = () => {
      const h = hubRef.current;
      if (h) {
        h.style.transform = `translate(-50%, -50%) translate(${hub.x.toFixed(1)}px, ${hub.y.toFixed(1)}px) scale(${hub.s.toFixed(3)})`;
        h.style.boxShadow = `0 0 ${(60 + hub.g * 50).toFixed(0)}px rgba(6,144,207,${(0.45 + hub.g * 0.35).toFixed(2)})`;
        h.style.borderColor = `rgba(92,214,255,${(0.5 + hub.g * 0.5).toFixed(2)})`;
      }
      const m = markRef.current;
      if (m) {
        // the mark tilts towards the cursor a little more than the disc moves
        m.style.transform = `perspective(300px) rotateY(${(hub.x * 1.4).toFixed(1)}deg) rotateX(${(-hub.y * 1.4).toFixed(1)}deg) translate(${(hub.x * 0.35).toFixed(1)}px, ${(hub.y * 0.35).toFixed(1)}px)`;
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reduce && !paused.current) {
        for (let r = 0; r < 3; r++) offsets[r] = (offsets[r]! + SPEEDS[r]! * dt) % 360;
        nodeOffset = (nodeOffset + NODE_SPEED * dt) % 360;
        place();
      }
      // ease the hub towards its target
      const k = 1 - Math.pow(0.0015, dt);
      hub.x += (hub.tx - hub.x) * k;
      hub.y += (hub.ty - hub.y) * k;
      hub.s += (hub.ts - hub.s) * k;
      hub.g += (hub.tg - hub.g) * k;
      drawHub();
      if (visible) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const h = hubRef.current;
      if (!h) return;
      const r = root.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const reach = r.width * 0.42; // starts responding inside roughly the middle ring
      if (dist < reach) {
        const t = 1 - dist / reach; // 0 at the edge of reach → 1 at the centre
        const pull = Math.min(1, dist / (r.width * 0.12));
        const max = r.width * 0.035; // how far the hub may lean
        hub.tx = (dx / (dist || 1)) * max * pull * (0.4 + t * 0.6);
        hub.ty = (dy / (dist || 1)) * max * pull * (0.4 + t * 0.6);
        hub.ts = 1 + t * 0.08;
        hub.tg = t;
      } else {
        hub.tx = hub.ty = 0;
        hub.ts = 1;
        hub.tg = 0;
      }
    };
    const onLeave = () => {
      hub.tx = hub.ty = 0;
      hub.ts = 1;
      hub.tg = 0;
    };

    // stop the loop when the orbit is off screen
    const io = new IntersectionObserver(([entry]) => {
      const was = visible;
      visible = !!entry?.isIntersecting;
      if (visible && !was) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(root);

    place();
    raf = requestAnimationFrame(tick);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [nodes]);

  const pause = () => (paused.current = true);
  const resume = () => (paused.current = false);

  return (
    <div ref={rootRef} className={`orbit relative aspect-square w-full ${className}`}>
      <svg viewBox="0 0 600 600" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <radialGradient id={`orbit-glow${compact ? '-c' : ''}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#0690CF" stopOpacity="0.45" />
            <stop offset="60%" stopColor="#0690CF" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#0690CF" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r={250} fill={`url(#orbit-glow${compact ? '-c' : ''})`} />

        {/* faint full guide circles */}
        {RINGS.map((r) => (
          <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="rgba(110,168,230,0.14)" strokeWidth="1" />
        ))}

        {/* spokes from hub to each node */}
        {nodes.map((n, i) => (
          <line
            key={`spoke-${n.id}`}
            ref={(el) => {
              spokeRefs.current[i] = el;
            }}
            stroke="rgba(110,168,230,0.18)"
            strokeWidth="1"
            strokeDasharray="2 6"
            className="orbit-spoke"
          />
        ))}

        {/* the logo's open arcs, each in its own rotating group */}
        {ARCS.map(([r, s, e], i) => (
          <g
            key={r}
            ref={(el) => {
              ringRefs.current[i] = el;
            }}
          >
            <path
              d={arcPath(r, s, e)}
              fill="none"
              stroke={i === 1 ? '#0690CF' : 'rgba(92,214,255,0.55)'}
              strokeWidth={i === 1 ? 10 : 3}
              strokeLinecap="round"
              className={`orbit-arc orbit-arc-${i}`}
              pathLength={1}
            />
            {/* one data pulse travelling the outer ring */}
            {i === 2 && !compact && (
              <circle r="5" fill="#5CD6FF" className="orbit-pulse">
                <animateMotion dur="9s" repeatCount="indefinite" path={arcPath(r, s, e)} />
              </circle>
            )}
          </g>
        ))}
      </svg>

      {/* Hub: the real logo mark, responds to the cursor */}
      <div
        ref={hubRef}
        className="absolute left-1/2 top-1/2 w-[23%] aspect-square rounded-full bg-[#071C41] border flex items-center justify-center orbit-hub"
        style={{
          transform: 'translate(-50%, -50%)',
          borderColor: 'rgba(92,214,255,0.5)',
          boxShadow: '0 0 60px rgba(6,144,207,0.45)',
        }}
      >
        <img
          ref={markRef}
          src={assetUrl('images/brand/logo-mark-3d-sm.webp')}
          alt=""
          width={320}
          height={306}
          className="w-[70%] h-auto will-change-transform drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
        />
      </div>

      {/* Service nodes (HTML so labels stay upright, crisp and clickable) */}
      {nodes.map((n, i) => {
        const p = polar(RINGS[n.ring]!, n.angle);
        return (
          <a
            key={n.id}
            ref={(el) => {
              nodeRefs.current[i] = el;
            }}
            href={n.href}
            onPointerEnter={pause}
            onPointerLeave={resume}
            onFocus={pause}
            onBlur={resume}
            className="orbit-node group absolute w-0 h-0 focus:outline-none"
            style={{ left: `${(p.x / 600) * 100}%`, top: `${(p.y / 600) * 100}%`, animationDelay: `${900 + i * 90}ms` }}
          >
            <span className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center w-4 h-4">
              <span className="absolute inset-0 rounded-full bg-[#5CD6FF]/30 group-hover:scale-150 transition-transform" />
              <span className="relative w-2.5 h-2.5 rounded-full bg-[#5CD6FF] ring-2 ring-[#040E24]" />
            </span>
            {!compact ? (
              <span
                ref={(el) => {
                  labelRefs.current[i] = el;
                }}
                className="absolute left-0 top-0 whitespace-nowrap px-2.5 py-1 rounded-md text-[12.5px] font-medium text-white/90 bg-[#071C41]/85 border border-white/10 backdrop-blur group-hover:border-[#5CD6FF]/70 group-hover:text-white group-focus-visible:ring-2 group-focus-visible:ring-[#5CD6FF] transition-colors"
                style={{ transform: labelTransform(n.angle) }}
              >
                {n.label}
              </span>
            ) : (
              <span className="sr-only">{n.label}</span>
            )}
          </a>
        );
      })}
    </div>
  );
};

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
