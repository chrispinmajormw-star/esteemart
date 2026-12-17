import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  GraduationCap,
  LucideIcon,
  MessagesSquare,
  PenTool,
  Receipt,
  Send,
} from 'lucide-react';
import { assetUrl } from '../utils/assets';

// =====================================================================
// "How we work" circle diagram: a large hub (logo) on the left, a thin
// inner arc with marker dots, and the steps as ringed icon circles along
// a wider arc, each with its text to the right. Colours run from cyan
// (first contact) through blue to navy (finished project).
// Steps match the real system: inquiry → quote → build → review room →
// invoice & receipt → final files → handover.
// Phones get a stacked version of the same design.
// =====================================================================

interface Step {
  title: string;
  text: string;
  icon: LucideIcon;
}

const STEPS: Step[] = [
  { title: 'Request and quote', text: 'Tell us the problem by form or WhatsApp. You get a clear quote to approve.', icon: Send },
  { title: 'Design and build', text: 'Your website, app, map, system or brand takes shape, from real data.', icon: PenTool },
  { title: 'Review and refine', text: 'Pin comments on drafts and request changes in your private review room.', icon: MessagesSquare },
  { title: 'Approve and pay', text: 'Invoices and receipts stay in the same room, so everything is on record.', icon: Receipt },
  { title: 'Deliver and train', text: 'Final files unlock for download, and we train your team to run it.', icon: GraduationCap },
];

/** cyan → signal blue → navy across the steps */
const COLORS = ['#38C6F4', '#0A9AD8', '#0690CF', '#0D4F8A', '#0B2F63'];


const Hub: React.FC<{ size: number }> = ({ size }) => (
  <div
    className="flow-hub rounded-full flex flex-col items-center justify-center text-center text-white"
    style={{
      width: size,
      height: size,
      background: 'radial-gradient(circle at 35% 30%, #0D3B78 0%, #071C41 62%, #040E24 100%)',
      boxShadow: '0 24px 50px -18px rgba(7,28,65,0.55), inset 0 0 0 1px rgba(92,214,255,0.25)',
    }}
  >
    <img src={assetUrl('images/brand/logo-mark-white.png')} alt="" className="w-[22%] h-auto" />
    <p className="mt-3 font-display font-semibold text-[19px] leading-tight">How we work</p>
    <p className="mt-2 px-[16%] text-[12.5px] leading-[1.5] text-[#B9CCE6]">
      From your first message to a finished project, in five clear steps.
    </p>
  </div>
);

const StepRing: React.FC<{ step: Step; color: string; size: number }> = ({ step, color, size }) => {
  const Icon = step.icon;
  return (
    <span
      className="relative flex items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: color,
        boxShadow: `6px 8px 0 -2px ${color}33, 0 10px 22px -10px rgba(7,28,65,0.45)`,
      }}
    >
      <span
        className="flex items-center justify-center rounded-full bg-white"
        style={{ width: size * 0.7, height: size * 0.7, boxShadow: 'inset 0 -3px 6px rgba(7,28,65,0.08)' }}
      >
        <Icon className="text-[#071C41]" style={{ width: size * 0.3, height: size * 0.3 }} strokeWidth={1.6} />
      </span>
    </span>
  );
};

const StepText: React.FC<{ step: Step; i: number; color: string }> = ({ step, i, color }) => (
  <>
    <p className="font-display font-semibold text-[15.5px] text-[#071C41] leading-snug">
      <span className="mr-1.5" style={{ color }}>
        {i + 1}.
      </span>
      {step.title}
    </p>
    <p className="mt-1 text-[13.5px] text-slate-600 leading-[1.5]">{step.text}</p>
  </>
);

