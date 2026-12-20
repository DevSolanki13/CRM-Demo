import { PipelineSkeleton } from './skeletons/PipelineSkeleton.jsx';
import { RecordSelect } from './RecordSelect.jsx';
import { useRecordsPage } from '../hooks/useRecordsPage.js';
import { useUrlRecordsPage } from '../hooks/useUrlRecordsPage.js';
import { useUrlParamState } from '../hooks/useUrlParamState.js';
import { RecordPagination } from './RecordPagination.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Building2,
  User,
  RefreshCw,
  Edit3,
  ChevronRight,
  ChevronLeft,
  X,
  Search,
  Flag,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Layers,
  PhoneCall,
  Ban,
  ShieldAlert,
  Lock,
  GripVertical
} from 'lucide-react';
import { toast } from 'sonner';
import {
  formatCurrency,
  filterByRole,
  getStageAgingStatus,
  isDealStale,
  isCloseDateOverdue,
  isProposalExpiringSoon,
  getLocalDateInputValue,
  getLocalDateInputValueAfterDays,
  isMockDeal
} from '../utils/crmHelpers.js';
import { allowedStageTargets, isLostStage, isWonStage, isRenewalStage, stageCode } from '../../backend/constants/stageConstants.js';
import { StageGateCheckModal } from './StageGateCheckModal.jsx';
import { AddActivityModal } from './AddActivityModal.jsx';

const LOST_REASONS = [
  'Price / Budget mismatch',
  'Competitor won',
  'Timeline / Project postponed',
  'Product fit / Specifications mismatch',
  'No decision / Lead went silent',
  'Internal reorganization / Decision-maker left',
  'Other (see note)'
];

