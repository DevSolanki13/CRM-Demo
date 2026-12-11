import { ArrowRight, BarChart3, CheckCircle2, RefreshCw, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo.jsx';

const PILLARS = [
  {
    icon: CheckCircle2,
    title: 'My Desk for Sales Reps',
    copy: 'Unified follow-up queue, monthly target attainment, and silent-deal alerts so nothing slips between calls.',
  },
  {
    icon: BarChart3,
    title: 'Team Pulse for Managers',
    copy: 'Inbound vs. outbound funnel conversion, rep pacing accountability, and instant stage-gate approvals.',
  },
  {
    icon: RefreshCw,
    title: 'Recurring Rebuy Engine',
    copy: 'Automated repeat order cycles with escalation alerts when customer follow-ups stall or go overdue.',
  },
];

const PREVIEW_FUNNEL = [
  ['New Lead', '100%', '12'],
  ['Sample Sent', '67%', '8'],
  ['Proposal Sent', '45%', '5'],
  ['Closed Won', '33%', '4'],
];

export function LandingView({ onSignIn }) {
  return (
    <div className="h-full overflow-y-auto bg-[var(--canvas)] text-[var(--ink)] flex flex-col">
      <header className="w-full border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#111111] text-white shrink-0">
              <BrandLogo size={20} />
            </span>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-lg font-bold tracking-[-0.02em]">ClientDesk</span>
              <span className="hidden sm:inline text-xs font-medium text-[var(--ink-muted)]">B2B Sales Workspace</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6">
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.03em] leading-[1.08] text-[var(--ink)]">
              Revenue discipline for B2B sales teams.
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[var(--ink-muted)] max-w-xl">
              Keep every rep focused on today’s follow-ups and silent deals—while managers track stage conversion, rep pacing, and repeat rebuy cycles in real time.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--primary)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] transition-colors cursor-pointer"
              >
                Sign in to workspace
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                <ShieldCheck size={15} className="text-[var(--primary)]" aria-hidden="true" />
                Provisioned by your administrator
              </span>
            </div>

            <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-[var(--border)] pt-6">
              <div>
                <dt className="text-[11px] font-medium text-[var(--ink-muted)]">Follow-up SLA</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[var(--ink)] tabular-nums">2 Days</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[var(--ink-muted)]">Access Control</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[var(--ink)] tabular-nums">3 Roles</dd>
              </div>
              <div>
                <dt className="text-[11px] font-medium text-[var(--ink-muted)]">Rebuy Tracking</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-[var(--ink)] tabular-nums">60-Day</dd>
              </div>
            </dl>
          </div>

          {/* Right Product Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-[#0E2732] p-5 sm:p-6 border border-[#153B4B]">
              <div className="rounded-xl bg-[var(--surface)] border border-[var(--border)] p-5 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-[var(--ink)]">Team Pulse</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">All Sources · Current Month</div>
                  </div>
                  <span className="rounded-md bg-[var(--success-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--success)] tabular-nums">
                    68% win rate
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-tint)] p-3.5">
                    <div className="text-[11px] text-[var(--ink-muted)]">Pipeline Value</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-[var(--ink)] tabular-nums">₹18.4L</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-tint)] p-3.5">
                    <div className="text-[11px] text-[var(--ink-muted)]">Won Revenue</div>
                    <div className="mt-1 font-mono text-xl font-semibold text-[var(--primary)] tabular-nums">₹7.2L</div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-1">
                  {PREVIEW_FUNNEL.map(([stage, width, count]) => (
                    <div key={stage} className="grid grid-cols-[96px_1fr_28px] items-center gap-3 text-[11px]">
                      <span className="text-[var(--ink-muted)] truncate">{stage}</span>
                      <span className="h-2 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                        <span
                          className="block h-full rounded-full"
                          style={{ width, backgroundColor: stage === 'Closed Won' ? 'var(--success)' : 'var(--primary)' }}
                        />
                      </span>
                      <span className="text-right font-mono font-semibold text-[var(--ink)] tabular-nums">{count}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3.5 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--ink)] truncate">Zenith Pharma — Sealant Supply</div>
                    <div className="text-[11px] text-[var(--ink-muted)]">Proposal Sent · 11d idle</div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[var(--warning-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--warning)]">
                    No Next Step
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 3-Pillar Feature Strip */}
        <section aria-label="Workspace highlights" className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-3">
          {PILLARS.map(({ icon: Icon, title, copy }) => (
            <div key={title} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)]">
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <h2 className="mt-4 font-display text-sm font-bold text-[var(--ink)]">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">{copy}</p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4 text-xs text-[var(--ink-muted)]">
          <span>ClientDesk · B2B Sales &amp; Recurring Order CRM</span>
          <span>Admin-provisioned access</span>
        </div>
      </footer>
    </div>
  );
}