export const ProcessFlow: React.FC = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () => setW(box.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  // play the build-up once, when the diagram scrolls into view
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(box);
    return () => io.disconnect();
  }, []);

  const wide = w >= 480;
  const n = STEPS.length;

  // ---------- wide layout: steps placed evenly around the hub ----------
  const ring = 74; // step circle size
  const hub = Math.min(220, Math.round(w * 0.4));
  const cx = hub / 2;
  const rx = Math.round(w * 0.36); // how far the steps reach to the right
  const ry = 280; // how far they reach up and down
  const SPAN = 68; // first and last step sit at ±68°
  const H = Math.round(2 * ry * Math.sin((SPAN * Math.PI) / 180) + ring + 40);
  const cy = H / 2;
  const ir = hub / 2 + Math.max(30, Math.round(w * 0.06)); // thin arc hugging the hub
  const END = 84; // the thin arc runs ±84°, ending in bigger dots
  const rad = (d: number) => (d * Math.PI) / 180;

  const steps = STEPS.map((s, i) => {
    const a = rad(-SPAN + (2 * SPAN * i) / (n - 1));
    return {
      ...s,
      x: cx + rx * Math.cos(a),
      y: cy + ry * Math.sin(a),
      dx: cx + ir * Math.cos(a), // marker on the thin arc, pointing at its step
      dy: cy + ir * Math.sin(a),
      color: COLORS[i % COLORS.length]!,
    };
  });

  const arcEnd = rad(END);
  const ax = (a: number) => cx + ir * Math.cos(a);
  const ay = (a: number) => cy + ir * Math.sin(a);
  const innerArc = `M ${ax(-arcEnd)} ${ay(-arcEnd)} A ${ir} ${ir} 0 0 1 ${ax(arcEnd)} ${ay(arcEnd)}`;

  return (
    <div ref={boxRef} className={`flow relative ${shown ? 'flow-on' : ''}`}>
      {w > 0 && wide && (
        <div className="relative" style={{ height: H }}>
          <svg className="absolute inset-0 overflow-visible pointer-events-none" width={w} height={H} aria-hidden="true">
            <path d={innerArc} fill="none" stroke="#C9D7E8" strokeWidth="1.5" pathLength={1} className="flow-line" />
            {[-arcEnd, arcEnd].map((a, k) => (
              <circle
                key={k}
                cx={ax(a)}
                cy={ay(a)}
                r={7}
                fill="#fff"
                stroke={k === 0 ? COLORS[0] : COLORS[n - 1]}
                strokeWidth="3"
                className="flow-dot"
                style={{ animationDelay: k === 0 ? '200ms' : '1100ms' }}
              />
            ))}
            {steps.map((s, i) => (
              <g key={s.title} className="flow-dot" style={{ animationDelay: `${350 + i * 180}ms` }}>
                <line x1={s.dx} y1={s.dy} x2={s.x} y2={s.y} stroke="#DCE7F3" strokeWidth="1.5" strokeDasharray="3 5" />
                <circle cx={s.dx} cy={s.dy} r={6.5} fill="#fff" stroke="#C9D7E8" strokeWidth="1.5" />
                <circle cx={s.dx} cy={s.dy} r={3.5} fill={s.color} />
              </g>
            ))}
          </svg>

          {/* hub */}
          <div className="absolute" style={{ left: cx - hub / 2, top: cy - hub / 2 }}>
            <Hub size={hub} />
          </div>

          {/* steps */}
          <ol>
            {steps.map((s, i) => {
              const left = s.x + ring / 2 + 14;
              return (
                <li key={s.title} className="flow-step" style={{ animationDelay: `${450 + i * 180}ms` }}>
                  <span className="absolute" style={{ left: s.x - ring / 2, top: s.y - ring / 2 }}>
                    <StepRing step={s} color={s.color} size={ring} />
                  </span>
                  <div className="absolute" style={{ left, top: s.y - ring / 2 + 6, width: Math.max(170, w - left) }}>
                    <StepText step={s} i={i} color={s.color} />
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* ---------- narrow layout (phones): hub on top, steps stacked on a curve ---------- */}
      {w > 0 && !wide && (
        <div>
          <div className="flex justify-center">
            <Hub size={Math.min(220, w * 0.66)} />
          </div>
          <ol className="relative mt-8">
            <span aria-hidden="true" className="absolute left-[27px] top-2 bottom-2 w-px bg-[#C9D7E8]" />
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="flow-step relative flex items-start gap-4 pb-6 last:pb-0"
                style={{ animationDelay: `${300 + i * 120}ms` }}
              >
                <span className="shrink-0">
                  <StepRing step={s} color={COLORS[i]!} size={56} />
                </span>
                <div className="pt-1.5">
                  <StepText step={s} i={i} color={COLORS[i]!} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
};
