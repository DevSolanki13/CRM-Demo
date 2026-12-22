import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  Contact,
  FileSpreadsheet,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Upload,
  User,
  Users,
  Users2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo.jsx';
import { FloatingIslandNav } from './landing/FloatingIslandNav.jsx';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import { toggleThemeWithTransition } from '../utils/themeTransition.js';

const FEATURE_TABS = [
  { id: 'dashboard', num: '01', label: 'Dashboard' },
  { id: 'leads', num: '02', label: 'Leads & Excel' },
  { id: 'gates', num: '03', label: 'Stage Gates' },
  { id: 'rebuys', num: '04', label: 'Rebuy Cycles' },
];

const TAB_CRUMB = {
  dashboard: 'Dashboard',
  leads: 'Leads',
  gates: 'Tasks & Approvals',
  rebuys: 'Recurring Orders',
};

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
  { num: '01', name: 'New Lead', kind: 'lead' },
  { num: '02', name: 'Contacted', kind: 'lead' },
  { num: '03', name: 'Sample Sent', kind: 'deal' },
  { num: '04', name: 'Proposal Sent', kind: 'deal' },
  { num: '05', name: 'Negotiation', kind: 'deal' },
  { num: '06', name: 'Closed Won', kind: 'won' },
  { num: '07', name: 'Buy Again (Renewal)', kind: 'deal' },
  { num: '08', name: 'Closed Lost', kind: 'lost' },
];

const ROLE_CARDS = [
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
    role: 'Admin',
    Icon: Settings2,
    tag: 'WORKSPACE',
    desc: '3-role RBAC, Excel imports, custom fields, pipeline stages, and workspace branding.',
    items: [
      ['Dev Solanki', 'Admin'],
      ['Mahima Jha', 'Coordinator'],
      ['Vishal Sharma', 'Sales Rep'],
    ],
  },
];

const FUNNEL_ROWS = [
  { name: 'New Lead', count: 18, pct: 100, color: 'var(--ink-muted)' },
  { name: 'Contacted', count: 12, pct: 67, color: 'var(--primary)' },
  { name: 'Sample Sent', count: 7, pct: 39, color: 'var(--primary)' },
  { name: 'Proposal Sent', count: 5, pct: 28, color: 'var(--primary)' },
  { name: 'Negotiation', count: 3, pct: 17, color: 'var(--warning)' },
  { name: 'Closed Won', count: 4, pct: 22, color: 'var(--success)' },
  { name: 'Buy Again (Renewal)', count: 6, pct: 33, color: 'var(--primary)' },
  { name: 'Closed Lost', count: 2, pct: 11, color: 'var(--danger)' },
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

function useInViewOnce(scrollerRef, targetRef) {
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
      { root: scroller, threshold: 0.1 }
    );
    obs.observe(target);
    return () => obs.disconnect();
  }, [scrollerRef, targetRef, visible]);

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

