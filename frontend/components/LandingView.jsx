import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Settings2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo.jsx';
import { FloatingIslandNav } from './landing/FloatingIslandNav.jsx';
import { HeroInteractiveCanvas } from './landing/HeroInteractiveCanvas.jsx';
import { MagneticButton } from './landing/MagneticButton.jsx';
import { toggleThemeWithTransition } from '../utils/themeTransition.js';
import loginDayUrl from '../assets/login-day.webp';
import loginNightUrl from '../assets/login-night.webp';

// Warm the LoginView chunk + matching day/night room images so clicking "Sign in" glides straight in with zero flash
let loginPreloaded = false;
function preloadLoginExperience() {
  if (loginPreloaded || typeof window === 'undefined') return;
  loginPreloaded = true;
  void import('./LoginView.jsx');
  for (const src of [loginDayUrl, loginNightUrl]) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

const WORKFLOW_CARDS = [
  {
    num: '01',
    title: 'Capture & qualify',
    desc: 'Add inquiries or bulk-import Excel sheets. Leads stay in New Lead and Contacted until qualified.',
    foot: 'Assigned owner · 2-day SLA · custom fields',
    kind: 'intake',
  },
  {
    num: '02',
    title: 'Move with proof',
    desc: 'Moving past Contacted converts a Lead into a Deal. Checklists, Coordinator approval, and audit logs verify every advance.',
    kind: 'gates',
  },
  {
    num: '03',
    title: 'Win & repeat',
    desc: 'Attach weekly, monthly, yearly, or custom rebuy cycles so renewal follow-up tasks schedule automatically.',
    kind: 'rebuys',
  },
];

const PIPELINE_STAGES = [
  { num: '01', name: 'New Lead', kind: 'lead', color: null, note: 'Captured manually or via Excel import with assigned owner and SLA.' },
  { num: '02', name: 'Contacted', kind: 'lead', color: '#A7F3D0', note: 'Initial outreach logged. Moving past Contacted converts Lead to Deal.' },
  { num: '03', name: 'Sample Sent', kind: 'deal', color: '#6EE7B7', note: 'Now tracked as a Deal. Sample dispatch proof and follow-up logged.' },
  { num: '04', name: 'Proposal Sent', kind: 'deal', color: '#34D399', note: 'Pricing shared. Ready for Coordinator stage-gate review & checklist.' },
  { num: '05', name: 'Negotiation', kind: 'deal', color: '#10B981', note: 'Commercial terms under review with silent-deal aging alerts active.' },
  { num: '06', name: 'Closed Won', kind: 'won', color: '#16A34A', note: 'Verified win with complete audit trail and rep target credit.' },
  { num: '07', name: 'Buy Again (Renewal)', kind: 'renewal', color: '#EAB308', note: 'Recurring weekly, monthly, yearly, or custom reorder cycle scheduled.' },
];

const CLOSED_LOST_COLOR = '#DC2626';
const CLOSED_LOST_NOTE = 'Off-ramp — any lead or deal that stalls or drops out exits here cleanly with a recorded reason.';

const ROLE_CARDS = [
  {
    role: 'Admin',
    Icon: Settings2,
    tag: 'WORKSPACE',
    desc: '3-role RBAC, Excel imports, custom fields, pipeline stages, and workspace branding.',
    items: [
      ['Rohan Mehta', 'Admin'],
      ['Priya Nair', 'Coordinator'],
      ['Arjun Rao', 'Sales Rep'],
    ],
  },
  {
    role: 'Coordinator',
    Icon: ShieldCheck,
    tag: 'TEAM PULSE',
    featured: true,
    desc: 'Stage-gate approvals, funnel aging, rep target pacing, and silent-deal escalations.',
    items: [
      ['Metro Coatings', 'Proposal approval'],
      ['Zenith Pharma', 'Sample proof check'],
      ['Apex Packaging', '2 stuck >7d review'],
    ],
  },
  {
    role: 'Sales Rep',
    Icon: User,
    tag: 'MY DESK',
    desc: 'Assigned leads, 2-day SLA follow-ups, sample dispatch proof, and due repeat orders.',
    items: [
      ['Zenith Pharma', 'Feedback due today'],
      ['Verma Polymers', 'Rebuy in 2 days'],
      ['Apex Packaging', 'Call after proposal'],
    ],
  },
];

const FAQS = [
  {
    q: 'Who is ClientDesk built for?',
    a: 'B2B sales teams—especially manufacturers, distributors, and wholesalers—who send physical samples and rely on repeat customer reorders.',
  },
  {
    q: 'What roles and permissions are included?',
    a: 'Three role-based access levels: Sales Rep (My Desk & assigned accounts), Coordinator (Team Pulse & stage approvals), and Admin (workspace setup, overrides, and user provisioning).',
  },
  {
    q: 'When does a Lead become a Deal?',
    a: 'Leads remain Leads while in New Lead and Contacted. As soon as an opportunity moves past Contacted (e.g. Sample Sent or Proposal Sent), it converts into a tracked Deal.',
  },
  {
    q: 'How do recurring orders work?',
    a: 'Set weekly, monthly, yearly, or custom rebuy cycles on any customer. ClientDesk schedules renewal tasks automatically and lets you pause or resume cycles anytime with audit history.',
  },
  {
    q: 'Can we import our existing Excel sheets?',
    a: 'Yes. You can bulk-import both recurring and non-recurring leads from Excel spreadsheets, including per-row recurrence schedules and custom fields.',
  },
  {
    q: 'How does workspace access work?',
    a: 'Accounts are provisioned by your workspace administrator. Once your admin creates your account, sign in with your email and password to open your desk.',
  },
];

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = localStorage.getItem('crm.theme');
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function prefersReducedMotion() {
  if (typeof window === 'undefined') return true;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

function useInViewOnce(scrollerRef, targetRef, { threshold = 0.25, rootMargin = '-10% 0px -28% 0px' } = {}) {
  const [visible, setVisible] = useState(prefersReducedMotion);

  useEffect(() => {
    if (visible) return undefined;
    const scroller = scrollerRef.current;
    const target = targetRef.current;
    if (!scroller || !target || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return undefined;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { root: scroller, threshold, rootMargin }
    );
    obs.observe(target);

    // Reveal if user jumps straight past the section or hits max scroll at page bottom
    const onScrollFallback = () => {
      const rect = target.getBoundingClientRect();
      const sRect = scroller.getBoundingClientRect();
      const passedAbove = rect.bottom < sRect.top + scroller.clientHeight * 0.45;
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 40;
      if (passedAbove || atBottom) {
        setVisible(true);
        obs.disconnect();
      }
    };
    scroller.addEventListener('scroll', onScrollFallback, { passive: true });
    return () => {
      obs.disconnect();
      scroller.removeEventListener('scroll', onScrollFallback);
    };
  }, [scrollerRef, targetRef, visible, threshold, rootMargin]);

  return visible;
}

function SplitWords({ text, visible, baseDelay = 0 }) {
  const words = text.split(' ');
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, idx) => (
          <span key={`${word}-${idx}`} className="inline-block overflow-hidden align-bottom pb-[0.12em] -mb-[0.12em]">
            <span
              className={`landing-word ${visible ? 'is-visible' : ''}`}
              style={{ '--stagger': `${baseDelay + Math.min(idx, 7) * 65}ms` }}
            >
              {word}
            </span>
            {idx < words.length - 1 ? '\u00A0' : ''}
          </span>
        ))}
      </span>
    </>
  );
}

