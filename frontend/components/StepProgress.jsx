import React from 'react';
import { Check } from 'lucide-react';

/**
 * Compact multi-step progress header with an animated fill bar (transform scaleX).
 */
export function StepProgress({ steps, currentStep }) {
  const safeMax = Math.max(1, steps.length - 1);
  const progress = Math.min(1, Math.max(0, currentStep / safeMax));

  return (
    <div className="border-b border-[var(--border)] bg-[var(--canvas)] px-5 py-2.5">
      <div className="relative flex items-center justify-between gap-2">
        <div
          className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-[var(--border)]"
          aria-hidden="true"
        >
          <div
            className="h-full origin-left rounded-full bg-[var(--primary)] transition-transform duration-[220ms] ease-[cubic-bezier(.2,0,0,1)]"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
        {steps.map((label, idx) => {
          const done = idx < currentStep;
          const active = idx === currentStep;
          return (
            <div key={label} className="relative z-10 flex items-center gap-1.5 bg-[var(--canvas)] pr-2 last:pr-0">
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors duration-[180ms] ${
                  done
                    ? 'bg-[var(--primary)] text-white'
                    : active
                      ? 'border border-[var(--primary)] bg-[var(--primary-subtle)] text-[var(--primary-ink)]'
                      : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)]'
                }`}
              >
                {done ? <Check size={11} strokeWidth={2.5} aria-hidden="true" /> : idx + 1}
              </span>
              <span
                className={`text-[11px] font-medium transition-colors duration-[180ms] ${
                  active || done ? 'text-[var(--ink)] font-semibold' : 'text-[var(--ink-muted)]'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
