import { useEffect, useRef, useState } from 'react';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(input) {
  if (typeof input === 'number' && Number.isFinite(input)) return input >>> 0;
  const str = String(input || 'clientdesk');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic seeded SVG ring for recurring-lead rebuy cycles.
 * Clockwise progress fill; amber tick when overdue.
 */
export function RebuyRing({ progress = 0.65, overdue = false, seed = 'rebuy', size = 22 }) {
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
  const r = 8;
  const cx = 12;
  const cy = 12;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - clamped);
  const rng = mulberry32(hashSeed(seed));
  const tickAngle = -Math.PI / 2 + clamped * Math.PI * 2 + (rng() - 0.5) * 0.04;
  const tx = cx + Math.cos(tickAngle) * (r + 2.5);
  const ty = cy + Math.sin(tickAngle) * (r + 2.5);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={overdue ? 'shrink-0 crm-overdue-once' : 'shrink-0'}
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke="var(--border)"
        strokeWidth="2.2"
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={overdue ? 'var(--warning)' : 'var(--primary-400)'}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${cx} ${cy})`}
        style={{ transition: 'stroke-dashoffset var(--dur-slow) var(--ease-out)' }}
      />
      {overdue ? (
        <circle cx={tx} cy={ty} r="2" fill="var(--warning)" />
      ) : null}
    </svg>
  );
}

/**
 * Seeded generative empty-state node constellation (max 2 per screen).
 */
export function SeededEmptyMark({ seed = 'empty-state', size = 44 }) {
  const rng = mulberry32(hashSeed(seed));
  const nodes = Array.from({ length: 7 }, (_, i) => {
    const angle = (i / 7) * Math.PI * 2 + rng() * 0.35;
    const radius = 8 + rng() * 11;
    return {
      x: 24 + Math.cos(angle) * radius,
      y: 24 + Math.sin(angle) * radius,
      r: 1.4 + rng() * 1.1,
    };
  });

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="mx-auto">
      <circle cx="24" cy="24" r="18" fill="var(--primary-subtle)" stroke="var(--primary-border)" strokeWidth="1" />
      {nodes.map((n, idx) => {
        const next = nodes[(idx + 1) % nodes.length];
        return (
          <line
            key={`e-${idx}`}
            x1={n.x}
            y1={n.y}
            x2={next.x}
            y2={next.y}
            stroke="var(--primary-300)"
            strokeWidth="0.9"
            strokeOpacity="0.65"
          />
        );
      })}
      {nodes.map((n, idx) => (
        <circle
          key={`n-${idx}`}
          cx={n.x}
          cy={n.y}
          r={n.r}
          fill={idx === 0 ? 'var(--primary-400)' : 'var(--primary)'}
          fillOpacity="0.8"
        />
      ))}
    </svg>
  );
}

/**
 * Signature deterministic loading bar replacing decorative grey animate-pulse blocks.
 */
export function SignatureLoader({ label = 'Loading workspace data' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-6" role="status" aria-label={label}>
      <div className="h-1 w-32 overflow-hidden rounded-full bg-[var(--border)]">
        <div className="h-full w-1/2 rounded-full bg-[var(--primary-400)] crm-signature-bar" />
      </div>
      <span className="font-mono text-[11px] text-[var(--ink-muted)]">{label}</span>
    </div>
  );
}

const animatedKeys = new Set();

/**
 * Animates a numeric KPI value once on first reveal (<600ms), never again on refetch.
 */
export function CountUpValue({ value, format = (n) => String(Math.round(n)), cacheKey }) {
  const target = Number(value) || 0;
  const alreadyAnimated = cacheKey ? animatedKeys.has(cacheKey) : false;
  const [display, setDisplay] = useState(() => (alreadyAnimated ? target : 0));
  const startedRef = useRef(alreadyAnimated);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || startedRef.current || target === 0) {
      setDisplay(target);
      if (cacheKey) animatedKeys.add(cacheKey);
      startedRef.current = true;
      return undefined;
    }

    startedRef.current = true;
    if (cacheKey) animatedKeys.add(cacheKey);
    let rafId = 0;
    const duration = 480;
    const start = performance.now();

    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(target * eased);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        setDisplay(target);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [target, cacheKey]);

  return <span className="tabular-nums">{format(display)}</span>;
}
