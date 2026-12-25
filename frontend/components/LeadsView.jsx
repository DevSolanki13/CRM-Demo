import { LeadsSkeleton } from './skeletons/LeadsSkeleton.jsx';
import { useUrlRecordsPage } from '../hooks/useUrlRecordsPage.js';
import { fetchRecordsPage } from '../api/crmClient.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';
import { useFlipRows } from '../hooks/useFlipRows.js';
import { RecordPagination } from './RecordPagination.jsx';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import React, { useState, useMemo, useLayoutEffect, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Building2,
  Edit3,
  Trash2,
  X,
  MoreVertical,
  Calendar,
  ArrowRightLeft,
  AlertTriangle,
  Clock,
  Layers,
  List,
  LayoutGrid,
  ExternalLink,
  Repeat,
  Upload
} from 'lucide-react';
import {
  formatDate,
  formatRelativeDate,
  formatSourceLabel,
  getOwnerInitials,
  getOwnerAvatarTone,
  getStageBadgeStyle,
  getLocalDateInputValue,
  getLocalDateInputValueAfterDays,
} from '../utils/crmHelpers.js';
import { AddActivityModal } from './AddActivityModal.jsx';
import { LeadScheduleFields } from './LeadScheduleFields.jsx';
import { RecurringLeadsPanel, RECURRING_VIEWS } from './RecurringLeadsPanel.jsx';
import { ArchivedLeadsPanel } from './ArchivedLeadsPanel.jsx';
import { RecurringLeadImportModal } from './RecurringLeadImportModal.jsx';
import { NonRecurringLeadImportModal } from './NonRecurringLeadImportModal.jsx';
import { LeadsBoard } from './LeadsBoard.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { toast } from 'sonner';
import {
  DEFAULT_LEAD_RECURRENCE_FREQUENCY,
  getDefaultLeadRecurrenceDate,
} from '../../shared/leadRecurrence.js';

const ViewportMenu = ({ anchor, children }) => {
  const menuRef = useRef(null);
  const [position, setPosition] = useState(null);

  useLayoutEffect(() => {
    if (!anchor || !menuRef.current) return undefined;

    const placeMenu = () => {
      const anchorRect = anchor.getBoundingClientRect();
      const menuRect = menuRef.current?.getBoundingClientRect();
      if (!menuRect) return;

      const edge = 8;
      const gap = 4;
      const left = Math.max(edge, Math.min(anchorRect.right - menuRect.width, window.innerWidth - menuRect.width - edge));
      const below = window.innerHeight - anchorRect.bottom - edge;
      const above = anchorRect.top - edge;
      const top = below >= menuRect.height + gap || below >= above
        ? Math.min(anchorRect.bottom + gap, window.innerHeight - menuRect.height - edge)
        : Math.max(edge, anchorRect.top - menuRect.height - gap);

      setPosition({ left, top });
    };

    placeMenu();
    window.addEventListener('resize', placeMenu);
    window.addEventListener('scroll', placeMenu, true);
    return () => {
      window.removeEventListener('resize', placeMenu);
      window.removeEventListener('scroll', placeMenu, true);
    };
  }, [anchor]);

  if (!anchor || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      className="w-44 max-h-[calc(100vh-16px)] overflow-y-auto bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl py-1 text-left text-xs font-semibold text-[var(--ink)]"
      style={{ position: 'fixed', left: position?.left ?? -1000, top: position?.top ?? -1000, zIndex: 1000, visibility: position ? 'visible' : 'hidden' }}
      onClick={event => event.stopPropagation()}
    >
      {children}
    </div>,
    document.body
  );
};

