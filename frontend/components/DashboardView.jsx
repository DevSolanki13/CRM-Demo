import { DashboardQueueSkeleton, DashboardActivitySkeleton } from './skeletons/DashboardSkeleton.jsx';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Clock,
  Layers, Mail, Package, Phone, Plus, RefreshCw, RotateCcw,
  ShieldCheck, Trophy, Users2, Wallet, XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { useUrlRecordsPage } from '../hooks/useUrlRecordsPage.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';
import { RecordPagination } from './RecordPagination.jsx';
import { Avatar, DashboardEmptyState, DashboardPanel, MetricCard, StatusBadge } from './DashboardPrimitives.jsx';
import { AnimatedCount } from './SeededMarks.jsx';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import {
  formatCurrency, formatDate, getLocalDateInputValue,
  getLocalDateInputValueAfterDays, getOwnerInitials, getOwnerAvatarTone,
} from '../utils/crmHelpers.js';
import { isRecurringTask } from '../../shared/leadRecurrence.js';
import { canManageTeam } from '../../shared/accessPolicy.js';

const REP_QUEUE_FILTERS = [
  ['all', 'All', 'all'], ['overdue', 'Overdue', 'overdue'], ['due_soon', 'Due Soon', 'due_soon'],
  ['closing', 'Closing', 'closing'], ['renewals', 'Renewals', 'renewal'], ['stale', 'At Risk', 'stale'],
];
const TEAM_QUEUE_FILTERS = [
  ['all', 'All', 'all'], ['approvals', 'Approvals', 'approval'],
  ['overdue', 'Overdue', 'overdue'], ['due_soon', 'Due Soon', 'due_soon'],
  ['renewals', 'Renewals', 'renewal'], ['stale', 'At Risk', 'stale'],
];
const SOURCE_OPTIONS = [['all', 'All Sources'], ['inbound', 'Inbound'], ['outbound', 'Outbound']];
const queueTone = { overdue: 'danger', due_soon: 'info', approval: 'warning', closing: 'info', renewal: 'warning', stale: 'danger' };

function taskDueLabel(value) {
  if (!value) return 'No due date';
  const day = value.slice(0, 10), today = getLocalDateInputValue();
  if (day < today) return 'Overdue · ' + formatDate(value);
  if (day === today) return 'Today';
  if (day === getLocalDateInputValueAfterDays(1)) return 'Tomorrow';
  return formatDate(value);
}

function getDealHealth(deal, leadById, openTaskByDealId, today) {
  const lead = deal.leadId ? leadById.get(deal.leadId) : null;
  const task = openTaskByDealId.get(deal.id);
  const nextDate = (task?.dueDate || lead?.nextFollowUpDate || deal.expectedCloseDate || '').slice(0, 10);
  const lastTouch = (deal.lastActivityDate || deal.updatedAt || deal.createdAt || '').slice(0, 10);
  const idleDays = lastTouch
    ? Math.max(0, Math.floor((new Date(today + 'T00:00:00') - new Date(lastTouch + 'T00:00:00')) / 86400000))
    : null;
  if (nextDate && nextDate < today) {
    return { idleDays, nextLabel: 'Next: Overdue (' + formatDate(nextDate) + ')', badge: 'Overdue', tone: 'danger', score: 4 };
  }
  if (!nextDate) {
    return { idleDays, nextLabel: 'Next: No Next Step', badge: 'No Next Step', tone: 'warning', score: 3 };
  }
  if (idleDays != null && idleDays >= 10) {
    return { idleDays, nextLabel: 'Next: ' + taskDueLabel(nextDate), badge: idleDays + 'd idle', tone: 'warning', score: 2 };
  }
  return { idleDays, nextLabel: 'Next: ' + taskDueLabel(nextDate), badge: 'On Track', tone: 'success', score: 1 };
}

