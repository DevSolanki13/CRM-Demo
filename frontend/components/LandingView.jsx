import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileSpreadsheet,
  LayoutDashboard,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo.jsx';
import { FloatingIslandNav } from './landing/FloatingIslandNav.jsx';
import { toggleThemeWithTransition } from '../utils/themeTransition.js';

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Pipeline with stage gates',
    outcome: 'No deal advances on guesswork.',
    detail: 'Qualification checklists, Coordinator/Admin approval, and locked audit history before a stage moves forward.',
  },
  {
    icon: RefreshCw,
    title: 'Recurring rebuy engine',
    outcome: 'Turn won buyers into scheduled repeat orders.',
    detail: 'Weekly, monthly, yearly, or custom cycles with pause/resume controls and automatic renewal tasks.',
  },
  {
    icon: Clock,
    title: '2-day SLA & silent-deal alerts',
    outcome: 'Nothing slips between follow-ups.',
    detail: 'Automatic 2-day follow-up deadlines, no-movement alerts, and overdue escalations surfaced daily.',
  },
  {
    icon: LayoutDashboard,
    title: 'My Desk & Team Pulse',
    outcome: 'One queue for reps, live pacing for managers.',
    detail: 'Sales reps see today’s calls and renewals; managers track funnel conversion, targets, and approvals.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Leads, Excel import & custom fields',
    outcome: 'Leads stay Leads until Contacted.',
    detail: 'Capture inquiries or bulk-import recurring and non-recurring Excel sheets with custom fields and files.',
  },
  {
    icon: Users,
    title: 'Reports, 3-role RBAC & branding',
    outcome: 'Built for structured Indian B2B teams.',
    detail: '₹ revenue reporting, Sales Rep / Coordinator / Admin permissions, and white-label workspace branding.',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Capture & contact',
    detail: 'Log incoming inquiries or import Excel sheets. Leads stay in New Lead and Contacted until qualified.',
  },
  {
    step: '02',
    title: 'Verify & advance',
    detail: 'Moving past Contacted converts the lead into a Deal. Every stage move passes checklists and coordinator approval.',
  },
  {
    step: '03',
    title: 'Schedule & repeat',
    detail: 'Attach a recurring rebuy cycle to won accounts so renewal and follow-up tasks trigger automatically.',
  },
];

const ROLE_ROWS = [
  {
    role: 'Sales Rep',
    summary: 'Works from My Desk: today’s follow-ups, silent-deal alerts, sample dispatch proof, and recurring buyer renewals.',
  },
  {
    role: 'Coordinator',
    summary: 'Monitors Team Pulse: inbound vs. outbound funnel conversion, rep pacing against monthly targets, and pending stage approvals.',
  },
  {
    role: 'Admin',
    summary: 'Governs the workspace: 3-role RBAC provisioning, custom pipeline stages, admin overrides, Excel imports, and branding.',
  },
];