export function LandingView({ onSignIn }) {
  const scrollerRef = useRef(null);
  const workflowRef = useRef(null);
  const pipelineRef = useRef(null);
  const rolesRef = useRef(null);
  const faqRef = useRef(null);

  const [theme, setTheme] = useState(getInitialTheme);
  const [activeSection, setActiveSection] = useState('');
  const [navScrolled, setNavScrolled] = useState(false);
  const [hoveredStage, setHoveredStage] = useState(null);
  const [openFaq, setOpenFaq] = useState(0);
  const [heroReady, setHeroReady] = useState(prefersReducedMotion);

  const workflowVisible = useInViewOnce(scrollerRef, workflowRef, { threshold: 0.2, rootMargin: '-10% 0px -30% 0px' });
  const pipelineVisible = useInViewOnce(scrollerRef, pipelineRef, { threshold: 0.35, rootMargin: '-8% 0px -22% 0px' });
  const rolesVisible = useInViewOnce(scrollerRef, rolesRef, { threshold: 0.2, rootMargin: '-10% 0px -30% 0px' });
  const faqVisible = useInViewOnce(scrollerRef, faqRef, { threshold: 0.2, rootMargin: '-10% 0px -28% 0px' });

  useEffect(() => {
    if (heroReady) return undefined;
    const raf = window.requestAnimationFrame(() => setHeroReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, [heroReady]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.dataset.theme = 'dark';
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [theme]);

  // Accurate scroll-position active section tracking (works with tall sticky track)
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return undefined;
    const sectionIds = ['features', 'how-it-works', 'why-clientdesk', 'faq'];

    let rafId = 0;
    const updateActive = () => {
      rafId = 0;
      const top = scroller.scrollTop;
      setNavScrolled(top > 48);
      if (top < 200) {
        setActiveSection('');
        return;
      }
      const marker = window.innerHeight * 0.35;
      let current = '';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= marker) current = id;
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateActive);
    };

    updateActive();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Quietly preload LoginView + room WebPs while user reads the landing page
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preloadLoginExperience, { timeout: 1800 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(preloadLoginExperience, 900);
    return () => window.clearTimeout(timer);
  }, []);

  const toggleTheme = (event) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleThemeWithTransition(event, next, (nextTheme) => {
      setTheme(nextTheme);
      try {
        localStorage.setItem('crm.theme', nextTheme);
      } catch {
        // Ignore storage errors
      }
    });
  };

  return (
    <div
      ref={scrollerRef}
      data-testid="landing-scroller"
      style={{ viewTransitionName: 'app-screen' }}
      className="h-full w-full overflow-y-auto overflow-x-hidden bg-[var(--canvas)] text-[var(--ink)] font-sans"
    >
      <FloatingIslandNav
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignIn={onSignIn}
        activeSection={activeSection}
        scrolled={navScrolled}
      />

      <main id="top">
        {/* Hero — interactive magnetic dot-field + faint clockwise rebuy cycle arcs (zero glow) */}
        <section id="features" className="relative overflow-x-clip">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <HeroInteractiveCanvas theme={theme} />
          </div>

          <div className="relative mx-auto max-w-[1360px] px-5 sm:px-6 min-h-[100svh] pt-28 pb-16 sm:pt-32 lg:pt-[116px] lg:pb-16 flex flex-col justify-center">
            <div className="mx-auto max-w-5xl text-center">
              <h1 className="font-display text-[36px] sm:text-[54px] lg:text-[72px] xl:text-[80px] font-bold tracking-[-0.032em] leading-[1.04] text-[var(--ink)] text-balance">
                <SplitWords text="Every stage verified." visible={heroReady} baseDelay={60} />
                <br />
                <span className="text-[var(--ink)]/70">
                  <SplitWords text="Every reorder on schedule." visible={heroReady} baseDelay={260} />
                </span>
              </h1>
              <p
                className={`landing-reveal mx-auto mt-5 max-w-4xl text-[13px] sm:text-[14px] font-normal leading-relaxed text-[var(--ink-muted)]/75 ${heroReady ? 'is-visible' : ''}`}
                style={{ '--stagger': '460ms' }}
              >
                Built for B2B teams that ship samples, approve stage moves, and manage repeat customer orders.
              </p>
              <div
                className={`landing-reveal mt-8 flex flex-wrap items-center justify-center gap-3 ${heroReady ? 'is-visible' : ''}`}
                style={{ '--stagger': '540ms' }}
              >
                <MagneticButton
                  type="button"
                  onClick={onSignIn}
                  className="group inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--primary)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] transition-[background-color,transform] duration-[140ms] ease-[var(--ease-out)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
                >
                  Sign in to workspace
                  <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-[140ms] group-hover:translate-x-0.5 motion-reduce:transform-none" />
                </MagneticButton>
                <MagneticButton
                  as="a"
                  href="#how-it-works"
                  maxOffset={3}
                  strength={0.12}
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-6 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)] hover:border-[var(--primary-border)] transition-colors duration-[140ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
                >
                  Explore the workflow
                </MagneticButton>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow: 3 clean steps + 8-stage pipeline strip */}
        <section id="how-it-works" ref={workflowRef} className="scroll-mt-24 border-t border-[var(--border-subtle)]">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-6 py-16 lg:py-20">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--ink)]">
              <SplitWords text="From first enquiry to repeat order." visible={workflowVisible} />
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-[var(--ink-muted)]">
              One connected process with proof at every handoff.
            </p>

            <div className="relative mt-9">
              <div aria-hidden="true" className="hidden md:block absolute left-0 right-0 -top-4 h-px bg-[var(--border-subtle)]">
                <div
                  className={`landing-line-draw h-full bg-[var(--primary)]/60 ${workflowVisible ? 'is-visible' : ''}`}
                  style={{ transitionDuration: '760ms', transitionDelay: '100ms' }}
                />
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {WORKFLOW_CARDS.map((card, idx) => (
                  <article
                    key={card.num}
                    className={`landing-reveal landing-card-hover flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5 ${workflowVisible ? 'is-visible' : ''}`}
                    style={{ '--stagger': `${100 + idx * 110}ms` }}
                  >
                    <div className="space-y-2">
                      <div className="font-mono text-xs font-bold text-[var(--primary-ink,var(--primary))]">{card.num}</div>
                      <h3 className="font-display text-lg font-bold text-[var(--ink)]">{card.title}</h3>
                      <p className="text-[14px] leading-relaxed text-[var(--ink-muted)]">{card.desc}</p>
                    </div>

                    {card.kind === 'intake' && (
                      <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--ink-muted)]">
                        <div className="flex items-center gap-2 font-medium text-[var(--ink)]">
                          <FileSpreadsheet size={14} className="text-[var(--primary-ink,var(--primary))]" aria-hidden="true" />
                          <span>New Lead → Contacted</span>
                        </div>
                        <p className="text-[11px]">{card.foot}</p>
                      </div>
                    )}

                    {card.kind === 'gates' && (
                      <ul className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--ink-muted)]">
                        <li className="flex items-center gap-2"><CheckCircle2 size={13} className="text-[var(--success)]" aria-hidden="true" />Dispatch challan attached</li>
                        <li className="flex items-center gap-2"><CheckCircle2 size={13} className="text-[var(--success)]" aria-hidden="true" />Coordinator approval &amp; audit</li>
                      </ul>
                    )}

                    {card.kind === 'rebuys' && (
                      <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-3.5">
                        <div className="text-xs font-semibold text-[var(--ink)]">Weekly · Monthly · Yearly · Custom</div>
                        <p className="text-[11px] text-[var(--ink-muted)]">Pause or resume anytime with audit history.</p>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>

            <div ref={pipelineRef} className="mt-14 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                <span>01–02 · Lead stages</span>
                <span className="text-[var(--primary-ink,var(--primary))] font-semibold">→ Converts to Deal past Contacted</span>
              </div>
              <div
                className="relative"
                onMouseLeave={() => setHoveredStage(null)}
              >
                <div className="relative grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 lg:gap-x-6">
                  {PIPELINE_STAGES.map((st, idx) => {
                    const nodeDelay = idx * 340;
                    const connDelay = nodeDelay + 190;
                    const isConversionGate = idx === 1;
                    const isLostHovered = hoveredStage === 'lost';
                    const pathActive = typeof hoveredStage === 'number' && idx <= hoveredStage;
                    const pathDimmed = isLostHovered || (typeof hoveredStage === 'number' && idx > hoveredStage);
                    const isHovered = hoveredStage === idx;
                    const connDimmed = isLostHovered || (typeof hoveredStage === 'number' && idx >= hoveredStage);
                    return (
                      <div key={st.name} className="relative flex items-stretch">
                        <div
                          tabIndex={0}
                          onMouseEnter={() => setHoveredStage(idx)}
                          onFocus={() => setHoveredStage(idx)}
                          onBlur={() => setHoveredStage(null)}
                          style={{
                            '--stagger': `${nodeDelay}ms`,
                            ...(st.color
                              ? {
                                borderColor: isHovered ? st.color : `color-mix(in srgb, ${st.color} 55%, var(--border))`,
                                backgroundColor: `color-mix(in srgb, ${st.color} ${st.kind === 'won' ? '14%' : st.kind === 'renewal' ? '11%' : '9%'}, var(--surface))`,
                              }
                              : {}),
                          }}
                          className={`landing-stage-pop landing-stage-interactive w-full rounded-lg border px-2.5 py-2.5 cursor-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)] ${pipelineVisible ? 'is-visible' : ''} ${pathDimmed ? 'is-dimmed' : ''} ${pathActive ? 'is-in-path' : ''} ${isHovered ? 'is-hovered' : ''} ${st.kind === 'lead'
                            ? 'border-dashed border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]'
                            : 'text-[var(--ink)]'
                            }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[10px] font-semibold opacity-75">
                            <span className="inline-flex items-center gap-1.5">
                              <span
                                aria-hidden="true"
                                className="inline-block h-2 w-2 rounded-full border"
                                style={{
                                  backgroundColor: st.color || 'var(--surface)',
                                  borderColor: st.color || 'var(--ink-muted)',
                                }}
                              />
                              {st.num}
                            </span>
                            <span>{st.kind === 'lead' ? 'LEAD' : st.kind === 'won' ? 'WON' : st.kind === 'renewal' ? 'RENEWAL' : 'DEAL'}</span>
                          </div>
                          <div className="mt-1 text-xs font-semibold leading-snug">{st.name}</div>
                        </div>

                        {idx < PIPELINE_STAGES.length - 1 && (
                          <span
                            aria-hidden="true"
                            className={`hidden lg:flex pointer-events-none absolute -right-6 top-1/2 w-6 -translate-y-1/2 items-center px-[2px] transition-opacity duration-[180ms] ${connDimmed ? 'opacity-25' : 'opacity-100'}`}
                          >
                            <span
                              style={{ '--stagger': `${connDelay}ms` }}
                              className={`landing-stage-line block h-[1.5px] flex-1 origin-left ${pipelineVisible ? 'is-visible' : ''} ${isConversionGate ? 'bg-[var(--primary)] h-[2px]' : 'bg-[var(--primary)]/55'}`}
                            />
                            <span
                              style={{ '--stagger': `${connDelay + 140}ms` }}
                              className={`landing-stage-arrow -ml-[4px] block h-[6px] w-[6px] rotate-45 border-t-[1.5px] border-r-[1.5px] ${pipelineVisible ? 'is-visible' : ''} ${isConversionGate ? 'border-[var(--primary)] border-t-[2px] border-r-[2px]' : 'border-[var(--primary)]/70'}`}
                            />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Caption + quiet muted Closed Lost off-ramp */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
                  <p className="min-h-[18px] text-[12px] text-[var(--ink-muted)] transition-opacity duration-[180ms]">
                    {hoveredStage === 'lost'
                      ? `Closed Lost — ${CLOSED_LOST_NOTE}`
                      : typeof hoveredStage === 'number'
                        ? `${PIPELINE_STAGES[hoveredStage].num} ${PIPELINE_STAGES[hoveredStage].name} — ${PIPELINE_STAGES[hoveredStage].note}`
                        : 'Hover or focus any stage to highlight the path from capture to repeat order.'}
                  </p>

                  <div
                    tabIndex={0}
                    onMouseEnter={() => setHoveredStage('lost')}
                    onFocus={() => setHoveredStage('lost')}
                    onBlur={() => setHoveredStage(null)}
                    style={{
                      '--stagger': `${PIPELINE_STAGES.length * 340}ms`,
                      ...(hoveredStage === 'lost'
                        ? {
                          borderColor: `color-mix(in srgb, ${CLOSED_LOST_COLOR} 55%, var(--border))`,
                          backgroundColor: `color-mix(in srgb, ${CLOSED_LOST_COLOR} 10%, var(--surface))`,
                          color: CLOSED_LOST_COLOR,
                        }
                        : {}),
                    }}
                    className={`landing-stage-pop inline-flex shrink-0 items-center gap-2 rounded-md border border-dashed px-2.5 py-1 text-[11px] cursor-default transition-colors duration-[180ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)] ${pipelineVisible ? 'is-visible' : ''} ${hoveredStage === 'lost'
                      ? ''
                      : 'border-[var(--border)] bg-transparent text-[var(--ink-muted)] hover:border-[#DC2626]/50'
                      }`}
                  >
                    <span aria-hidden="true" className="font-mono text-[10px] opacity-70">↳</span>
                    <span
                      aria-hidden="true"
                      className="inline-block h-1.5 w-1.5 rounded-full opacity-70"
                      style={{ backgroundColor: CLOSED_LOST_COLOR }}
                    />
                    <span className="font-mono text-[10px] uppercase tracking-wider opacity-75">Exit if stalled:</span>
                    <span className="font-semibold">Closed Lost</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Roles */}
        <section id="why-clientdesk" ref={rolesRef} className="scroll-mt-24 border-t border-[var(--border-subtle)]">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-6 py-16 lg:py-20">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--ink)]">
              <SplitWords text="Three desks. One source of truth." visible={rolesVisible} />
            </h2>
            <p className="mt-2 max-w-xl text-[15px] text-[var(--ink-muted)]">
              Admins, Coordinators, and Sales Reps share the same record with scoped views.
            </p>

            <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
              {ROLE_CARDS.map((card, idx) => {
                const RoleIcon = card.Icon;
                return (
                  <article
                    key={card.role}
                    className={`landing-reveal landing-card-hover rounded-xl border p-6 space-y-4 ${rolesVisible ? 'is-visible' : ''} ${card.featured
                      ? 'border-[var(--primary-border)] bg-[var(--surface)] elevation-1'
                      : 'border-[var(--border)] bg-[var(--surface)]'
                      }`}
                    style={{ '--stagger': `${idx * 110}ms` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${card.featured
                          ? 'bg-[var(--primary)] text-white'
                          : 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]'
                          }`}>
                          <RoleIcon size={14} aria-hidden="true" />
                        </span>
                        <h3 className="font-display text-lg font-bold text-[var(--ink)]">{card.role}</h3>
                      </div>
                      <span className="rounded-md bg-[var(--primary-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--primary-ink,var(--primary))]">
                        {card.tag}
                      </span>
                    </div>
                    <p className="text-[13px] leading-relaxed text-[var(--ink-muted)]">{card.desc}</p>
                    <div className="space-y-2 pt-1">
                      {card.items.map(([title, status]) => (
                        <div key={title} className="group flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] px-3 py-2 text-xs transition-colors duration-[160ms] hover:border-[var(--primary-border)] hover:bg-[var(--surface-tint)]">
                          <span className="font-semibold text-[var(--ink)]">{title}</span>
                          <span className="text-[11px] text-[var(--ink-muted)] transition-transform duration-[160ms] group-hover:translate-x-0.5 motion-reduce:transform-none">{status}</span>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" ref={faqRef} className="scroll-mt-24 border-t border-[var(--border-subtle)]">
          <div className="mx-auto max-w-[820px] px-5 sm:px-6 py-16 lg:py-20">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-[var(--ink)]">
              <SplitWords text="Frequently asked questions" visible={faqVisible} />
            </h2>
            <div className="mt-7 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                const btnId = `faq-btn-${idx}`;
                const panelId = `faq-panel-${idx}`;
                return (
                  <div
                    key={item.q}
                    className={`landing-reveal transition-[border-color,background-color] duration-[180ms] ${isOpen ? 'border-l-2 border-l-[var(--primary)] pl-4 -ml-px' : 'pl-0'} ${faqVisible ? 'is-visible' : ''}`}
                    style={{ '--stagger': `${idx * 55}ms` }}
                  >
                    <button
                      type="button"
                      id={btnId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 px-2 -mx-2 text-left cursor-pointer active:transform-none rounded-md transition-colors duration-[140ms] hover:bg-[var(--surface-tint)]/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
                    >
                      <span className="font-display text-base font-semibold text-[var(--ink)]">{item.q}</span>
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`shrink-0 text-[var(--ink-muted)] transition-transform duration-[240ms] ease-[var(--ease-emph)] motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={btnId}
                      data-open={isOpen ? 'true' : 'false'}
                      aria-hidden={!isOpen}
                      inert={!isOpen ? true : undefined}
                      className="landing-faq-accordion"
                    >
                      <div>
                        <p className="pb-4 text-sm leading-relaxed text-[var(--ink-muted)]">{item.a}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Closing CTA & Footer — harmonized with the login room's deep slate-blue twilight & warm lamp undertone */}
        <section className="landing-cta-band relative overflow-hidden text-white">
          <div aria-hidden="true" className="landing-cta-ambient pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-[1200px] px-5 sm:px-6 pt-16 pb-10 text-center">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-white">
              Ready to run your pipeline on proof?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm sm:text-base text-white/70">
              Sign in with your work email to open your desk.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <MagneticButton
                type="button"
                onClick={onSignIn}
                onMouseEnter={preloadLoginExperience}
                onFocus={preloadLoginExperience}
                className="group inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#2D6F8A] hover:bg-[#3884A3] px-6 py-2 text-sm font-semibold text-white transition-[background-color,transform] duration-[140ms] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Sign in to workspace
                <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-[140ms] group-hover:translate-x-0.5 motion-reduce:transform-none" />
              </MagneticButton>
              <a
                href="#how-it-works"
                className="inline-flex min-h-[42px] items-center rounded-full border border-white/20 bg-white/5 hover:bg-white/10 px-5 py-2 text-sm font-semibold text-white transition-colors duration-[140ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Explore the workflow
              </a>
            </div>

            <footer className="mt-14 border-t border-white/10 pt-6 text-left">
              <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-white/65">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-white text-[#14171A]">
                    <BrandLogo size={13} />
                  </span>
                  <span className="font-display font-bold text-white">ClientDesk</span>
                </div>
                <div className="flex items-center gap-5">
                  <a href="#how-it-works" className="hover:text-white transition-colors">Workflow</a>
                  <a href="#why-clientdesk" className="hover:text-white transition-colors">Teams</a>
                  <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
                  <button type="button" onClick={onSignIn} className="hover:text-white transition-colors cursor-pointer">Sign in</button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/45">
                <span>Sample workspace data shown for preview.</span>
                <span className="font-mono">CLIENTDESK CRM · PROVISIONED BY YOUR ADMINISTRATOR</span>
              </div>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
}

export default LandingView;
