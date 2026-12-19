import { getCachedRecordsPage } from '../api/recordsCache.js';
import { ReportsSkeleton } from './skeletons/ReportsSkeleton.jsx';
import { Skeleton } from './skeletons/primitives.jsx';
import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  RefreshCw,
  Trophy,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  Building2
} from 'lucide-react';
import { formatCurrency, formatDate } from '../utils/crmHelpers.js';
import { fetchReportSummary, fetchReportAuditPage } from '../api/crmClient.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';

export const ReportsView = ({
  state,
  currentUser,
}) => {
  const { users = [], pipelines = [] } = state;

  const [selectedRep, setSelectedRep] = useUrlParamState('rep', currentUser?.role === 'Sales Rep' ? currentUser.id : 'All');
  const [selectedPipeline, setSelectedPipeline] = useUrlParamState('pipeline', 'All');
  const [auditFilterAction, setAuditFilterAction] = useUrlParamState('action', 'All');
  const [month] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 7));
  const [summary, setSummary] = useState(() => getCachedRecordsPage('report-summary', { rep: selectedRep, month, pipeline: selectedPipeline }) || null);
  const [summaryError, setSummaryError] = useState('');
  const [auditRows, setAuditRows] = useState(() => getCachedRecordsPage('report-audit', { rep: selectedRep, action: auditFilterAction, pipeline: selectedPipeline })?.items || []);
  const [auditCursor, setAuditCursor] = useState(() => getCachedRecordsPage('report-audit', { rep: selectedRep, action: auditFilterAction, pipeline: selectedPipeline })?.nextCursor || null);
  const [auditError, setAuditError] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setSummaryError('');
    fetchReportSummary(selectedRep, month, selectedPipeline).then(data => { if (active) setSummary(data); })
      .catch(error => { if (active) setSummaryError(error.message || 'Could not load reports.'); });
    return () => { active = false; };
  }, [selectedRep, selectedPipeline, month, state.deals, retryKey]);

  useEffect(() => {
    let active = true;
    setAuditCursor(null);
    setAuditError('');
    setAuditLoading(true);
    fetchReportAuditPage(selectedRep, auditFilterAction, '', selectedPipeline).then(page => {
      if (active) { setAuditRows(page.items); setAuditCursor(page.nextCursor); }
    }).catch(error => { if (active) setAuditError(error.message || 'Could not load change history.'); })
      .finally(() => { if (active) setAuditLoading(false); });
    return () => { active = false; };
  }, [selectedRep, selectedPipeline, auditFilterAction, state.deals, retryKey]);

  const loadMoreAudit = async () => {
    if (!auditCursor || auditLoading) return;
    setAuditLoading(true);
    setAuditError('');
    try {
      const page = await fetchReportAuditPage(selectedRep, auditFilterAction, auditCursor, selectedPipeline);
      setAuditRows(previous => [...previous, ...page.items]);
      setAuditCursor(page.nextCursor);
    } catch (error) { setAuditError(error.message || 'Could not load more change history.'); }
    finally { setAuditLoading(false); }
  };

  if (summaryError) return <div className="p-8" role="alert">{summaryError} <button onClick={() => setRetryKey(key => key + 1)} className="underline">Retry</button></div>;
  if (!summary) return <ReportsSkeleton />;

  const { wonCount, lostCount, totalRevenue, winRate, avgDealSize,
    renewalDueCount, activeRebuyCount, rebuyRevenue, lostByStage, lostByReason, accountLTV,
    accountCount, forecast, target, forecastMonth } = summary;

  const maxLostStageVal = Math.max(...lostByStage.map(s => s.value), 1);

  return (
    <div className="p-3.5 sm:p-6 md:p-8 space-y-4 sm:space-y-6 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 rounded-xl shadow-2xs">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--primary)]" />
            <span>Sales reports</span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1 font-medium">
            Review revenue, renewals, lost deals and customer value.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="report-pipeline" className="text-xs text-[var(--ink-muted)] font-semibold">Pipeline:</label>
          <select id="report-pipeline" value={selectedPipeline} onChange={event => setSelectedPipeline(event.target.value)}
            className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
            <option value="All">All pipelines</option>
            {pipelines.map(pipeline => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}
          </select>
          <span className="text-xs text-[var(--ink-muted)] font-semibold">Sales Rep:</span>
          <select
            value={selectedRep}
            onChange={(e) => setSelectedRep(e.target.value)}
            disabled={currentUser?.role === 'Sales Rep'}
            className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
          >
            {currentUser?.role !== 'Sales Rep' && <option value="All">All Team Members</option>}
            {users.filter(u => currentUser?.role !== 'Sales Rep' || u.id === currentUser.id).map(u => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Top Metrics Row (5 Stat Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">

        <div className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs text-[var(--ink-muted)] font-semibold uppercase tracking-wider">Total Won Revenue</span>
            <Trophy className="w-4 h-4 text-[var(--success)]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[var(--success)] mt-2">{formatCurrency(totalRevenue)}</div>
          <div className="text-[11px] text-[var(--ink-muted)] mt-1 font-mono">{wonCount} closed won contracts</div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs text-[var(--ink-muted)] font-semibold uppercase tracking-wider">Win Rate</span>
            <TrendingUp className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[var(--ink)] mt-2">{winRate}%</div>
          <div className="text-[11px] text-[var(--ink-muted)] mt-1 font-mono">{wonCount} won vs {lostCount} lost</div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs text-[var(--ink-muted)] font-semibold uppercase tracking-wider">Avg Deal Size</span>
            <DollarSign className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[var(--ink)] mt-2">{formatCurrency(avgDealSize)}</div>
          <div className="text-[11px] text-[var(--ink-muted)] mt-1 font-medium">Per closed contract</div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs text-[var(--ink-muted)] font-semibold uppercase tracking-wider">Rebuy Deals Active</span>
            <RefreshCw className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[var(--primary)] mt-2">{activeRebuyCount}</div>
          <div className="text-[11px] text-[var(--ink-muted)] mt-1 font-medium">{formatCurrency(rebuyRevenue)} rebuy revenue</div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-xl shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="font-display text-xs text-[var(--ink-muted)] font-semibold uppercase tracking-wider">Renewals Due</span>
            <RefreshCw className="w-4 h-4 text-[var(--warning)]" />
          </div>
          <div className="font-mono text-2xl font-extrabold text-[var(--warning)] mt-2">{renewalDueCount}</div>
          <div className="text-[11px] text-[var(--ink-muted)] mt-1 font-medium">Repeat order cycle reached</div>
        </div>

      </div>

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-sm font-bold">Forecast for {forecastMonth}</h2>
          <p className="text-xs text-[var(--ink-muted)] mt-1">Open deals expected this month, weighted by their configured stage probability.</p>
          <p className="font-mono text-2xl font-bold text-[var(--primary)] mt-2">{formatCurrency(forecast)}</p>
        </div>
        <div className="sm:text-right">
          <p className="text-xs font-semibold text-[var(--ink-muted)]">Sales target</p>
          <p className="font-mono text-xl font-bold">{formatCurrency(target)}</p>
          <p className="text-xs text-[var(--ink-muted)]">{target > 0 ? `${Math.round(forecast / target * 100)}% of target forecast` : 'Set a target in Settings'}</p>
        </div>
      </div>

      {/* ACCOUNT LIFETIME VALUE (LTV) LEADERBOARD */}
      <div className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl space-y-4 shadow-2xs">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[var(--primary)]" />
              <span>Customer value &amp; repeat orders</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Won value across original and repeat orders for each customer
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[var(--primary)] bg-[var(--primary-subtle)] border border-[var(--primary-border)] px-2.5 py-1 rounded-full">
            {accountCount} Accounts Tracked
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--ink)]">
            <thead className="bg-[var(--canvas)] text-[var(--ink-muted)] uppercase font-mono font-bold text-[10px] tracking-wider border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3.5">Company / Account</th>
                <th className="px-4 py-3.5">Cumulative Won LTV</th>
                <th className="px-4 py-3.5">Won Contracts</th>
                <th className="px-4 py-3.5">Rebuy Orders</th>
                <th className="px-4 py-3.5">Active Opportunities</th>
                <th className="px-4 py-3.5 text-right">Account Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {accountLTV.slice(0, 6).map((acc, idx) => {
                const tier = acc.wonTotal >= 80000
                  ? { label: 'Key Enterprise', bg: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]' }
                  : acc.rebuyCount > 0
                    ? { label: 'High-Repeat Client', bg: 'bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary-border)]' }
                    : { label: 'Standard Account', bg: 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]' };

                return (
                  <tr key={acc.id} className="hover:bg-[var(--canvas)]/60 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="font-bold text-[var(--ink)] flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--primary)] text-white text-[10px] flex items-center justify-center font-mono">
                          {idx + 1}
                        </span>
                        <span>{acc.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[var(--success)] text-sm">
                      {formatCurrency(acc.wonTotal)}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[var(--ink)]">
                      {acc.wonCount} contract{acc.wonCount !== 1 ? 's' : ''}
                    </td>
                    <td className="px-4 py-3.5 font-mono">
                      {acc.rebuyCount > 0 ? (
                        <span className="text-[var(--primary)] font-bold flex items-center gap-1">
                          <RefreshCw className="w-3 h-3" />
                          <span>{acc.rebuyCount} rebuy order{acc.rebuyCount !== 1 ? 's' : ''}</span>
                        </span>
                      ) : (
                        <span className="text-[var(--ink-muted)]">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[var(--ink-muted)]">
                      {acc.activeCount} open
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${tier.bg}`}>
                        {tier.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* STAGE GATE QUALIFICATION REPORTING CHARTS (2 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Lost Deals by Stage Chart */}
        <div className="bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 rounded-xl space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[var(--danger)]" />
                <span>Lost Deals by Pipeline Stage</span>
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-medium">Identifies where deals drop out during qualification check</p>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--danger)] bg-[var(--danger-bg)] border border-[var(--danger-border)] px-2.5 py-0.5 rounded-full">
              {lostCount} Lost Total
            </span>
          </div>

          <div className="space-y-3 pt-1">
            {lostByStage.map(({ stage, count, value }) => {
              const pct = maxLostStageVal > 0 ? (value / maxLostStageVal) * 100 : 0;
              return (
                <div key={stage.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium">
                    <span className="text-[var(--ink)] flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full border border-[#D1D5DB]" style={{ backgroundColor: stage.color || '#FFFFFF' }} />
                      <span className="font-bold">{stage.name}</span>
                      <span className="text-[var(--ink-muted)] font-mono">({count})</span>
                    </span>
                    <span className="font-bold text-[var(--danger)] font-mono">{formatCurrency(value)}</span>
                  </div>
                  <div className="h-2.5 w-full bg-[var(--canvas)] rounded-full overflow-hidden border border-[var(--border)]">
                    <div
                      className="h-full bg-[var(--danger)] rounded-full transition-[transform,opacity] duration-500"
                      style={{ width: `${Math.max(pct, count > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Lost Deals by Reason Breakdown */}
        <div className="bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 rounded-xl space-y-4 shadow-2xs">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--warning)]" />
                <span>Lost Deals by Reason Category</span>
              </h2>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-medium">Distribution of mandatory reasons logged on qualification failure</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-1">
            {lostByReason.map(({ reason, count, value }) => (
              <div key={reason} className="p-3.5 bg-[var(--canvas)] border border-[var(--border)] rounded-xl space-y-1">
                <div className="text-[11px] font-bold text-[var(--ink)] truncate">{reason}</div>
                <div className="text-lg font-black font-mono text-[var(--ink)]">{count} <span className="text-xs text-[var(--ink-muted)] font-normal">deals</span></div>
                <div className="text-[11px] font-mono text-[var(--danger)] font-semibold">{formatCurrency(value)}</div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* PERMANENT AUDIT TRAIL LEDGER */}
      <div className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl space-y-4 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="font-display text-sm font-bold text-[var(--ink)] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
              <span>Change history</span>
            </h2>
            <p className="text-xs text-[var(--ink-muted)] mt-0.5">
              Stage changes, manager decisions and repeat-order activity
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--ink-muted)] font-semibold">Filter Event:</span>
            <select
              value={auditFilterAction}
              onChange={(e) => setAuditFilterAction(e.target.value)}
              className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
            >
              <option value="All">All Actions</option>
              <option value="STAGE_TRANSITION">Stage Transitions</option>
              <option value="ADMIN_OVERRIDE">Admin Overrides</option>
              <option value="STAGE_DEMOTION">Backward Demotions</option>
              <option value="DEAL_LOST">Closed Lost</option>
              <option value="REBUY_CREATED">Rebuy Created</option>
              <option value="APPROVAL_REQUESTED">Approval Requests</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--ink)]">
            <thead className="bg-[var(--canvas)] text-[var(--ink-muted)] uppercase font-mono font-bold text-[10px] tracking-wider border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3.5">Actor</th>
                <th className="px-4 py-3.5">Event Action</th>
                <th className="px-4 py-3.5">Entity / Contract</th>
                <th className="px-4 py-3.5">Stage Movement</th>
                <th className="px-4 py-3.5">Reason &amp; Justification</th>
                <th className="px-4 py-3.5 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {auditRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--ink-muted)] italic">
                    {auditLoading ? <Skeleton className="h-6 w-full" /> : 'No matching audit records in ledger.'}
                  </td>
                </tr>
              ) : (
                auditRows.map(log => {
                  const isAdminOverride = log.action === 'ADMIN_OVERRIDE';
                  const isRebuy = log.action === 'REBUY_CREATED';
                  const isLost = log.action === 'DEAL_LOST';
                  const isDemotion = log.action === 'STAGE_DEMOTION';

                  return (
                    <tr key={log.id} className="hover:bg-[var(--canvas)]/60 transition-colors">
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-[var(--ink)]">{log.actorName || 'System'}</div>
                      </td>

                      <td className="px-4 py-3.5">
                        {isAdminOverride ? (
                          <span className="bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 w-max">
                            <ShieldAlert className="w-3 h-3 text-[var(--warning)]" />
                            <span>Admin Override</span>
                          </span>
                        ) : isRebuy ? (
                          <span className="bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 w-max">
                            <RefreshCw className="w-3 h-3 text-[var(--primary)]" />
                            <span>Rebuy Created</span>
                          </span>
                        ) : isLost ? (
                          <span className="bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 w-max">
                            <XCircle className="w-3 h-3 text-[var(--danger)]" />
                            <span>Deal Lost</span>
                          </span>
                        ) : isDemotion ? (
                          <span className="bg-[var(--warning-bg)] text-[#C6790A] border-[#F3D9A2] px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 w-max">
                            <span>Stage Demoted</span>
                          </span>
                        ) : (
                          <span className="bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0] px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold flex items-center gap-1 w-max">
                            <CheckCircle2 className="w-3 h-3 text-[#15803D]" />
                            <span>{log.action}</span>
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 font-semibold text-[var(--ink)]">
                        {log.entityTitle || log.entityId}
                      </td>

                      <td className="px-4 py-3.5 text-[var(--ink-muted)] font-mono text-[11px]">
                        {log.fromStage && log.toStage ? (
                          <span>{log.fromStage} &rarr; <strong className="text-[var(--ink)]">{log.toStage}</strong></span>
                        ) : (
                          <span>&mdash;</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-[var(--ink-muted)] max-w-sm">
                        <div className="font-medium text-[var(--ink)] line-clamp-2">
                          {log.reason || 'Standard system action'}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right text-[var(--ink-muted)] font-mono">
                        {formatDate(log.timestamp)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {auditError && <p role="alert" className="text-sm text-red-700">{auditError}</p>}
        {auditCursor && <button type="button" onClick={loadMoreAudit} disabled={auditLoading}
          className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--primary)] disabled:opacity-50">
          {auditLoading ? <Skeleton className="h-4 w-32" /> : 'Load more history'}
        </button>}
      </div>

    </div>
  );
};