const WHY_SWITCH = [
  {
    title: 'vs. Excel and WhatsApp',
    detail: 'Replaces scattered spreadsheets, chat screenshots, and rep diaries with one verified system of record.',
  },
  {
    title: 'vs. generic CRMs',
    detail: 'Built for Indian B2B teams with ₹ pricing, physical Sample Sent tracking, and native repeat-order cycles.',
  },
  {
    title: 'vs. heavy enterprise suites',
    detail: 'No bloated modules or months of setup—reps open one clear desk and managers see real pipeline truth.',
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
    a: 'Set weekly, monthly, yearly, or custom rebuy cycles on any customer. ClientDesk schedules renewal tasks automatically and lets you pause or resume cycles anytime.',
  },
  {
    q: 'Can we import our existing Excel sheets?',
    a: 'Yes. You can import both recurring and non-recurring leads from Excel spreadsheets, including per-row recurrence schedules and custom fields.',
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

function WorkspacePreview() {
  const navItems = [
    { label: 'Dashboard', active: true },
    { label: 'Leads', active: false },
    { label: 'Pipeline', active: false },
    { label: 'Tasks', active: false, badge: '2' },
    { label: 'Reports', active: false },
  ];

  const kpis = [
    { label: 'Team pipeline', value: '₹18.4L', note: '4 active deals' },
    { label: 'Won (month)', value: '₹7.2L', note: '68% verified win' },
    { label: 'Approvals', value: '1', note: 'Awaiting review' },
  ];

  const queue = [
    {
      name: 'Zenith Pharma — Sealant Supply',
      meta: 'Sample Sent · ₹4.8L · Elena Rostova',
      badge: '2-day SLA',
      tone: 'info',
    },
    {
      name: 'Apex Packaging — Carton Run',
      meta: 'Closed Won · ₹6.2L · 60-day cycle',
      badge: 'Rebuy due',
      tone: 'warning',
    },
  ];

  const checks = [
    'Dispatch challan & sample specs logged',
    'Decision-maker sign-off verified',
    'Next follow-up scheduled within 2 days',
  ];

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] elevation-1 select-none"
    >
      {/* Minimal Workspace Header Bar */}
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--chrome)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#111111] text-white">
            <BrandLogo size={13} />
          </span>
          <span className="font-display text-xs font-semibold text-[var(--chrome-ink)]">ClientDesk</span>
          <span className="text-xs text-[var(--chrome-muted)]">/</span>
          <span className="text-xs font-medium text-[var(--chrome-muted)]">Team Pulse</span>
        </div>
        <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
          Sample workspace data
        </span>
      </div>

      {/* App Shell Body */}
      <div className="grid grid-cols-12 bg-[var(--canvas)]">
        {/* Compact Sidebar */}
        <div className="hidden sm:flex sm:col-span-3 flex-col justify-between border-r border-[var(--border)] bg-[var(--chrome)] p-3">
          <div className="space-y-1">
            {navItems.map((item) => (
              <div
                key={item.label}
                className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium ${
                  item.active
                    ? 'bg-[var(--chrome-active)] text-[var(--chrome-active-ink)] font-semibold'
                    : 'text-[var(--chrome-muted)]'
                }`}
              >
                <span>{item.label}</span>
                {item.badge && (
                  <span className="rounded-full bg-[var(--surface-muted)] px-1.5 py-0.2 font-mono text-[10px] text-[var(--ink-muted)] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-md border border-[var(--border-subtle)] bg-[var(--surface)] p-2">
            <div className="text-[11px] font-semibold text-[var(--ink)] truncate">Alex Vance</div>
            <div className="text-[10px] text-[var(--ink-muted)]">Coordinator</div>
          </div>
        </div>

        {/* Main Workspace Canvas */}
        <div className="col-span-12 sm:col-span-9 p-4 space-y-3.5">
          {/* KPI Row */}
          <div className="grid grid-cols-3 gap-2.5">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3"
              >
                <div className="text-[11px] font-medium text-[var(--ink-muted)] truncate">{kpi.label}</div>
                <div className="mt-1 font-display text-lg font-bold text-[var(--ink)] tabular-nums">
                  {kpi.value}
                </div>
                <div className="mt-0.5 text-[10px] text-[var(--ink-muted)] truncate">{kpi.note}</div>
              </div>
            ))}
          </div>

          {/* My Desk Queue */}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--ink)]">My Desk & Escalations</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">2-day SLA</span>
            </div>
            <div className="space-y-2">
              {queue.map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--canvas)] px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--ink)] truncate">{row.name}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">{row.meta}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      row.tone === 'warning'
                        ? 'border border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-text)]'
                        : 'border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]'
                    }`}
                  >
                    {row.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Stage Gate Verification Card */}
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[var(--ink)]">
                Stage Gate · Sample Sent → Proposal Sent
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[var(--success-border)] bg-[var(--success-bg)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--success-text)]">
                <CheckCircle2 size={11} aria-hidden="true" />
                Coordinator approved
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1 pt-0.5">
              {checks.map((item) => (
                <div key={item} className="flex items-center gap-2 text-[11px] text-[var(--ink-muted)]">
                  <CheckCircle2 size={12} className="shrink-0 text-[var(--success)]" aria-hidden="true" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingView({ onSignIn }) {
  const scrollerRef = useRef(null);
  const [theme, setTheme] = useState(getInitialTheme);
  const [activeSection, setActiveSection] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.dataset.theme = 'dark';
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [theme]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || typeof IntersectionObserver === 'undefined') return undefined;
    const ids = ['features', 'how-it-works', 'why-clientdesk', 'faq'];
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible?.target?.id) setActiveSection(visible.target.id);
      },
      { root: scroller, threshold: 0.35 }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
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
      className="h-full w-full overflow-y-auto overflow-x-hidden scroll-smooth bg-[var(--canvas)] text-[var(--ink)] font-sans transition-colors duration-200"
    >
      <FloatingIslandNav
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignIn={onSignIn}
        inStory={false}
        activeSection={activeSection}
      />

      <main id="top">
        {/* First Screen: Clean Split Hero with Live-Themed Workspace Preview */}
        <section className="mx-auto max-w-[1200px] px-6 pt-28 pb-16 lg:pt-32 lg:pb-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left: Editorial Copy & Single Primary CTA */}
            <div className="lg:col-span-5">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
                B2B Sales &amp; Rebuy CRM
              </p>
              <h1
                className="mt-4 font-display font-semibold tracking-[-0.03em] leading-[1.06] text-[var(--ink)]"
                style={{ fontSize: 'clamp(38px, 4.2vw, 56px)' }}
              >
                Run B2B sales on proof, not promises.
              </h1>
              <p className="mt-5 text-[17px] sm:text-[18px] leading-relaxed text-[var(--ink-muted)]">
                ClientDesk is the CRM for teams that sell samples and repeat orders. Track every lead, verify every stage, and never miss a rebuy.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm sm:text-base font-semibold text-white hover:bg-[var(--primary-hover)] transition-colors duration-150 cursor-pointer"
                >
                  Sign in to workspace
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[46px] items-center px-2 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors duration-150"
                >
                  See how it works
                </a>
              </div>

              {/* Three Concise Operational Guarantees */}
              <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-[var(--border)] pt-6">
                <div>
                  <dt className="font-mono text-xs font-semibold text-[var(--ink)]">2-day SLA</dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">Silent-lead alerts</dd>
                </div>
                <div>
                  <dt className="font-mono text-xs font-semibold text-[var(--ink)]">Stage gates</dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">Coordinator-verified</dd>
                </div>
                <div>
                  <dt className="font-mono text-xs font-semibold text-[var(--ink)]">60-day rebuy</dt>
                  <dd className="mt-1 text-xs text-[var(--ink-muted)]">Repeat order cycles</dd>
                </div>
              </dl>
            </div>

            {/* Right: Live-Themed Workspace Preview */}
            <div className="lg:col-span-7">
              <WorkspacePreview />
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-24">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:py-24 border-t border-[var(--border-subtle)]">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--primary-ink,var(--primary))]">
                Capabilities
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
                Built around proof, follow-up discipline, and repeat revenue.
              </h2>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]">
                      <Icon size={18} aria-hidden="true" />
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="text-sm font-medium text-[var(--ink)]">{item.outcome}</p>
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{item.detail}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-24">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:py-24 border-t border-[var(--border-subtle)]">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[var(--primary-ink,var(--primary))]">
                How it works
              </p>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
                Capture. Verify. Repeat.
              </h2>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
              {HOW_IT_WORKS.map((step) => (
                <div
                  key={step.step}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-3"
                >
                  <span className="font-mono text-sm font-semibold text-[var(--primary-ink,var(--primary))]">
                    {step.step}
                  </span>
                  <h3 className="font-display text-xl font-semibold text-[var(--ink)]">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{step.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Roles + Why ClientDesk */}
        <section id="why-clientdesk" className="scroll-mt-24">
          <div className="mx-auto max-w-[1200px] px-6 py-20 lg:py-24 border-t border-[var(--border-subtle)] space-y-16">
            <div>
              <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
                Built for your team
              </h2>
              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                {ROLE_ROWS.map((row) => (
                  <div
                    key={row.role}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-2"
                  >
                    <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{row.role}</h3>
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{row.summary}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-14">
              <h2 className="font-display text-3xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
                Why teams switch
              </h2>
              <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
                {WHY_SWITCH.map((col) => (
                  <div
                    key={col.title}
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-2"
                  >
                    <h3 className="font-display text-lg font-semibold text-[var(--ink)]">{col.title}</h3>
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">{col.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Accordion */}
        <section id="faq" className="scroll-mt-24">
          <div className="mx-auto max-w-[820px] px-6 py-20 lg:py-24 border-t border-[var(--border-subtle)]">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              Frequently asked questions
            </h2>
            <div className="mt-8 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left cursor-pointer"
                    >
                      <span className="font-display text-base sm:text-lg font-semibold text-[var(--ink)]">
                        {item.q}
                      </span>
                      <ChevronDown
                        size={18}
                        aria-hidden="true"
                        className={`shrink-0 text-[var(--ink-muted)] transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 text-sm sm:text-base leading-relaxed text-[var(--ink-muted)]">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section>
          <div className="mx-auto max-w-[900px] px-6 py-20 text-center border-t border-[var(--border-subtle)]">
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-[-0.02em] text-[var(--ink)]">
              Run B2B sales on proof, not promises.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base sm:text-lg text-[var(--ink-muted)]">
              Track every sample, verify every stage, and keep repeat orders on schedule.
            </p>
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[var(--primary)] px-6 py-3 text-base font-semibold text-white hover:bg-[var(--primary-hover)] transition-colors duration-150 cursor-pointer"
              >
                Sign in to workspace
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border-subtle)]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-8 text-sm text-[var(--ink-muted)]">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#111111] text-white">
              <BrandLogo size={14} />
            </span>
            <span className="font-display font-semibold text-[var(--ink)]">ClientDesk CRM</span>
          </div>
          <p>Provisioned by your administrator · Sample workspace data</p>
        </div>
      </footer>
    </div>
  );
}

export default LandingView;
