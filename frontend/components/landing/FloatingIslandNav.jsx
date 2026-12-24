import { useEffect, useRef, useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo } from '../BrandLogo.jsx';
import { useSlidingIndicator } from '../SlidingTabs.jsx';
import { usePresence } from '../../hooks/usePresence.js';
import { MagneticButton } from './MagneticButton.jsx';

const NAV_LINKS = [
  { id: 'features', label: 'Overview' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'why-clientdesk', label: 'Why ClientDesk' },
  { id: 'faq', label: 'FAQ' },
];

export function FloatingIslandNav({
  theme,
  onToggleTheme,
  onSignIn,
  activeSection = '',
  scrolled = false,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const containerRef = useRef(null);
  const navLinksRef = useRef(null);
  const navIndicator = useSlidingIndicator(navLinksRef, activeSection);
  const mobilePresence = usePresence(mobileOpen, 140);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [mobileOpen]);

  return (
    <div ref={containerRef} className="pointer-events-none fixed top-4 left-0 right-0 z-40 flex flex-col items-center px-4">
      <nav
        aria-label="Primary"
        data-testid="floating-island-nav"
        className={`landing-nav-enter pointer-events-auto flex h-[60px] w-full max-w-[940px] items-center justify-between gap-6 rounded-full border px-5 backdrop-blur-lg transition-[background-color,border-color,box-shadow] duration-[220ms] ease-[var(--ease-out)] ${scrolled
          ? 'border-[var(--border)] bg-[var(--surface)]/98 elevation-2'
          : 'border-[var(--border)]/80 bg-[var(--surface)]/90 elevation-1'
          }`}
      >
        {/* Logo + wordmark */}
        <a href="#top" className="flex items-center gap-2.5 pl-0.5 shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#111111] border border-white/15 text-white">
            <BrandLogo size={17} />
          </span>
          <span className="font-display text-sm font-bold tracking-[-0.02em] text-[var(--ink)]">
            ClientDesk
          </span>
        </a>

        {/* Desktop links with sliding pill indicator */}
        <div
          ref={navLinksRef}
          className="hidden min-[820px]:flex relative items-center gap-2 text-sm font-medium px-1"
        >
          {navIndicator.ready && activeSection && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-full bg-[var(--primary-subtle)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
              style={{
                width: `${navIndicator.width}px`,
                transform: `translateX(${navIndicator.left}px)`,
              }}
            />
          )}
          {NAV_LINKS.map((link) => {
            const active = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                aria-current={active ? 'true' : undefined}
                className={`relative z-10 rounded-full px-4 py-1.5 transition-colors duration-[140ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)] ${
                  active
                    ? 'is-active font-semibold text-[var(--primary-ink)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </div>

        {/* Right controls */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-[color,transform] duration-[140ms] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
          >
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>

          <MagneticButton
            type="button"
            onClick={onSignIn}
            maxOffset={4}
            className="inline-flex h-9 items-center rounded-full bg-[var(--primary)] px-5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] transition-[background-color,transform] duration-[140ms] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
          >
            Sign in
          </MagneticButton>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="min-[820px]:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
          >
            {mobileOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {/* Mobile compact dropdown (interruptible presence) */}
      {mobilePresence.mounted && (
        <div
          inert={!mobileOpen ? true : undefined}
          className={`pointer-events-auto mt-2 w-full max-w-[360px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 elevation-2 min-[820px]:hidden transition-[opacity,transform] motion-reduce:transition-none ${
            mobilePresence.entered
              ? 'opacity-100 translate-y-0 duration-[160ms] ease-[cubic-bezier(.2,0,0,1)]'
              : 'pointer-events-none opacity-0 -translate-y-1 duration-[140ms] ease-[cubic-bezier(.4,0,1,1)]'
          }`}
        >
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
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