export const DashboardView = ({
  revision = 0, state, currentUser, dashboardSource = 'all', onChangeDashboardSource,
  onNavigateTab, onNavigateHref, onTriggerRenewalCheck, onOpenLeadModal, onOpenDrawer,
  onUpdateTask, onApproveStageGateCheck, onRejectStageGateCheck, onOpenRecurringTask,
}) => {
  const { leads = [], deals = [], tasks = [], stages = [], pipelines = [], users = [], branding = {} } = state || {};
  const isManagerView = canManageTeam(currentUser);
  const isAdminView = currentUser?.role === 'Admin';
  const isCoordinatorView = isManagerView && !isAdminView;
  const summary = state?.overview || {}, counts = summary.queueCounts || {};
  const [activeQueueFilter, setActiveQueueFilter] = useUrlParamState('queueFilter', 'all', { pageKeyPrefix: 'queue' });
  const [activeViewMode, setActiveViewMode] = useUrlParamState('view', 'queue', { clearPagination: false });
  const [busyActions, setBusyActions] = useState(new Set());
  const [checkingRenewals, setCheckingRenewals] = useState(false);
  const [rejectingItem, setRejectingItem] = useState(null);
  const [rejectReason, setRejectReason] = useState('Requirements incomplete');
  const actionLocks = useRef(new Set());
  const sourceTabsRef = useRef(null);
  const sourceTabBox = useSlidingIndicator(sourceTabsRef, dashboardSource);
  const queueLimit = isManagerView ? 5 : 8;
  const queuePage = useUrlRecordsPage('dashboard-queue', { type: activeQueueFilter, source: dashboardSource, limit: queueLimit }, revision, true, 'queue');
  const activityPage = useUrlRecordsPage('activities', { sort: 'recent', limit: queueLimit }, revision, activeViewMode === 'activity', 'activity');

  const queueItems = queuePage.items;
  const activityItems = activityPage.items;
  const hasLoadedQueueRef = useRef(false);
  if (!queuePage.loading && !queuePage.error) hasLoadedQueueRef.current = true;
  const isQueueSwitching = activeViewMode === 'queue' && (queuePage.loading || queuePage.refreshing) && hasLoadedQueueRef.current;

  const currency = branding.currency || 'INR';
  const money = value => formatCurrency(value || 0, currency);
  const compactMoney = value => new Intl.NumberFormat('en-IN', {
    style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1,
  }).format(value || 0);

  const visibleDeals = deals;
  const activeDeals = useMemo(() => visibleDeals.filter(d => d.status === 'Active'), [visibleDeals]);
  const wonDeals = useMemo(() => visibleDeals.filter(d => d.status === 'Won'), [visibleDeals]);
  const lostDeals = useMemo(() => visibleDeals.filter(d => d.status === 'Lost'), [visibleDeals]);
  const recurringLeads = useMemo(() => leads.filter(l => l.isRecurring && !l.archivedAt), [leads]);

  const activeDealCount = summary.activeDealCount ?? (activeDeals.length + recurringLeads.filter(l => !l.recurrencePaused && !['purchased', 'not_buying'].includes(l.recurrenceState) && !visibleDeals.some(d => d.leadId === l.id)).length);
  const totalPipelineValue = summary.totalPipelineValue ?? activeDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);
  const currentMonth = getLocalDateInputValue().slice(0, 7);
  const monthlyWonDeals = useMemo(() => wonDeals.filter(d => (d.actualCloseDate || d.updatedAt || d.createdAt || '').slice(0, 7) === currentMonth), [wonDeals, currentMonth]);
  const monthlyWonCount = summary.monthlyWonCount ?? monthlyWonDeals.length;
  const monthlyWonRevenue = summary.monthlyWonRevenue ?? monthlyWonDeals.reduce((sum, d) => sum + Number(d.value || 0), 0);
  const wonTotal = summary.wonCount ?? wonDeals.length;
  const lostTotal = summary.lostCount ?? lostDeals.length;
  const winRate = wonTotal + lostTotal > 0 ? Math.round((wonTotal / (wonTotal + lostTotal)) * 100) : 0;

  const nowDate = new Date();
  const daysInMonth = new Date(nowDate.getFullYear(), nowDate.getMonth() + 1, 0).getDate();
  const todayMonthPct = Math.round((nowDate.getDate() / Math.max(1, daysInMonth)) * 100);

  const repTarget = Number(currentUser.monthlyTarget) > 0 ? Number(currentUser.monthlyTarget) : 0;
  const repTargetProgress = repTarget > 0
    ? { percent: (monthlyWonRevenue / repTarget) * 100, todayPct: todayMonthPct, label: 'Target: ' + compactMoney(repTarget) }
    : null;

  const teamMonthlyTarget = Number(summary.monthlyTarget) > 0
    ? Number(summary.monthlyTarget)
    : users.filter(u => u.active !== false && u.role === 'Sales Rep').reduce((sum, u) => sum + (Number(u.monthlyTarget) || 0), 0);
  const teamTargetProgress = teamMonthlyTarget > 0
    ? { percent: (monthlyWonRevenue / teamMonthlyTarget) * 100, todayPct: todayMonthPct, label: 'Target: ' + compactMoney(teamMonthlyTarget) }
    : null;
  const atRiskDealsFallback = useMemo(() => {
    const stale10 = getLocalDateInputValueAfterDays(-10);
    const today = getLocalDateInputValue();
    return activeDeals.filter(d =>
      !['stg-1', 'stg-2'].includes(d.stageId) &&
      !['New Lead', 'Contacted'].includes(d.stageName || '') &&
      ((d.lastActivityDate && d.lastActivityDate <= stale10) ||
      Number(d.daysInStage || 0) >= 15 ||
      (d.expectedCloseDate && d.expectedCloseDate < today))
    );
  }, [activeDeals]);
  const atRiskCount = summary.atRiskCount ?? atRiskDealsFallback.length;
  const totalAtRiskValue = summary.totalAtRiskValue ?? atRiskDealsFallback.reduce((s, d) => s + Number(d.value || 0), 0);

  const availablePipelines = useMemo(() => {
    const sales = pipelines.filter(p => p.id === 'pipeline-sales' || p.name?.toLowerCase() === 'sales');
    return sales.length > 0 ? sales : [{ id: 'pipeline-sales', name: 'Sales' }];
  }, [pipelines]);
  const pipelineId = availablePipelines[0]?.id || 'pipeline-sales';

  const stageRows = useMemo(() => {
    const relevantStages = stages.filter(s => !pipelineId || s.pipelineId === pipelineId).sort((a, b) => a.order - b.order);
    return relevantStages.map(stage => {
      const found = summary.stageTotals?.find(t => t.stageId === stage.id);
      const matchingDeals = visibleDeals.filter(d => d.stageId === stage.id && (!pipelineId || d.pipelineId === pipelineId));
      return {
        stage,
        count: found?.count ?? matchingDeals.length,
        value: found?.value ?? matchingDeals.reduce((sum, d) => sum + Number(d.value || 0), 0),
        avgDaysInStage: found?.avgDaysInStage ?? 0,
        stuckCount: found?.stuckCount ?? matchingDeals.filter(d => d.status === 'Active' && Number(d.daysInStage || 0) > 7).length,
      };
    });
  }, [stages, pipelineId, visibleDeals, summary.stageTotals]);

  const totalFunnelCount = Math.max(stageRows.reduce((sum, r) => sum + r.count, 0), 1);

  const openDealsHealth = useMemo(() => {
    const today = getLocalDateInputValue();
    const leadById = new Map(leads.map(l => [l.id, l]));
    const openTaskByDealId = new Map();
    for (const t of tasks) {
      if (['pending', 'overdue'].includes(t.status) && t.linkedType === 'Deal' && t.linkedId && !openTaskByDealId.has(t.linkedId)) {
        openTaskByDealId.set(t.linkedId, t);
      }
    }
    return activeDeals
      .map(deal => ({ deal, health: getDealHealth(deal, leadById, openTaskByDealId, today) }))
      .sort((a, b) => b.health.score - a.health.score || Number(b.deal.value || 0) - Number(a.deal.value || 0))
      .slice(0, 5);
  }, [activeDeals, leads, tasks]);

  const repPacingRows = useMemo(() => {
    const statsById = new Map((summary.ownerStats || []).map(row => [row.id, row]));
    return users
      .filter(u => {
        if (u.active === false) return false;
        const stat = statsById.get(u.id) || {};
        return u.role === 'Sales Rep' || Number(stat.leads || 0) > 0 || Number(stat.deals || 0) > 0 || Number(stat.rebuysDueCount || 0) > 0;
      })
      .map(rep => ({ rep, stat: statsById.get(rep.id) || {} }));
  }, [users, summary.ownerStats]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = currentUser.name?.trim().split(/\s+/)[0] || 'there';

  const handleItemClick = item => {
    if (['overdue', 'due_soon', 'approval'].includes(item.type)) {
      const linked = item.raw;
      const records = linked?.linkedType === 'Lead' ? leads : deals;
      const record = records.find(r => r.id === linked?.linkedId);
      if (record && onOpenDrawer && ['Lead', 'Deal'].includes(linked.linkedType)) onOpenDrawer(linked.linkedType.toLowerCase(), record);
      else onNavigateTab('tasks');
    } else if (item.type === 'renewal' && (item.raw?.isRecurring || item.raw?.linkedType === 'Lead')) {
      if (onOpenDrawer) onOpenDrawer('lead', item.raw);
      else onNavigateTab('leads');
    } else if (onOpenDrawer) onOpenDrawer('deal', item.raw);
    else onNavigateTab('pipeline');
  };

  const runAction = async (id, callback, success, failure) => {
    if (actionLocks.current.has(id)) return;
    actionLocks.current.add(id);
    setBusyActions(new Set(actionLocks.current));
    try { await callback(); if (success) toast.success(success); }
    catch (error) { if (!error.userNotified) toast.error(error.message || failure); }
    finally { actionLocks.current.delete(id); setBusyActions(new Set(actionLocks.current)); }
  };

  const completeTask = task => isRecurringTask(task.raw || task)
    ? onOpenRecurringTask?.(task.raw || task)
    : runAction('task-' + task.id, () => onUpdateTask(task.id, { status: 'completed' }), 'Completed: ' + task.title, 'Could not complete this task.');

  const snoozeTask = task => isRecurringTask(task.raw || task)
    ? onOpenRecurringTask?.(task.raw || task)
    : runAction('task-' + task.id, () => onUpdateTask(task.id, { dueDate: getLocalDateInputValueAfterDays(2) }),
      'Rescheduled for ' + formatDate(getLocalDateInputValueAfterDays(2)), 'Could not reschedule this task.');

  const approveTask = item => runAction('approval-' + item.raw.stageGateCheckId,
    () => onApproveStageGateCheck(item.raw.stageGateCheckId), null, 'Could not approve this request.');

  const rejectTask = item => {
    const checkId = item.raw?.stageGateCheckId;
    if (!checkId || !onRejectStageGateCheck) return;
    setRejectReason('Requirements incomplete');
    setRejectingItem(item);
  };

  const submitRejectTask = async (event) => {
    event.preventDefault();
    const item = rejectingItem;
    const checkId = item?.raw?.stageGateCheckId;
    if (!checkId || !onRejectStageGateCheck) return;
    const reason = rejectReason.trim() || 'Requirements incomplete';
    setRejectingItem(null);
    return runAction('approval-' + checkId,
      () => onRejectStageGateCheck(checkId, currentUser, reason, getLocalDateInputValueAfterDays(2)),
      null, 'Could not reject this request.');
  };

  const checkRenewals = async () => {
    if (checkingRenewals) return;
    setCheckingRenewals(true);
    try { await onTriggerRenewalCheck?.(); }
    catch (error) { toast.error(error.message || 'Could not check renewal cycles.'); }
    finally { setCheckingRenewals(false); }
  };

  const filters = isManagerView ? TEAM_QUEUE_FILTERS : REP_QUEUE_FILTERS;
  const page = activeViewMode === 'queue' ? queuePage : activityPage;
  const sourceLabel = SOURCE_OPTIONS.find(([key]) => key === dashboardSource)?.[1] || 'All Sources';
  const showingNoMovement = isManagerView && activeViewMode === 'queue' && ['all', 'overdue'].includes(activeQueueFilter) && (summary.noMovementAlerts?.length || 0) > 0;

  const renderQueuePanel = (title, description) => (
    <DashboardPanel title={title} description={description} id="work-queue"
      action={<button type="button" className="dashboard-text-button" onClick={() => onNavigateTab('tasks')}>View all <ArrowRight size={16} aria-hidden="true" /></button>}>
      <div className="dashboard-queue-controls">
        <div className="dashboard-view-switch" aria-label="Work queue view">
          <button type="button" aria-pressed={activeViewMode === 'queue'} onClick={() => setActiveViewMode('queue')}>Queue</button>
          <button type="button" aria-pressed={activeViewMode === 'activity'} onClick={() => setActiveViewMode('activity')}>Live Feed</button>
        </div>
        {activeViewMode === 'queue' && <div className="dashboard-filters" aria-label="Work queue filters">
          {filters.map(([id, label, countKey]) => <button type="button" key={id} aria-pressed={activeQueueFilter === id}
            onClick={() => setActiveQueueFilter(id)}>{label} <span><AnimatedCount value={counts[countKey] || 0} /></span></button>)}
        </div>}
      </div>

      {showingNoMovement && (
        <div aria-label="No-movement escalations">
          {summary.noMovementAlerts.slice(0, 3).map(alert => (
            <div key={alert.id} className="dashboard-alert-row">
              <div className="dashboard-alert-copy">
                <strong>{alert.title}</strong>
                <p>{alert.body}</p>
              </div>
              <button type="button" className="dashboard-text-button" onClick={() => onNavigateHref ? onNavigateHref(alert.href) : onNavigateTab('leads')}>
                Inspect <ArrowRight size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div key={activeViewMode} style={{ '--dir': activeViewMode === 'activity' ? 1 : -1 }} className="crm-tab-panel dashboard-queue-body">
      {page.loading && !(activeViewMode === 'queue' && hasLoadedQueueRef.current) ? (activeViewMode === 'queue' ? <DashboardQueueSkeleton /> : <DashboardActivitySkeleton />)
        : page.error ? null : activeViewMode === 'queue' ? <>
          {queueItems.length > 0 ? <>
            <div className="dashboard-queue-labels" aria-hidden="true"><span>Item / customer</span><span>Status</span><span>Owner</span><span>Action</span></div>
            <ul key={`${dashboardSource}:${activeQueueFilter}:${queueItems.map(i => i.key || i.id).join(',')}`} className={'dashboard-queue-list' + (isQueueSwitching ? ' is-exiting' : '')}>
              {queueItems.map(item => {
                const owner = users.find(u => u.id === item.raw?.ownerId);
                const ownerName = owner?.name || item.raw?.ownerName || 'Unassigned';
                const busy = busyActions.has(item.type === 'approval' ? 'approval-' + item.raw?.stageGateCheckId : 'task-' + item.id);
                const hideSubtitle = item.subtitle && item.title && item.title.toLowerCase().includes(item.subtitle.trim().toLowerCase());
                return <li key={item.key || item.type + '-' + item.id} className="dashboard-queue-row" aria-busy={busy}>
                  <button type="button" className="dashboard-queue-item" onClick={() => handleItemClick(item)} title={item.title}>
                    <strong>{item.title}</strong>
                    {!hideSubtitle && <span>{item.subtitle || item.meta}</span>}
                  </button>
                  <div className="dashboard-queue-status">
                    <StatusBadge tone={queueTone[item.type]}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
                      {item.categoryLabel}
                    </StatusBadge>
                    <span>{item.meta}</span>
                  </div>
                  <div className="dashboard-queue-owner">
                    {owner?.avatarUrl ? (
                      <Avatar name={ownerName} src={owner.avatarUrl} size="small" />
                    ) : (
                      <span className={`crm-owner-avatar w-7 h-7 basis-7 text-[10px] ${getOwnerAvatarTone(ownerName)}`} title={ownerName} aria-label={ownerName}>
                        {getOwnerInitials(ownerName)}
                      </span>
                    )}
                  </div>
                  <div className="dashboard-queue-actions">
                    {['overdue', 'due_soon'].includes(item.type) && onUpdateTask ? <>
                      <button type="button" className="dashboard-text-button" disabled={busy} onClick={() => completeTask(item)}>
                        {busy ? 'Saving…' : isRecurringTask(item.raw || item) ? 'Update cycle' : 'Done'}<CheckCircle2 size={15} aria-hidden="true" />
                      </button>
                      <button type="button" className="dashboard-icon-button" disabled={busy} onClick={() => snoozeTask(item)}
                        aria-label={'Reschedule ' + item.title + ' by two days'} title="Reschedule +2 days"><RotateCcw size={15} aria-hidden="true" /></button>
                    </> : item.type === 'approval' && isManagerView && item.raw?.stageGateCheckId && onApproveStageGateCheck ? <>
                      {onRejectStageGateCheck && <button type="button" className="dashboard-action-reject" disabled={busy} onClick={() => rejectTask(item)} aria-label={'Reject: ' + item.title}>
                        <XCircle size={14} aria-hidden="true" />Reject</button>}
                      <button type="button" className="dashboard-action-approve" disabled={busy} onClick={() => approveTask(item)} aria-label={'Approve: ' + item.title}>
                        <ShieldCheck size={14} aria-hidden="true" />{busy ? 'Saving…' : 'Approve'}</button>
                    </> : <button type="button" className="dashboard-text-button" onClick={() => handleItemClick(item)}>Inspect <ArrowRight size={15} aria-hidden="true" /></button>}
                  </div>
                </li>;
              })}
            </ul>
          </> : !showingNoMovement && <DashboardEmptyState title="All clear in this queue" icon={CheckCircle2}>No items in this category need attention.</DashboardEmptyState>}
        </> : activityItems.length ? <ul className="dashboard-activity-list">
          {activityItems.map(activity => <li key={activity.id}><span className="dashboard-activity-icon"><Clock size={16} aria-hidden="true" /></span>
            <div><strong>{activity.type}</strong><p>{activity.description}</p><span>{activity.authorName}{activity.timestamp ? ' · ' + formatDate(activity.timestamp) : ''}</span></div>
          </li>)}
        </ul> : <DashboardEmptyState title="No activity recorded yet" icon={Clock}>Calls, emails and customer updates will appear here.</DashboardEmptyState>}
      <div className="dashboard-pagination"><RecordPagination page={page} retryLabel="Try again" label={activeViewMode === 'queue' ? 'work items' : 'activities'} /></div>
      </div>
    </DashboardPanel>
  );

  return <div className="crm-dashboard">
    <div className="dashboard-welcome">
      <div>
        <h1>{greeting}, {firstName}</h1>
        <p>{isManagerView ? 'Team pipeline conversion, rep pacing, and escalations.' : 'Your daily follow-ups, target pace, and deal health.'}</p>
      </div>
      <div className="dashboard-welcome-actions">
        {isManagerView && onChangeDashboardSource && (
          <div ref={sourceTabsRef} className="dashboard-source-switch" role="group" aria-label="Filter metrics by lead source">
            {sourceTabBox.ready && (
              <span
                aria-hidden="true"
                className="dashboard-source-indicator"
                style={{
                  width: `${sourceTabBox.width}px`,
                  transform: `translateX(${sourceTabBox.left}px)`,
                }}
              />
            )}
            {SOURCE_OPTIONS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={dashboardSource === key} onClick={() => onChangeDashboardSource(key)}>
                {label}
              </button>
            ))}
          </div>
        )}
        {isManagerView && (
          <button type="button" className="crm-expand-btn crm-expand-btn--secondary" onClick={checkRenewals}
            disabled={checkingRenewals || !onTriggerRenewalCheck} aria-label="Check recurring order cycles" title="Check recurring order cycles">
            <RefreshCw aria-busy={checkingRenewals} aria-hidden="true" />
            <span>{checkingRenewals ? 'Checking…' : 'Renewal cycle'}</span>
          </button>
        )}
        <button type="button" className="crm-expand-btn crm-expand-btn--primary" onClick={onOpenLeadModal} aria-label="Add lead" title="Add lead">
          <Plus aria-hidden="true" />
          <span>Add lead</span>
        </button>
      </div>
    </div>

    {isAdminView ? (
      <>
        <div className="dashboard-metrics" aria-label="Admin Business Health overview">
          <MetricCard label="Active pipeline" value={compactMoney(totalPipelineValue)} title={money(totalPipelineValue)}
            context={`${activeDealCount} ${activeDealCount === 1 ? 'active deal' : 'active deals'} · ${sourceLabel}`} icon={Wallet}
            onClick={() => onNavigateTab('pipeline', pipelineId)} />
          <MetricCard label="Won vs. monthly target" value={compactMoney(monthlyWonRevenue)} title={money(monthlyWonRevenue)}
            context={teamTargetProgress
              ? `${monthlyWonCount} won · ${Math.round(teamTargetProgress.percent)}% of target (${winRate}% win rate)`
              : `${monthlyWonCount} won · No monthly target set (${winRate}% win rate)`}
            icon={Trophy}
            progress={teamTargetProgress} />
          <MetricCard label="Deals at risk" value={atRiskCount > 0 ? compactMoney(totalAtRiskValue) : '₹0'}
            title={money(totalAtRiskValue)}
            context={atRiskCount > 0 ? `${atRiskCount} stalled (≥10d idle or past close)` : 'No stalled or past-due deals'}
            icon={AlertTriangle} danger={atRiskCount > 0}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('stale'); }} />
          <MetricCard label="Renewals due" value={(summary.renewalsDueCount || 0).toLocaleString()}
            context={compactMoney(summary.renewalsDueValue || 0) + ' recurring pipeline'}
            icon={RefreshCw}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('renewals'); }} />
        </div>

        <div className="dashboard-grid">
          {renderQueuePanel('Governance & Escalations', 'Pending stage approvals and silent-deal alerts')}
          <DashboardPanel title="Stage Conversion & Aging Funnel" description={'Conversion & days stuck · ' + sourceLabel} className="dashboard-pipeline"
            action={<StatusBadge tone={winRate > 0 ? 'success' : 'info'}>{winRate}% win rate</StatusBadge>}>
            {stageRows.length ? <ul className="dashboard-stage-list">
              {stageRows.map(({ stage, count, value, avgDaysInStage, stuckCount }) => {
                const pct = Math.round((count / totalFunnelCount) * 100);
                return <li key={stage.id} className={count === 0 ? 'is-empty' : ''} title={stage.name + ': ' + count + ' deals · ' + money(value)}>
                  <span className="dashboard-stage-name flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{stage.name}</span>
                    {stuckCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('pipeline', pipelineId)}
                        className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-[var(--warning-bg)] text-[var(--warning-text)] border border-[var(--warning-border)] hover:opacity-80 cursor-pointer"
                      >
                        {stuckCount} stuck &gt;7d
                      </button>
                    )}
                  </span>
                  <span className="dashboard-stage-track" aria-hidden="true"><span style={{ transform: `scaleX(${pct / 100})`, backgroundColor: stage.category === 'Won' ? 'var(--success)' : (stage.color && stage.color.toLowerCase() !== '#ffffff' ? stage.color : 'var(--primary)') }} /></span>
                  <strong>{count} ({pct}%){avgDaysInStage > 0 ? ` · ${avgDaysInStage}d` : ''}</strong>
                </li>;
              })}
            </ul> : <DashboardEmptyState title="No pipeline stages yet" icon={Layers}>Your configured stages will appear here.</DashboardEmptyState>}
            <div className="dashboard-panel-footer"><span>{/pipeline$/i.test(availablePipelines[0]?.name || '') ? availablePipelines[0].name : `${availablePipelines[0]?.name || 'Sales'} pipeline`} · % of deals</span><button type="button" className="dashboard-text-button" onClick={() => onNavigateTab('reports')}>Deep analytics <ArrowRight size={16} aria-hidden="true" /></button></div>
          </DashboardPanel>
        </div>

        <div className="dashboard-table-section">
          <DashboardPanel title="Rep Attainment & 2-Day SLA Scorecard" description="Monthly won revenue vs target, follow-up SLA health, and recurring renewals"
            action={<button type="button" className="dashboard-text-button" onClick={() => onNavigateTab('employees')}>Manage targets <ArrowRight size={15} aria-hidden="true" /></button>}>
            {repPacingRows.length > 0 ? <div className="dashboard-table-wrap">
              <table className="dashboard-pacing-table">
                <thead>
                  <tr>
                    <th>Sales Rep</th>
                    <th className="is-num">Assigned Leads</th>
                    <th className="is-num">Open Deals</th>
                    <th className="is-num">Won (Month) vs Target</th>
                    <th className="is-num">2-Day SLA</th>
                    <th className="is-num">Rebuys Due</th>
                  </tr>
                </thead>
                <tbody>
                  {repPacingRows.map(({ rep, stat }) => {
                    const target = Number(rep.monthlyTarget ?? stat.monthlyTarget) || 0;
                    const wonMonth = Number(stat.monthlyWonRevenue || 0);
                    const pct = target > 0 ? Math.round((wonMonth / target) * 100) : null;
                    const overdueCount = Number(stat.overdueCount || 0);
                    const onTrackCount = Number(stat.slaOnTrackCount || 0);
                    const slaTotal = onTrackCount + overdueCount;
                    const slaPct = slaTotal > 0 ? Math.round((onTrackCount / slaTotal) * 100) : 100;
                    const rebuysDue = Number(stat.rebuysDueCount || 0);
                    return <tr key={rep.id}>
                      <td><div className="dashboard-rep-cell"><Avatar name={rep.name} src={rep.avatarUrl} size="small" /><div><strong>{rep.name}{rep.role !== 'Sales Rep' && <span className="ml-1.5 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] font-mono font-semibold text-[var(--ink-muted)]">{rep.role === 'Manager' ? 'Coordinator' : rep.role}</span>}</strong><small>{rep.email}</small></div></div></td>
                      <td className="is-num">{Number(stat.leads || 0).toLocaleString()}</td>
                      <td className="is-num">{Number(stat.deals || 0).toLocaleString()} ({compactMoney(stat.value || 0)})</td>
                      <td className="is-num">
                        {compactMoney(wonMonth)}
                        {target > 0 && <> / {compactMoney(target)} <StatusBadge tone={pct >= 100 ? 'success' : 'info'}>{pct}%</StatusBadge></>}
                      </td>
                      <td className="is-num"><StatusBadge tone={overdueCount > 0 ? (slaPct < 85 ? 'danger' : 'warning') : 'success'}>{slaPct}%{overdueCount > 0 ? ` · ${overdueCount} overdue` : ''}</StatusBadge></td>
                      <td className="is-num">{rebuysDue > 0 ? rebuysDue + ' due' : '0'}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div> : <DashboardEmptyState title="No active sales reps yet" icon={Users2}>Add a Sales Rep in Team & workload to track pacing here.</DashboardEmptyState>}
          </DashboardPanel>
        </div>
      </>
    ) : isCoordinatorView ? (
      <>
        <div className="dashboard-metrics" aria-label="Coordinator Operations overview">
          <MetricCard label="Pending approvals" value={(counts.approval || 0).toLocaleString()}
            context="Stage requests awaiting sign-off" icon={ShieldCheck}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('approvals'); }} />
          <MetricCard label="Overdue & no-movement" value={((counts.overdue || 0) + (summary.noMovementCount || 0)).toLocaleString()}
            context={(counts.overdue || 0) + ' overdue · ' + (summary.noMovementCount || 0) + ' no-movement'}
            icon={AlertTriangle} danger={(counts.overdue || 0) + (summary.noMovementCount || 0) > 0}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('overdue'); }} />
          <MetricCard label="Renewals due" value={(summary.renewalsDueCount || 0).toLocaleString()}
            context={compactMoney(summary.renewalsDueValue || 0) + ' repeat cycle due'} icon={RefreshCw}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('renewals'); }} />
          <MetricCard label="Team pipeline value" value={compactMoney(totalPipelineValue)} title={money(totalPipelineValue)}
            context={`${activeDealCount} ${activeDealCount === 1 ? 'active opportunity' : 'active opportunities'} · ${sourceLabel}`} icon={Wallet} />
        </div>

        <div className="dashboard-grid">
          {renderQueuePanel('Coordinator Action Queue', 'Verify rep stage checks and clear overdue or stalled follow-ups')}
          <DashboardPanel title="Stage Bottlenecks & Funnel" description={'Current stage distribution · ' + sourceLabel} className="dashboard-pipeline"
            action={<StatusBadge tone={winRate > 0 ? 'success' : 'info'}>{winRate}% win rate</StatusBadge>}>
            {stageRows.length ? <ul className="dashboard-stage-list">
              {stageRows.map(({ stage, count, value, stuckCount }) => {
                const pct = Math.round((count / totalFunnelCount) * 100);
                return <li key={stage.id} className={count === 0 ? 'is-empty' : ''} title={stage.name + ': ' + count + ' deals · ' + money(value)}>
                  <span className="dashboard-stage-name flex items-center gap-1.5 min-w-0">
                    <span className="truncate">{stage.name}</span>
                    {stuckCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('pipeline', pipelineId)}
                        className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-mono font-semibold bg-[var(--warning-bg)] text-[var(--warning-text)] border border-[var(--warning-border)] hover:opacity-80 cursor-pointer"
                      >
                        {stuckCount} stuck &gt;7d
                      </button>
                    )}
                  </span>
                  <span className="dashboard-stage-track" aria-hidden="true"><span style={{ transform: `scaleX(${pct / 100})`, backgroundColor: stage.category === 'Won' ? 'var(--success)' : (stage.color && stage.color.toLowerCase() !== '#ffffff' ? stage.color : 'var(--primary)') }} /></span>
                  <strong>{count} ({pct}%)</strong>
                </li>;
              })}
            </ul> : <DashboardEmptyState title="No pipeline stages yet" icon={Layers}>Your configured stages will appear here.</DashboardEmptyState>}
            <div className="dashboard-panel-footer"><span>{availablePipelines[0]?.name || 'Sales'} pipeline</span><button type="button" className="dashboard-text-button" onClick={() => onNavigateTab('pipeline', pipelineId)}>View board <ArrowRight size={16} aria-hidden="true" /></button></div>
          </DashboardPanel>
        </div>

        <div className="dashboard-table-section">
          <DashboardPanel title="Rep Follow-Up SLA & Rebuy Queue" description="Monitor daily 2-day SLA compliance and due repeat orders across reps"
            action={<button type="button" className="dashboard-text-button" onClick={() => onNavigateTab('tasks')}>Open tasks <ArrowRight size={15} aria-hidden="true" /></button>}>
            {repPacingRows.length > 0 ? <div className="dashboard-table-wrap">
              <table className="dashboard-pacing-table">
                <thead>
                  <tr>
                    <th>Sales Rep</th>
                    <th className="is-num">Assigned Leads</th>
                    <th className="is-num">Open Deals</th>
                    <th className="is-num">Overdue Tasks</th>
                    <th className="is-num">Rebuys Due</th>
                  </tr>
                </thead>
                <tbody>
                  {repPacingRows.map(({ rep, stat }) => {
                    const overdueCount = Number(stat.overdueCount || 0);
                    const rebuysDue = Number(stat.rebuysDueCount || 0);
                    return <tr key={rep.id}>
                      <td><div className="dashboard-rep-cell"><Avatar name={rep.name} src={rep.avatarUrl} size="small" /><div><strong>{rep.name}{rep.role !== 'Sales Rep' && <span className="ml-1.5 rounded bg-[var(--surface-muted)] px-1.5 py-0.5 text-[9px] font-mono font-semibold text-[var(--ink-muted)]">{rep.role === 'Manager' ? 'Coordinator' : rep.role}</span>}</strong><small>{rep.email}</small></div></div></td>
                      <td className="is-num">{Number(stat.leads || 0).toLocaleString()}</td>
                      <td className="is-num">{Number(stat.deals || 0).toLocaleString()} ({compactMoney(stat.value || 0)})</td>
                      <td className="is-num">{overdueCount > 0 ? <StatusBadge tone="danger">{overdueCount} overdue</StatusBadge> : <StatusBadge tone="success">On track</StatusBadge>}</td>
                      <td className="is-num">{rebuysDue > 0 ? rebuysDue + ' due' : '0'}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </div> : <DashboardEmptyState title="No active sales reps yet" icon={Users2}>Add a Sales Rep in Team & workload to track SLA here.</DashboardEmptyState>}
          </DashboardPanel>
        </div>
      </>
    ) : (
      <>
        <div className="dashboard-metrics" aria-label="My Desk overview">
          <MetricCard label="My pipeline value" value={compactMoney(totalPipelineValue)} title={money(totalPipelineValue)}
            context={`${activeDealCount} ${activeDealCount === 1 ? 'active opportunity' : 'active opportunities'}`} icon={Wallet} />
          <MetricCard label="Revenue won (month)" value={compactMoney(monthlyWonRevenue)} title={money(monthlyWonRevenue)}
            context={monthlyWonCount + ' closed won this month'} icon={Trophy} progress={repTargetProgress} />
          <MetricCard label="Due within 2 days" value={(summary.dueSoonCount || 0).toLocaleString()}
            context="Default 2-day follow-up SLA" icon={CalendarClock}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('due_soon'); }} />
          <MetricCard label="Overdue follow-ups" value={(summary.myOverdueCount ?? counts.overdue ?? 0).toLocaleString()}
            context={(summary.myOverdueCount ?? counts.overdue) ? 'Needs your attention now' : 'Your follow-ups are on track'}
            icon={Clock} danger={(summary.myOverdueCount ?? counts.overdue ?? 0) > 0}
            onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('overdue'); }} />
        </div>

        <div className="dashboard-grid">
          {renderQueuePanel('My Follow-up Queue', 'Overdue, due soon, and repeat rebuy follow-ups in one list')}
          <div className="dashboard-side-stack">
            <DashboardPanel title="Open Deals Health" description="Spots silent deals, idle days, and missing next steps"
              action={<button type="button" className="dashboard-text-button" onClick={() => onNavigateTab('pipeline', pipelineId)}>View board <ArrowRight size={15} aria-hidden="true" /></button>}>
              {openDealsHealth.length > 0 ? <div className="dashboard-health-list">
                {openDealsHealth.map(({ deal, health }) => (
                  <button key={deal.id} type="button" className="dashboard-health-row" onClick={() => onOpenDrawer ? onOpenDrawer('deal', deal) : onNavigateTab('pipeline')}>
                    <div className="dashboard-health-main">
                      <strong>{deal.title}</strong>
                      <span>{deal.stageName} · {compactMoney(deal.value)} · {health.idleDays != null ? health.idleDays + 'd idle' : 'New'} · {health.nextLabel}</span>
                    </div>
                    <StatusBadge tone={health.tone}>{health.badge}</StatusBadge>
                  </button>
                ))}
              </div> : <DashboardEmptyState title="No active deals yet" icon={Layers}>Deals you own will surface idle and next-step alerts here.</DashboardEmptyState>}
            </DashboardPanel>

            <DashboardPanel title="Today’s Outreach & Rebuys" description="Recorded activity today" action={<StatusBadge>Today</StatusBadge>}>
              <dl className="dashboard-outreach-list">
                {[[Phone, 'Outbound calls', summary.outboundCalls], [Mail, 'Outbound emails', summary.outboundEmails], [Package, 'Samples dispatched', summary.samplesSent]].map(([Icon, label, count]) => <div key={label}>
                  <dt><Icon size={17} strokeWidth={1.7} aria-hidden="true" />{label}</dt><dd>{(count || 0).toLocaleString()}</dd>
                </div>)}
              </dl>
              <button type="button" className={'dashboard-renewal-note' + (summary.renewalsDueCount ? ' has-renewals' : '')}
                onClick={() => { setActiveViewMode('queue'); setActiveQueueFilter('renewals'); }}>
                <RefreshCw size={17} aria-hidden="true" /><span>{summary.renewalsDueCount ? `${summary.renewalsDueCount} ${summary.renewalsDueCount === 1 ? 'recurring order needs' : 'recurring orders need'} follow-up` : 'No recurring orders due'}</span><ArrowRight size={16} aria-hidden="true" />
              </button>
            </DashboardPanel>
          </div>
        </div>
      </>
    )}

    <div className="dashboard-footer">
      <span>{isManagerView ? 'Team Pulse · All pipelines' : 'My Desk · Assigned pipeline'}</span>
      <span>{(summary.totalLeads || 0).toLocaleString()} leads · {(summary.outboundLeadsCount || 0).toLocaleString()} outbound</span>
    </div>

    {rejectingItem && (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Reject stage change request"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        onKeyDown={(e) => { if (e.key === 'Escape') setRejectingItem(null); }}
      >
        <form onSubmit={submitRejectTask} className="w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl space-y-3.5">
          <div>
            <h2 className="text-sm font-bold text-[var(--ink)]">Reject stage request</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)] truncate">{rejectingItem.title}</p>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-[var(--ink)]">Reason</span>
            <input
              autoFocus
              type="text"
              maxLength={300}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Requirements incomplete"
              className="w-full min-h-9 rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs text-[var(--ink)] focus:border-[var(--primary)] focus:outline-none"
            />
          </label>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRejectingItem(null)}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--danger)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
            >
              Reject
            </button>
          </div>
        </form>
      </div>
    )}
  </div>;
};
