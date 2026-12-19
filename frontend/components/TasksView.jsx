import { TasksSkeleton } from './skeletons/TasksSkeleton.jsx';
import { useRecordsPage } from '../hooks/useRecordsPage.js';
import { useUrlRecordsPage } from '../hooks/useUrlRecordsPage.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';
import { RecordPagination } from './RecordPagination.jsx';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import React, { useState, useMemo, useRef } from 'react';
import { 
  CheckSquare, 
  Plus, 
  Calendar, 
  CheckCircle2, 
  Trash2, 
  X, 
  ShieldAlert, 
  UserCheck, 
  FileText, 
  ThumbsUp, 
  ThumbsDown, 
  Clock, 
  ArrowRight, 
  AlertCircle,
  CheckCircle,
  Filter,
  Check
} from 'lucide-react';
import { formatDate, formatDateTime, getLocalDateInputValue, getLocalDateInputValueAfterDays, isMockTask, STAGE_CRITERIA, stageTransitionKey } from '../utils/crmHelpers.js';
import { isRecurringTask } from '../../shared/leadRecurrence.js';
import { allowedStageTargets, isLostStage } from '../../backend/constants/stageConstants.js';

const FOLLOW_UP_LOST_REASONS = [
  'Budget mismatch',
  'No decision-maker access',
  'Losing to competitor',
  'Slow internal process',
  'Technical fit issue',
  'Went silent',
];