function DashboardPanelBody() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[var(--ink)]">Good afternoon, Dev</div>
          <div className="text-[11px] text-[var(--ink-muted)]">Team pipeline conversion, rep pacing, and escalations.</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[11px]">
            <span className="rounded-md bg-[var(--surface-muted)] px-2.5 py-1 font-semibold text-[var(--ink)]">All Sources</span>
            <span className="px-2.5 py-1 text-[var(--ink-muted)]">Inbound</span>
            <span className="px-2.5 py-1 text-[var(--ink-muted)]">Outbound</span>
          </div>
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink)]">
            <RefreshCw size={11} /> Renewal cycle
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-[11px] font-semibold text-white">
            <Plus size={12} /> Add lead
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ['Active pipeline', '₹18.4L', '9 active deals · All Sources', 'text-[var(--ink)]'],
          ['Won vs. monthly target', '₹7.2L', '4 won · 64% of target (48% win rate)', 'text-[var(--ink)]'],
          ['Deals at risk', '₹4.8L', '2 stalled (≥10d idle or past close)', 'text-[var(--warning-text)]'],
          ['Renewals due', '3', '₹7.4L recurring pipeline', 'text-[var(--ink)]'],
        ].map(([label, val, sub, cls]) => (
          <div key={label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">{label}</div>
            <div className={`mt-1 text-xl font-bold tabular-nums ${cls}`}>{val}</div>
            <div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">{sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <div className="lg:col-span-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[var(--ink)]">Governance &amp; Escalations</div>
              <div className="text-[11px] text-[var(--ink-muted)]">Pending stage approvals and silent-deal alerts</div>
            </div>
            <span className="shrink-0 text-[11px] font-semibold text-[var(--primary-ink,var(--primary))]">View all →</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--canvas)] p-0.5">
              <span className="rounded bg-[var(--surface)] px-2 py-0.5 font-semibold text-[var(--ink)]">Queue</span>
              <span className="px-2 py-0.5 text-[var(--ink-muted)]">Live Feed</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[var(--ink-muted)]">
              <span className="rounded-md bg-[var(--primary-subtle)] px-2 py-0.5 font-semibold text-[var(--primary-ink,var(--primary))]">All 5</span>
              <span>Approvals 2</span>
              <span>Overdue 1</span>
              <span>Renewals 2</span>
              <span className="hidden sm:inline">Stale 0</span>
            </div>
          </div>
          <div className="space-y-2">
            {[
              { title: 'Apex Packaging — Proposal Sent', sub: 'Stage check · ₹6.2L · Waiting review', tag: 'Approval', tone: 'warning', action: 'Approve' },
              { title: 'Zenith Pharma — Sample follow-up', sub: '2-day SLA overdue · ₹4.8L', tag: 'Overdue', tone: 'danger', action: 'Done' },
              { title: 'Verma Polymers — 60d Rebuy', sub: 'Closed Won · ₹7.4L repeat cycle', tag: 'Renewal', tone: 'info', action: 'Inspect →' },
            ].map((item) => (
              <div key={item.title} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[var(--ink)]">{item.title}</div>
                  <div className="truncate text-[10px] text-[var(--ink-muted)]">{item.sub}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    item.tone === 'warning'
                      ? 'bg-[var(--warning-bg)] text-[var(--warning-text)]'
                      : item.tone === 'danger'
                        ? 'bg-[var(--danger-bg)] text-[var(--danger-text)]'
                        : 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]'
                  }`}>
                    {item.tag}
                  </span>
                  <span className={`text-[11px] font-semibold ${item.action === 'Approve' ? 'text-[var(--success)]' : 'text-[var(--primary-ink,var(--primary))]'}`}>
                    {item.action}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-2.5">
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[var(--ink)]">Stage Conversion &amp; Aging Funnel</div>
                <div className="text-[11px] text-[var(--ink-muted)]">Conversion &amp; days stuck · All Sources</div>
              </div>
              <span className="shrink-0 rounded-full bg-[var(--primary-subtle)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--primary-ink,var(--primary))]">
                48% win rate
              </span>
            </div>
            <div className="space-y-1.5">
              {FUNNEL_ROWS.map((row, idx) => (
                <div key={row.name} className="flex items-center gap-2.5 text-[11px]">
                  <span className="w-[116px] shrink-0 truncate font-medium text-[var(--ink)]">{row.name}</span>
                  <span className="h-[6px] flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                    <span
                      className="landing-bar-grow block h-full rounded-full"
                      style={{ width: `${row.pct}%`, backgroundColor: row.color, '--stagger': `${idx * 30}ms` }}
                    />
                  </span>
                  <span className="w-14 shrink-0 text-right font-mono text-[10px] tabular-nums text-[var(--ink-muted)]">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--ink-muted)]">
            <span>Sales pipeline · % of deals</span>
            <span className="font-semibold text-[var(--primary-ink,var(--primary))]">Deep analytics →</span>
          </div>
        </div>
      </div>
    </>
  );
}

function LeadsPanelBody() {
  const rows = [
    ['Zenith Pharma — Sealant', 'New Lead', 'Inbound', 'Vishal Sharma', '2d SLA'],
    ['Metro Coatings — Primer', 'Contacted', 'Outbound', 'Vishal Sharma', 'Due today'],
    ['Apex Packaging — Cartons', 'Sample Sent → Deal', 'Website', 'Mahima Jha', 'Verified'],
    ['Verma Polymers — Resin', 'Contacted', 'Trade Show', 'Vishal Sharma', 'Tomorrow'],
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="border-b-2 border-[var(--primary)] pb-1 text-[var(--primary-ink,var(--primary))]">New leads 14</span>
          <span className="pb-1 text-[var(--ink-muted)]">Recurring 28</span>
          <span className="pb-1 text-[var(--ink-muted)]">Archived 3</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="hidden sm:inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[10px] font-semibold">
            <span className="rounded bg-[var(--primary-subtle)] px-2 py-1 text-[var(--primary-ink,var(--primary))]">List</span>
            <span className="px-2 py-1 text-[var(--ink-muted)]">Board</span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink)]">
            <Upload size={11} /> Import Excel
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--primary)] px-3 py-1.5 text-[11px] font-semibold text-white">
            <Plus size={12} /> Add Lead
          </span>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="hidden sm:grid grid-cols-12 border-b border-[var(--border)] bg-[var(--chrome)] px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          <span className="col-span-4">Lead</span>
          <span className="col-span-3">Stage</span>
          <span className="col-span-2">Source</span>
          <span className="col-span-2">Owner</span>
          <span className="col-span-1 text-right">SLA</span>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {rows.map(([name, stage, src, owner, sla]) => (
            <div key={name} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-1 px-4 py-3 text-xs">
              <span className="sm:col-span-4 font-semibold text-[var(--ink)]">{name}</span>
              <span className="sm:col-span-3">
                <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  stage.includes('Deal') ? 'bg-[var(--success-bg)] text-[var(--success-text)]' : 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]'
                }`}>{stage}</span>
              </span>
              <span className="sm:col-span-2 text-[var(--ink-muted)]">{src}</span>
              <span className="sm:col-span-2 text-[var(--ink-muted)]">{owner}</span>
              <span className="sm:col-span-1 sm:text-right font-mono text-[10px] text-[var(--ink-muted)]">{sla}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-[var(--ink-muted)]">
        Leads stay Leads in New Lead and Contacted — moving past Contacted converts the record into a tracked Deal automatically.
      </p>
    </div>
  );
}