export const PipelineView = ({
  revision = 0,
  stages = [],
  allStages = stages,
  users = [],
  companies = [],
  contacts = [],
  currentUser = { id: 'usr-1', name: 'Alex Vance', role: 'Admin' },
  branding = {},
  onCreateDeal,
  onUpdateDeal,
  onDeleteDeal,
  onCreateActivity,
  onCreateTask,
  onSubmitStageGateCheck,
  onApproveStageGateCheck,
  onRejectStageGateCheck,
  onSavePartialGateCheck,
  onOpenSettings,
  onTransitionDealStage,
  onCloseLostDeal,
  onCreateRebuyDeal,
  onOpenDrawer
}) => {
  const [draggedDealId, setDraggedDealId] = useState(null);
  const [searchQuery, setSearchQuery] = useUrlParamState('q', '', { replace: true });
  const [filterStatus, setFilterStatus] = useUrlParamState('status', 'All');
  const [quickFilter, setQuickFilter] = useUrlParamState('quick', 'All');

  // Modal for Quick Add / Edit Deal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState(null);

  // Add Activity Modal state
  const [activityModalDeal, setActivityModalDeal] = useState(null);

  // Admin Override Modal state
  const [overrideModal, setOverrideModal] = useState({
    isOpen: false,
    deal: null,
    targetStage: null,
    reason: 'Executive bypass / rapid board repositioning'
  });

  // Quick Close Lost Modal state
  const [closeLostModal, setCloseLostModal] = useState({
    isOpen: false,
    deal: null,
    reason: LOST_REASONS[0],
    note: ''
  });

  // Target Picker Modal (for stages with multiple branch transitions, e.g. Contacted -> Sample Sent OR Proposal Sent)
  const [targetPickerModal, setTargetPickerModal] = useState({
    isOpen: false,
    deal: null,
    targets: []
  });

  // Stage Gate Check Modal state
  const [isGateModalOpen, setIsGateModalOpen] = useState(false);
  const [gateCheckDeal, setGateCheckDeal] = useState(null);
  const [gateCheckFromStage, setGateCheckFromStage] = useState(null);
  const [gateCheckTargetStage, setGateCheckTargetStage] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    value: 10000,
    stageId: stages[0]?.id || '',
    expectedCloseDate: getLocalDateInputValue(),
    contactId: '',
    companyId: '',
    ownerId: currentUser.id,
    isRecurring: stages.some(isRenewalStage),
    recurrenceDays: branding?.defaultRecurrenceDays || 60
  });

  const showMockData = typeof window !== 'undefined' && localStorage.getItem('crm.showMockData') === 'true';
  const page = useUrlRecordsPage('deals', { pipeline: stages[0]?.pipelineId,
    q: searchQuery, status: filterStatus, quick: quickFilter, showMockData: String(showMockData) }, revision);
  const dataPipeline = page.dataKey ? JSON.parse(page.dataKey).pipeline : stages[0]?.pipelineId;
  const pendingPipeline = page.hasData && dataPipeline !== stages[0]?.pipelineId;
  const sortedStages = [...(pendingPipeline ? allStages.filter(stage => stage.pipelineId === dataPipeline) : stages)]
    .sort((a, b) => a.order - b.order);

  useEffect(() => {
    setIsModalOpen(false);
    setEditingDeal(null);
    setActivityModalDeal(null);
    setOverrideModal(previous => ({ ...previous, isOpen: false }));
    setCloseLostModal(previous => ({ ...previous, isOpen: false }));
    setIsGateModalOpen(false);
    setDraggedDealId(null);
  }, [stages[0]?.pipelineId]);
  const deals = useMemo(() => {
    return showMockData ? page.items : page.items.filter(deal => !isMockDeal(deal));
  }, [page.items, showMockData]);
  const userDeals = deals;
  const filteredDeals = deals;
  const { Stale: staleCount = 0, Aging: agingCount = 0, Overdue: overdueCount = 0,
    Renewals: renewalsCount = 0, MyDeals: myDealsCount = 0 } = page.facets || {};


  const handleSubmitActivityFromModal = async (payload) => {
    const { activityData, outcomeData, targetEntity } = payload;

    if (onCreateActivity) {
      await onCreateActivity(activityData);
    }
    if (activityData.followUp) {
      setActivityModalDeal(null);
      return;
    }

    if (outcomeData.shouldAdvanceStage && outcomeData.targetStageObj) {
      if (onTransitionDealStage) {
        await onTransitionDealStage(targetEntity.id, {
          targetStageId: outcomeData.targetStageObj.id,
          expectedStageId: targetEntity.stageId,
          answers: outcomeData.criteriaAnswers || {},
          user: currentUser,
          adminOverride: currentUser.role === 'Admin',
          overrideReason: 'Advanced via activity outcome gate check'
        });
      } else if (onUpdateDeal) {
        await onUpdateDeal(targetEntity.id, {
          stageId: outcomeData.targetStageObj.id,
          stageName: outcomeData.targetStageObj.name,
          status: outcomeData.newStatus || 'Active',
          pendingGateCheck: null
        });
      }
    } else if (outcomeData.requiresManagerApproval && outcomeData.targetStageObj) {
      const fromStg = stages.find(s => s.id === targetEntity.stageId) || sortedStages[0];
      const checkPayload = {
        dealId: targetEntity.id,
        leadId: targetEntity.leadId || null,
        dealTitle: targetEntity.title,
        fromStageId: fromStg?.id,
        fromStageName: fromStg?.name || targetEntity.stageName || 'Current Stage',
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
      } else if (onUpdateDeal) {
        await onUpdateDeal(targetEntity.id, {
          status: 'Pending Review',
          pendingGateCheck: checkPayload
        });
      }
    } else if (onUpdateDeal) {
      await onUpdateDeal(targetEntity.id, {
        status: 'Follow up'
      });
    }

    if (onCreateTask && outcomeData.assignedOwnerId) {
      const activityTime = new Date(activityData.timestamp).toTimeString().slice(0, 8);
      await onCreateTask({
        title: `[Follow-up] ${activityData.type}: ${targetEntity.title}`,
        dueDate: `${outcomeData.dueDate || getLocalDateInputValueAfterDays(1)}T${activityTime}`,
        type: activityData.type === 'Meeting' ? 'Meeting' : 'Call',
        linkedType: 'Deal',
        linkedId: targetEntity.id,
        linkedTitle: targetEntity.title,
        ownerId: outcomeData.assignedOwnerId,
        ownerName: outcomeData.assignedOwnerName,
        status: 'pending',
        note: outcomeData.summaryNote
      });
    }

    setActivityModalDeal(null);
  };

  const handleDragStart = (e, dealId) => {
    if (currentUser.role !== 'Admin') {
      e.preventDefault();
      toast.warning("Direct drag & drop is restricted for Standard Reps. Use Stage Gate checks on the card.", {
        action: {
          label: "View Gate",
          onClick: () => {
            const deal = deals.find(d => d.id === dealId);
            if (deal) handleOpenGateCheckModal(deal, null);
          }
        }
      });
      return;
    }
    e.dataTransfer.setData('text/plain', dealId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedDealId(dealId);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleOpenGateCheckModal = (deal, targetStage) => {
    const fromStg = stages.find(s => s.id === deal.stageId) || sortedStages[0];
    setGateCheckDeal(deal);
    setGateCheckFromStage(fromStg);
    setGateCheckTargetStage(targetStage);
    setIsGateModalOpen(true);
  };

  const handleDrop = (e, targetStageId) => {
    e.preventDefault();
    if (currentUser.role !== 'Admin') {
      toast.error("Drag & Drop is reserved for Admin users.");
      return;
    }

    const dealId = e.dataTransfer.getData('text/plain') || draggedDealId;
    if (!dealId) return;

    const deal = deals.find(d => d.id === dealId);
    const targetStage = stages.find(s => s.id === targetStageId);
    if (!deal || !targetStage || deal.stageId === targetStageId) return;

    // Prompt Admin Override Modal for audit trail accountability
    setOverrideModal({
      isOpen: true,
      deal,
      targetStage,
      reason: `Admin drag-and-drop moved to ${targetStage.name}`
    });
    setDraggedDealId(null);
  };

  const handleConfirmAdminOverride = async (e) => {
    e.preventDefault();
    const { deal, targetStage, reason } = overrideModal;
    if (!deal || !targetStage) return;

    if (onTransitionDealStage) {
      await onTransitionDealStage(deal.id, {
        targetStageId: targetStage.id,
        expectedStageId: deal.stageId,
        user: currentUser,
        adminOverride: true,
        overrideReason: reason || 'Admin Kanban board drag-and-drop override'
      });
    } else if (onUpdateDeal) {
      await onUpdateDeal(deal.id, {
        stageId: targetStage.id,
        stageName: targetStage.name,
        status: targetStage.category === 'Won' ? 'Won' : targetStage.category === 'Lost' ? 'Lost' : 'Active'
      });
    }

    setOverrideModal({ isOpen: false, deal: null, targetStage: null, reason: '' });
  };

  const handleAdvanceStep = (deal) => {
    const currentStage = stages.find(s => s.id === deal.stageId);
    const currentName = currentStage?.name || deal.stageName || 'Current Stage';
    const allowed = currentStage ? allowedStageTargets(currentStage, stages).filter(stage => !isLostStage(stage)) : [];

    if (!allowed || allowed.length === 0) {
      toast.info(`No forward stages available from "${currentName}".`);
      return;
    }

    if (allowed.length === 1) {
      const targetStage = allowed[0];
      if (targetStage) {
        handleOpenGateCheckModal(deal, targetStage);
      }
    } else {
      // Multiple options (e.g. Contacted -> Sample Sent OR Proposal Sent)
      const targetStageObjs = allowed;
      setTargetPickerModal({
        isOpen: true,
        deal,
        targets: targetStageObjs
      });
    }
  };

  const handleDemoteStep = (deal) => {
    const currentIndex = sortedStages.findIndex(s => s.id === deal.stageId);
    if (currentIndex <= 0) return;

    const prevStage = sortedStages[currentIndex - 1];
    handleOpenGateCheckModal(deal, prevStage);
  };

  const handleOpenCloseLost = (deal) => {
    setCloseLostModal({
      isOpen: true,
      deal,
      reason: LOST_REASONS[0],
      note: ''
    });
  };

  const handleSubmitGateCheck = async (check) => {
    if (check.outcome === 'demoted') {
      await onTransitionDealStage(check.dealId, {
        targetStageId: check.targetStageId,
        expectedStageId: check.fromStageId,
        user: currentUser,
        demotionReason: check.backwardReason,
        note: check.note,
      });
      return;
    }
    if (check.status === 'approved_and_executed') {
      if (check.outcome === 'lost') {
        await onCloseLostDeal(check.dealId, {
          user: currentUser, lostReason: check.lostReason, note: check.note,
        });
      } else {
        await onTransitionDealStage(check.dealId, {
          targetStageId: check.targetStageId, expectedStageId: check.fromStageId, user: currentUser,
          answers: check.answers, note: check.note,
        });
      }
      return;
    }
    await onSubmitStageGateCheck(check);
  };

  const handleConfirmCloseLost = async (e) => {
    e.preventDefault();
    const { deal, reason, note } = closeLostModal;
    if (!deal) return;

    if (!note.trim()) {
      toast.warning('Please provide context or notes explaining why this deal was marked Lost.');
      return;
    }

    if (onCloseLostDeal) {
      await onCloseLostDeal(deal.id, {
        lostReason: reason,
        note,
        user: currentUser
      });
    } else if (onUpdateDeal) {
      const lostStage = stages.find(isLostStage);
      if (!lostStage) throw new Error('Closed Lost stage is not configured.');
      await onUpdateDeal(deal.id, {
        stageId: lostStage.id,
        stageName: lostStage.name,
        status: 'Lost',
        lostReason: reason,
        lostReasonNote: note
      });
    }

    setCloseLostModal({ isOpen: false, deal: null, reason: LOST_REASONS[0], note: '' });
  };

  const handleCreateRebuy = async (deal) => {
    if (onCreateRebuyDeal) {
      await onCreateRebuyDeal(deal.id);
    } else {
      toast.error('Rebuy creation service is not available.');
    }
  };

  const handleOpenAddModal = (_stageId) => {
    setEditingDeal(null);
    setFormData({
      title: '',
      value: 25000,
      stageId: sortedStages[0]?.id || '',
      expectedCloseDate: getLocalDateInputValueAfterDays(30),
      contactId: contacts[0]?.id || '',
      companyId: companies[0]?.id || '',
      ownerId: currentUser.id,
      isRecurring: stages.some(isRenewalStage),
      recurrenceDays: branding?.defaultRecurrenceDays || 60
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (deal) => {
    setEditingDeal(deal);
    setFormData({ ...deal });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title || !Number.isFinite(Number(formData.value)) || Number(formData.value) < 0 || formData.value === '') return;

    if (editingDeal) {
      await onUpdateDeal(editingDeal.id, formData);
    } else {
      await onCreateDeal(formData);
    }
    setIsModalOpen(false);
  };

  if (page.loading) return <PipelineSkeleton stages={stages} />;

  return (
    <div className="p-3.5 sm:p-6 md:p-8 bg-[var(--canvas)] text-[var(--ink)] h-full flex flex-col justify-between overflow-hidden gap-4 min-h-screen">

      {/* Top Header & Controls */}
      <div className="shrink-0 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl shadow-2xs">
          <div>
            <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[var(--ink)] tracking-tight flex items-center gap-2">
              <Layers className="w-6 h-6 text-[var(--primary)]" />
              <span>Pipeline Kanban Console</span>
            </h1>
            <p className="text-xs text-[var(--ink-muted)] mt-1 font-medium">
              Manage deal opportunities, physical sample dispatches, stage gate governance & repeat customer renewals
            </p>
          </div>

          {/* Top Controls */}
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search deals or companies..."
                className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)]"
              />
            </div>

            <button
              disabled={pendingPipeline}
              onClick={() => handleOpenAddModal()}
              className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-2xs"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>New Deal</span>
            </button>
          </div>
        </div>

        {/* Quick Filter Pills Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {[
            { id: 'All', label: 'All Deals', count: page.facets?.All || 0 },
            { id: 'MyDeals', label: 'My Deals', count: myDealsCount },
            { id: 'Stale', label: 'Stale (>10d)', count: staleCount, alert: staleCount > 0 },
            { id: 'Aging', label: 'Aging in Stage', count: agingCount, alert: agingCount > 0 },
            { id: 'Overdue', label: 'Closing Overdue', count: overdueCount, alert: overdueCount > 0 },
            { id: 'Renewals', label: 'Renewals Due', count: renewalsCount, alert: renewalsCount > 0 }
          ].map(pill => (
            <button
              key={pill.id}
              onClick={() => setQuickFilter(pill.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-[transform,opacity] flex items-center gap-1.5 shrink-0 border ${
                quickFilter === pill.id
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-2xs'
                  : 'bg-[var(--surface)] hover:bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)] border-[var(--border)]'
              }`}
            >
              <span>{pill.label}</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full font-extrabold ${
                quickFilter === pill.id
                  ? 'bg-white/20 text-white'
                  : pill.alert
                    ? 'bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)]'
                    : 'bg-[var(--canvas)] text-[var(--ink-muted)]'
              }`}>
                {pill.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      <RecordPagination page={page} label="deals" />

      {/* Kanban Board Layout */}
      <div inert={pendingPipeline} aria-busy={page.refreshing} style={{ opacity: pendingPipeline ? 0.65 : 1 }} className="flex-1 flex gap-3 sm:gap-4 overflow-x-auto pb-4 pt-1 items-stretch min-h-0 custom-horizontal-scrollbar snap-x snap-mandatory scroll-smooth">
        {sortedStages.map((stage, stageIdx) => {
          const stageDeals = filteredDeals.filter(d => d.stageId === stage.id);
          const stageTotal = page.stageTotals?.find(total => total.stageId === stage.id);
          const totalVal = stageTotal?.value || 0;

          return (
            <div
              key={stage.id}
              data-testid={`pipeline-stage-${stage.id}`}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage.id)}
              className="w-[85vw] sm:w-80 shrink-0 snap-start bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 flex flex-col gap-3 max-h-full shadow-2xs"
            >

              {/* Column Header */}
              <div className="flex items-center justify-between px-1 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full border border-[#D1D5DB]" style={{ backgroundColor: stage.color || '#FFFFFF' }} />
                  <h3 className="font-display font-extrabold text-sm text-[var(--ink)]">{stage.name}</h3>
                  <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                    ({stageTotal?.count || 0})
                  </span>
                </div>

              </div>

              {/* Column Add Button (initial stage only; dealService enforces initial stage) */}
              {stageIdx === 0 && (
                <button
                  onClick={() => handleOpenAddModal(stage.id)}
                  className="w-full py-1.5 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] hover:text-[var(--ink)] border border-dashed border-[var(--border)] rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Deal</span>
                </button>
              )}

              {/* Stage Total Value Summary */}
              <div className="text-[11px] font-mono font-semibold text-[var(--ink-muted)] px-1 flex items-center justify-between border-b border-[var(--border)] pb-2 shrink-0">
                <span>Stage Total:</span>
                <span className="text-[var(--ink)] font-bold">{formatCurrency(totalVal)}</span>
              </div>

              {/* Kanban Cards List */}
              <div className="flex-1 overflow-y-auto space-y-3.5 no-scrollbar min-h-0">
                {stageDeals.length === 0 ? (
                  <div className="border border-dashed border-[var(--border)] rounded-xl p-5 text-center text-[11px] text-[var(--ink-muted)] font-medium bg-transparent">
                    No deals on this page
                  </div>
                ) : (
                  stageDeals.map(deal => {
                    const isHighVal = deal.value >= 50000;
                    const priorityLabel = isHighVal ? 'High' : deal.value >= 15000 ? 'Medium' : 'Low';
                    const priorityStyle = isHighVal
                      ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                      : deal.value >= 15000
                        ? 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
                        : 'bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary-border)]';

                    // Health metrics
                    const aging = getStageAgingStatus(deal.daysInStage);
                    const stale = isDealStale(deal.lastActivityDate);
                    const overdue = isCloseDateOverdue(deal.expectedCloseDate, deal.status);
                    const proposalWarn = isProposalExpiringSoon(deal.proposalExpiryDate);

                    return (
                      <div
                        key={deal.id}
                        draggable={currentUser.role === 'Admin'}
                        onDragStart={(e) => handleDragStart(e, deal.id)}
                        onClick={(e) => {
                          if (e.target.closest('button') || e.target.closest('input') || e.target.closest('select')) return;
                          if (onOpenDrawer) onOpenDrawer('deal', deal);
                          else handleOpenEditModal(deal);
                        }}
                        className={`bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--primary)] p-4 rounded-xl space-y-3 transition-[transform,opacity] shadow-[0_1px_2px_rgba(18,22,28,0.06)] group cursor-pointer hover:shadow-md ${
                          currentUser.role === 'Admin' ? 'active:cursor-grabbing' : ''
                        }`}
                      >

                        {/* Top Pill Badges Row */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border ${priorityStyle}`}>
                              {priorityLabel}
                            </span>

                            {/* Stage Aging Badge */}
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold border flex items-center gap-1 ${aging.bg} ${aging.text} ${aging.border}`}
                              title={`${deal.daysInStage || 0} days spent in stage (${aging.level})`}
                            >
                              <Clock className="w-2.5 h-2.5" />
                              <span>{deal.daysInStage || 0}d</span>
                            </span>

                            {/* Stale Warning Badge */}
                            {stale && (
                              <span
                                className="bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse"
                                title="No activity recorded in over 10 days"
                              >
                                <AlertTriangle className="w-2.5 h-2.5 text-[#C6790A]" />
                                <span>Stale</span>
                              </span>
                            )}

                            {/* Proposal Expiring Warning Badge */}
                            {proposalWarn && (
                              <span
                                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1 border ${proposalWarn.badgeClass}`}
                                title={proposalWarn.label}
                              >
                                <Clock className="w-2.5 h-2.5" />
                                <span>{proposalWarn.label}</span>
                              </span>
                            )}

                            {/* Overdue Close Date Badge */}
                            {overdue && (
                              <span
                                className="bg-[var(--danger-bg)] text-[#B5423A] border border-[var(--danger-border)] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                                title="Expected close date has passed"
                              >
                                <Flag className="w-2.5 h-2.5 text-[#B5423A]" />
                                <span>Overdue</span>
                              </span>
                            )}

                            {/* Rebuy Child Badge */}
                            {deal.parentDealId && (
                              <span
                                className="bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                                title={`Linked renewal child of ${deal.parentDealId}`}
                              >
                                <RefreshCw className="w-2.5 h-2.5 text-[var(--primary)]" />
                                <span>Rebuy Child</span>
                              </span>
                            )}

                            {/* Stage Gate Review Badges */}
                            {deal.pendingGateCheck ? (
                              <button
                                onClick={() => handleOpenGateCheckModal(deal, stages.find(s => s.id === deal.pendingGateCheck.targetStageId))}
                                className="bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1 hover:bg-[#FDF0D5] transition-colors"
                                title="Click to review & approve transition"
                              >
                                <Clock className="w-2.5 h-2.5 text-[var(--warning)] animate-pulse" />
                                <span>Pending Review</span>
                              </button>
                            ) : deal.partialGateState?.badgeText ? (
                              <span className="bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full flex items-center gap-1" title="Partial gate check draft saved">
                                <ShieldCheck className="w-2.5 h-2.5 text-[var(--primary)]" />
                                <span>{deal.partialGateState.badgeText}</span>
                              </span>
                            ) : deal.status === 'Lost' && deal.lostReason ? (
                              <span className="bg-[var(--danger-bg)] text-[var(--danger)] border border-[var(--danger-border)] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                                <AlertTriangle className="w-2.5 h-2.5 text-[var(--danger)]" />
                                <span>{deal.lostReason}</span>
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1">
                            {currentUser.role === 'Admin' ? (
                              <GripVertical className="w-3.5 h-3.5 text-[var(--ink-muted)]/40 hover:text-[var(--ink)] cursor-grab" title="Admin Drag Handle" />
                            ) : (
                              <span title="Stage gate required to advance" className="text-[10px] text-[var(--ink-muted)] flex items-center gap-0.5">
                                <Lock className="w-3 h-3 text-[var(--ink-muted)]/60" />
                              </span>
                            )}

                            {/* Quick Close Lost trigger */}
                            {deal.status !== 'Won' && deal.status !== 'Lost' && (
                              <button
                                onClick={() => handleOpenCloseLost(deal)}
                                className="p-1 text-[var(--ink-muted)] hover:text-[#B5423A] hover:bg-[var(--danger-bg)] rounded opacity-0 group-hover:opacity-100 transition-[transform,opacity]"
                                title="Quick Close as Lost"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={() => {
                                if (onOpenDrawer) onOpenDrawer('deal', deal);
                                else handleOpenEditModal(deal);
                              }}
                              className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] rounded opacity-0 group-hover:opacity-100 transition-opacity"
                              title="Inspect Deal 360°"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Deal Title */}
                        <div>
                          <h4 className="font-display font-extrabold text-xs text-[var(--ink)] leading-snug group-hover:text-[var(--primary)] transition-colors">
                            {deal.title}
                          </h4>

                          {/* Company / Contact Name */}
                          <div className="text-[11px] text-[var(--ink-muted)] mt-1 font-medium space-y-0.5">
                            {deal.companyName && (
                              <div className="flex items-center gap-1 text-[var(--ink)]">
                                <Building2 className="w-3 h-3 text-[var(--ink-muted)]" />
                                <span className="truncate">{deal.companyName}</span>
                              </div>
                            )}
                            {deal.contactName && (
                              <div className="flex items-center gap-1 text-[var(--ink-muted)]">
                                <User className="w-3 h-3 text-[var(--ink-muted)]" />
                                <span className="truncate">{deal.contactName}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Value & Recurring Tag */}
                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                          <span className="font-mono font-extrabold text-[var(--success)] text-xs">
                            {formatCurrency(deal.value, deal.currency)}
                          </span>

                          {deal.isRecurring && (
                            <span className="bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] text-[10px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1" title="Repeat Order Cycle">
                              <RefreshCw className="w-2.5 h-2.5 text-[var(--warning)]" />
                              <span>{deal.recurrenceDays || 60}d</span>
                            </span>
                          )}
                        </div>

                        {/* Action Buttons */}
                        <div className="space-y-1.5 pt-1">
                          {/* Touch & Keyboard Stage Move */}
                          {deal.status !== 'Won' && deal.status !== 'Lost' && sortedStages.length > 1 && (
                            <select
                              aria-label={`Move ${deal.title} to stage`}
                              value=""
                              onChange={(e) => {
                                const targetStageId = e.target.value;
                                if (!targetStageId || targetStageId === deal.stageId) return;
                                const targetStage = stages.find(s => s.id === targetStageId);
                                if (!targetStage) return;
                                if (currentUser.role === 'Admin') {
                                  setOverrideModal({ deal, targetStage, reason: '' });
                                } else {
                                  handleOpenGateCheckModal(deal, targetStage);
                                }
                              }}
                              className="w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--primary-light)] focus:border-[var(--primary)] focus:outline-none cursor-pointer"
                            >
                              <option value="" disabled>Move to stage…</option>
                              {sortedStages
                                .filter(s => s.id !== deal.stageId && !isLostStage(s))
                                .map(s => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                            </select>
                          )}
                          {/* Create Rebuy Button for Won Deals */}
                          {(deal.status === 'Won' || isWonStage(stages.find(s => s.id === deal.stageId))) && stages.some(isRenewalStage) && (
                            <button
                              onClick={() => handleCreateRebuy(deal)}
                              className="w-full py-1.5 px-2 bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0] rounded-lg text-[11px] text-[#15803D] font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                              title="Create child rebuy deal without mutating this Won contract"
                            >
                              <RefreshCw className="w-3 h-3 text-[#15803D]" />
                              <span>Generate Rebuy Deal</span>
                            </button>
                          )}

                          {/* Quick Add Activity & Qualification Button */}
                          <button
                            onClick={() => setActivityModalDeal(deal)}
                            className="w-full py-1.5 px-2 bg-[var(--canvas)] hover:bg-[var(--primary-subtle)] border border-[var(--border)] hover:border-[var(--primary-border)] rounded-lg text-[11px] text-[var(--primary)] font-bold flex items-center justify-center gap-1.5 transition-colors"
                          >
                            <PhoneCall className="w-3 h-3 text-[var(--primary)]" />
                            <span>Log Activity & Gate Check</span>
                          </button>
                        </div>

                        {/* Card Footer */}
                        <div className="flex items-center justify-between pt-1 text-[10px] text-[var(--ink-muted)]">
                          <div className="flex items-center -space-x-1.5">
                            <div className="w-5 h-5 rounded-full bg-[var(--primary)] text-white font-mono font-extrabold flex items-center justify-center text-[10px] ring-2 ring-[var(--surface)]">
                              {deal.ownerName ? deal.ownerName.charAt(0).toUpperCase() : 'A'}
                            </div>
                            <span className="text-[11px] font-medium text-[var(--ink)] pl-2.5">
                              {deal.ownerName || 'Alex Vance'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 text-[var(--ink-muted)] font-mono">
                              <Flag className="w-3 h-3 text-[#B5423A]" />
                              <span>{deal.expectedCloseDate ? deal.expectedCloseDate.substring(5) : 'Aug 25'}</span>
                            </div>

                            <div className="flex items-center gap-0.5">
                              <button
                                onClick={() => handleDemoteStep(deal)}
                                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded"
                                title="Demote / previous stage (requires mandatory demotion reason)"
                              >
                                <ChevronLeft className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => handleAdvanceStep(deal)}
                                className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--canvas)] rounded"
                                title="Advance to next stage (Stage Gate Check)"
                              >
                                <ChevronRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                        </div>

                      </div>
                    );
                  })
                )}
              </div>

            </div>
          );
        })}
      </div>

      {/* Target Picker Modal (For branching stages, e.g. Contacted -> Sample Sent OR Proposal Sent) */}
      {targetPickerModal.isOpen && targetPickerModal.deal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="font-display text-sm font-bold text-[var(--ink)]">Select Next Pipeline Stage</h2>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Choose the destination stage for <strong>{targetPickerModal.deal.title}</strong>
                </p>
              </div>
              <button
                onClick={() => setTargetPickerModal({ isOpen: false, deal: null, targets: [] })}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {targetPickerModal.targets.map(targetStage => {
                const isSkipSample = stageCode(targetStage) === 'PROPOSAL_SENT' && stageCode(stages.find(stage => stage.id === targetPickerModal.deal.stageId) || {}) === 'CONTACTED';

                return (
                  <button
                    key={targetStage.id}
                    onClick={() => {
                      const deal = targetPickerModal.deal;
                      setTargetPickerModal({ isOpen: false, deal: null, targets: [] });
                      handleOpenGateCheckModal(deal, targetStage);
                    }}
                    className="w-full text-left p-3.5 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] hover:bg-[var(--canvas)] transition-[transform,opacity] flex items-start justify-between group"
                  >
                    <div>
                      <div className="font-bold text-xs text-[var(--ink)] flex items-center gap-2">
                        <span>{targetStage.name}</span>
                        {isSkipSample && (
                          <span className="text-[10px] font-mono px-2 py-0.5 bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] rounded-full font-semibold">
                            Skip Sample
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)] mt-1">
                        {isSkipSample
                          ? 'Buyer waived physical sample trial. Proceed directly to price quotation & proposal gate check.'
                          : `Advance deal to ${targetStage.name} stage verification.`}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--primary)] shrink-0 mt-0.5" />
                  </button>
                );
              })}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setTargetPickerModal({ isOpen: false, deal: null, targets: [] })}
                className="px-4 py-1.5 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Override Modal (Mandatory accountability for Admin drag-and-drop & bypasses) */}
      {overrideModal.isOpen && overrideModal.deal && overrideModal.targetStage && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-[#C6790A]" />
                <h2 className="font-display text-sm font-bold text-[var(--ink)]">Admin Stage Override Verification</h2>
              </div>
              <button
                onClick={() => setOverrideModal({ isOpen: false, deal: null, targetStage: null, reason: '' })}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-[var(--warning-bg)] border border-[var(--warning-border)] p-3.5 rounded-xl text-xs text-[var(--warning)] space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Audited Governance Override</span>
              </div>
              <p className="text-[var(--ink-muted)]">
                You are transitioning <strong>{overrideModal.deal.title}</strong> directly from <strong>{overrideModal.deal.stageName}</strong> to <strong>{overrideModal.targetStage.name}</strong>. This bypass will be permanently logged in the audit ledger.
              </p>
            </div>

            <form onSubmit={handleConfirmAdminOverride} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--ink)] font-bold mb-1">
                  Override Justification / Reason *
                </label>
                <input
                  type="text"
                  required
                  value={overrideModal.reason}
                  onChange={(e) => setOverrideModal({ ...overrideModal, reason: e.target.value })}
                  placeholder="e.g. Executive approval by VP of Sales, client expedited onboarding"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setOverrideModal({ isOpen: false, deal: null, targetStage: null, reason: '' })}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-full font-bold shadow-2xs"
                >
                  Confirm &amp; Log Override
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Close Lost Modal */}
      {closeLostModal.isOpen && closeLostModal.deal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2">
                <Ban className="w-5 h-5 text-[#B5423A]" />
                <h2 className="font-display text-sm font-bold text-[var(--ink)]">Close Deal as Lost</h2>
              </div>
              <button
                onClick={() => setCloseLostModal({ isOpen: false, deal: null, reason: LOST_REASONS[0], note: '' })}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCloseLost} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--ink)] font-bold mb-1">
                  Deal Opportunity
                </label>
                <p className="text-xs font-semibold text-[var(--ink-muted)] bg-[var(--canvas)] p-2 rounded-lg border border-[var(--border)]">
                  {closeLostModal.deal.title} ({formatCurrency(closeLostModal.deal.value)})
                </p>
              </div>

              <div>
                <label className="block text-[var(--ink)] font-bold mb-1">
                  Primary Lost Reason *
                </label>
                <select
                  value={closeLostModal.reason}
                  onChange={(e) => setCloseLostModal({ ...closeLostModal, reason: e.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                >
                  {LOST_REASONS.map(r => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[var(--ink)] font-bold mb-1">
                  Context / Notes (Mandatory) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={closeLostModal.note}
                  onChange={(e) => setCloseLostModal({ ...closeLostModal, note: e.target.value })}
                  placeholder="Detail what happened, which competitor won, or pricing friction observed..."
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setCloseLostModal({ isOpen: false, deal: null, reason: LOST_REASONS[0], note: '' })}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#B5423A] hover:bg-[var(--danger)] text-white rounded-full font-bold shadow-2xs"
                >
                  Confirm Close Lost
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Deal Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">

            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                {editingDeal ? 'Edit Deal Opportunity' : 'Create New Deal Opportunity'}
              </h2>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Deal Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. AeroTech Q3 Packaging Contract"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Value (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: Number(e.target.value) })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Pipeline Stage</label>
                  <select
                    value={formData.stageId}
                    disabled={!editingDeal}
                    onChange={(e) => setFormData({ ...formData, stageId: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    {sortedStages.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Linked Company</label>
                  <RecordSelect resource="companies" value={formData.companyId} selectedLabel={formData.companyName}
                    onChange={(id, record) => setFormData(previous => ({ ...previous, companyId: id, companyName: record?.name || '' }))} />
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Linked Contact</label>
                  <RecordSelect resource="contacts" value={formData.contactId} selectedLabel={formData.contactName}
                    onChange={(id, record) => setFormData(previous => ({ ...previous, contactId: id, contactName: record?.name || '' }))} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Assigned Owner</label>
                  <select
                    value={formData.ownerId}
                    onChange={(e) => setFormData({ ...formData, ownerId: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                  >
                    {users.map(u => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[var(--ink-muted)] font-semibold mb-1">Expected Close Date</label>
                  <input
                    type="date"
                    value={formData.expectedCloseDate}
                    onChange={(e) => setFormData({ ...formData, expectedCloseDate: e.target.value })}
                    className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                  />
                </div>
              </div>

              {/* Recurrence Settings */}
              <div className="bg-[var(--canvas)] border border-[var(--border)] p-3.5 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={formData.isRecurring}
                    onChange={(e) => setFormData({ ...formData, isRecurring: e.target.checked })}
                    className="rounded border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] focus:ring-0"
                  />
                  <span className="font-semibold text-xs">Enable Repeat Order Cycle</span>
                </label>
                {formData.isRecurring && (
                  <div>
                    <label className="block text-[11px] text-[var(--ink-muted)] mb-1 font-medium">
                      Auto Renewal Cycle (Days after Won status to generate Rebuy opportunity)
                    </label>
                    <input
                      type="number"
                      value={formData.recurrenceDays || 60}
                      onChange={(e) => setFormData({ ...formData, recurrenceDays: Number(e.target.value) })}
                      className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                    />
                  </div>
                )}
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
                  className="px-5 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-full font-bold shadow-2xs"
                >
                  Save Deal
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Stage Gate Qualification Check Modal */}
      <StageGateCheckModal
        isOpen={isGateModalOpen}
        onClose={() => setIsGateModalOpen(false)}
        deal={gateCheckDeal}
        fromStage={gateCheckFromStage}
        targetStage={gateCheckTargetStage}
        currentUser={currentUser}
        onSubmitCheck={handleSubmitGateCheck}
        onApproveCheck={onApproveStageGateCheck}
        onRejectCheck={onRejectStageGateCheck}
        onSaveDraft={onSavePartialGateCheck}
      />

      {/* Add Activity & Stage Qualification Modal */}
      <AddActivityModal
        isOpen={Boolean(activityModalDeal)}
        onClose={() => setActivityModalDeal(null)}
        targetEntity={activityModalDeal}
        entityType="Deal"
        stages={stages}
        deals={deals}
        users={users}
        currentUser={currentUser}
        onSubmitActivity={handleSubmitActivityFromModal}
      />

    </div>
  );
};