export const TasksView = ({
  revision = 0,
  branding = {},
  users = [],
  leads = [],
  deals = [],
  stages = [],
  currentUser,
  onCreateTask,
  onUpdateTask,
  onUpdateLeadFollowUpTask,
  onOpenRecurringTask,
  onDeleteTask,
  onApproveStageGateCheck,
  onRejectStageGateCheck
}) => {
  // Dual-Queue primary tab: 'followups' | 'approvals'
  const [activeQueue, setActiveQueue] = useUrlParamState('queue', 'followups');
  const [activeScope, setActiveScope] = useUrlParamState('scope', 'my');
  const [typeFilter, setTypeFilter] = useUrlParamState('type', 'All');
  const [showCompletedValue, setShowCompletedValue] = useUrlParamState('completed', 'false');
  const showCompleted = showCompletedValue === 'true';
  const setShowCompleted = value => setShowCompletedValue(String(value));

  // Modal State for New Task
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [followUpBucket, setFollowUpBucket] = useState('all');
  const [updatingTask, setUpdatingTask] = useState(null);
  const [followUpUpdateForm, setFollowUpUpdateForm] = useState({
    contactDone: true,
    targetStageId: '',
    answers: {},
    note: '',
    lostReason: FOLLOW_UP_LOST_REASONS[0],
  });
  const [isSubmittingFollowUp, setIsSubmittingFollowUp] = useState(false);
  const [followUpSubmitError, setFollowUpSubmitError] = useState('');
  const [approvalFollowUpDates, setApprovalFollowUpDates] = useState({});
  const defaultApprovalFollowUpDate = getLocalDateInputValueAfterDays(2);
  const [formData, setFormData] = useState({
    title: '',
    dueDate: getLocalDateInputValue(),
    type: 'Call',
    linkedType: 'Contact',
    linkedId: '',
    ownerId: currentUser?.id || '',
    status: 'pending'
  });

  const todayStr = getLocalDateInputValue();
  const isManagerOrAdmin = currentUser?.role === 'Admin' || ['Coordinator', 'Manager'].includes(currentUser?.role);
  const effectiveQueue = isManagerOrAdmin ? activeQueue : 'followups';
  const queueTabsRef = useRef(null);
  const queueTabBox = useSlidingIndicator(queueTabsRef, effectiveQueue);

  const showMockData = typeof window !== 'undefined' && localStorage.getItem('crm.showMockData') === 'true';
  const [searchQuery, setSearchQuery] = useUrlParamState('q', '', { replace: true });
  const taskPage = useUrlRecordsPage('tasks', { q: searchQuery,
    owner: activeScope === 'my' ? currentUser?.id : 'All',
    queue: effectiveQueue, type: effectiveQueue === 'followups' ? typeFilter : 'All',
    showCompleted: String(showCompleted),
    showMockData: String(showMockData),
  }, revision, true);
  const page = taskPage;
  const tasks = useMemo(() => {
    return showMockData ? taskPage.items : taskPage.items.filter(task => !isMockTask(task));
  }, [taskPage.items, showMockData]);
  const pendingApprovals = isManagerOrAdmin ? tasks.filter(task => task.type === 'Approval' || task.stageGateCheckId) : [];

  // --- 2. Rep Follow-ups (Excluding Stage Gate Approvals) ---
  const repFollowups = useMemo(() => {
    return tasks.filter(t => t.type !== 'Approval' && !t.stageGateCheckId);
  }, [tasks]);

  const dueWindowDays = Number.isInteger(branding?.recurringFollowUpDueDays) ? branding.recurringFollowUpDueDays : 2;
  const duePeriodEndStr = getLocalDateInputValueAfterDays(dueWindowDays);

  const filteredFollowups = useMemo(() => {
    return repFollowups.filter(t => {
      if (t.id?.startsWith('recurrence-review:')) return false;
      const matchesScope = activeScope === 'my' ? t.ownerId === currentUser?.id : true;
      const matchesType = typeFilter === 'All' || t.type === typeFilter;
      return matchesScope && matchesType;
    });
  }, [repFollowups, activeScope, currentUser, typeFilter]);

  const isPreCycleReminder = t => /^recurrence:[^:]+:\d{4}-\d{2}-\d{2}:\d+$/.test(t.id || '');

  // Grouped Follow-ups by Urgency (1: Overdue past 2-day window, 2: Current Due, 3: Upcoming)
  const overdueTasks = useMemo(() => {
    return filteredFollowups.filter(t => !isPreCycleReminder(t) && ['pending', 'overdue'].includes(t.status) && (t.status === 'overdue' || t.dueDate?.split('T')[0] < todayStr));
  }, [filteredFollowups, todayStr]);

  const dueTodayTasks = useMemo(() => {
    return filteredFollowups.filter(t => {
      if (isPreCycleReminder(t)) return false;
      const due = t.dueDate?.split('T')[0];
      return t.status === 'pending' && Boolean(due) && due >= todayStr && due <= duePeriodEndStr;
    });
  }, [filteredFollowups, todayStr, duePeriodEndStr]);

  const upcomingTasks = useMemo(() => {
    return filteredFollowups.filter(t => {
      if (isPreCycleReminder(t)) return ['pending', 'overdue'].includes(t.status);
      const due = t.dueDate?.split('T')[0];
      return t.status === 'pending' && (!due || due > duePeriodEndStr);
    });
  }, [filteredFollowups, duePeriodEndStr]);

  const completedTasks = useMemo(() => {
    return filteredFollowups.filter(t => t.status === 'completed');
  }, [filteredFollowups]);

  // Pending approval count
  const pendingApprovalsCount = isManagerOrAdmin ? (taskPage.facets?.approvals || 0) : 0;
  const totalPendingFollowups = taskPage.facets?.followups || 0;

  const getStageContextForTask = (task) => {
    if (!task) return { currentStage: null, targetStages: [] };
    const deal = task.linkedType === 'Deal'
      ? deals.find(d => d.id === task.linkedId)
      : deals.find(d => d.leadId === task.linkedId && !d.isRebuy) || deals.find(d => d.leadId === task.linkedId);
    const orderedStages = [...stages].sort((a, b) => a.order - b.order);
    const currentStage = deal
      ? orderedStages.find(s => s.id === deal.stageId)
      : orderedStages.find(s => s.pipelineId === 'pipeline-sales' && s.order === 1) || orderedStages[0];
    if (!currentStage) return { currentStage: null, targetStages: [] };
    return { currentStage, targetStages: allowedStageTargets(currentStage, orderedStages) };
  };

  const handleOpenUpdateTask = (task) => {
    const { targetStages: targets } = getStageContextForTask(task);
    const defaultForward = targets.find(s => !isLostStage(s)) || targets[0];
    setUpdatingTask(task);
    setFollowUpSubmitError('');
    setFollowUpUpdateForm({
      contactDone: true,
      targetStageId: defaultForward?.id || '',
      answers: {},
      note: '',
      lostReason: FOLLOW_UP_LOST_REASONS[0],
    });
  };

  const handleSubmitFollowUpUpdate = async (e) => {
    e.preventDefault();
    if (!updatingTask || !onUpdateLeadFollowUpTask || isSubmittingFollowUp) return;
    setIsSubmittingFollowUp(true);
    setFollowUpSubmitError('');
    try {
      await onUpdateLeadFollowUpTask(updatingTask.id, {
        contactDone: followUpUpdateForm.contactDone,
        targetStageId: followUpUpdateForm.targetStageId || null,
        answers: followUpUpdateForm.answers || {},
        note: followUpUpdateForm.note,
        lostReason: followUpUpdateForm.lostReason,
      });
      setUpdatingTask(null);
    } catch (err) {
      setFollowUpSubmitError(err.message || 'Unable to update follow-up task');
    } finally {
      setIsSubmittingFollowUp(false);
    }
  };

  // Handlers
  const handleOpenAdd = () => {
    setFormData({
      title: '',
      dueDate: todayStr,
      type: 'Call',
      linkedType: 'Contact',
      linkedId: '',
      ownerId: currentUser?.id || '',
      status: 'pending'
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title) return;
    await onCreateTask(formData);
    setIsModalOpen(false);
  };

  const handleToggleStatus = async (task) => {
    if (isRecurringTask(task)) return onOpenRecurringTask?.(task);
    const nextStatus = task.status === 'pending' ? 'completed' : 'pending';
    await onUpdateTask(task.id, { status: nextStatus });
  };

  const handleApproveCheck = async (task) => {
    const targetId = task.stageGateCheckId;
    if (!targetId || !onApproveStageGateCheck) return;
    const nextFollowUpDate = approvalFollowUpDates[task.id] || defaultApprovalFollowUpDate;
    try { await onApproveStageGateCheck(targetId, currentUser, nextFollowUpDate); }
    catch { /* The parent reports the error and refreshes stale approval data. */ }
  };

  const handleRejectCheck = async (task) => {
    const targetId = task.stageGateCheckId;
    if (!targetId || !onRejectStageGateCheck) return;
    const reason = window.prompt("Enter rejection reason for this stage change request:", "Requirements incomplete");
    if (reason === null) return;
    const nextFollowUpDate = approvalFollowUpDates[task.id] || defaultApprovalFollowUpDate;
    try { await onRejectStageGateCheck(targetId, currentUser, reason, nextFollowUpDate); }
    catch { /* The parent reports the error and refreshes stale approval data. */ }
  };

  // Helper renderer for a standard rep task card
  const renderTaskCard = (task, isOverdue = false, isDueToday = false) => {
    const isDone = task.status === 'completed';

    return (
      <div
        key={task.id}
        className={`p-4 bg-[var(--surface)] border rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-[transform,opacity] shadow-sm ${
          isDone 
            ? 'border-[var(--border)] opacity-60 bg-[var(--canvas)]' 
            : isOverdue 
            ? 'border-[var(--danger-border)] bg-[var(--danger-bg)]/50' 
            : isDueToday 
            ? 'border-[var(--warning-border)] bg-[var(--warning-bg)]/50' 
            : 'border-[var(--border)] hover:border-[var(--primary)]'
        }`}
      >
        <div className="flex items-start gap-3 flex-1 min-w-0">
          {!isRecurringTask(task) && <button
            onClick={() => handleToggleStatus(task)}
            aria-label={isDone ? `Mark "${task.title}" as incomplete` : `Mark "${task.title}" as complete`}
            className={`mt-0.5 p-1 rounded-lg border transition-colors shrink-0 ${
              isDone 
                ? 'bg-[var(--success)] text-white border-[var(--success-border)]' 
                : 'border-[var(--border)] bg-[var(--canvas)] hover:border-[var(--primary)] text-[var(--ink-muted)]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          </button>}

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className={`font-display text-xs font-bold truncate ${isDone ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'}`}>
                {task.title}
              </h4>

              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold border bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary-border)]">
                {task.type}
              </span>
            </div>

            {task.linkedTitle && (
              <p className="text-[11px] text-[var(--ink-muted)]">
                Linked: <span className="text-[var(--primary)] font-semibold">{task.linkedTitle}</span>
              </p>
            )}

            {(task.note || task.description) && (
              <p className="text-[11px] text-[var(--ink)] bg-[var(--canvas)] border border-[var(--border)] px-2.5 py-1.5 rounded-lg italic font-medium mt-1">
                "{task.note || task.description}"
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs shrink-0 self-end sm:self-center">
          <div className="text-right">
            <div className={`font-mono font-bold flex items-center justify-end gap-1 ${
              isOverdue ? 'text-[var(--danger)]' : isDueToday ? 'text-[var(--warning)]' : 'text-[var(--success)]'
            }`}>
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{formatDate(task.dueDate)}</span>
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] font-medium">Assigned: {task.ownerName || 'Rep'}</div>
          </div>

          {isRecurringTask(task) ? <button type="button" onClick={() => onOpenRecurringTask?.(task)}
            className="min-h-10 rounded-lg border border-[var(--primary-border)] px-3 py-2 text-xs font-semibold text-[var(--primary)]">
            {task.recurringFollowUpId
              ? task.ownerId === currentUser?.id ? 'Complete follow-up' : 'View follow-up'
              : 'Update cycle'}
          </button> : <>
            {['pending', 'overdue'].includes(task.status) && ['Lead', 'Deal'].includes(task.linkedType) && onUpdateLeadFollowUpTask && (
              <button
                type="button"
                onClick={() => handleOpenUpdateTask(task)}
                className="min-h-9 rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] hover:bg-[#E1EFF5] px-3 py-1.5 text-xs font-semibold text-[var(--primary)] transition-colors"
              >
                Update task
              </button>
            )}
            <button
              onClick={() => onDeleteTask(task.id)}
              aria-label={`Delete task ${task.title}`}
              className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--danger)] hover:bg-[var(--danger-bg)] rounded-lg transition-colors"
              title="Delete Task"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </>}
        </div>
      </div>
    );
  };

  if (page.loading) return <TasksSkeleton approvals={effectiveQueue === 'approvals'} />;

  return (
    <div className="p-3.5 sm:p-6 md:p-8 space-y-4 sm:space-y-6 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">
      <label className="block text-xs font-semibold text-[var(--ink-muted)]">
        Search tasks
        <input type="search" value={searchQuery} onChange={event => setSearchQuery(event.target.value)}
          className="mt-1 block w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[var(--ink)]" />
      </label>
      <RecordPagination page={page} label={effectiveQueue === 'approvals' ? 'approval requests' : 'tasks'} />
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--surface)] border border-[var(--border)] p-4 sm:p-6 rounded-xl shadow-sm">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-[var(--primary)]" aria-hidden="true" />
            <span>Tasks & Approvals Command Center</span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1 font-medium">
            Daily rep follow-up queue and coordinator stage-gate qualification reviews
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          aria-label="Create a new task"
          className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
        >
          <Plus className="w-4 h-4 text-white" aria-hidden="true" />
          <span>New Task</span>
        </button>
      </div>

      {/* Primary Dual-Queue Tab Bar */}
      <div className="bg-[var(--surface)] border border-[var(--border)] p-2 rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-sm">
        
        {/* Queue Switcher */}
        <div ref={queueTabsRef} role="tablist" aria-label="Task Queues" className="relative flex items-center gap-2 p-1 bg-[var(--canvas)] rounded-xl border border-[var(--border)]">
          {queueTabBox.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-lg bg-[var(--surface)] shadow-xs transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)]"
              style={{
                width: `${queueTabBox.width}px`,
                transform: `translateX(${queueTabBox.left}px)`,
              }}
            />
          )}
          <button
            role="tab"
            id="tab-followups"
            aria-selected={effectiveQueue === 'followups'}
            aria-controls="panel-followups"
            onClick={() => setActiveQueue('followups')}
            className={`relative z-10 px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition-colors duration-150 ${
              effectiveQueue === 'followups'
                ? 'text-[var(--primary-ink,var(--primary))]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
            }`}
          >
            <CheckSquare className="w-4 h-4" aria-hidden="true" />
            <span>My Follow-ups</span>
            {totalPendingFollowups > 0 && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))] font-extrabold border border-[var(--primary-border)]">
                {totalPendingFollowups}
              </span>
            )}
          </button>

          {isManagerOrAdmin && (
            <button
              role="tab"
              id="tab-approvals"
              aria-selected={effectiveQueue === 'approvals'}
              aria-controls="panel-approvals"
              onClick={() => setActiveQueue('approvals')}
              className={`relative z-10 px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition-colors duration-150 ${
                effectiveQueue === 'approvals'
                  ? 'text-[var(--warning)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <ShieldAlert className="w-4 h-4 text-[var(--warning)]" aria-hidden="true" />
              <span>Coordinator Approvals</span>
              {pendingApprovalsCount > 0 && (
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-full bg-[var(--warning-bg)] text-[var(--warning)] font-extrabold border border-[var(--warning-border)]">
                  {pendingApprovalsCount}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Secondary Filters for Follow-ups Queue */}
        {effectiveQueue === 'followups' && (
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Scope Toggle */}
            <div className="flex items-center bg-[var(--canvas)] border border-[var(--border)] p-1 rounded-xl text-xs">
              <button
                onClick={() => setActiveScope('my')}
                className={`px-3 py-1 rounded-lg font-bold transition-colors ${
                  activeScope === 'my' ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                My Tasks
              </button>
              <button
                onClick={() => setActiveScope('team')}
                className={`px-3 py-1 rounded-lg font-bold transition-colors ${
                  activeScope === 'team' ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                Team View
              </button>
            </div>

            {/* Type Selector */}
            <select
              aria-label="Filter tasks by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
            >
              <option value="All">All Types</option>
              <option value="Call">Call</option>
              <option value="Email">Email</option>
              <option value="Meeting">Meeting</option>
              <option value="Sample Follow-up">Sample Follow-up</option>
              <option value="Renewal Check-in">Renewal Check-in</option>
            </select>
          </div>
        )}

      </div>

      {/* --- QUEUE PANEL 1: FOLLOW-UPS --- */}
      {effectiveQueue === 'followups' && (
        <div id="panel-followups" role="tabpanel" aria-labelledby="tab-followups" style={{ '--dir': -1 }} className="crm-tab-panel space-y-6">
          <div role="tablist" aria-label="Follow-up status tabs" className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: 'All Follow-ups', count: overdueTasks.length + dueTodayTasks.length + upcomingTasks.length },
              { id: 'due', label: 'Current Due', count: dueTodayTasks.length },
              { id: 'overdue', label: 'Overdue', count: overdueTasks.length },
              { id: 'upcoming', label: 'Upcoming', count: upcomingTasks.length },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={followUpBucket === tab.id}
                onClick={() => setFollowUpBucket(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                  followUpBucket === tab.id
                    ? tab.id === 'overdue'
                      ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                      : 'bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary-border)]'
                    : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:text-[var(--ink)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-white/80 border border-black/10">{tab.count}</span>
              </button>
            ))}
          </div>

          {/* Overdue Section */}
          {(followUpBucket === 'all' || followUpBucket === 'overdue') && overdueTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--danger-text)] flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Overdue Follow-ups ({overdueTasks.length})</span>
                </h3>
                <span className="text-[11px] font-mono text-[var(--danger-text)] font-semibold">Immediate attention needed</span>
              </div>
              <div className="space-y-2.5">
                {overdueTasks.map(t => renderTaskCard(t, true, false))}
              </div>
            </div>
          )}

          {followUpBucket === 'overdue' && overdueTasks.length === 0 && (
            <div className="crm-empty-enter bg-transparent p-8 text-center text-[var(--ink-muted)] text-xs font-medium">
              No overdue follow-up tasks.
            </div>
          )}

          {/* Current Due Section */}
          {(followUpBucket === 'all' || followUpBucket === 'due') && dueTodayTasks.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--warning-text)] flex items-center gap-1.5">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>Current Due ({dueTodayTasks.length})</span>
                </h3>
                <span className="text-[11px] font-mono text-[var(--warning-text)] font-semibold">{dueWindowDays > 0 ? `Today & ${dueWindowDays}-day due period` : 'Scheduled for completion today'}</span>
              </div>
              <div className="space-y-2.5">
                {dueTodayTasks.map(t => renderTaskCard(t, false, true))}
              </div>
            </div>
          )}

          {followUpBucket === 'due' && dueTodayTasks.length === 0 && (
            <div className="crm-empty-enter bg-transparent p-8 text-center text-[var(--ink-muted)] text-xs font-medium">
              No follow-up tasks currently due.
            </div>
          )}

          {/* Upcoming Section */}
          {(followUpBucket === 'all' || followUpBucket === 'upcoming') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)] flex items-center gap-1.5">
                <Calendar className="w-4 h-4" aria-hidden="true" />
                <span>Upcoming Follow-ups ({upcomingTasks.length})</span>
              </h3>
            </div>
            {upcomingTasks.length === 0 && (followUpBucket === 'upcoming' || (overdueTasks.length === 0 && dueTodayTasks.length === 0)) ? (
              <div className="crm-empty-enter bg-transparent p-8 text-center text-[var(--ink-muted)] text-xs font-medium">
                No active follow-ups in this queue. Great job!
              </div>
            ) : (
              <div className="space-y-2.5">
                {upcomingTasks.map(t => renderTaskCard(t, false, false))}
              </div>
            )}
          </div>
          )}

          {/* Completed Toggle Section */}
          {(taskPage.facets?.completed || 0) > 0 && (
            <div className="pt-2">
              <button
                onClick={() => setShowCompleted(!showCompleted)}
                className="text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center gap-1.5 transition-colors"
              >
                <span>{showCompleted ? 'Hide' : 'Show'} Completed Tasks ({taskPage.facets?.completed || 0})</span>
              </button>

              {showCompleted && (
                <div className="mt-3 space-y-2.5">
                  {completedTasks.map(t => renderTaskCard(t, false, false))}
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* --- QUEUE PANEL 2: STAGE-GATE APPROVALS --- */}
      {isManagerOrAdmin && effectiveQueue === 'approvals' && (
        <div id="panel-approvals" role="tabpanel" aria-labelledby="tab-approvals" style={{ '--dir': 1 }} className="crm-tab-panel space-y-4">
          
          <div className="flex items-center justify-between bg-[var(--warning-bg)] border border-[var(--warning-border)] p-4 rounded-xl text-xs text-[var(--warning-text)]">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Stage Gate Quality Governance:</strong> When a sales rep attempts to transition a deal into critical stages, a mandatory qualification check is submitted here for coordinator review.
              </span>
            </div>
            <span className="font-mono font-bold px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--warning-border)] shrink-0">
              {pendingApprovalsCount} Pending
            </span>
          </div>

          {pendingApprovals.length === 0 ? (
            <div className="crm-empty-enter bg-transparent p-8 text-center text-[var(--ink-muted)] text-xs font-medium">
              All stage gate qualification checks have been reviewed. No pending approvals in queue.
            </div>
          ) : (
            pendingApprovals.map(task => {
              const answerEntries = Object.entries(task.answers || {});
              const isDone = task.status === 'completed';

              return (
                <div
                  key={task.id}
                  className={`p-5 bg-[var(--surface)] border rounded-xl space-y-4 transition-[transform,opacity] shadow-sm ${
                    isDone
                      ? 'border-[var(--border)] bg-[var(--canvas)]/80'
                      : 'border-[var(--warning-border)] bg-[var(--warning-bg)]/20'
                  }`}
                >
                  {/* Top Bar / Metadata */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold font-mono flex items-center gap-1.5 ${
                        isDone
                          ? task.resolution === 'Rejected'
                            ? 'bg-[var(--danger-bg)] text-[var(--danger-text)] border-[var(--danger-border)]'
                            : 'bg-[var(--success-bg)] text-[var(--success-text)] border-[var(--success-border)]'
                          : 'bg-[var(--warning-bg)] text-[var(--warning-text)] border-[var(--warning-border)]'
                      }`}>
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {isDone
                            ? `Stage Gate ${task.resolution || 'Processed'}`
                            : 'Coordinator / Admin Approval Required'}
                        </span>
                      </span>

                      {task.fromStageName && task.targetStageName && (
                        <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)] font-mono">
                          <span className="font-semibold text-[var(--ink)]">{task.fromStageName}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          <span className="font-bold text-[var(--primary-700)]">{task.targetStageName}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs shrink-0 self-end sm:self-center">
                      <div className="text-right">
                        <div className="font-mono font-bold text-[var(--warning-text)] flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Submitted: {formatDateTime(task.submittedAt || task.dueDate)}</span>
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          Rep: <strong>{task.submittedByName || task.ownerName}</strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Main Title & Opportunity Title */}
                  <div>
                    <h4 className="font-display text-sm font-extrabold text-[var(--ink)]">
                      {task.title}
                    </h4>
                    {task.linkedTitle && (
                      <p className="text-xs text-[var(--ink-muted)] mt-0.5 font-medium">
                        Opportunity Deal: <strong className="text-[var(--primary)]">{task.linkedTitle}</strong>
                      </p>
                    )}
                  </div>

                  {/* Form Qualification Responses (Yes/No) */}
                  {answerEntries.length > 0 && (
                    <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs font-bold text-[var(--ink)] border-b border-[var(--border)] pb-1.5">
                        <span className="flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                          <span>Qualification Gate Questionnaire</span>
                        </span>
                        <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                          {answerEntries.filter(([, v]) => v).length} / {answerEntries.length} Passed
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-xs">
                        {answerEntries.map(([question, isPassed], idx) => (
                          <div
                            key={idx}
                            className={`flex items-start justify-between gap-2 p-2 rounded-lg border text-xs ${
                              isPassed
                                ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]'
                                : 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger)]'
                            }`}
                          >
                            <span className="font-medium">{question}</span>
                            <span className={`px-2 py-0.5 rounded text-[11px] font-mono font-extrabold shrink-0 ${
                              isPassed ? 'bg-[var(--success)] text-white' : 'bg-[var(--danger)] text-white'
                            }`}>
                              {isPassed ? 'YES' : 'NO'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Free-text Note / Rep Observations */}
                  <div className="bg-[var(--primary-subtle)] border border-[var(--primary-border)] rounded-xl p-3 text-xs space-y-1">
                    <span className="font-bold text-[var(--primary)] flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                      <UserCheck className="w-3.5 h-3.5 text-[var(--primary)]" aria-hidden="true" />
                      <span>Sales Rep Observations / Notes:</span>
                    </span>
                    <p className="text-[var(--ink)] italic font-medium">
                      "{task.note || task.repObservations || 'No specific observations noted by sales rep.'}"
                    </p>
                  </div>

                  {/* Coordinator / Admin Direct Approval Controls */}
                  {task.status === 'pending' && (
                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      {isManagerOrAdmin ? (
                        <>
                          <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)] font-semibold">
                            <span>Next Follow-up:</span>
                            <input
                              type="date"
                              value={approvalFollowUpDates[task.id] || defaultApprovalFollowUpDate}
                              onChange={e => setApprovalFollowUpDates(prev => ({ ...prev, [task.id]: e.target.value }))}
                              className="bg-[var(--canvas)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--ink)] font-mono focus:outline-none focus:border-[var(--primary-600)]"
                            />
                          </label>
                          <div className="flex items-center justify-end gap-3">
                            <button
                              type="button"
                              onClick={() => handleRejectCheck(task)}
                              disabled={!task.stageGateCheckId}
                              title={!task.stageGateCheckId ? 'This approval has no saved request. Refresh or resubmit it.' : undefined}
                              className="px-4 py-2 bg-[var(--surface)] hover:bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
                            >
                              <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reject With Reason</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleApproveCheck(task)}
                              disabled={!task.stageGateCheckId}
                              title={!task.stageGateCheckId ? 'This approval has no saved request. Refresh or resubmit it.' : undefined}
                              className="px-5 py-2 bg-[var(--success)] hover:bg-[#1C4530] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
                            >
                              <ThumbsUp className="w-3.5 h-3.5 text-white" aria-hidden="true" />
                              <span>Approve & Advance Stage</span>
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="text-xs text-[var(--warning)] bg-[var(--warning-bg)] border border-[var(--warning-border)] px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-[var(--warning)]" aria-hidden="true" />
                          <span>Submitted for Coordinator / Admin Review</span>
                        </div>
                      )}
                    </div>
                  )}

                  {isDone && (
                    <div className="pt-1 flex items-center justify-between text-xs text-[var(--ink-muted)] border-t border-[var(--border)]">
                      <span>
                        Status: <strong className="text-[var(--ink)]">{task.resolution || 'Completed'}</strong>
                        {task.reviewedByName && ` by ${task.reviewedByName}`}
                      </span>
                      {task.rejectionReason && (
                        <span className="text-[var(--danger-text)]">Reason: {task.rejectionReason}</span>
                      )}
                    </div>
                  )}

                </div>
              );
            })
          )}
        </div>
      )}

      {/* Add Task Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-[0_8px_24px_rgba(18,22,28,0.12)] text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-sm font-bold text-[var(--ink)]">Create Follow-up Task</h2>
              <button 
                onClick={() => setIsModalOpen(false)} 
                aria-label="Close modal"
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. Call client to verify sample testing results"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Due Date</label>
                  <input
                    type="date"
                    required
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)] cursor-pointer"
                  >
                    <option value="Call">Call</option>
                    <option value="Email">Email</option>
                    <option value="Meeting">Meeting</option>
                    <option value="Sample Follow-up">Sample Follow-up</option>
                    <option value="Proposal Follow-up">Proposal Follow-up</option>
                    <option value="Renewal Check-in">Renewal Check-in</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Assigned Employee</label>
                <select
                  value={formData.ownerId}
                  onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)] cursor-pointer"
                >
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[var(--primary-700)] hover:bg-[var(--primary-800)] text-white rounded-full font-bold shadow-2xs"
                >
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- UPDATE FOLLOW-UP TASK MODAL --- */}
      {updatingTask && (() => {
        const { currentStage, targetStages } = getStageContextForTask(updatingTask);
        const selectedTarget = targetStages.find(s => s.id === followUpUpdateForm.targetStageId);
        const criteriaList = selectedTarget && !isLostStage(selectedTarget)
          ? (STAGE_CRITERIA[stageTransitionKey(currentStage, selectedTarget)] || [
              'Decision-maker verified and aligned',
              'Commercial requirements confirmed',
              'Next steps defined with agreed timeline',
            ])
          : [];
        const answeredCount = criteriaList.filter(c => c in (followUpUpdateForm.answers || {})).length;
        const passedCount = criteriaList.filter(c => followUpUpdateForm.answers?.[c] === true).length;
        const checksComplete = criteriaList.length === 0 || answeredCount === criteriaList.length;
        return (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-center justify-center p-4">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <div>
                  <h2 className="font-display font-bold text-base text-[var(--ink)]">Update Follow-up Task</h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {updatingTask.linkedTitle || updatingTask.title}
                    {currentStage && selectedTarget ? ` • ${currentStage.name} → ${selectedTarget.name}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setUpdatingTask(null)}
                  aria-label="Close modal"
                  className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmitFollowUpUpdate} className="space-y-4 text-xs">
                {followUpSubmitError && (
                  <div className="p-2.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[var(--danger)] font-semibold">
                    {followUpSubmitError}
                  </div>
                )}

                <div>
                  <label className="block text-[var(--ink)] font-bold mb-2">Is the contact done?</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const forward = targetStages.find(s => !isLostStage(s)) || targetStages[0];
                        setFollowUpUpdateForm(prev => ({
                          ...prev,
                          contactDone: true,
                          targetStageId: prev.targetStageId || forward?.id || '',
                        }));
                      }}
                      className={`py-2.5 px-3 rounded-xl border font-bold text-xs transition-colors ${
                        followUpUpdateForm.contactDone
                          ? 'bg-[var(--success-bg)] border-[var(--success-border)] text-[var(--success)]'
                          : 'bg-[var(--canvas)] border-[var(--border)] text-[var(--ink-muted)]'
                      }`}
                    >
                      Yes — Contact Done
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const lost = targetStages.find(isLostStage);
                        setFollowUpUpdateForm(prev => ({
                          ...prev,
                          contactDone: false,
                          targetStageId: prev.targetStageId || lost?.id || '',
                        }));
                      }}
                      className={`py-2.5 px-3 rounded-xl border font-bold text-xs transition-colors ${
                        !followUpUpdateForm.contactDone
                          ? 'bg-[var(--danger-bg)] border-[var(--danger-border)] text-[var(--danger)]'
                          : 'bg-[var(--canvas)] border-[var(--border)] text-[var(--ink-muted)]'
                      }`}
                    >
                      No — Not Contacted
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">
                    Move Stage (Sent to Admin for Verification)
                  </label>
                  <select
                    value={followUpUpdateForm.targetStageId}
                    onChange={e => setFollowUpUpdateForm({ ...followUpUpdateForm, targetStageId: e.target.value, answers: {} })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                  >
                    <option value="">No stage movement (notify Admin)</option>
                    {targetStages.map(stage => (
                      <option key={stage.id} value={stage.id}>{stage.name}</option>
                    ))}
                  </select>
                </div>

                {criteriaList.length > 0 && (
                  <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-[var(--border)] pb-2">
                      <span className="font-bold text-[var(--ink)]">
                        Stage Verification Checks ({currentStage?.name} → {selectedTarget?.name})
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[var(--primary-700)]">
                        {passedCount}/{criteriaList.length} passed
                      </span>
                    </div>
                    <div className="space-y-2">
                      {criteriaList.map((criterion) => {
                        const answer = followUpUpdateForm.answers?.[criterion];
                        return (
                          <div key={criterion} className="flex items-center justify-between gap-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg px-2.5 py-2">
                            <span className="text-[11px] font-medium text-[var(--ink)]">{criterion}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setFollowUpUpdateForm(prev => ({
                                  ...prev,
                                  answers: { ...prev.answers, [criterion]: true },
                                }))}
                                className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                                  answer === true
                                    ? 'bg-[var(--success)] text-white border-[var(--success)]'
                                    : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                                }`}
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setFollowUpUpdateForm(prev => ({
                                  ...prev,
                                  answers: { ...prev.answers, [criterion]: false },
                                }))}
                                className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                                  answer === false
                                    ? 'bg-[var(--danger)] text-white border-[var(--danger)]'
                                    : 'bg-[var(--canvas)] text-[var(--ink-muted)] border-[var(--border)]'
                                }`}
                              >
                                No
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedTarget && isLostStage(selectedTarget) && (
                  <div>
                    <label className="block text-[var(--ink-muted)] font-semibold mb-1">Loss Reason</label>
                    <select
                      value={followUpUpdateForm.lostReason}
                      onChange={e => setFollowUpUpdateForm({ ...followUpUpdateForm, lostReason: e.target.value })}
                      className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                    >
                      {FOLLOW_UP_LOST_REASONS.map(reason => (
                        <option key={reason} value={reason}>{reason}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Activity Note</label>
                  <textarea
                    rows={3}
                    value={followUpUpdateForm.note}
                    onChange={e => setFollowUpUpdateForm({ ...followUpUpdateForm, note: e.target.value })}
                    placeholder={followUpUpdateForm.contactDone ? 'Summary of the conversation...' : 'Reason contact was not completed...'}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary-600)]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                  <button
                    type="button"
                    disabled={isSubmittingFollowUp}
                    onClick={() => setUpdatingTask(null)}
                    className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingFollowUp || !checksComplete}
                    className="px-5 py-2 bg-[var(--primary-700)] hover:bg-[var(--primary-800)] text-white rounded-full font-bold shadow-2xs disabled:opacity-50"
                  >
                    {isSubmittingFollowUp ? 'Submitting...' : 'Submit for Admin Verification'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

    </div>
  );
};