function StageGatesPanelBody() {
  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="text-[var(--ink-muted)]">Follow-ups 5</span>
          <span className="border-b-2 border-[var(--primary)] pb-1 text-[var(--primary-ink,var(--primary))]">Stage Approvals 2</span>
        </div>
        <span className="font-mono text-[10px] text-[var(--ink-muted)]">Coordinator &amp; Admin review queue</span>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4 crm-verified-sweep">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-bold text-[var(--ink)]">Proposal Sent → Negotiation</div>
              <div className="text-xs text-[var(--ink-muted)]">Apex Packaging · ₹6.2L · Submitted by Vishal Sharma</div>
            </div>
            <span className="rounded-full bg-[var(--warning-bg)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--warning-text)]">
              PENDING REVIEW
            </span>
          </div>
          <ul className="space-y-2 text-xs text-[var(--ink)]">
            {[
              'Dispatch challan attached to sample activity',
              'Customer sample feedback logged',
              'Decision-maker pricing sign-off confirmed',
            ].map((label, idx) => (
              <li
                key={label}
                className="landing-step-reveal is-visible flex items-center gap-2"
                style={{ '--stagger': `${idx * 45}ms` }}
              >
                <CheckCircle2 size={14} className="text-[var(--success)]" /> {label}
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="rounded-lg bg-[var(--primary)] px-3.5 py-1.5 text-xs font-semibold text-white">Approve</span>
            <span className="rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3.5 py-1.5 text-xs font-medium text-[var(--ink-muted)]">Reject</span>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider font-mono text-[var(--ink-muted)]">Audit Trail</div>
          {[
            ['Dispatch proof attached', 'Mahima Jha · Coordinator', 'Dec 18 · 10:05 AM'],
            ['Sample feedback logged', 'Vishal Sharma · Sales Rep', 'Yesterday · 3:18 PM'],
            ['Proposal sent', 'Dev Solanki · Admin', 'Today · 11:42 AM'],
          ].map(([t, o, time]) => (
            <div key={t} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] px-3 py-2.5">
              <div className="text-xs font-semibold text-[var(--ink)]">{t}</div>
              <div className="mt-0.5 font-mono text-[10px] text-[var(--ink-muted)]">{o} · {time}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function RebuyPanelBody() {
  const rows = [
    ['Verma Polymers', 'Resin', 'Every 60 days', 'Due in 2 days', 'Vishal Sharma', 'warning', 'Update cycle'],
    ['Metro Coatings', 'Primer', 'Monthly', 'On track', 'Mahima Jha', 'success', 'Update cycle'],
    ['Zenith Pharma', 'Sealant', 'Weekly', 'Overdue follow-up', 'Vishal Sharma', 'danger', 'Complete follow-up'],
    ['Kiran Adhesives', 'Bulk order', 'Yearly', 'Paused', 'Unassigned', 'neutral', 'View cycle'],
  ];
  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-xs font-semibold">
          <span className="pb-1 text-[var(--ink-muted)]">New leads 14</span>
          <span className="border-b-2 border-[var(--primary)] pb-1 text-[var(--primary-ink,var(--primary))]">Recurring 28</span>
          <span className="pb-1 text-[var(--ink-muted)]">Archived 3</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ink-muted)]">
          <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-medium text-[var(--ink)]">All recurring</span>
          <span className="hidden sm:inline rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1">Overdue</span>
          <span className="hidden sm:inline rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1">Due today</span>
          <span className="hidden md:inline rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1">Paused</span>
        </div>
      </div>
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="hidden sm:grid grid-cols-12 border-b border-[var(--border)] bg-[var(--chrome)] px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
          <span className="col-span-3">Lead name</span>
          <span className="col-span-2">Schedule</span>
          <span className="col-span-3">Status</span>
          <span className="col-span-2">Assigned</span>
          <span className="col-span-2 text-right">Action</span>
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {rows.map(([company, prod, freq, status, owner, tone, action]) => (
            <div key={company} className="grid grid-cols-1 sm:grid-cols-12 items-center gap-1.5 px-4 py-3 text-xs">
              <div className="sm:col-span-3 min-w-0">
                <div className="truncate font-semibold text-[var(--ink)]">{company}</div>
                <div className="truncate text-[10px] text-[var(--ink-muted)]">{prod}</div>
              </div>
              <span className="sm:col-span-2 text-[var(--ink-muted)]">{freq}</span>
              <span className="sm:col-span-3">
                <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  tone === 'warning'
                    ? 'bg-[var(--warning-bg)] text-[var(--warning-text)]'
                    : tone === 'danger'
                      ? 'bg-[var(--danger-bg)] text-[var(--danger-text)]'
                      : tone === 'success'
                        ? 'bg-[var(--success-bg)] text-[var(--success-text)]'
                        : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'
                }`}>{status}</span>
              </span>
              <span className="sm:col-span-2 text-[var(--ink-muted)]">{owner}</span>
              <span className="sm:col-span-2 sm:text-right text-[11px] font-semibold text-[var(--primary-ink,var(--primary))]">{action}</span>
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-[var(--ink-muted)]">
        Monthly reviews, pause/resume controls, and automatic follow-up tasks keep every repeat cycle accountable.
      </p>
    </div>
  );
}

function ActualDashboardPreview({ activeTab = 'dashboard', tabDir = 1 }) {
  const sidebarIcons = [
    { Icon: LayoutDashboard, active: activeTab === 'dashboard' },
    { Icon: Users, active: activeTab === 'leads' },
    { Icon: Contact, active: false },
    { Icon: Building2, active: false },
    { Icon: CheckSquare, active: activeTab === 'gates' },
    { Icon: Users2, active: activeTab === 'rebuys' },
    { Icon: BarChart3, active: false },
  ];

  return (
    <div
      aria-hidden="true"
      className="flex overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--canvas)] elevation-1 select-none"
    >
      {/* Compact Icon Sidebar */}
      <div className="hidden sm:flex w-[58px] shrink-0 flex-col items-center justify-between border-r border-[var(--border)] bg-[var(--chrome)] py-3.5 px-2">
        <div className="flex flex-col items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#111111] border border-white/15 text-white">
            <BrandLogo size={16} />
          </span>
          {sidebarIcons.map(({ Icon, active }, i) => (
            <span
              key={i}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-[200ms] ${
                active
                  ? 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))] border border-[var(--primary-border)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              <Icon size={15} strokeWidth={1.8} />
            </span>
          ))}
        </div>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary-subtle)] text-[10px] font-bold text-[var(--primary-ink,var(--primary))]">
          DS
        </span>
      </div>

      {/* Main Workspace Area */}
      <div className="min-w-0 flex-1 bg-[var(--canvas)]">
        <div className="flex h-12 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--chrome)] px-4 sm:px-5">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[var(--ink-muted)]">Workspace</span>
            <span className="text-[var(--ink-muted)]">/</span>
            <span className="font-semibold text-[var(--ink)]">{TAB_CRUMB[activeTab] || 'Dashboard'}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden md:flex items-center gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5"><Search size={12} /> Search leads or deals…</span>
              <span className="font-mono text-[9px] opacity-75">⌘K</span>
            </span>
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)]">
              <Plus size={14} />
            </span>
          </div>
        </div>

        <div
          key={activeTab}
          style={{ '--dir': tabDir }}
          className="crm-tab-panel p-4 sm:p-5 space-y-4 min-h-[340px] lg:min-h-[502px] flex flex-col justify-between"
        >
          {activeTab === 'dashboard' && <DashboardPanelBody />}
          {activeTab === 'leads' && <LeadsPanelBody />}
          {activeTab === 'gates' && <StageGatesPanelBody />}
          {activeTab === 'rebuys' && <RebuyPanelBody />}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-2 font-mono text-[9px] text-[var(--ink-muted)]">
          <span>Sample workspace data · Mirrors actual ClientDesk app</span>
          <span>{FEATURE_TABS.find((t) => t.id === activeTab)?.num} / 04</span>
        </div>
      </div>
    </div>
  );
}

export function LandingView({ onSignIn }) {
  const scrollerRef = useRef(null);
  const storyTrackRef = useRef(null);
  const windowFrameRef = useRef(null);
  const dotFillRefs = useRef([]);
  const programmaticScrollTimer = useRef(null);
  const workflowRef = useRef(null);
  const rolesRef = useRef(null);
  const faqRef = useRef(null);
  const featureTabsRef = useRef(null);

  const [theme, setTheme] = useState(getInitialTheme);
  const [activeSection, setActiveSection] = useState('');
  const [activeFeature, setActiveFeature] = useState('dashboard');
  const [tabDir, setTabDir] = useState(1);
  const [openFaq, setOpenFaq] = useState(0);
  const [heroReady, setHeroReady] = useState(prefersReducedMotion);

  const workflowVisible = useInViewOnce(scrollerRef, workflowRef);
  const rolesVisible = useInViewOnce(scrollerRef, rolesRef);
  const faqVisible = useInViewOnce(scrollerRef, faqRef);
  const featureTabBox = useSlidingIndicator(featureTabsRef, activeFeature);

  useEffect(() => {
    if (heroReady) return undefined;
    const raf = window.requestAnimationFrame(() => setHeroReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, [heroReady]);

  // Zero-jank scroll-driven enlarge + strict 01 -> 02 -> 03 -> 04 progression via direct DOM refs
  useEffect(() => {
    const scroller = scrollerRef.current;
    const track = storyTrackRef.current;
    if (!scroller || !track) return undefined;

    const starts = [0, 0.25, 0.50, 0.75];
    const ends = [0.25, 0.50, 0.75, 1];
    const reduced = prefersReducedMotion();

    let rafId = 0;
    const getTrackTop = () =>
      track.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;

    const applyTransforms = (progress) => {
      const frame = windowFrameRef.current;
      if (frame) {
        if (reduced || window.innerWidth < 1024) {
          frame.style.transform = 'none';
        } else {
          const enlargeT = Math.max(0, Math.min(1, progress / 0.12));
          const eased = 1 - Math.pow(1 - enlargeT, 3);
          const scale = 0.95 + 0.05 * eased;
          const lift = (1 - eased) * 10;
          frame.style.transform = `translate3d(0, ${lift.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        }
      }
      for (let i = 0; i < FEATURE_TABS.length; i += 1) {
        const el = dotFillRefs.current[i];
        if (!el) continue;
        const seg = Math.max(0.12, Math.min(1, (progress - starts[i]) / (ends[i] - starts[i])));
        el.style.transform = `scaleX(${seg.toFixed(3)})`;
      }
    };

    const update = () => {
      rafId = 0;
      if (window.innerWidth < 1024 || reduced) {
        applyTransforms(1);
        return;
      }
      const trackTop = getTrackTop();
      const trackRange = Math.max(1, track.offsetHeight - window.innerHeight);
      // Start ONLY once the sticky dashboard frame has pinned and taken full space
      const progress = Math.max(0, Math.min(1, (scroller.scrollTop - trackTop) / trackRange));
      applyTransforms(progress);

      if (programmaticScrollTimer.current) return;

      const nextIdx = progress < 0.25 ? 0 : progress < 0.50 ? 1 : progress < 0.75 ? 2 : 3;
      const nextId = FEATURE_TABS[nextIdx].id;
      setActiveFeature((prev) => {
        if (prev === nextId) return prev;
        const prevIdx = FEATURE_TABS.findIndex((t) => t.id === prev);
        setTabDir(nextIdx > prevIdx ? 1 : -1);
        return nextId;
      });
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update);
    };

    update();
    scroller.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (programmaticScrollTimer.current) {
        window.clearTimeout(programmaticScrollTimer.current);
        programmaticScrollTimer.current = null;
      }
      scroller.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const selectFeature = (nextId) => {
    const prevIdx = FEATURE_TABS.findIndex((t) => t.id === activeFeature);
    const nextIdx = FEATURE_TABS.findIndex((t) => t.id === nextId);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      setTabDir(nextIdx > prevIdx ? 1 : -1);
    }
    setActiveFeature(nextId);

    const scroller = scrollerRef.current;
    const track = storyTrackRef.current;
    if (scroller && track && window.innerWidth >= 1024 && !prefersReducedMotion()) {
      const stops = [0.12, 0.37, 0.62, 0.87];
      const trackTop = track.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      const trackRange = Math.max(1, track.offsetHeight - window.innerHeight);
      const target = trackTop + stops[nextIdx] * trackRange;
      // Lock scroll-driven tab flipping during smooth jump so intermediate tabs don't flash
      if (programmaticScrollTimer.current) window.clearTimeout(programmaticScrollTimer.current);
      programmaticScrollTimer.current = window.setTimeout(() => {
        programmaticScrollTimer.current = null;
      }, 650);
      scroller.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    }
  };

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
      />

      <main id="top">
        {/* Hero — spotless zero-glow dot-matrix canvas; headline is the main character */}
        <section id="features" className="relative overflow-x-clip">
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[100vh] overflow-hidden">
            <div className="landing-dot-grid absolute inset-0" />
            <div className="landing-dot-shimmer absolute inset-0" />
          </div>

          <div className="relative mx-auto max-w-[1360px] px-5 sm:px-6 pt-28 pb-10 sm:pt-32 lg:min-h-[78vh] lg:pt-24 lg:pb-8 flex flex-col justify-center">
            <div className="mx-auto max-w-5xl text-center">
              <h1 className="font-display text-[40px] sm:text-[56px] lg:text-[72px] xl:text-[80px] font-bold tracking-[-0.032em] leading-[1.03] text-[var(--ink)]">
                <SplitWords text="Every stage verified." visible={heroReady} baseDelay={60} />
                <br />
                <span className="text-[var(--ink)]/70">
                  <SplitWords text="Every reorder on schedule." visible={heroReady} baseDelay={260} />
                </span>
              </h1>
              <p
                className={`landing-reveal mx-auto mt-6 max-w-2xl text-[17px] sm:text-[20px] leading-relaxed text-[var(--ink-muted)] ${heroReady ? 'is-visible' : ''}`}
                style={{ '--stagger': '460ms' }}
              >
                Built for B2B teams that ship samples, approve stage moves, and manage repeat customer orders.
              </p>
              <div
                className={`landing-reveal mt-8 flex flex-wrap items-center justify-center gap-3 ${heroReady ? 'is-visible' : ''}`}
                style={{ '--stagger': '540ms' }}
              >
                <button
                  type="button"
                  onClick={onSignIn}
                  className="group inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--primary)] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] transition-[background-color,transform] duration-[140ms] ease-[var(--ease-out)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
                >
                  Sign in to workspace
                  <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-[140ms] group-hover:translate-x-0.5 motion-reduce:transform-none" />
                </button>
                <a
                  href="#how-it-works"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border)] bg-[var(--surface)]/90 px-6 py-2.5 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)] transition-colors duration-[140ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
                >
                  Explore the workflow
                </a>
              </div>
            </div>
          </div>

          {/* Scroll-Driven Sticky Story Track: only top edge peeks at rest, then rises & cycles once scrolling starts */}
          <div ref={storyTrackRef} className="relative lg:h-[340vh]">
            <div className="lg:sticky lg:top-0 lg:min-h-screen flex flex-col justify-start mx-auto max-w-[1360px] px-5 sm:px-6 pt-2 pb-10 lg:pt-[84px] lg:pb-8">
              <div className="landing-window-enter">
                <div
                  ref={windowFrameRef}
                  className="will-change-transform motion-reduce:!transform-none"
                  style={{
                    transform: 'translate3d(0, 10px, 0) scale(0.95)',
                    transformOrigin: 'center top',
                  }}
                >
                  <ActualDashboardPreview activeTab={activeFeature} tabDir={tabDir} />
                </div>
              </div>

              {/* Scroll-synced Tab Switcher + Progress Dots */}
              <div className="mt-4 flex flex-col items-center gap-2">
                <div className="max-w-full overflow-x-auto no-scrollbar">
                  <div
                    ref={featureTabsRef}
                    role="tablist"
                    aria-label="Preview CRM views"
                    className="relative inline-flex flex-nowrap items-center gap-1 whitespace-nowrap rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1"
                  >
                    {featureTabBox.ready && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-[var(--primary)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
                        style={{
                          width: `${featureTabBox.width}px`,
                          transform: `translateX(${featureTabBox.left}px)`,
                        }}
                      />
                    )}
                    {FEATURE_TABS.map((tab) => {
                      const selected = activeFeature === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={selected}
                          onClick={() => selectFeature(tab.id)}
                          className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors duration-[140ms] cursor-pointer active:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)] ${
                            selected ? 'text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <span className="font-mono text-[10px] opacity-75">{tab.num}</span>
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2" aria-label="Scroll progress dots">
                    {FEATURE_TABS.map((tab, idx) => {
                      const selected = activeFeature === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          aria-label={`Jump to ${tab.label}`}
                          aria-pressed={selected}
                          onClick={() => selectFeature(tab.id)}
                          className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-[220ms] ease-[var(--ease-emph)] cursor-pointer ${
                            selected ? 'w-10 bg-[var(--primary-subtle)]' : 'w-2 bg-[var(--border)] hover:bg-[var(--ink-muted)]'
                          }`}
                        >
                          {selected && (
                            <span
                              ref={(el) => { dotFillRefs.current[idx] = el; }}
                              aria-hidden="true"
                              className="absolute inset-0 origin-left rounded-full bg-[var(--primary)]"
                              style={{ transform: 'scaleX(0.12)' }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <span className="hidden sm:inline font-mono text-[10px] text-[var(--ink-muted)]">
                    Scroll to step through 01–04
                  </span>
                </div>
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

            <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
              {WORKFLOW_CARDS.map((card, idx) => (
                <article
                  key={card.num}
                  className={`landing-reveal flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5 ${workflowVisible ? 'is-visible' : ''}`}
                  style={{ '--stagger': `${idx * 45}ms` }}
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

            <div className="mt-12 space-y-2.5">
              <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                <span>01–02 · Lead stages</span>
                <span className="text-[var(--primary-ink,var(--primary))] font-semibold">→ Converts to Deal past Contacted</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                {PIPELINE_STAGES.map((st, idx) => (
                  <div
                    key={st.name}
                    style={{ '--stagger': `${idx * 35}ms` }}
                    className={`landing-reveal rounded-lg border px-3 py-2.5 transition-colors duration-[160ms] ${workflowVisible ? 'is-visible' : ''} ${
                      st.kind === 'lead'
                        ? 'border-dashed border-[var(--border)] bg-[var(--surface-tint)] text-[var(--ink)]'
                        : st.kind === 'won'
                          ? 'border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success-text)]'
                          : st.kind === 'lost'
                            ? 'border-[var(--danger-border)] bg-[var(--danger-bg)] text-[var(--danger-text)]'
                            : 'border-[var(--primary-border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold opacity-75">
                      <span>{st.num}</span>
                      <span>{st.kind === 'lead' ? 'LEAD' : st.kind === 'won' ? 'WON' : st.kind === 'lost' ? 'LOST' : 'DEAL'}</span>
                    </div>
                    <div className="mt-1 text-xs font-semibold leading-snug">{st.name}</div>
                  </div>
                ))}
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
              Sales Reps, Coordinators, and Admins share the same record with scoped views.
            </p>

            <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
              {ROLE_CARDS.map((card, idx) => {
                const RoleIcon = card.Icon;
                return (
                  <article
                    key={card.role}
                    className={`landing-reveal rounded-xl border p-6 space-y-4 transition-colors duration-[160ms] ${rolesVisible ? 'is-visible' : ''} ${
                      card.featured
                        ? 'border-[var(--primary-border)] bg-[var(--surface)] elevation-1'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                    style={{ '--stagger': `${idx * 55}ms` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                          card.featured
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
                        <div key={title} className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] px-3 py-2 text-xs">
                          <span className="font-semibold text-[var(--ink)]">{title}</span>
                          <span className="text-[11px] text-[var(--ink-muted)]">{status}</span>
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
                  <div key={item.q}>
                    <button
                      type="button"
                      id={btnId}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left cursor-pointer active:transform-none rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)]"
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
                      inert={!isOpen ? '' : undefined}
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

        {/* Closing CTA & Footer */}
        <section className="bg-[#14171A] text-white">
          <div className="mx-auto max-w-[1200px] px-5 sm:px-6 pt-16 pb-10 text-center">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-white">
              Ready to run your pipeline on proof?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm sm:text-base text-white/70">
              Sign in with your work email to open your desk.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onSignIn}
                className="group inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2D6F8A] hover:bg-[#3884A3] px-6 py-2 text-sm font-semibold text-white transition-[background-color,transform] duration-[140ms] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Sign in to workspace
                <ArrowRight size={15} aria-hidden="true" className="transition-transform duration-[140ms] group-hover:translate-x-0.5 motion-reduce:transform-none" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex min-h-[42px] items-center rounded-lg border border-white/20 bg-white/5 hover:bg-white/10 px-5 py-2 text-sm font-semibold text-white transition-colors duration-[140ms] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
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
