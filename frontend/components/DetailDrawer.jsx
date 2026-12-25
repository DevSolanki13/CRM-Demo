import React, { useState, useEffect, useRef } from 'react';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import { usePresence } from '../hooks/usePresence.js';
import {
  X,
  Building2,
  CheckCircle2,
  Clock,
  PhoneCall,
  Mail,
  FileText,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  Send,
  Plus,
  Ban,
  CheckSquare
} from 'lucide-react';
import {
  formatCurrency,
  formatDate,
  getStageAgingStatus,
  isDealStale,
  isCloseDateOverdue,
  getLocalDateInputValueAfterDays
} from '../utils/crmHelpers.js';
import { UnifiedTimeline } from './UnifiedTimeline.jsx';
import { AttachmentsPanel } from './AttachmentsPanel.jsx';
import { useRecordsPage } from '../hooks/useRecordsPage.js';
import { isRenewalStage } from '../../backend/constants/stageConstants.js';
import { toast } from 'sonner';
import { canManageTeam } from '../../shared/accessPolicy.js';

export const DetailDrawer = ({
  isOpen,
  onClose,
  deal = null,
  lead = null,
  type = 'deal', // 'deal' | 'lead'
  stages = [],
  users = [],
  companies = [],
  contacts = [],
  tasks = [],
  activities = [],
  currentUser,
  onUpdateDeal,
  onUpdateLead,
  onCreateActivity,
  onCreateNote,
  onCreateTask,
  onUpdateTask,
  onOpenStageGateModal,
  onCloseLostDeal,
  onCreateRebuyDeal
}) => {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'gate' | 'timeline' | 'tasks' | 'files'
  const [tabDir, setTabDir] = useState(1);
  const { mounted, entered } = usePresence(Boolean(isOpen && (deal || lead)), 220);
  const selectTab = (nextTab) => {
    const order = ['overview', 'gate', 'timeline', 'tasks', 'files'];
    const prevIdx = order.indexOf(activeTab);
    const nextIdx = order.indexOf(nextTab);
    if (nextIdx !== -1 && prevIdx !== -1 && nextIdx !== prevIdx) {
      setTabDir(nextIdx > prevIdx ? 1 : -1);
    }
    setActiveTab(nextTab);
  };
  const drawerTabsRef = useRef(null);
  const drawerTabBox = useSlidingIndicator(drawerTabsRef, activeTab);

  // Quick note/activity state
  const [quickActivityType, setQuickActivityType] = useState('Note');
  const [quickActivityNotes, setQuickActivityNotes] = useState('');
  const [isSubmittingActivity, setIsSubmittingActivity] = useState(false);

  // Quick task state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState(getLocalDateInputValueAfterDays(3));
  const [showLostForm, setShowLostForm] = useState(false);
  const [lostReasonInput, setLostReasonInput] = useState('');
  const [lostNoteInput, setLostNoteInput] = useState('');
  const [isClosingLost, setIsClosingLost] = useState(false);
  const readOnlyRecurringLead = type === 'lead' && lead?.isRecurring && currentUser?.role !== 'Admin';

  // Editable deal properties state
  const [formData, setFormData] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  // Focus trap refs
  const drawerRef = useRef(null);
  const previousFocusRef = useRef(null);

  // Sync form data when item changes
  useEffect(() => {
    if (type === 'deal' && deal) {
      setFormData({
        title: deal.title || '',
        value: deal.value || 0,
        stageId: deal.stageId || '',
        expectedCloseDate: deal.expectedCloseDate || '',
        priority: deal.customFields?.priority || 'Medium',
        ownerId: deal.ownerId || '',
        companyId: deal.companyId || '',
        contactId: deal.contactId || '',
        notes: deal.notes || ''
      });
    } else if (type === 'lead' && lead) {
      setFormData({
        title: lead.title || '',
        contactName: lead.contactName || '',
        contactEmail: lead.contactEmail || '',
        contactPhone: lead.contactPhone || '',
        companyName: lead.companyName || '',
        status: lead.isRecurring ? lead.status || '' : lead.status || 'New',
        source: lead.isRecurring ? lead.source || '' : lead.source || 'Website',
        ownerId: lead.ownerId || '',
        notes: lead.notes || ''
      });
    }
  }, [deal, lead, type]);

  // Focus management & Trap when modal drawer opens
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement;
      const timer = setTimeout(() => {
        if (drawerRef.current) {
          const focusable = drawerRef.current.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          );
          if (focusable.length > 0) {
            focusable[0].focus();
          }
        }
      }, 50);
      return () => clearTimeout(timer);
    } else if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
      previousFocusRef.current.focus();
    }
  }, [isOpen]);

  // Handle ESC and Tab trap inside drawer
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && drawerRef.current) {
        const focusableElements = drawerRef.current.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const [taskRevision, setTaskRevision] = useState(0);
  const [activityRevision, setActivityRevision] = useState(0);

  // Filter connected activities and tasks with record-scoped pagination
  const targetId = type === 'deal' ? deal?.id : lead?.id;
  const targetType = type === 'deal' ? 'Deal' : 'Lead';

  const taskPage = useRecordsPage(
    'tasks',
    targetId ? { linkedId: targetId } : {},
    taskRevision,
    isOpen && !!targetId
  );

  const activityPage = useRecordsPage(
    'activities',
    targetId ? { linkedId: targetId, sort: 'recent' } : {},
    activityRevision,
    isOpen && !!targetId
  );

  if (!mounted || (!deal && !lead)) return null;

  const currentItem = type === 'deal' ? deal : lead;
  const currentStage = stages.find(s => s.id === (deal?.stageId));
  const aging = deal ? getStageAgingStatus(deal.daysInStage) : null;
  const stale = deal ? isDealStale(deal.lastActivityDate) : false;
  const overdue = deal ? isCloseDateOverdue(deal.expectedCloseDate, deal.status) : false;

  const connectedActivities = (activityPage.items?.length > 0 || activityPage.loading)
    ? (activityPage.items || [])
    : activities.filter(a => a.dealId === targetId || a.leadId === targetId || a.linkedId === targetId);

  const connectedTasks = (taskPage.items?.length > 0 || taskPage.loading)
    ? (taskPage.items || [])
    : tasks.filter(t => t.dealId === targetId || t.leadId === targetId || t.linkedId === targetId);

  // Handle saving properties
  const handleSaveProperties = async (e) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      const { notes, priority, ...recordFields } = formData;
      if (type === 'deal' && onUpdateDeal) {
        await onUpdateDeal(deal.id, {
          ...recordFields,
          customFields: { ...(deal.customFields || {}), priority },
        });
        toast.success("Deal updated successfully");
      } else if (type === 'lead' && onUpdateLead) {
        if (lead.isRecurring) recordFields.notes = notes || '';
        await onUpdateLead(lead.id, recordFields);
        toast.success("Lead updated successfully");
      }
      if (!(type === 'lead' && lead?.isRecurring) && notes?.trim() && onCreateNote) {
        await onCreateNote({
          text: notes.trim(), linkedType: type === 'deal' ? 'Deal' : 'Lead',
          linkedId: type === 'deal' ? deal.id : lead.id,
          authorId: currentUser?.id, authorName: currentUser?.name,
        });
        setFormData(previous => ({ ...previous, notes: '' }));
      }
    } catch (err) {
      toast.error(err.message || "Failed to update record");
    } finally {
      setIsSaving(false);
    }
  };

  // Handle submitting quick activity
  const handleAddQuickActivity = async () => {
    if (!quickActivityNotes.trim()) {
      toast.warning("Please enter note details");
      return;
    }

    setIsSubmittingActivity(true);
    try {
      const payload = {
        type: quickActivityType,
        description: quickActivityNotes.trim(),
        notes: quickActivityNotes.trim(),
        linkedType: targetType,
        linkedId: targetId,
        linkedTitle: currentItem?.title,
        dealId: type === 'deal' ? deal.id : undefined,
        leadId: type === 'lead' ? lead.id : undefined,
        userId: currentUser?.id,
        createdAt: new Date().toISOString()
      };

      if (onCreateActivity) {
        await onCreateActivity(payload);
        setQuickActivityNotes('');
        setActivityRevision(v => v + 1);
        toast.success(`${quickActivityType} logged successfully`);
      }
    } catch (err) {
      toast.error(err.message || "Failed to log activity");
    } finally {
      setIsSubmittingActivity(false);
    }
  };

  // Handle creating connected task
  const handleAddQuickTask = async (e) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    try {
      const payload = {
        title: newTaskTitle.trim(),
        dueDate: newTaskDueDate,
        priority: 'Medium',
        status: 'pending',
        ownerId: currentUser?.id,
        ownerName: currentUser?.name,
        linkedType: targetType,
        linkedId: targetId,
        linkedTitle: currentItem?.title,
        dealId: type === 'deal' ? deal.id : undefined,
        leadId: type === 'lead' ? lead.id : undefined
      };

      if (onCreateTask) {
        await onCreateTask(payload);
        setNewTaskTitle('');
        setTaskRevision(v => v + 1);
        toast.success("Task scheduled");
      }
    } catch (err) {
      toast.error(err.message || "Failed to schedule task");
    }
  };

  // Handle task completion toggle
  const handleToggleTask = async (task) => {
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      if (onUpdateTask) {
        await onUpdateTask(task.id, { status: newStatus });
        setTaskRevision(v => v + 1);
        toast.success(newStatus === 'completed' ? "Task marked completed" : "Task reopened");
      }
    } catch (err) {
      toast.error(err.message || "Failed to update task");
    }
  };

  return (
    <div 
      className={`fixed inset-0 z-50 overflow-hidden ${entered ? '' : 'pointer-events-none'}`}
      aria-labelledby="drawer-title"
      role="dialog"
      aria-modal="true"
      inert={!isOpen ? '' : undefined}
    >
      {/* Backdrop */}
      <div
        className={`absolute inset-0 bg-black/40 backdrop-blur-xs transition-opacity duration-[200ms] ease-[cubic-bezier(.2,0,0,1)] motion-reduce:transition-none ${
          entered ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Drawer Panel */}
      <div className="absolute inset-y-0 right-0 max-w-full flex sm:pl-10">
        <div 
          ref={drawerRef}
          className={`w-screen max-w-full sm:max-w-lg bg-[var(--surface)] border-l border-[var(--border)] shadow-2xl flex flex-col h-full transition-transform ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none ${
            entered ? 'translate-x-0 duration-[300ms]' : 'translate-x-full duration-[220ms]'
          }`}
        >
          {/* Header */}
          <div className="p-5 border-b border-[var(--border)] bg-[var(--surface-tint)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)]">
                    {type === 'deal' ? 'Deal 360°' : 'Lead 360°'}
                  </span>

                  {deal && currentStage && (
                    <span 
                      className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border"
                      style={{ 
                        backgroundColor: `${currentStage.color}15`, 
                        borderColor: currentStage.color, 
                        color: currentStage.color === '#FFFFFF' ? '#12161C' : currentStage.color 
                      }}
                    >
                      {currentStage.name}
                    </span>
                  )}

                  {deal && deal.isRecurring && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] flex items-center gap-1">
                      <RefreshCw className="w-2.5 h-2.5 text-[var(--warning)]" />
                      <span>{deal.recurrenceDays || 60}d Cycle</span>
                    </span>
                  )}

                  {stale && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] flex items-center gap-1 animate-pulse">
                      <AlertTriangle className="w-2.5 h-2.5 text-[#C6790A]" />
                      <span>Stale (&gt;10d)</span>
                    </span>
                  )}
                </div>

                <h3 id="drawer-title" className="text-base font-display font-extrabold text-[var(--ink)] truncate leading-tight">
                  {currentItem?.title}
                </h3>

                {deal && (
                  <div className="flex items-center gap-3 text-xs text-[var(--ink-muted)] mt-1 font-medium">
                    <span className="font-mono font-extrabold text-[var(--success)] text-sm">
                      {formatCurrency(deal.value, deal.currency)}
                    </span>
                    {deal.companyName && (
                      <span className="flex items-center gap-1 truncate">
                        <Building2 className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                        {deal.companyName}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={onClose}
                aria-label="Close drawer"
                className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded-xl transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                title="Close drawer (Esc)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div 
              ref={drawerTabsRef}
              role="tablist" 
              aria-label="Record detail sections" 
              className="relative flex items-center gap-1 mt-4 border-b border-[var(--border)] -mb-5 pb-0 overflow-x-auto no-scrollbar scroll-smooth"
            >
              {drawerTabBox.ready && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-[var(--primary)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
                  style={{
                    width: `${drawerTabBox.width}px`,
                    transform: `translateX(${drawerTabBox.left}px)`,
                  }}
                />
              )}
              <button
                role="tab"
                id="tab-overview"
                aria-controls="panel-overview"
                aria-selected={activeTab === 'overview'}
                onClick={() => selectTab('overview')}
                className={`px-3 py-2 text-xs font-bold border-b-2 border-transparent transition-colors focus-visible:outline-none ${
                  activeTab === 'overview'
                    ? 'text-[var(--primary-ink,var(--primary))]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                Overview
              </button>

              {type === 'deal' && (
                <button
                  role="tab"
                  id="tab-gate"
                  aria-controls="panel-gate"
                  aria-selected={activeTab === 'gate'}
                  onClick={() => selectTab('gate')}
                  className={`px-3 py-2 text-xs font-bold border-b-2 border-transparent transition-colors flex items-center gap-1.5 focus-visible:outline-none ${
                    activeTab === 'gate'
                      ? 'text-[var(--primary-ink,var(--primary))]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Stage Gate</span>
                  {deal?.pendingGateCheck && (
                    <span className="w-2 h-2 rounded-full bg-[var(--warning)] animate-ping" />
                  )}
                </button>
              )}

              <button
                role="tab"
                id="tab-timeline"
                aria-controls="panel-timeline"
                aria-selected={activeTab === 'timeline'}
                onClick={() => selectTab('timeline')}
                className={`px-3 py-2 text-xs font-bold border-b-2 border-transparent transition-colors flex items-center gap-1.5 focus-visible:outline-none ${
                  activeTab === 'timeline'
                    ? 'text-[var(--primary-ink,var(--primary))]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>360° Timeline</span>
              </button>

              <button
                role="tab"
                id="tab-tasks"
                aria-controls="panel-tasks"
                aria-selected={activeTab === 'tasks'}
                onClick={() => selectTab('tasks')}
                className={`px-3 py-2 text-xs font-bold border-b-2 border-transparent transition-colors flex items-center gap-1.5 focus-visible:outline-none ${
                  activeTab === 'tasks'
                    ? 'text-[var(--primary-ink,var(--primary))]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Tasks ({connectedTasks.length})</span>
              </button>
              <button role="tab" id="tab-files" aria-controls="panel-files"
                aria-selected={activeTab === 'files'} onClick={() => selectTab('files')}
                className={`px-3 py-2 text-xs font-bold border-b-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-[var(--primary)] ${activeTab === 'files' ? 'text-[var(--primary-ink,var(--primary))]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'}`}>
                Files
              </button>
            </div>
          </div>

          {/* Drawer Body */}
          <div key={activeTab} style={{ '--dir': tabDir }} className="crm-tab-panel flex-1 overflow-y-auto p-5 space-y-6 bg-[var(--surface)]">

            {/* TAB 1: OVERVIEW & INLINE EDIT */}
            {activeTab === 'overview' && (
              <div role="tabpanel" id="panel-overview" aria-labelledby="tab-overview">
                <form onSubmit={handleSaveProperties} className="space-y-4 text-xs">
                  
                  {/* Health Metrics Card for Deals */}
                  {deal && (
                    <div className="p-3.5 bg-[var(--canvas)] border border-[var(--border)] rounded-xl space-y-2">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Stage Health & Progress
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg">
                          <div className="text-[10px] text-[var(--ink-muted)]">Days in Stage</div>
                          <div className="font-mono font-bold text-sm text-[var(--ink)]">
                            {deal.daysInStage || 0}d
                          </div>
                        </div>
                        <div className="p-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg">
                          <div className="text-[10px] text-[var(--ink-muted)]">Activity Status</div>
                          <div className={`font-mono font-bold text-xs ${stale ? 'text-[var(--warning)]' : 'text-[var(--success)]'}`}>
                            {stale ? 'Stale' : 'Active'}
                          </div>
                        </div>
                        <div className="p-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg">
                          <div className="text-[10px] text-[var(--ink-muted)]">Close Status</div>
                          <div className={`font-mono font-bold text-xs ${overdue ? 'text-[var(--danger)]' : 'text-[var(--success)]'}`}>
                            {overdue ? 'Overdue' : 'On Track'}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Form Fields */}
                  <div className="space-y-3">
                    {type === 'lead' && lead?.isRecurring && (
                      <div className="grid grid-cols-2 gap-3 rounded-xl border border-[var(--primary-border)] bg-[#F8FBFC] p-3">
                        <div>
                          <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Recurrence start</div>
                          <div className="mt-1 text-xs font-bold text-[var(--ink)]">{formatDate(lead.recurrenceDate) || '—'}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-semibold text-[var(--ink-muted)]">Next recurrence</div>
                          <div className="mt-1 text-xs font-bold text-[var(--primary)]">{formatDate(lead.nextRecurrenceDate) || '—'}</div>
                        </div>
                        <div className="col-span-2 text-[10px] text-[var(--ink-muted)]">
                          Frequency: {lead.recurrenceFrequency || 'monthly'}
                          {lead.recurrenceFrequency === 'custom' && lead.recurrenceInterval
                            ? ` · every ${lead.recurrenceInterval} days` : ''}
                        </div>
                      </div>
                    )}
                    <div>
                      <label htmlFor="drawer-field-title" className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">Title</label>
                      <input
                        id="drawer-field-title"
                        type="text"
                        value={formData.title || ''}
                        disabled={readOnlyRecurringLead}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                      />
                    </div>

                    {type === 'deal' && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="drawer-field-value" className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">Deal Value (₹)</label>
                          <input
                            id="drawer-field-value"
                            type="number"
                            value={formData.value || 0}
                            onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
                            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs font-mono font-bold text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                          />
                        </div>
                        <div>
                          <label htmlFor="drawer-field-expected-close" className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">Expected Close</label>
                          <input
                            id="drawer-field-expected-close"
                            type="date"
                            value={formData.expectedCloseDate || ''}
                            onChange={(e) => setFormData({ ...formData, expectedCloseDate: e.target.value })}
                            className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="drawer-field-owner" className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">Assigned Owner</label>
                        <select
                          id="drawer-field-owner"
                          disabled={!canManageTeam(currentUser) || readOnlyRecurringLead}
                          value={formData.ownerId || ''}
                          onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                        >
                          {canManageTeam(currentUser) && <option value="">Unassigned</option>}
                          {users.map(u => (
                            <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="drawer-field-priority" className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">Priority</label>
                        <select
                          id="drawer-field-priority"
                          disabled={readOnlyRecurringLead}
                          value={formData.priority || 'Medium'}
                          onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                        >
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="drawer-field-notes" className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">Internal Notes & Context</label>
                      <textarea
                        id="drawer-field-notes"
                        rows={3}
                        value={formData.notes || ''}
                        disabled={readOnlyRecurringLead}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        placeholder="Add strategic notes or customer context..."
                        className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                      />
                    </div>
                  </div>

                  {!readOnlyRecurringLead && (
                    <div className="pt-2 flex items-center justify-end gap-2">
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-xl text-xs transition-colors shadow-2xs flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
                      >
                        {isSaving && <RefreshCw className="w-3.5 h-3.5" />}
                        <span>Save Changes</span>
                      </button>
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* TAB 2: STAGE GATE CHECKLIST */}
            {activeTab === 'gate' && deal && (
              <div role="tabpanel" id="panel-gate" aria-labelledby="tab-gate" className="space-y-4 text-xs">
                <div className="p-3.5 bg-[var(--primary-subtle)] border border-[var(--primary-border)] rounded-xl text-[var(--primary)] space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                    <span>Stage Gate Control System</span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Deals cannot advance to subsequent stages without satisfying stage checklist requirements and coordinator verification.
                  </p>
                </div>

                {deal.pendingGateCheck ? (
                  <div className="p-4 bg-[var(--warning-bg)] border border-[var(--warning-border)] rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-[var(--warning)] font-bold">
                      <Clock className="w-4 h-4 animate-pulse text-[var(--warning)]" />
                      <span>Stage Gate Review Pending Coordinator Approval</span>
                    </div>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Target stage: <strong className="text-[var(--ink)]">{stages.find(s => s.id === deal.pendingGateCheck.targetStageId)?.name || 'Next Stage'}</strong>
                    </p>
                    <button
                      onClick={() => onOpenStageGateModal && onOpenStageGateModal(deal, stages.find(s => s.id === deal.pendingGateCheck.targetStageId))}
                      className="w-full py-2 px-3 bg-[var(--warning)] hover:bg-[#7D4600] text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Open Review & Approval Checklist</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="p-3.5 bg-[var(--surface-tint)] border border-[var(--border)] rounded-xl space-y-2">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Gate Checklist Status
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
                          <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
                          <span>Contact & Decision Maker Identified</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[var(--ink)]">
                          <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
                          <span>Commercial Requirement Confirmed</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                          <Clock className="w-4 h-4 text-[var(--ink-muted)]" />
                          <span>Budget & Timeline Formalized</span>
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => onOpenStageGateModal && onOpenStageGateModal(deal, null)}
                      className="w-full py-2.5 px-3 bg-[var(--canvas)] hover:bg-[var(--primary-subtle)] border border-[var(--border)] text-[var(--primary)] font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <ShieldCheck className="w-4 h-4 text-[var(--primary)]" />
                      <span>Initiate Stage Gate Verification</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: UNIFIED CUSTOMER ACTIVITY TIMELINE */}
            {activeTab === 'timeline' && (
              <div role="tabpanel" id="panel-timeline" aria-labelledby="tab-timeline">
                <UnifiedTimeline
                  entityType={type === 'deal' ? 'Deal' : 'Lead'}
                  entityId={currentItem?.id}
                  entityTitle={currentItem?.title}
                  currentUser={currentUser}
                  onActivityCreated={onCreateActivity}
                  fallbackActivities={connectedActivities}
                  fallbackNotes={[]}
                  fallbackTasks={connectedTasks}
                />
              </div>
            )}

            {activeTab === 'files' && (deal || lead) && (
              <div role="tabpanel" id="panel-files" aria-labelledby="tab-files">
                <AttachmentsPanel recordType={type === 'deal' ? 'Deal' : 'Lead'} recordId={(deal || lead).id} />
              </div>
            )}

            {/* TAB 4: TASKS */}
            {activeTab === 'tasks' && (
              <div role="tabpanel" id="panel-tasks" aria-labelledby="tab-tasks" className="space-y-4 text-xs">
                {/* Add Quick Task Form */}
                <form onSubmit={handleAddQuickTask} className="p-3.5 bg-[var(--surface-tint)] border border-[var(--border)] rounded-xl space-y-2.5">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                    Schedule Follow-up Task
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="Task description (e.g. Follow up on proposal quote)..."
                      className="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                    />
                    <input
                      type="date"
                      value={newTaskDueDate}
                      onChange={(e) => setNewTaskDueDate(e.target.value)}
                      className="bg-[var(--surface)] border border-[var(--border)] rounded-xl px-2 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]/30 transition-[transform,opacity]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-xl text-xs flex items-center gap-1 transition-colors shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>
                </form>

                {/* Tasks List */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Connected Tasks ({taskPage.total > 0 ? taskPage.total : connectedTasks.length})
                    </div>
                    {taskPage.total > 0 && (
                      <div className="text-[10px] text-[var(--ink-muted)] font-mono">
                        Page {taskPage.number} of {Math.max(1, Math.ceil(taskPage.total / 25))}
                      </div>
                    )}
                  </div>

                  {connectedTasks.length === 0 ? (
                    <div className="text-center py-6 bg-transparent border border-dashed border-[var(--border)] rounded-xl text-[var(--ink-muted)]">
                      <CheckSquare className="w-6 h-6 mx-auto mb-1 text-[var(--ink-muted)]/60" />
                      <p className="font-medium">No open tasks for this record.</p>
                    </div>
                  ) : (
                    connectedTasks.map(t => (
                      <div
                        key={t.id}
                        className={`p-3 bg-[var(--surface)] border border-[var(--border)] rounded-xl flex items-center justify-between gap-2 transition-colors ${
                          t.status === 'completed' ? 'opacity-60 bg-[var(--canvas)]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 flex-1 min-w-0">
                          <input
                            type="checkbox"
                            checked={t.status === 'completed'}
                            onChange={() => handleToggleTask(t)}
                            className="w-4 h-4 rounded text-[var(--primary)] focus:ring-[var(--primary)] cursor-pointer"
                          />
                          <div className="truncate">
                            <div className={`text-xs font-bold text-[var(--ink)] truncate ${t.status === 'completed' ? 'line-through text-[var(--ink-muted)]' : ''}`}>
                              {t.title}
                            </div>
                            <div className="text-[10px] text-[var(--ink-muted)] font-mono">
                              Due: {t.dueDate ? formatDate(t.dueDate) : 'No date'} &bull; Priority: {t.priority || 'Medium'}
                            </div>
                          </div>
                        </div>

                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border ${
                          t.status === 'completed' 
                            ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]' 
                            : 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
                        }`}>
                          {t.status}
                        </span>
                      </div>
                    ))
                  )}

                  {(taskPage.number > 1 || taskPage.nextCursor) && (
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                      <button
                        type="button"
                        onClick={taskPage.previous}
                        disabled={taskPage.number <= 1}
                        className="px-2.5 py-1 text-xs font-semibold border border-[var(--border)] rounded-lg bg-[var(--surface)] hover:bg-[var(--canvas)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--ink)] transition cursor-pointer"
                      >
                        Previous
                      </button>
                      <span className="text-[11px] text-[var(--ink-muted)] font-mono">
                        Page {taskPage.number}
                      </span>
                      <button
                        type="button"
                        onClick={taskPage.next}
                        disabled={!taskPage.nextCursor}
                        className="px-2.5 py-1 text-xs font-semibold border border-[var(--border)] rounded-lg bg-[var(--surface)] hover:bg-[var(--canvas)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--ink)] transition cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>

          {/* Drawer Footer Actions */}
          <div className="p-4 border-t border-[var(--border)] bg-[var(--surface-tint)] space-y-3">
            {showLostForm && type === 'deal' && deal.status !== 'Lost' ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const reason = lostReasonInput.trim();
                  if (!reason) {
                    toast.error('A Closed Lost reason is required');
                    return;
                  }
                  setIsClosingLost(true);
                  try {
                    await onCloseLostDeal?.(deal.id, { lostReason: reason, note: lostNoteInput.trim() });
                    setShowLostForm(false);
                    setLostReasonInput('');
                    setLostNoteInput('');
                  } catch {
                    // Parent handler shows the API error toast.
                  } finally {
                    setIsClosingLost(false);
                  }
                }}
                className="space-y-2.5 text-xs"
              >
                <div className="font-bold text-[var(--danger)] flex items-center gap-1.5">
                  <Ban className="w-3.5 h-3.5" />
                  <span>Mark Deal as Closed Lost</span>
                </div>
                <input
                  type="text"
                  required
                  autoFocus
                  value={lostReasonInput}
                  onChange={(e) => setLostReasonInput(e.target.value)}
                  placeholder="Lost reason * (e.g. Price, Competitor, Timing)"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--danger)]"
                />
                <input
                  type="text"
                  value={lostNoteInput}
                  onChange={(e) => setLostNoteInput(e.target.value)}
                  placeholder="Optional context note"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isClosingLost}
                    onClick={() => { setShowLostForm(false); setLostReasonInput(''); setLostNoteInput(''); }}
                    className="px-3 py-1.5 rounded-xl border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] font-semibold hover:text-[var(--ink)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isClosingLost}
                    className="px-3.5 py-1.5 rounded-xl bg-[var(--danger)] text-white font-bold hover:opacity-90 disabled:opacity-50"
                  >
                    {isClosingLost ? 'Saving…' : 'Confirm Lost'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="flex items-center justify-between gap-3">
                {type === 'deal' && deal.status === 'Won' &&
                  stages.some(stage => stage.pipelineId === deal.pipelineId && isRenewalStage(stage)) ? (
                  <button
                    onClick={() => onCreateRebuyDeal && onCreateRebuyDeal(deal.id)}
                    className="w-full py-2 px-3 bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Trigger Child Rebuy Opportunity</span>
                  </button>
                ) : type === 'deal' && deal.status !== 'Lost' ? (
                  <button
                    type="button"
                    onClick={() => setShowLostForm(true)}
                    className="py-1.5 px-3 text-[var(--danger)] hover:bg-[var(--danger-bg)] rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Ban className="w-3.5 h-3.5 text-[var(--danger)]" />
                    <span>Mark as Lost</span>
                  </button>
                ) : null}

                <button
                  onClick={onClose}
                  className="ml-auto px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] border border-[var(--border)] text-[var(--ink)] font-semibold rounded-xl text-xs transition-colors"
                >
                  Close
                </button>
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
};
