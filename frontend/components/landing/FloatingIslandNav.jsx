import { useState } from 'react';
import { Check, Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo } from '../BrandLogo.jsx';

const RAIL_STEPS = ['Lead', 'Verified', 'Followed up', 'Won', 'Rebuy'];

const NAV_LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'why-clientdesk', label: 'Why ClientDesk' },
  { id: 'faq', label: 'FAQ' },
];

function ClosingRing({ active }) {
  return (
    <svg width="20" height="20" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <path
        d="M 14.3 4.1 C 19.8 4.3, 23.9 8.4, 23.8 14.1 C 23.7 19.7, 19.3 23.9, 13.8 23.8 C 8.4 23.7, 4.2 19.2, 4.4 13.9 C 4.5 10.4, 6.2 7.4, 9.1 5.7"
        fill="none"
        stroke={active ? 'var(--primary)' : 'var(--border)'}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M 6.9 5.2 L 10.1 5.3 L 9.6 8.4"
        fill="none"
        stroke={active ? 'var(--primary)' : 'var(--border)'}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FloatingIslandNav({
  theme,
  onToggleTheme,
  onSignIn,
  inStory = false,
  progress = 0,
  day = 0,
  activeSection = '',
  currentStepName = 'Lead',
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const showProgressIsland = inStory && progress > 0.01 && progress < 0.98;
  const activeRailIdx = Math.min(
    RAIL_STEPS.length - 1,
    Math.floor(progress * RAIL_STEPS.length)
  );

  return (
    <div className="pointer-events-none fixed top-4 left-0 right-0 z-40 flex flex-col items-center px-4">
      <nav
        aria-label="Primary"
        data-testid="floating-island-nav"
        data-island-mode={showProgressIsland ? 'progress' : 'links'}
        className={`pointer-events-auto flex h-14 items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)]/88 px-3.5 backdrop-blur-md elevation-1 transition-[max-width,opacity] duration-300 ease-out w-full ${showProgressIsland ? 'max-w-[840px]' : 'max-w-[760px]'
          }`}
      >
        {/* Logo + wordmark */}
        <a href="#top" className="flex items-center gap-2 pl-1 shrink-0">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] text-white">
            <BrandLogo size={17} />
          </span>
          <span className="font-display text-sm font-bold tracking-[-0.02em] text-[var(--ink)]">
            ClientDesk
          </span>
        </a>

        {/* Desktop middle: morphs between Links and Story Progress Rail */}
        <div className="hidden min-[820px]:flex flex-1 items-center justify-center min-w-0 px-2">
          {showProgressIsland ? (
            <div className="flex items-center gap-2 text-xs font-medium">
              {RAIL_STEPS.map((step, idx) => {
                const passed = idx < activeRailIdx;
                const active = idx === activeRailIdx;
                return (
                  <div key={step} className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${passed || active
                        ? 'bg-[var(--primary)] text-white'
                        : 'border border-[var(--border)] text-[var(--ink-muted)]'
                        }`}
                    >
                      {passed ? <Check size={10} strokeWidth={3} aria-hidden="true" /> : null}
                    </span>
                    <span
                      className={
                        active
                          ? 'font-semibold text-[var(--ink)]'
                          : passed
                            ? 'text-[var(--ink)]'
                            : 'text-[var(--ink-muted)]'
                      }
                    >
                      {step}
                    </span>
                    {idx < RAIL_STEPS.length - 1 && (
                      <span className="text-[var(--ink-muted)]/50" aria-hidden="true">–</span>
                    )}
                  </div>
                );
              })}
              <ClosingRing active={progress >= 0.85} />
              <span className="ml-1 rounded-full border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--ink)] tabular-nums">
                Day {day}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-5 text-sm font-medium">
              {NAV_LINKS.map((link) => {
                const active = activeSection === link.id;
                return (
                  <a
                    key={link.id}
                    href={`#${link.id}`}
                    className={`transition-colors duration-150 ${active
                      ? 'font-semibold text-[var(--primary)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                  >
                    {link.label}
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {/* Mobile (< 820px) current step chip */}
        <span className="min-[820px]:hidden font-mono text-xs font-semibold text-[var(--ink-muted)] truncate">
          {showProgressIsland ? currentStepName : 'CRM'}
        </span>

        {/* Right controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors duration-150 cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>

          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex h-9 items-center rounded-full bg-[var(--primary)] px-4 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] transition-colors duration-150 cursor-pointer"
          >
            Sign in
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="min-[820px]:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] cursor-pointer"
          >
            {mobileOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {/* Mobile compact dropdown */}
      {mobileOpen && (
        <div className="pointer-events-auto mt-2 w-full max-w-[360px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 elevation-2 min-[820px]:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)]"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