export const LeadsView = ({
  revision = 0,
  leadSection: activeSection = 'new',
  onLeadSectionChange,
  createRequest = 0,
  onConsumeCreateRequest,
  stages = [],
  deals: contextualDeals = [],
  users,
  currentUser,
  branding,
  onCreateLead,
  onImportNonRecurringLeads,
  onImportRecurringLeads,
  onRecurringChanged,
  onClearRecurringLeads,
  onUpdateLead,
  onDeleteLead,
  onArchiveRecurringLead,
  onConvertToDeal,
  onTransitionDealStage,
  onCreateActivity,
  onCreateNote,
  onCreateTask,
  onSubmitStageGateCheck,
  onApproveStageGateCheck,
  onRejectStageGateCheck,
  onOpenDrawer,
  onOpenLeadJourney,
  onOpenRecurringFollowUp
}) => {
  const [searchQuery, setSearchQuery] = useUrlParamState('q', '', { replace: true, pageKeyPrefix: 'new' });
  const [selectedSource, setSelectedSource] = useUrlParamState('source', 'All', { pageKeyPrefix: 'new' });
  const [selectedOwner, setSelectedOwner] = useUrlParamState('owner', 'All', { pageKeyPrefix: 'new' });
  const [selectedStage, setSelectedStage] = useUrlParamState('stage', 'All', { pageKeyPrefix: 'new' });
  const [quickLeadFilter, setQuickLeadFilter] = useUrlParamState('quick', 'All', { pageKeyPrefix: 'new' });
  const [leadsView, setLeadsView] = useUrlParamState('view', 'list', { clearPagination: false });
  const leadSection = activeSection === 'recurring' ? 'recurring' : activeSection === 'archived' ? 'archived' : 'regular';
  const [sectionDir, setSectionDir] = useState(1);
  const sectionTabsRef = useRef(null);
  const sectionTabBox = useSlidingIndicator(sectionTabsRef, leadSection);
  const [recurringStatus, setRecurringStatus] = useUrlParamState('rStatus', 'All', { pageKeyPrefix: 'recurring' });
  const [recurringOwner, setRecurringOwner] = useUrlParamState('rOwner', 'All', { pageKeyPrefix: 'recurring' });
  const [recurringDateFilter, setRecurringDateFilter] = useUrlParamState('rDate', '', { pageKeyPrefix: 'recurring' });
  const [recurrenceView, setRecurrenceView] = useUrlParamState('rView', 'All', { pageKeyPrefix: 'recurring' });
  const [recurringSort, setRecurringSort] = useUrlParamState('rSort', 'recurrence-asc', { pageKeyPrefix: 'recurring' });
  const isAdmin = currentUser.role === 'Admin';
  const isManaged = ['Admin', 'Coordinator', 'Manager'].includes(currentUser.role);
  const salesReps = useMemo(() => users.filter(u => u.active !== false && u.role === 'Sales Rep'), [users]);

  // 3-Dots Menu & Action Modals State
  const [openLeadMenu, setOpenLeadMenu] = useState(null);

  // Modals for 3-dots actions
  const [activityModalLead, setActivityModalLead] = useState(null);

  // Close 3-dots dropdown when clicking anywhere outside
  React.useEffect(() => {
    const handleGlobalClick = () => setOpenLeadMenu(null);
    const handleEscape = event => {
      if (event.key === 'Escape') setOpenLeadMenu(null);
    };
    window.addEventListener('click', handleGlobalClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Modal state for Edit/Add Lead
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const assignableLeadOwners = useMemo(() => {
    const base = salesReps.length > 0 ? salesReps : users.filter(u => u.active !== false);
    if (editingLead?.ownerId && !base.some(u => u.id === editingLead.ownerId)) {
      const currentOwner = users.find(u => u.id === editingLead.ownerId);
      return currentOwner ? [currentOwner, ...base] : base;
    }
    return base;
  }, [users, salesReps, editingLead]);
  const [formValidationError, setFormValidationError] = useState('');
  const [isSavingLead, setIsSavingLead] = useState(false);
  const [customFieldsText, setCustomFieldsText] = useState('{}');
  const [isRecurringImportOpen, setIsRecurringImportOpen] = useState(false);
  const [isNonRecurringImportOpen, setIsNonRecurringImportOpen] = useState(false);
  const [isClearingRecurring, setIsClearingRecurring] = useState(false);
  const [recurringClearError, setRecurringClearError] = useState('');

  // Selection state for multi-delete
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);

  const sortedStages = [...stages].sort((a, b) => a.order - b.order);

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    alternatePhone: '',
    companyName: '',
    source: 'Website',
    status: 'New',
    ownerId: currentUser.id,
    notes: '',
    isRecurring: false,
    recurrenceFrequency: null,
    recurrenceDate: '',
    recurrenceInterval: 1,
    recurrenceDays: [],
    category: '',
    location: '',
    lastContactedDate: '',
    nextFollowUpDate: ''
  });

  const page = useUrlRecordsPage('leads', {
    q: searchQuery, source: selectedSource,
    owner: selectedOwner, stage: selectedStage, quick: quickLeadFilter, recurring: 'false', archived: 'false'
  }, revision, activeSection === 'new', 'new');
  const recurringPage = useUrlRecordsPage('leads', {
    q: searchQuery,
    owner: recurringOwner,
    status: recurringStatus,
    recurrenceDate: recurringDateFilter || 'All',
    recurring: 'true',
    sort: recurringSort,
    recurrenceView,
  }, revision, activeSection === 'recurring', 'recurring');
  const archivedPage = useUrlRecordsPage('leads', { q: searchQuery, archived: 'true' }, revision, activeSection === 'archived' && isAdmin, 'archived');
  const [tabCounts, setTabCounts] = useState({ regular: null, recurring: null, archived: null });

  useEffect(() => {
    const controller = new AbortController();
    const loadInactiveCounts = async () => {
      const tasks = [];
      if (activeSection !== 'new') {
        tasks.push(
          fetchRecordsPage('leads', { q: searchQuery, recurring: 'false', archived: 'false', limit: 1 }, controller.signal)
            .then(res => ['regular', res?.total ?? null])
            .catch(() => null)
        );
      }
      if (activeSection !== 'recurring') {
        tasks.push(
          fetchRecordsPage('leads', { q: searchQuery, recurring: 'true', limit: 1 }, controller.signal)
            .then(res => ['recurring', res?.total ?? null])
            .catch(() => null)
        );
      }
      if (isAdmin && activeSection !== 'archived') {
        tasks.push(
          fetchRecordsPage('leads', { q: searchQuery, archived: 'true', limit: 1 }, controller.signal)
            .then(res => ['archived', res?.total ?? null])
            .catch(() => null)
        );
      }
      const results = await Promise.all(tasks);
      if (controller.signal.aborted) return;
      setTabCounts(prev => {
        const next = { ...prev };
        for (const entry of results) {
          if (entry && entry[1] !== null) next[entry[0]] = entry[1];
        }
        return next;
      });
    };
    const timer = setTimeout(loadInactiveCounts, searchQuery ? 250 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [activeSection, isAdmin, revision, searchQuery]);

  const leads = page.items;
  const deals = [...leads.map(lead => lead.primaryDeal).filter(Boolean), ...contextualDeals];
  const filteredLeads = leads;

  // Smooth exit, FLIP row-glide & 5-second Undo state for deletes
  const [exitingLeadIds, setExitingLeadIds] = useState(() => new Set());
  const [pendingDeleteIds, setPendingDeleteIds] = useState(() => new Set());
  const pendingDeleteBatchesRef = useRef(new Map());
  const onDeleteLeadRef = useRef(onDeleteLead);
  onDeleteLeadRef.current = onDeleteLead;

  const visibleLeads = useMemo(
    () => (pendingDeleteIds.size === 0 ? filteredLeads : filteredLeads.filter(l => !pendingDeleteIds.has(l.id))),
    [filteredLeads, pendingDeleteIds]
  );
  const orderedLeadIds = useMemo(() => visibleLeads.map(l => l.id), [visibleLeads]);
  const getLeadRowRef = useFlipRows(orderedLeadIds);

  const commitLeadDeletion = useCallback(async (ids) => {
    try {
      for (const id of ids) {
        await onDeleteLeadRef.current?.(id);
      }
    } catch (error) {
      setPendingDeleteIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.delete(id));
        return next;
      });
      toast.error(error?.message || 'Could not archive the selected leads. Try again.');
    }
  }, []);

  useEffect(() => () => {
    for (const batch of pendingDeleteBatchesRef.current.values()) {
      clearTimeout(batch.exitTimer);
      clearTimeout(batch.commitTimer);
      void commitLeadDeletion(batch.ids);
    }
    pendingDeleteBatchesRef.current.clear();
  }, [commitLeadDeletion]);

  const scheduleAnimatedDelete = useCallback((idsToDelete) => {
    const ids = [...new Set(idsToDelete)].filter(Boolean);
    if (ids.length === 0) return;

    const batchId = `${Date.now()}-${Math.random()}`;
    setSelectedLeadIds(prev => prev.filter(id => !ids.includes(id)));
    setExitingLeadIds(prev => {
      const next = new Set(prev);
      ids.forEach(id => next.add(id));
      return next;
    });

    const exitTimer = setTimeout(() => {
      setExitingLeadIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.delete(id));
        return next;
      });
      setPendingDeleteIds(prev => {
        const next = new Set(prev);
        ids.forEach(id => next.add(id));
        return next;
      });
    }, 190);

    const commitTimer = setTimeout(() => {
      pendingDeleteBatchesRef.current.delete(batchId);
      void commitLeadDeletion(ids);
    }, 5200);

    pendingDeleteBatchesRef.current.set(batchId, { ids, exitTimer, commitTimer });

    const count = ids.length;
    toast(`${count} ${count === 1 ? 'lead' : 'leads'} removed`, {
      duration: 5000,
      action: {
        label: 'Undo',
        onClick: () => {
          const batch = pendingDeleteBatchesRef.current.get(batchId);
          if (!batch) return;
          clearTimeout(batch.exitTimer);
          clearTimeout(batch.commitTimer);
          pendingDeleteBatchesRef.current.delete(batchId);
          setExitingLeadIds(prev => {
            const next = new Set(prev);
            ids.forEach(id => next.delete(id));
            return next;
          });
          setPendingDeleteIds(prev => {
            const next = new Set(prev);
            ids.forEach(id => next.delete(id));
            return next;
          });
        },
      },
    });
  }, [commitLeadDeletion]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (searchQuery.trim()) {
      chips.push({ key: 'search', label: `Search: "${searchQuery.trim()}"`, clear: () => setSearchQuery('') });
    }
    if (selectedSource !== 'All') {
      chips.push({ key: 'source', label: `Source: ${selectedSource}`, clear: () => setSelectedSource('All') });
    }
    if (selectedOwner !== 'All') {
      const ownerLabel = users.find(u => u.id === selectedOwner)?.name || selectedOwner;
      chips.push({ key: 'owner', label: `Owner: ${ownerLabel}`, clear: () => setSelectedOwner('All') });
    }
    if (selectedStage !== 'All') {
      const stageLabel = stages.find(s => s.id === selectedStage)?.name || selectedStage;
      chips.push({ key: 'stage', label: `Stage: ${stageLabel}`, clear: () => setSelectedStage('All') });
    }
    if (quickLeadFilter !== 'All') {
      const quickLabels = { Outbound: 'Outbound leads', Inbound: 'Inbound inquiries', New: 'New, not contacted' };
      chips.push({ key: 'quick', label: quickLabels[quickLeadFilter] || quickLeadFilter, clear: () => setQuickLeadFilter('All') });
    }
    return chips;
  }, [searchQuery, selectedSource, selectedOwner, selectedStage, quickLeadFilter, users, stages, setSearchQuery, setSelectedSource, setSelectedOwner, setSelectedStage, setQuickLeadFilter]);

  const clearAllFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedSource('All');
    setSelectedOwner('All');
    setSelectedStage('All');
    setQuickLeadFilter('All');
  }, [setSearchQuery, setSelectedSource, setSelectedOwner, setSelectedStage, setQuickLeadFilter]);

  React.useEffect(() => {
    if (quickLeadFilter === 'MyLeads') setQuickLeadFilter('All');
  }, [quickLeadFilter, setQuickLeadFilter]);

  const handleToggleSelectAll = () => {
    if (selectedLeadIds.length === visibleLeads.length && visibleLeads.length > 0) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(visibleLeads.map(l => l.id));
    }
  };

  const handleToggleSelectLead = (id) => {
    setSelectedLeadIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const handleBulkDelete = () => {
    if (selectedLeadIds.length === 0) return;
    const idsToDelete = [...selectedLeadIds];
    const count = idsToDelete.length;
    setConfirmState({
      title: `Delete ${count} selected ${count === 1 ? 'lead' : 'leads'}?`,
      description: 'Selected leads will be removed from your active list. You can undo within 5 seconds.',
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: () => {
        scheduleAnimatedDelete(idsToDelete);
      },
    });
  };

  // 3-Dots Action Handlers
  const handleOpenAddActivityModal = (lead) => {
    setOpenLeadMenu(null);
    setActivityModalLead(lead);
  };

  const handleSubmitActivityFromModal = async (payload) => {
    const { activityData, outcomeData, targetEntity } = payload;

    // 1. Create activity record
    if (onCreateActivity) {
      await onCreateActivity(activityData);
    }
    if (activityData.followUp) {
      setActivityModalLead(null);
      return;
    }

    const leadDeal = deals.find(d => d.leadId === targetEntity.id && !d.isRebuy) || deals.find(d => d.leadId === targetEntity.id);

    // 2. Stage & Status Updates
    if (outcomeData.shouldAdvanceStage && outcomeData.targetStageObj) {
      if (leadDeal && onTransitionDealStage) {
        await onTransitionDealStage(leadDeal.id, {
          targetStageId: outcomeData.targetStageObj.id,
          user: currentUser,
          answers: outcomeData.criteriaAnswers || {},
          note: activityData.description || outcomeData.summaryNote || '',
        });
      } else if (onUpdateLead) {
        await onUpdateLead(targetEntity.id, {
          status: outcomeData.newStatus || 'Qualified'
        });
      }
    } else if (outcomeData.requiresManagerApproval && outcomeData.targetStageObj) {
      const fromStg = outcomeData.fromStageObj || (leadDeal ? stages.find(s => s.id === leadDeal.stageId) : sortedStages[0]);
      const checkPayload = {
        dealId: leadDeal?.id || null,
        leadId: targetEntity.id,
        dealTitle: leadDeal?.title || targetEntity.title,
        leadTitle: targetEntity.title,
        fromStageId: fromStg?.id,
        fromStageName: fromStg?.name || 'New Lead',
        targetStageId: outcomeData.targetStageObj.id,
        targetStageName: outcomeData.targetStageObj.name,
        submittedBy: currentUser.id,
        submittedByName: currentUser.name,
        answers: outcomeData.criteriaAnswers || {},
        note: activityData.description || outcomeData.summaryNote || '',
        status: 'pending_review',
        outcome: 'advanced',
        badgeText: `Pending ${outcomeData.targetStageObj.name} Approval`
      };

      if (onSubmitStageGateCheck) {
        await onSubmitStageGateCheck(checkPayload);
      } else {
        throw new Error('Approval submission is unavailable. Try again after refreshing.');
      }
    } else {
      // Stage remains same, status = 'Follow up'
      if (onUpdateLead) {
        await onUpdateLead(targetEntity.id, {
          status: 'Follow up'
        });
      }
    }

    // 3. Create Follow-up Task for Assigned Rep
    if (onCreateTask && outcomeData.assignedOwnerId) {
      const activityTime = new Date(activityData.timestamp).toTimeString().slice(0, 8);
      await onCreateTask({
        title: `[Follow-up] ${activityData.type}: ${targetEntity.title}`,
        dueDate: `${outcomeData.dueDate || getLocalDateInputValueAfterDays(1)}T${activityTime}`,
        type: activityData.type === 'Meeting' ? 'Meeting' : 'Call',
        linkedType: 'Lead',
        linkedId: targetEntity.id,
        linkedTitle: targetEntity.title,
        ownerId: outcomeData.assignedOwnerId,
        ownerName: outcomeData.assignedOwnerName,
        status: 'pending',
        note: outcomeData.summaryNote
      });
    }

    setActivityModalLead(null);
  };

  const handleOpenAddModal = (isRecurring = false) => {
    setEditingLead(null);
    setFormValidationError('');
    setCustomFieldsText('{}');
    setFormData({
      title: '',
      contactName: '',
      contactEmail: '',
      contactPhone: '',
      alternatePhone: '',
      companyName: '',
      category: '',
      location: '',
      source: isRecurring ? '' : 'Website',
      isOutbound: isRecurring ? null : false,
      status: isRecurring ? '' : 'New',
      ownerId: isRecurring ? '' : (currentUser.role === 'Sales Rep' ? currentUser.id : (assignableLeadOwners[0]?.id || currentUser.id)),
      notes: '',
      isRecurring,
      recurrenceFrequency: isRecurring ? DEFAULT_LEAD_RECURRENCE_FREQUENCY : null,
      recurrenceDate: isRecurring ? getDefaultLeadRecurrenceDate() : '',
      recurrenceInterval: 1,
      recurrenceDays: [],
      lastContactedDate: '',
      nextFollowUpDate: isRecurring ? '' : getLocalDateInputValueAfterDays(2)
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (lead) => {
    if (lead.isRecurring && !isAdmin) {
      onLeadSectionChange?.('recurring');
      return;
    }
    setEditingLead(lead);
    setFormValidationError('');
    setCustomFieldsText(JSON.stringify(lead.customFields || {}, null, 2));
    setFormData({
      ...lead,
      contactName: lead.contactName || '',
      contactEmail: lead.contactEmail || '',
      contactPhone: lead.contactPhone || '',
      alternatePhone: lead.alternatePhone || '',
      companyName: lead.companyName || '',
      category: lead.category || '',
      location: lead.location || '',
      source: lead.source || '',
      ownerId: lead.ownerId || '',
      notes: lead.notes || '',
      recurrenceFrequency: lead.recurrenceFrequency || DEFAULT_LEAD_RECURRENCE_FREQUENCY,
      recurrenceDate: lead.recurrenceDate || getDefaultLeadRecurrenceDate(),
      recurrenceInterval: lead.recurrenceInterval ?? 1,
      recurrenceDays: lead.recurrenceDays || [],
      lastContactedDate: lead.lastContactedDate || '',
      nextFollowUpDate: lead.nextFollowUpDate || '',
    });
    setIsModalOpen(true);
  };

  const handleMoveToRecurring = (lead) => {
    setOpenLeadMenu(null);
    if (!isAdmin) return;
    setConfirmState({
      title: `Move “${lead.title}” to Recurring Leads?`,
      description: 'Existing lead details will be preserved and a monthly rebuy schedule will be attached.',
      confirmLabel: 'Move to Recurring',
      tone: 'primary',
      onConfirm: async () => {
        await onUpdateLead(lead.id, {
          isRecurring: true,
          recurrenceFrequency: DEFAULT_LEAD_RECURRENCE_FREQUENCY,
          recurrenceDate: getDefaultLeadRecurrenceDate(),
          recurrenceInterval: 1,
          recurrenceDays: [],
        });
      },
    });
  };

  const handleClearRecurringLeads = () => {
    if (!isAdmin || isClearingRecurring) return;
    setConfirmState({
      title: 'Permanently delete all recurring leads?',
      description: 'This applies to all recurring leads in this workspace (not just the current page or filters). Leads with linked deals, tasks, notes, activity, or active attachments will block the clear. This cannot be undone.',
      confirmLabel: 'Delete all recurring',
      tone: 'danger',
      onConfirm: async () => {
        setRecurringClearError('');
        setIsClearingRecurring(true);
        try {
          await onClearRecurringLeads();
          setSearchQuery('');
          setRecurringStatus('All');
          setRecurringOwner('All');
          setRecurringDateFilter('');
          setRecurringSort('recurrence-asc');
          recurringPage.firstPage();
        } catch (error) {
          setRecurringClearError(error.message || 'Could not clear recurring leads.');
        } finally {
          setIsClearingRecurring(false);
        }
      },
    });
  };

  const handleRecurringImportComplete = result => {
    if (!result?.stats?.successfullyImported) return;
    setSearchQuery('');
    setRecurringStatus('All');
    setRecurringOwner('All');
    setRecurringDateFilter('');
    setRecurringSort('recurrence-asc');
    recurringPage.firstPage();
  };

  React.useEffect(() => {
    if (!createRequest) return;
    handleOpenAddModal();
    onConsumeCreateRequest?.();
  }, [createRequest]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSavingLead) return;
    setFormValidationError('');

    const titleTrimmed = (formData.title || '').trim();
    const contactTrimmed = (formData.contactName || '').trim();

    if (!titleTrimmed || (!formData.isRecurring && !contactTrimmed)) {
      setFormValidationError(formData.isRecurring ? 'Lead name is required.' : 'Lead title and contact name are required.');
      return;
    }

    // Validation: Lead title cannot consist of only numbers (must include letters from any language)
    if (!formData.isRecurring && (/^\d+$/.test(titleTrimmed) || !/\p{L}/u.test(titleTrimmed))) {
      setFormValidationError('Lead Title cannot be purely numeric. Please include letters or descriptive text (e.g. "Lead 101" or "AeroTech Inquiry").');
      return;
    }

    if (!formData.isRecurring && (/^\d+$/.test(contactTrimmed) || !/\p{L}/u.test(contactTrimmed))) {
      setFormValidationError('Contact Name cannot be purely numeric. Please enter a valid name (e.g. "David Miller").');
      return;
    }

    let customFields;
    try {
      customFields = JSON.parse(customFieldsText || '{}');
      if (!customFields || Array.isArray(customFields) || typeof customFields !== 'object' ||
        Object.values(customFields).some(value => !['string', 'number', 'boolean'].includes(typeof value) && value !== null)) {
        throw new Error();
      }
    } catch {
      setFormValidationError('Custom fields must be a JSON object with text, number, boolean, or null values.');
      return;
    }

    const { notes } = formData;
    const editable = ['title', 'contactName', 'contactEmail', 'contactPhone', 'alternatePhone', 'companyName', 'source', 'status', 'ownerId', 'notes', 'isRecurring', 'recurrenceFrequency', 'recurrenceDate', 'recurrenceInterval', 'recurrenceDays', 'category', 'location', 'lastContactedDate', 'nextFollowUpDate', 'isOutbound'];
    const leadFields = Object.fromEntries(editable.filter(key => key in formData).map(key => [key, formData[key]]));
    leadFields.notes = notes || '';
    leadFields.customFields = customFields;
    if (formData.isRecurring) {
      if (editingLead?.isRecurring) delete leadFields.nextFollowUpDate;
      leadFields.ownerId = formData.ownerId || null;
      leadFields.recurrenceInterval = Number(formData.recurrenceInterval) || 1;
      leadFields.recurrenceDays = formData.recurrenceDays || [];
      if (formData.recurrenceFrequency === 'monthly_dates' && !leadFields.recurrenceDays.length) {
        setFormValidationError('Choose at least one day of the month.');
        return;
      }
    } else {
      delete leadFields.recurrenceFrequency;
      delete leadFields.recurrenceDate;
      delete leadFields.recurrenceInterval;
      leadFields.isRecurring = false;
    }
    setIsSavingLead(true);
    try {
      const saved = editingLead
        ? await onUpdateLead(editingLead.id, leadFields)
        : await onCreateLead(leadFields);
      if (!formData.isRecurring && notes?.trim() && saved?.id && onCreateNote) {
        try {
          await onCreateNote({
            text: notes.trim(), linkedType: 'Lead', linkedId: saved.id,
            authorId: currentUser.id, authorName: currentUser.name,
          });
        } catch {
          // The lead was saved; the note endpoint already reports its own error.
        }
      }
      setIsModalOpen(false);
    } catch (error) {
      setFormValidationError(error.message || 'Could not save this lead. Try again.');
    } finally {
      setIsSavingLead(false);
    }
  };

  const activeSectionLoading = (leadSection === 'recurring' ? recurringPage : leadSection === 'archived' ? archivedPage : page).loading;

  return (
    <div className="flex min-h-full md:h-full md:overflow-hidden flex-col bg-[var(--canvas)] px-2.5 py-2.5 text-[var(--ink)] md:px-[10px] md:py-3">

      {openLeadMenu && <ViewportMenu anchor={openLeadMenu.anchor}>
        <button
          role="menuitem"
          onClick={() => { setOpenLeadMenu(null); if (onOpenLeadJourney) onOpenLeadJourney(openLeadMenu.lead); }}
          className="w-full px-3.5 py-2 hover:bg-[var(--canvas)] flex items-center gap-2 text-[var(--ink)] transition-colors"
        >
          <Layers className="w-3.5 h-3.5 text-[var(--primary)]" />
          <span>Lead Journey</span>
        </button>
        <button
          role="menuitem"
          onClick={() => { setOpenLeadMenu(null); if (onOpenDrawer) onOpenDrawer('lead', openLeadMenu.lead); }}
          className="w-full px-3.5 py-2 hover:bg-[var(--canvas)] flex items-center gap-2 text-[var(--ink)] transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[var(--primary)]" />
          <span>Open Lead 360</span>
        </button>
        {isAdmin && !openLeadMenu.lead.isRecurring && <button
          role="menuitem"
          onClick={() => handleMoveToRecurring(openLeadMenu.lead)}
          className="w-full px-3.5 py-2 hover:bg-[var(--canvas)] flex items-center gap-2 text-[var(--ink)] transition-colors"
        >
          <Repeat className="w-3.5 h-3.5 text-[var(--primary)]" />
          <span>Move to Recurring Leads</span>
        </button>}
        <button
          role="menuitem"
          onClick={() => handleOpenAddActivityModal(openLeadMenu.lead)}
          className="w-full px-3.5 py-2 hover:bg-[var(--canvas)] flex items-center gap-2 text-[var(--ink)] transition-colors"
        >
          <Calendar className="w-3.5 h-3.5 text-[#3F7A5C]" />
          <span>Add Activity</span>
        </button>
      </ViewportMenu>}

      {/* Page Header */}
      <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 pb-2">
        <div className="flex items-baseline gap-2">
          <h1 className="font-display text-base font-bold tracking-tight text-[var(--ink)]">Leads</h1>
          <span className="text-[11px] text-[var(--ink-muted)]">{leadSection === 'recurring' ? `${recurringPage.total.toLocaleString()} recurring` : leadSection === 'archived' ? `${archivedPage.total.toLocaleString()} archived` : `${page.total.toLocaleString()} records`}</span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {leadSection === 'recurring' && isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setIsRecurringImportOpen(true)}
                aria-label="Import Companies"
                title="Import Companies"
                className="crm-expand-btn crm-expand-btn--secondary"
              >
                <Upload aria-hidden="true" />
                <span>Import Companies</span>
              </button>
              <details className="relative">
                <summary className="crm-toolbar-trigger list-none">More options</summary>
                <div className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={handleClearRecurringLeads}
                    disabled={!onClearRecurringLeads || isClearingRecurring}
                    className="w-full rounded-lg px-3 py-2 text-left text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] flex items-center gap-2 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isClearingRecurring ? 'Deleting…' : 'Delete all recurring leads'}</span>
                  </button>
                </div>
              </details>
            </>
          )}
          {leadSection === 'regular' && selectedLeadIds.length > 0 && (
            <button
              type="button"
              onClick={handleBulkDelete}
              aria-label={`Delete Selected (${selectedLeadIds.length})`}
              title={`Delete Selected (${selectedLeadIds.length})`}
              className="crm-chip-enter crm-expand-btn crm-expand-btn--danger"
            >
              <Trash2 aria-hidden="true" />
              <span>Delete Selected ({selectedLeadIds.length})</span>
            </button>
          )}
          {leadSection === 'regular' && ['Admin', 'Coordinator', 'Manager', 'Sales Rep'].includes(currentUser.role) && (
            <button
              type="button"
              onClick={() => setIsNonRecurringImportOpen(true)}
              aria-label="Import Leads"
              title="Import Leads"
              className="crm-expand-btn crm-expand-btn--secondary"
            >
              <Upload aria-hidden="true" />
              <span>Import Leads</span>
            </button>
          )}

          {(leadSection === 'regular' || (leadSection === 'recurring' && isAdmin)) && (
            <button
              type="button"
              onClick={() => handleOpenAddModal(leadSection === 'recurring')}
              aria-label={leadSection === 'recurring' ? 'Add Recurring Lead' : 'Add New Lead'}
              title={leadSection === 'recurring' ? 'Add Recurring Lead' : 'Add New Lead'}
              className="crm-expand-btn crm-expand-btn--primary"
            >
              <Plus aria-hidden="true" />
              <span>{leadSection === 'recurring' ? 'Add Recurring Lead' : 'Add New Lead'}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] shrink-0">
        <div ref={sectionTabsRef} role="tablist" aria-label="Lead section" className="relative flex min-w-0 items-center gap-5 overflow-x-auto overflow-y-hidden no-scrollbar">
          {sectionTabBox.ready && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-[var(--primary)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)]"
              style={{
                width: `${sectionTabBox.width}px`,
                transform: `translateX(${sectionTabBox.left}px)`,
              }}
            />
          )}
          {[
            { id: 'regular', route: 'new', label: 'New Leads', count: activeSection === 'new' ? (page.facets?.All || page.total || 0) : (tabCounts.regular ?? page.facets?.All ?? page.total ?? 0) },
            { id: 'recurring', route: 'recurring', label: 'Recurring', count: activeSection === 'recurring' ? recurringPage.total : (tabCounts.recurring ?? recurringPage.total) },
            ...(isAdmin ? [{ id: 'archived', route: 'archived', label: 'Archived', count: activeSection === 'archived' ? archivedPage.total : (tabCounts.archived ?? archivedPage.total) }] : []),
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`lead-section-${tab.route}`}
              aria-selected={leadSection === tab.id}
              aria-controls={`lead-section-panel-${tab.route}`}
              onClick={() => {
                const order = ['regular', 'recurring', 'archived'];
                const prevIdx = order.indexOf(leadSection);
                const nextIdx = order.indexOf(tab.id);
                if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
                  setSectionDir(nextIdx > prevIdx ? 1 : -1);
                }
                onLeadSectionChange?.(tab.route);
                setSelectedLeadIds([]);
              }}
              className={`relative -mb-px flex min-h-9 shrink-0 items-center gap-1.5 border-0 px-0 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] ${leadSection === tab.id
                ? 'text-[var(--primary-ink,var(--primary))]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
            >
              <span>{tab.label}</span>
              <span className="text-[10px] font-normal text-[var(--ink-muted)]">
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="crm-toolbar shrink-0">
        <label className="crm-toolbar-search">
          <span className="sr-only">Search leads</span>
          <Search aria-hidden="true" />
          <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search name, contact or company" />
        </label>
        {leadSection === 'regular' && (
          <>
            <label className="sr-only" htmlFor="lead-source-filter">Lead source</label>
            <select id="lead-source-filter" aria-label="Lead source" value={selectedSource} onChange={e => setSelectedSource(e.target.value)}
              className={'crm-toolbar-select' + (selectedSource !== 'All' ? ' is-active' : '')}>
              <option value="All">Source: All</option><option value="Outbound">Source: Outbound</option><option value="Inbound">Source: Inbound</option>
              <option value="Website">Source: Website</option><option value="LinkedIn">Source: LinkedIn</option><option value="Trade Show">Source: Trade show</option>
            </select>
            <label className="sr-only" htmlFor="lead-owner-filter">Lead owner</label>
            <select id="lead-owner-filter" aria-label="Lead owner" value={selectedOwner} onChange={e => setSelectedOwner(e.target.value)}
              className={'crm-toolbar-select' + (selectedOwner !== 'All' ? ' is-active' : '')}>
              <option value="All">Owner: {currentUser.role === 'Sales Rep' ? 'Assigned to me' : 'All'}</option>
              {users.map(u => <option key={u.id} value={u.id}>Owner: {u.name}</option>)}
            </select>
            <label className="sr-only" htmlFor="lead-stage-filter">Pipeline stage</label>
            <select id="lead-stage-filter" aria-label="Pipeline stage" value={selectedStage} onChange={e => setSelectedStage(e.target.value)}
              className={'crm-toolbar-select' + (selectedStage !== 'All' ? ' is-active' : '')}>
              <option value="All">Stage: All</option>{stages.map(stg => <option key={stg.id} value={stg.id}>Stage: {stg.name}</option>)}
            </select>
            <details className="relative">
              <summary className={'crm-toolbar-trigger' + (quickLeadFilter !== 'All' ? ' is-active' : '')}>More filters{quickLeadFilter !== 'All' && <span className="ml-0.5 rounded-full bg-[var(--primary)]/15 px-1.5 text-[10px] font-bold">1</span>}</summary>
              <div className="absolute right-0 top-full z-30 mt-1.5 w-52 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-lg">
                <label className="block text-[11px] font-semibold text-[var(--ink-muted)]" htmlFor="lead-quick-filter">Lead status</label>
                <select id="lead-quick-filter" value={quickLeadFilter} onChange={e => setQuickLeadFilter(e.target.value)} className="mt-1.5 h-8 w-full rounded-full bg-[var(--surface-muted)] px-3 text-xs text-[var(--ink)] outline-none">
                  <option value="All">All leads</option><option value="Outbound">Outbound leads</option><option value="Inbound">Inbound inquiries</option><option value="New">New, not contacted</option>
                </select>
              </div>
            </details>
            <div role="group" aria-label="Lead view" className="crm-toolbar-segmented ml-auto">
              <button type="button" aria-pressed={leadsView === 'list'} onClick={() => setLeadsView('list')}>
                <List size={14} aria-hidden="true" />List
              </button>
              <button type="button" aria-pressed={leadsView === 'board'} onClick={() => setLeadsView('board')}>
                <LayoutGrid size={14} aria-hidden="true" />Board
              </button>
            </div>
          </>
        )}
        {leadSection === 'recurring' && (
          <>
            {isManaged && (
              <select aria-label="Responsible rep" className={'crm-toolbar-select' + (recurringOwner !== 'All' ? ' is-active' : '')} value={recurringOwner} onChange={event => setRecurringOwner(event.target.value)}>
                <option value="All">Owner: All</option>{users.filter(user => user.active !== false).map(user => <option key={user.id} value={user.id}>Owner: {user.name}</option>)}
              </select>
            )}
            <select aria-label="Recurring lead view" className={'crm-toolbar-select' + (recurrenceView !== 'All' ? ' is-active' : '')} value={recurrenceView} onChange={event => setRecurrenceView(event.target.value)}>
              {RECURRING_VIEWS.filter(([id]) => isManaged || id !== 'unassigned').map(([id, label]) => <option key={id} value={id}>{label}{recurringPage.facets?.[id] != null ? ` (${recurringPage.facets[id]})` : ''}</option>)}
            </select>
            <select aria-label="Sort recurring leads" className="crm-toolbar-select" value={recurringSort} onChange={event => setRecurringSort(event.target.value)}>
              <option value="recurrence-asc">Sort: Expected purchase</option>
              <option value="title-asc">Sort: Name</option>
            </select>
            <button type="button" className="crm-toolbar-trigger text-[var(--primary-ink,var(--primary))]" onClick={() => { setSearchQuery(''); setRecurringOwner('All'); setRecurrenceView('All'); setRecurringSort('recurrence-asc'); }}>Reset</button>
          </>
        )}
        {leadSection === 'archived' && isAdmin && (
          <span className="text-[11px] text-[var(--ink-muted)] ml-auto">{archivedPage.total.toLocaleString()} archived</span>
        )}
      </div>

      {leadSection === 'regular' && (
        <section id="lead-section-panel-new" role="tabpanel" aria-labelledby="lead-section-new" style={{ '--dir': sectionDir }} className="crm-tab-panel flex min-h-0 flex-1 flex-col">
          {activeSectionLoading ? <LeadsSkeleton /> : (
          <div key={leadsView} style={{ '--dir': leadsView === 'board' ? 1 : -1 }} className="crm-tab-panel flex min-h-0 flex-1 flex-col">
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border-subtle)] py-2" aria-label="Active filters">
              {activeFilterChips.map(chip => (
                <span
                  key={chip.key}
                  className="crm-chip-enter inline-flex items-center gap-1.5 rounded-full border border-[var(--primary-border)] bg-[var(--primary-subtle)] pl-2.5 pr-1.5 py-0.5 text-[11px] font-semibold text-[var(--primary)]"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={chip.clear}
                    aria-label={`Remove ${chip.label} filter`}
                    className="inline-flex h-4 w-4 items-center justify-center rounded-full hover:bg-[var(--primary)]/15 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={clearAllFilters}
                className="crm-chip-enter ml-1 px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-2 hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {leadsView === 'board' && <LeadsBoard leads={visibleLeads} stages={stages} deals={deals} users={users}
            currentUser={currentUser} onOpenLeadJourney={onOpenLeadJourney} onOpenDrawer={onOpenDrawer}
            onTransitionDealStage={onTransitionDealStage} onSubmitStageGateCheck={onSubmitStageGateCheck}
            onApproveStageGateCheck={onApproveStageGateCheck} onRejectStageGateCheck={onRejectStageGateCheck} />}

          {leadsView === 'list' && <>
          {/* Responsive Mobile Cards View (< md) */}
          <div className="space-y-3 md:hidden">
            {visibleLeads.length === 0 ? (
              <div className="bg-transparent p-6 text-center text-xs text-[var(--ink-muted)]">
                No leads found matching criteria.
              </div>
            ) : (
              visibleLeads.map(lead => {
                const isSelected = selectedLeadIds.includes(lead.id);
                const leadDeal = deals.find(d => d.leadId === lead.id && !d.isRebuy) || deals.find(d => d.leadId === lead.id);
                const currentStageName = leadDeal ? leadDeal.stageName : 'New Lead';
                const currentStageObj = stages.find(s => s.id === leadDeal?.stageId);

                return (
                  <div
                    key={lead.id}
                    onClick={(e) => {
                      if (e.target.closest('button') || e.target.closest('input') || e.target.closest('a')) return;
                      if (onOpenLeadJourney) onOpenLeadJourney(lead);
                      else if (onOpenDrawer) onOpenDrawer('lead', lead);
                      else handleOpenEditModal(lead);
                    }}
                    className={`bg-[var(--surface)] border rounded-xl p-4 space-y-3 transition-colors cursor-pointer ${isSelected ? 'border-[var(--primary)] bg-[var(--canvas)]' : 'border-[var(--border)]'
                      }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelectLead(lead.id)}
                          className="w-4 h-4 rounded border-[var(--border)] bg-[var(--canvas)] text-[var(--primary)] focus:ring-0 cursor-pointer"
                        />
                        <div>
                          <h3 className="font-display font-bold text-xs text-[var(--ink)]">{lead.title}</h3>
                          {lead.isRecurring && <span className="inline-flex items-center gap-1 text-xs text-[var(--primary)]"><Repeat size={12} />Recurring</span>}
                          <div className="text-[11px] text-[var(--ink-muted)] flex items-center gap-1 mt-0.5">
                            <Building2 className="w-3 h-3 text-[var(--ink-muted)]" />
                            <span>{lead.companyName || 'Unlinked Company'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 relative">
                        <button
                          onClick={() => handleOpenEditModal(lead)}
                          className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded-lg transition-colors"
                          title="Edit Lead"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <div className="relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const anchor = e.currentTarget;
                              setOpenLeadMenu(current => current?.lead.id === lead.id ? null : { lead, anchor });
                            }}
                            className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded-lg transition-colors"
                            title="Lead Quick Actions"
                            aria-label={`Quick actions for ${lead.title}`}
                            aria-haspopup="menu"
                            aria-expanded={openLeadMenu?.lead.id === lead.id}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between text-[11px] text-[var(--ink-muted)] pt-2 border-t border-[var(--border)] gap-2">
                      <div>
                        <span className="font-bold text-[var(--ink)]">{lead.contactName}</span>
                        {lead.contactEmail && <span className="block text-[10px] text-[var(--ink-muted)] font-mono">{lead.contactEmail}</span>}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(() => {
                          const badgeStyle = getStageBadgeStyle(currentStageObj || {});
                          return (
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle.badgeClass}`}>
                              {currentStageName}
                            </span>
                          );
                        })()}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${lead.isOutbound === true
                          ? 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
                          : 'bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary-border)]'
                          }`}>
                          {lead.isOutbound === true ? 'Outbound' : lead.isOutbound === false ? 'Inbound' : 'Unavailable'}
                        </span>
                      </div>
                    </div>



                    <div className="flex items-center justify-between text-[10px] text-[var(--ink-muted)] pt-1 font-mono">
                      <span>Assigned: {lead.ownerName || 'Unassigned'}</span>
                      <span>{formatDate(lead.lastActivityDate)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Leads Table (>= md) */}
          {visibleLeads.length === 0 ? (
            <div className="hidden md:flex items-center justify-center px-4 py-12 text-center text-[var(--ink-muted)] bg-transparent">
              <div className="max-w-xs mx-auto space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--primary-subtle)] text-[var(--primary)] flex items-center justify-center mx-auto border border-[var(--primary-border)]">
                  <Users className="w-5 h-5" />
                </div>
                <p className="font-bold text-xs text-[var(--ink)]">No leads match your active filters</p>
                <p className="text-[11px] text-[var(--ink-muted)]">Try clearing search or switch to another filter chip.</p>
                <button
                  onClick={() => handleOpenAddModal(false)}
                  className="mt-1 px-3 py-1.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create New Lead</span>
                </button>
              </div>
            </div>
          ) : (
          <div className="hidden md:flex md:flex-col min-h-0 flex-1">
            <div className="crm-excel-wrap">
              <table className="crm-excel-table min-w-[960px]">
                <thead>
                  <tr>
                    <th scope="col" className="crm-excel-check">
                      <input
                        type="checkbox"
                        checked={visibleLeads.length > 0 && selectedLeadIds.length === visibleLeads.length}
                        onChange={handleToggleSelectAll}
                        aria-label="Select all leads"
                        className="cursor-pointer"
                      />
                    </th>
                    <th scope="col" className="w-[22%] min-w-[180px]">Lead</th>
                    <th scope="col" className="w-[18%] min-w-[140px]">Contact</th>
                    <th scope="col" className="w-[15%] min-w-[120px]">Stage</th>
                    <th scope="col" className="w-[18%] min-w-[140px]">Owner</th>
                    <th scope="col" className="w-[12%] min-w-[90px]">Source</th>
                    <th scope="col" className="w-[10%] min-w-[85px]">Activity</th>
                    <th scope="col" className="crm-excel-sticky-actions text-right w-[84px] min-w-[84px]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleLeads.map((lead, idx) => {
                      const isSelected = selectedLeadIds.includes(lead.id);
                      const isExiting = exitingLeadIds.has(lead.id);
                      const leadDeal = deals.find(d => d.leadId === lead.id && !d.isRebuy) || deals.find(d => d.leadId === lead.id);
                      const currentStageName = leadDeal ? leadDeal.stageName : lead.isRecurring ? 'Buy Again (Renewal)' : 'New Lead';
                      const currentStageObj = stages.find(s => s.id === leadDeal?.stageId) || (lead.isRecurring ? stages.find(s => s.category === 'Buy Again' || s.name === 'Buy Again (Renewal)' || s.id === 'stg-7') : null);
                      const titleLabel = (lead.title || '').trim();
                      const companyLabel = (lead.companyName || '').trim();
                      const contactLabel = (lead.contactName || '').trim();
                      const subtitleLabel = companyLabel && companyLabel.toLowerCase() !== titleLabel.toLowerCase()
                        ? companyLabel
                        : contactLabel && contactLabel.toLowerCase() !== titleLabel.toLowerCase()
                          ? contactLabel
                          : '';
                      const ownerLabel = lead.ownerName || 'Unassigned';
                      const rawSource = lead.source || (lead.isOutbound === true ? 'Outbound' : lead.isOutbound === false ? 'Inbound' : '');
                      const shortSource = formatSourceLabel(lead.source, lead.isOutbound);
                      const fullActivityDate = formatDate(lead.lastActivityDate);
                      const relativeActivity = formatRelativeDate(lead.lastActivityDate);

                      return (
                        <tr
                          key={lead.id}
                          ref={getLeadRowRef(lead.id)}
                          onClick={(e) => {
                            if (e.target.closest('button') || e.target.closest('input') || e.target.closest('a')) return;
                            if (onOpenLeadJourney) onOpenLeadJourney(lead);
                            else if (onOpenDrawer) onOpenDrawer('lead', lead);
                            else handleOpenEditModal(lead);
                          }}
                          className={`cursor-pointer ${isSelected ? 'is-selected' : ''} ${isExiting ? 'crm-row-exiting' : ''}`}
                        >
                          {/* Select Checkbox */}
                          <td className="crm-excel-check">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectLead(lead.id)}
                              aria-label={`Select ${lead.title}`}
                              className="cursor-pointer"
                            />
                          </td>

                          {/* Lead Title & Secondary Name */}
                          <td>
                            <div className="text-[13px] font-semibold text-[var(--ink)] leading-snug truncate">{lead.title}</div>
                            {subtitleLabel && (
                              <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">{subtitleLabel}</div>
                            )}
                          </td>

                          {/* Reach (Phone / Email) */}
                          <td>
                            {lead.contactPhone ? (
                              <a href={`tel:${lead.contactPhone}`} className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)] tabular-nums truncate">
                                <Phone className="w-3 h-3 shrink-0 opacity-60" aria-hidden="true" />
                                <span className="truncate">{lead.contactPhone}</span>
                              </a>
                            ) : lead.contactEmail ? (
                              <a href={`mailto:${lead.contactEmail}`} className="inline-flex items-center gap-1.5 text-[12px] text-[var(--primary-ink,var(--primary))] hover:underline truncate">
                                <Mail className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                                <span className="truncate">{lead.contactEmail}</span>
                              </a>
                            ) : (
                              <span className="text-[var(--ink-muted)] opacity-50">—</span>
                            )}
                          </td>

                          {/* Pipeline Stage Badge */}
                          <td>
                            {(() => {
                              const badgeStyle = getStageBadgeStyle(currentStageObj || {});
                              const isPendingApproval = lead.status === 'Pending Review' || Boolean(leadDeal?.pendingGateCheck);
                              return (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 border whitespace-nowrap ${badgeStyle.badgeClass}`}>
                                    <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
                                    {currentStageName}
                                  </span>
                                  {isPendingApproval && (
                                    <span className="text-[10px] font-semibold text-[var(--warning)] bg-[var(--warning-bg)] px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                                      <Clock className="w-2.5 h-2.5" />
                                      <span>Pending</span>
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </td>

                          {/* Owner with Initials Avatar */}
                          <td>
                            <div className="inline-flex items-center gap-2 min-w-0">
                              <span className={`crm-owner-avatar ${getOwnerAvatarTone(ownerLabel)}`} aria-hidden="true">
                                {getOwnerInitials(ownerLabel)}
                              </span>
                              <span className={`text-[12px] truncate ${lead.ownerName ? 'text-[var(--ink)] font-medium' : 'text-[var(--ink-muted)]'}`}>
                                {ownerLabel}
                              </span>
                            </div>
                          </td>

                          {/* Source */}
                          <td>
                            {shortSource !== '—' ? (
                              <span
                                title={rawSource || undefined}
                                className="inline-flex items-center rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-muted)] whitespace-nowrap"
                              >
                                {shortSource}
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)] opacity-50">—</span>
                            )}
                          </td>

                          {/* Relative Activity */}
                          <td className="text-[var(--ink-muted)] text-[12px] tabular-nums whitespace-nowrap" title={fullActivityDate || undefined}>
                            {relativeActivity || '—'}
                          </td>

                          {/* Sticky Actions */}
                          <td className="crm-excel-sticky-actions text-right">
                            <div className="crm-excel-row-actions flex items-center justify-end gap-1 relative">
                              {['Qualified', 'Contacted'].includes(lead.status) && !leadDeal && onConvertToDeal && (
                                <button
                                  onClick={() => onConvertToDeal(lead)}
                                  className="px-2 py-0.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer"
                                  title="Convert to Deal"
                                >
                                  <ArrowRightLeft className="w-3 h-3" />
                                  <span>Convert</span>
                                </button>
                              )}
                              <button
                                onClick={() => handleOpenEditModal(lead)}
                                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded cursor-pointer"
                                title="Edit Lead"
                                aria-label={`Edit ${lead.title}`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const anchor = e.currentTarget;
                                  setOpenLeadMenu(current => current?.lead.id === lead.id ? null : { lead, anchor });
                                }}
                                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded cursor-pointer"
                                title="Lead Quick Actions"
                                aria-label={`Quick actions for ${lead.title}`}
                                aria-haspopup="menu"
                                aria-expanded={openLeadMenu?.lead.id === lead.id}
                              >
                                <MoreVertical className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
          )}
          </>}
          </div>
          )}
          <div className={visibleLeads.length > 0 && leadsView === 'list' ? 'crm-excel-footer' : 'shrink-0 px-3'}>
            <RecordPagination page={page} label="leads" />
          </div>
        </section>)}

      {leadSection === 'recurring' && <section id="lead-section-panel-recurring" role="tabpanel" aria-labelledby="lead-section-recurring" style={{ '--dir': sectionDir }} className="crm-tab-panel flex min-h-0 flex-1 flex-col">
        {recurringClearError && <p role="alert" className="text-sm text-[var(--danger)]">{recurringClearError}</p>}
        <RecurringLeadsPanel page={recurringPage} users={users} currentUser={currentUser}
          onChanged={onRecurringChanged} onEdit={handleOpenEditModal}
          onArchive={onArchiveRecurringLead} onOpenFollowUp={onOpenRecurringFollowUp} onOpen={lead => onOpenLeadJourney
            ? onOpenLeadJourney(lead, 'recurring')
            : onOpenDrawer?.('lead', lead)}
          stages={stages} />
      </section>}

      {leadSection === 'archived' && isAdmin && (
        <div key="archived" style={{ '--dir': sectionDir }} className="crm-tab-panel flex min-h-0 flex-1 flex-col">
          <ArchivedLeadsPanel page={archivedPage} search={searchQuery} onDeleteLead={onDeleteLead} />
        </div>
      )}

      {/* Add / Edit Lead Modal */}
      {isModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="lead-form-title" className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">

            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 id="lead-form-title" className="font-display text-sm font-bold text-[var(--ink)]">
                {editingLead
                  ? formData.isRecurring ? 'Edit Recurring Lead' : 'Edit Lead Opportunity'
                  : formData.isRecurring ? 'Create Recurring Lead' : 'Create New Lead Opportunity'}
              </h2>
              <button
                aria-label="Close lead form"
                disabled={isSavingLead}
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs max-h-[75vh] overflow-y-auto pr-1">
              {formValidationError && (
                <div className="p-3 bg-[var(--danger-bg)] border border-[var(--danger-border)] rounded-xl text-[var(--danger)] text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[var(--danger)] shrink-0" />
                  <span>{formValidationError}</span>
                </div>
              )}

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">
                  {formData.isRecurring ? 'Lead Name *' : 'Lead Opportunity Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder={formData.isRecurring ? 'Enter the lead name' : 'e.g. AeroTech Circuit Thermal Pads Supply'}
                  className={`w-full bg-[var(--canvas)] border rounded-xl p-2.5 text-[var(--ink)] focus:outline-none ${!formData.isRecurring && /^\d+$/.test((formData.title || '').trim()) && formData.title.trim().length > 0
                    ? 'border-[#B5423A] focus:border-[#B5423A]'
                    : 'border-[var(--border)] focus:border-[var(--primary)]'
                    }`}
                />
                {!formData.isRecurring && /^\d+$/.test((formData.title || '').trim()) && formData.title.trim().length > 0 && (
                  <p className="text-[11px] text-[var(--danger)] font-semibold mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 text-[var(--danger)]" />
                    <span>Title cannot be only numbers. Must include letters or text (e.g. "Lead 123").</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Contact Name{formData.isRecurring ? '' : ' *'}</label>
                  <input
                    type="text"
                    required={!formData.isRecurring}
                    value={formData.contactName}
                    onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                    placeholder="e.g. David Miller"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Company Name</label>
                  <input
                    type="text"
                    value={formData.companyName}
                    onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                    placeholder="e.g. AeroTech Solutions"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.contactEmail}
                    onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                    placeholder="email@example.com"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Phone</label>
                  <input
                    type="text"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    placeholder="+1 (512) 555-0100"
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Source</label>
                  <select
                    value={formData.source}
                    onChange={(e) => {
                      const nextSource = e.target.value;
                      setFormData({
                        ...formData,
                        source: nextSource,
                        ...(!editingLead && !formData.isRecurring ? { isOutbound: nextSource === 'Cold Outbound' } : {}),
                      });
                    }}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    {formData.isRecurring && <option value="">Unavailable</option>}
                    <option value="Website">Website</option>
                    <option value="Cold Outbound">Cold Outbound</option>
                    <option value="Inbound Inquiry">Inbound Inquiry</option>
                    <option value="Referral">Referral</option>
                    <option value="LinkedIn">LinkedIn</option>
                    <option value="Trade Show">Trade Show</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="lead-owner" className="block text-[var(--ink-muted)] font-semibold mb-1">Assigned Owner</label>
                  <select
                    id="lead-owner"
                    value={formData.ownerId}
                    onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    {formData.isRecurring && <option value="">Unassigned</option>}
                    {assignableLeadOwners.map(u => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Next Follow-up</label>
                <input
                  type="date"
                  readOnly={Boolean(editingLead?.isRecurring)}
                  value={formData.nextFollowUpDate || ''}
                  onChange={event => setFormData({ ...formData, nextFollowUpDate: event.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              {formData.isRecurring && <LeadScheduleFields value={formData} onChange={setFormData} existingSchedule={Boolean(editingLead?.isRecurring)} />}

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">{formData.isRecurring ? 'Notes and remarks' : 'Initial Notes'}</label>
                <textarea
                  rows={2}
                  value={formData.notes || ''}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Key background info or sample testing requirements..."
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] resize-none"
                />
              </div>

              {(editingLead || formData.isRecurring) && (
                <details className="rounded-xl border border-[var(--border)] bg-[var(--canvas)]/60 p-3">
                  <summary className="cursor-pointer font-semibold text-[var(--ink-muted)] select-none">
                    More details (status, category, location)
                  </summary>
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[var(--ink-muted)] font-semibold mb-1">Status</label>
                        <select
                          value={formData.status || ''}
                          onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                        >
                          {formData.isRecurring ? (
                            <>
                              <option value="Buy Again (Renewal)">Buy Again (Renewal)</option>
                              <option value="Contact Attempted">Contact Attempted</option>
                              <option value="Purchase Confirmed">Purchase Confirmed</option>
                              <option value="Renewal Postponed">Renewal Postponed</option>
                              <option value="Paused">Paused</option>
                            </>
                          ) : (
                            <>
                              {!formData.status && <option value="">Select status</option>}
                              <option value="New">New</option>
                              <option value="Contacted">Contacted</option>
                              <option value="Working">Working</option>
                              <option value="Qualified">Qualified</option>
                              <option value="Unqualified">Unqualified</option>
                              <option value="Converted">Converted</option>
                              <option value="Follow up">Follow up</option>
                              <option value="Pending Review">Pending Review</option>
                            </>
                          )}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[var(--ink-muted)] font-semibold mb-1">Lead Type</label>
                        <select
                          value={formData.isOutbound == null ? '' : formData.isOutbound ? 'outbound' : 'inbound'}
                          onChange={event => setFormData({ ...formData, isOutbound: event.target.value === '' ? null : event.target.value === 'outbound' })}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        >
                          {(formData.isRecurring || formData.isOutbound == null) && <option value="">Unavailable</option>}
                          <option value="inbound">Inbound</option>
                          <option value="outbound">Outbound</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[var(--ink-muted)] font-semibold mb-1">Alternate Phone</label>
                        <input
                          type="text"
                          value={formData.alternatePhone || ''}
                          onChange={event => setFormData({ ...formData, alternatePhone: event.target.value })}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--ink-muted)] font-semibold mb-1">Lead Category</label>
                        <input
                          type="text"
                          value={formData.category || ''}
                          onChange={event => setFormData({ ...formData, category: event.target.value })}
                          placeholder="Optional"
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[var(--ink-muted)] font-semibold mb-1">Location</label>
                        <input
                          type="text"
                          value={formData.location || ''}
                          onChange={event => setFormData({ ...formData, location: event.target.value })}
                          placeholder="Optional"
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                      <div>
                        <label className="block text-[var(--ink-muted)] font-semibold mb-1">Last Contacted</label>
                        <input
                          type="date"
                          value={formData.lastContactedDate || ''}
                          onChange={event => setFormData({ ...formData, lastContactedDate: event.target.value })}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>
                  </div>
                </details>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  disabled={isSavingLead}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingLead}
                  className="px-5 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-full font-bold shadow-2xs"
                >
                  {isSavingLead ? 'Saving…' : 'Save Lead'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* 1. ADD ACTIVITY MODAL WITH INTEGRATED STAGE QUALIFICATION & AUTO FOLLOW-UP */}
      {isRecurringImportOpen && (
        <RecurringLeadImportModal
          isOpen
          onClose={() => setIsRecurringImportOpen(false)}
          onImport={onImportRecurringLeads}
          users={users}
          onImported={handleRecurringImportComplete}
        />
      )}
      {isNonRecurringImportOpen && (
        <NonRecurringLeadImportModal
          isOpen
          onClose={() => setIsNonRecurringImportOpen(false)}
          onImport={onImportNonRecurringLeads}
        />
      )}

      <AddActivityModal
        isOpen={Boolean(activityModalLead)}
        onClose={() => setActivityModalLead(null)}
        targetEntity={activityModalLead}
        entityType="Lead"
        stages={stages}
        deals={deals}
        users={users}
        currentUser={currentUser}
        onSubmitActivity={handleSubmitActivityFromModal}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        cancelLabel="Cancel"
        tone={confirmState?.tone || 'primary'}
        isSubmitting={confirmBusy}
        onConfirm={async () => {
          if (!confirmState?.onConfirm) return;
          setConfirmBusy(true);
          try {
            await confirmState.onConfirm();
            setConfirmState(null);
          } finally {
            setConfirmBusy(false);
          }
        }}
        onCancel={() => !confirmBusy && setConfirmState(null)}
      />

    </div>
  );
};
