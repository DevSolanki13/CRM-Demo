import { getCachedRecordsPage } from '../api/recordsCache.js';
import { TimelineSkeleton } from './skeletons/TimelineSkeleton.jsx';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import { allowedStageTargets, isBackwardStageMove, isWonStage, isLostStage, isRenewalStage, semanticStageCode as stageCode } from '../../backend/constants/stageConstants.js';
import {
  ArrowLeft,
  ExternalLink,
  Building2,
  User,
  Mail,
  Phone,
  MessageCircle,
  DollarSign,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Check,
  Clock,
  AlertTriangle,
  PhoneCall,
  FileText,
  CheckSquare,
  ShieldCheck,
  ArrowRight,
  Plus,
  RefreshCw,
  Send,
  Calendar,
  Package,
  Sparkles,
  CheckCircle2,
  XCircle,
  Edit3,
  Layers,
  History,
  X,
  UserCheck,
  Award,
  Info,
  Loader2,
  Flag
} from 'lucide-react';
import {
  formatDate,
  formatWhatsAppPhone,
  buildWhatsAppDraft,
  buildEmailDraft,
  getStageBadgeStyle,
  getLocalDateInputValueAfterDays,
  getRecurringLeadRenewalStatus,
  getLocalDateInputValue,
} from '../utils/crmHelpers.js';
import { fetchTimeline, createActivity, createTask, updateTask } from '../api/crmClient.js';
import { toast } from 'sonner';
import { useSearchParams } from 'react-router-dom';
import { RecurringFollowUpForm, RecurringLeadHistory } from './RecurringFollowUpPanels.jsx';
import { AttachmentsPanel } from './AttachmentsPanel.jsx';

// Stage guidance & success checklist definitions adapted to CRM tone
const STAGE_GUIDANCE_MAP = {
  'NEW_LEAD': {
    guidance: 'Qualify lead interest and verify primary contact information. Identify key technical and commercial decision-makers before advancing.',
    keyQuestions: [
      'Identified primary decision-maker and operational role',
      'Confirmed contact phone number and verified email address',
      'Determined potential product fit and estimated order volume'
    ]
  },
  'CONTACTED': {
    guidance: 'Discover customer application requirements and specifications. Confirm evaluation criteria, rough budget range, and decision timeline.',
    keyQuestions: [
      'Conducted discovery call with engineering / procurement',
      'Obtained technical datasheet or custom spec requirements',
      'Agreed on evaluation process and sample trial feasibility'
    ]
  },
  'SAMPLE_SENT': {
    guidance: 'Track courier shipment and confirm lab/plant arrival. Check in within 48 hours of delivery to support initial testing protocols.',
    keyQuestions: [
      'Sample courier tracking confirmed and delivered safely',
      'Recipient lab confirmed receipt of trial batch',
      'Scheduled testing evaluation review call'
    ]
  },
  'PROPOSAL_SENT': {
    guidance: 'Deliver formal commercial proposal with tiered volume pricing. Schedule a proposal walkthrough to address questions and competitor bids.',
    keyQuestions: [
      'Custom quotation submitted with validity date',
      'Reviewed pricing tiers with procurement lead',
      'Identified competing suppliers and pricing expectations'
    ]
  },
  'NEGOTIATION': {
    guidance: 'Resolve commercial counter-offers, payment terms, and delivery schedules. Secure credit approval and prepare final purchase contract.',
    keyQuestions: [
      'Finalized unit price and bulk shipping terms',
      'Credit limit and payment terms validated',
      'Draft purchase order or supply contract under review'
    ]
  },
  'CLOSED_WON': {
    guidance: 'Confirm signed purchase order. Hand off order to fulfillment/production team and configure automated repeat renewal follow-up.',
    keyQuestions: [
      'Signed purchase order / commercial contract locked',
      'Initial manufacturing / fulfillment ticket dispatched',
      'Automated repeat rebuy cycle configured (60/90 days)'
    ]
  },
  'CLOSED_LOST': {
    guidance: 'Document detailed loss reason (pricing, competitor, timing). Schedule an automated re-engagement reminder in 90 days.',
    keyQuestions: [
      'Recorded specific competitor and root loss cause',
      'Sent wrap-up note leaving future opportunities open',
      'Logged 90-day future check-in task'
    ]
  }
};

export const LeadJourneyView = ({
  lead,
  stages = [],
  deals = [],
  users = [],
  currentUser,
  branding,
  onBack,
  onOpenDrawer,
  onUpdateLead,
  onUpdateDeal,
  onCreateActivity,
  onCreateTask,
  onUpdateTask,
  onTransitionDealStage,
  onRecurringFollowUpSaved,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const followUpId = searchParams.get('followUp');
  const detailTab = searchParams.get('detail') === 'history' ? 'history' : 'overview';
  const detailTabsRef = useRef(null);
  const detailTabBox = useSlidingIndicator(detailTabsRef, detailTab);
  // Timeline items fetched from backend
  const [timelineItems, setTimelineItems] = useState(() => getCachedRecordsPage('timeline', { entityType: 'Lead', entityId: lead.id, limit: 25 })?.items || []);
  const [loadingTimeline, setLoadingTimeline] = useState(true);
  const [loadingMoreTimeline, setLoadingMoreTimeline] = useState(false);
  const [timelineNextCursor, setTimelineNextCursor] = useState(null);
  const [, setTimelineTotal] = useState(0);

  // Selected stage for inspection (read-only history filter)
  // 'ALL' | 'UNASSIGNED' | stage.id
  const [selectedStageId, setSelectedStageId] = useState(null);

  // Activity type filter within stage timeline
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Expandable timeline items
  const [expandedItems, setExpandedItems] = useState({});

  // Collapsible sections
  const [isGuidanceOpen, setIsGuidanceOpen] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [whatsAppMessage, setWhatsAppMessage] = useState('');
  const [logWhatsAppActivity, setLogWhatsAppActivity] = useState(true);
  const [isSendingWhatsApp, setIsSendingWhatsApp] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [logEmailActivity, setLogEmailActivity] = useState(true);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isUpcomingOpen, setIsUpcomingOpen] = useState(true);
  const isOpeningChannelRef = useRef(false);
  const whatsappEnabled = branding?.customFields?.messaging?.whatsappEnabled !== false;
  const emailEnabled = branding?.customFields?.messaging?.emailEnabled !== false;

  // Inline Activity Composer State
  const [composerTab, setComposerTab] = useState('Call');
  const [composerSubject, setComposerSubject] = useState('');
  const [composerDescription, setComposerDescription] = useState('');
  const [composerDueDate, setComposerDueDate] = useState(getLocalDateInputValueAfterDays(1));
  const [composerPerformerId, setComposerPerformerId] = useState(currentUser?.id || 'u-1');
  const [composerAssignedId, setComposerAssignedId] = useState(lead?.ownerId || currentUser?.id || 'u-1');
  const [isSubmittingComposer, setIsSubmittingComposer] = useState(false);

  // Advance Stage Modal
  const [isStageModalOpen, setIsStageModalOpen] = useState(false);
  const [targetStageId, setTargetStageId] = useState('');
  const [stageTransitionNote, setStageTransitionNote] = useState('');
  const [isSubmittingStage, setIsSubmittingStage] = useState(false);

  // Find linked deal for this lead (prioritize primary deal over renewal rebuy deals)
  const linkedDeal = useMemo(() => {
    if (!lead?.id) return null;
    return deals.find(d => d.leadId === lead.id && !d.isRebuy) || deals.find(d => d.leadId === lead.id) || null;
  }, [lead?.id, deals]);

  // Sort stages by pipeline order
  const sortedStages = useMemo(() => {
    return stages.filter(stage => stage.pipelineId === (linkedDeal?.pipelineId || 'pipeline-sales'))
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [stages, linkedDeal?.pipelineId]);

  // Determine lead's current actual stage
  const currentActualStage = useMemo(() => {
    if (linkedDeal) {
      const match = sortedStages.find(s => s.id === linkedDeal.stageId);
      if (match) return match;
    }
    if (lead?.stageId) {
      const match = sortedStages.find(s => s.id === lead.stageId);
      if (match) return match;
    }
    if (lead?.status) {
      const match = sortedStages.find(s => s.name === lead.status);
      if (match) return match;
    }
    if (lead?.isRecurring) {
      const renewalStage = sortedStages.find(s => s.category === 'Buy Again' || s.name === 'Buy Again (Renewal)' || s.id === 'stg-7');
      if (renewalStage) return renewalStage;
    }
    return sortedStages[0] || { id: 'unconfigured', name: 'No stage configured', order: 1 };
  }, [linkedDeal, sortedStages, lead?.stageId, lead?.status, lead?.isRecurring]);

  // Reset selected stage to the lead's current active stage whenever the lead changes
  useEffect(() => {
    if (currentActualStage?.id) {
      setSelectedStageId(currentActualStage.id);
    }
  }, [lead?.id, currentActualStage?.id]);

  // Fetch unified timeline
  const loadTimeline = async (cursor = null) => {
    if (!lead?.id) return;
    if (cursor) {
      setLoadingMoreTimeline(true);
    } else {
      setLoadingTimeline(true);
    }
    try {
      const response = await fetchTimeline('Lead', lead.id, cursor ? { cursor, limit: 25 } : { limit: 25 });
      const items = Array.isArray(response) ? response : (response?.items || []);
      const next = Array.isArray(response) ? null : (response?.nextCursor || null);
      const total = Array.isArray(response) ? response.length : (response?.total ?? items.length);

      if (cursor) {
        setTimelineItems(prev => [...prev, ...items]);
      } else {
        setTimelineItems(items);
      }
      setTimelineNextCursor(next);
      setTimelineTotal(total);
    } catch (err) {
      console.warn('Could not load unified timeline, calculating fallback:', err);
      if (!cursor) setTimelineItems([]);
    } finally {
      if (cursor) {
        setLoadingMoreTimeline(false);
      } else {
        setLoadingTimeline(false);
      }
    }
  };

  useEffect(() => {
    loadTimeline();
  }, [lead?.id]);

  // Associate each timeline item with a specific stage
  const timelineWithStage = useMemo(() => {
    return timelineItems.map(item => {
      let stageMatch = null;
      if (item.stageId) {
        stageMatch = sortedStages.find(s => s.id === item.stageId);
      }

      return {
        ...item,
        matchedStage: stageMatch || null,
        stageLabel: stageMatch?.name || item.toStageName || item.stageName || item.metadata?.toStage || 'Stage not recorded'
      };
    });
  }, [timelineItems, sortedStages]);

  // Counts of events per stage
  const stageActivityCounts = useMemo(() => {
    const counts = { ALL: timelineWithStage.length, UNASSIGNED: 0 };
    sortedStages.forEach(s => {
      counts[s.id] = 0;
    });

    timelineWithStage.forEach(item => {
      if (item.matchedStage) {
        counts[item.matchedStage.id] = (counts[item.matchedStage.id] || 0) + 1;
      } else {
        counts.UNASSIGNED++;
      }
    });

    return counts;
  }, [timelineWithStage, sortedStages]);

  // Selected stage object
  const selectedStageObj = useMemo(() => {
    if (selectedStageId === 'ALL' || selectedStageId === 'UNASSIGNED') return null;
    return sortedStages.find(s => s.id === selectedStageId) || currentActualStage;
  }, [selectedStageId, sortedStages, currentActualStage]);

  // Filtered timeline items
  const filteredTimelineItems = useMemo(() => {
    return timelineWithStage.filter(item => {
      // 1. Stage filter
      if (selectedStageId === 'ALL') {
        // Show everything
      } else if (selectedStageId === 'UNASSIGNED') {
        if (item.matchedStage !== null) return false;
      } else {
        if (!item.matchedStage || item.matchedStage.id !== selectedStageId) {
          return false;
        }
      }

      // 2. Type filter
      if (typeFilter !== 'ALL') {
        if (typeFilter === 'call' && !item.eventType.toLowerCase().includes('call')) return false;
        if (typeFilter === 'whatsapp' && !item.eventType.toLowerCase().includes('whatsapp')) return false;
        if (typeFilter === 'email' && !item.eventType.toLowerCase().includes('email')) return false;
        if (typeFilter === 'meeting' && !item.eventType.toLowerCase().includes('meeting')) return false;
        if (typeFilter === 'task' && item.sourceType !== 'task') return false;
        if (typeFilter === 'note' && item.sourceType !== 'note' && !item.eventType.toLowerCase().includes('note')) return false;
        if (typeFilter === 'stage' && item.sourceType !== 'audit' && item.sourceType !== 'stage_gate' && !item.eventType.toLowerCase().includes('stage')) return false;
      }

      // 3. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = (item.title || '').toLowerCase().includes(q);
        const descMatch = (item.description || '').toLowerCase().includes(q);
        const authorMatch = (item.authorName || '').toLowerCase().includes(q);
        const performerMatch = (item.performedByName || '').toLowerCase().includes(q);
        if (!titleMatch && !descMatch && !authorMatch && !performerMatch) return false;
      }

      return true;
    });
  }, [timelineWithStage, selectedStageId, typeFilter, searchQuery]);

  // Pending tasks
  const pendingTasks = useMemo(() => {
    return timelineWithStage
      .filter(i => i.sourceType === 'task' && (i.status === 'pending' || i.status === 'pending_review'))
      .sort((a, b) => {
        const dateA = a.metadata?.dueDate || a.timestamp || '';
        const dateB = b.metadata?.dueDate || b.timestamp || '';
        return dateA.localeCompare(dateB);
      });
  }, [timelineWithStage]);

  // Terminal status resolution — based ONLY on the deal's actual stage, not lead.status
  // (lead.status='Converted' does NOT mean Closed Won — it means the lead became a client)
  const isWon = useMemo(() => {
    return (
      isWonStage(currentActualStage) ||
      linkedDeal?.status === 'Won'
    );
  }, [currentActualStage, linkedDeal?.status]);

  const isLost = useMemo(() => {
    return (
      isLostStage(currentActualStage) ||
      linkedDeal?.status === 'Lost'
    );
  }, [currentActualStage, linkedDeal?.status]);

  const isRenewal = useMemo(() => {
    return isRenewalStage(currentActualStage);
  }, [currentActualStage]);

  // Qualification pipeline stages (stages 1 to 5: New Lead, Contacted, Sample Sent, Proposal Sent, Negotiation)
  const qualificationStages = useMemo(() => {
    return sortedStages.filter(s => !isWonStage(s) && !isLostStage(s) && !isRenewalStage(s));
  }, [sortedStages]);

  // Find where the deal dropped off (off-ramp stage for lost deals)
  const offRampStageInfo = useMemo(() => {
    if (!isLost) return null;
    const lostStage = sortedStages.find(isLostStage);
    const lostTransition = timelineWithStage.find(i =>
      (i.stageId === lostStage?.id || i.metadata?.toStageId === lostStage?.id) &&
      i.fromStageName
    );
    const dropOffStage = qualificationStages.find(s => s.id === lostTransition?.metadata?.fromStageId);
    const dropOffName = dropOffStage?.name || lostTransition?.fromStageName || 'Unknown';
    return {
      stageName: dropOffName,
      stage: dropOffStage,
      reason: linkedDeal?.lostReason || lostTransition?.metadata?.reason || 'Pricing or competitor won',
      note: linkedDeal?.lostReasonNote || ''
    };
  }, [isLost, timelineWithStage, qualificationStages, linkedDeal, sortedStages]);

  // Unified 6-Chevron Hybrid Pipeline Path (Qual Stages 1-5 + Adaptive Terminal Milestone)
  // For custom pipelines that have no Won-category stage yet, we synthesise a
  // read-only "Closed" target node with `isTarget: true` so the chevron bar
  // always renders a terminal milestone.  The node ID is set to the real Won
  // stage's ID when one exists (enabling activity-count lookup), or to the
  // explicit sentinel 'no-terminal' when none is configured — keeping the
  // phantom ID out of any real stage-ID comparison.
  const hybridPathStages = useMemo(() => {
    let terminalStage;
    if (isWon) {
      terminalStage = sortedStages.find(isWonStage) || currentActualStage;
    } else if (isLost) {
      terminalStage = sortedStages.find(isLostStage) || currentActualStage;
    } else if (isRenewal) {
      terminalStage = sortedStages.find(isRenewalStage) || currentActualStage;
    } else {
      // In flight: synthesise a visual-only "Closed" target milestone.
      // Use the real Won stage's ID when it exists so activity counts resolve;
      // fall back to 'no-terminal' (never matches any DB record) otherwise.
      const wonStage = sortedStages.find(isWonStage);
      terminalStage = {
        id: wonStage?.id || 'no-terminal',
        name: wonStage?.name || 'Closed',
        isTarget: true,
        category: 'Target'
      };
    }

    return [...qualificationStages, terminalStage];
  }, [qualificationStages, sortedStages, isWon, isLost, isRenewal]);

  // Stage status helper in Hybrid Pipeline Model
  const getStageStatus = (stage) => {
    if (!currentActualStage) return 'upcoming';

    if (stage.isTarget) {
      return isWon ? 'closed_won' : isLost ? 'closed_lost' : 'upcoming';
    }

    if (isLostStage(stage)) {
      return isLost ? 'closed_lost' : 'upcoming';
    }

    if (isWonStage(stage)) {
      return isWon ? 'closed_won' : 'upcoming';
    }

    if (isLost) {
      // If deal is lost, stages up to offRampStage are completed, offRampStage is the exit point
      if (offRampStageInfo?.stage?.id === stage.id) {
        return 'off_ramp';
      }
      if ((stage.order || 0) < (offRampStageInfo?.stage?.order || currentActualStage.order || 0)) {
        return 'completed';
      }
      return 'upcoming';
    }

    if (isWon) {
      // All qualification stages are completed when deal is won
      return 'completed';
    }

    if (stage.id === currentActualStage.id) {
      return 'current';
    }

    if ((stage.order || 0) < (currentActualStage.order || 0)) {
      return 'completed';
    }

    return 'upcoming';
  };

  const toggleExpand = (id) => {
    setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Execute Deliberate Stage Transition (used by Modal)
  const handleStageTransition = async (destinationStage, rawNote = '') => {
    if (!destinationStage) return;
    const trimmedNote = String(rawNote || '').trim();
    const isLostTarget = isLostStage(destinationStage);
    const isBackward = isBackwardStageMove(currentActualStage, destinationStage);
    const isAllowedForward = allowedStageTargets(currentActualStage, sortedStages).some(s => s.id === destinationStage.id);
    const isSkip = !isAllowedForward && !isBackward && destinationStage.id !== currentActualStage.id;

    if (isLostTarget && !trimmedNote) {
      toast.error('A Closed Lost reason is required.');
      return false;
    }
    if (isBackward && !trimmedNote) {
      toast.error('A demotion reason is required to move backward.');
      return false;
    }
    if (isSkip && !trimmedNote) {
      toast.error('A reason is required to override and skip stages.');
      return false;
    }

    try {
      if (linkedDeal && onTransitionDealStage) {
        const result = await onTransitionDealStage(linkedDeal.id, {
          targetStageId: destinationStage.id,
          expectedStageId: currentActualStage.id,
          user: currentUser,
          note: trimmedNote || 'Stage changed via Lead Journey',
          ...(isLostTarget ? { lostReason: trimmedNote } : {}),
          ...(isBackward ? { demotionReason: trimmedNote } : {}),
          ...(isSkip && currentUser?.role === 'Admin' ? { overrideReason: trimmedNote } : {}),
        });
        if (result?.requiresApproval) {
          toast.info('Stage change submitted for approval.');
          await loadTimeline();
          return true;
        }
      } else throw new Error('Convert this lead to a deal before changing its pipeline stage.');

      toast.success(`Stage updated to ${destinationStage.name}`);
      setSelectedStageId(destinationStage.id);
      await loadTimeline();
      return true;
    } catch (err) {
      toast.error(err.message || 'Stage transition failed');
      return false;
    }
  };

  // Submit from Inline Activity Composer
  const handleComposerSubmit = async (e) => {
    e.preventDefault();
    if (composerTab === 'Email' && !emailEnabled) {
      toast.error('Email messaging is currently disabled by your administrator.');
      return;
    }
    if (!composerDescription.trim() && composerTab !== 'Task') {
      toast.warning('Please enter activity notes or outcome summary.');
      return;
    }

    setIsSubmittingComposer(true);
    try {
      const performer = users.find(u => u.id === composerPerformerId) || currentUser;
      const assigned = users.find(u => u.id === composerAssignedId) || performer;
      const stageToTag = selectedStageObj || currentActualStage;

      if (composerTab === 'Task') {
        const taskPayload = {
          title: composerSubject.trim() || `Follow-up: ${lead.title}`,
          dueDate: composerDueDate,
          type: 'Call',
          linkedType: linkedDeal ? 'Deal' : 'Lead',
          linkedId: linkedDeal ? linkedDeal.id : lead.id,
          linkedTitle: lead.title,
          ownerId: assigned.id,
          ownerName: assigned.name,
          submittedBy: currentUser?.id || 'u-1',
          submittedByName: currentUser?.name || 'Sales Rep',
          targetStageName: stageToTag.name,
          status: 'pending',
          note: composerDescription.trim()
        };

        if (onCreateTask) {
          await onCreateTask(taskPayload);
        } else {
          await createTask(taskPayload);
        }
        toast.success(`Task scheduled for ${assigned.name}`);
      } else {
        const typeMap = {
          Call: 'Outbound Call',
          Email: 'Outbound Email',
          Event: 'Meeting',
          Note: 'Internal Note'
        };

        const actPayload = {
          type: typeMap[composerTab] || composerTab,
          description: composerDescription.trim(),
          timestamp: new Date().toISOString(),
          linkedType: linkedDeal ? 'Deal' : 'Lead',
          linkedId: linkedDeal ? linkedDeal.id : lead.id,
          linkedTitle: lead.title,
          authorId: currentUser?.id || 'u-1',
          authorName: currentUser?.name || 'Sales Rep',
          performedByName: performer.name,
          assignedToName: assigned.name,
          stageId: stageToTag.id,
          stageName: stageToTag.name,
          isOutbound: composerTab === 'Call' || composerTab === 'Email',
          metadata: {
            stageId: stageToTag.id,
            stageName: stageToTag.name,
            performedByName: performer.name,
            assignedToName: assigned.name
          }
        };

        if (onCreateActivity) {
          await onCreateActivity(actPayload);
        } else {
          await createActivity(actPayload);
        }
        toast.success(`${composerTab} logged under ${stageToTag.name}`);
      }

      setComposerSubject('');
      setComposerDescription('');
      await loadTimeline();
    } catch (err) {
      toast.error(err.message || 'Failed to record activity');
    } finally {
      setIsSubmittingComposer(false);
    }
  };

  // Toggle Task Completion
  const handleToggleTaskStatus = async (taskItem) => {
    try {
      const isDone = taskItem.status === 'completed' || taskItem.status === 'done';
      const newStatus = isDone ? 'pending' : 'completed';

      if (onUpdateTask) {
        await onUpdateTask(taskItem.id, { status: newStatus });
      } else {
        await updateTask(taskItem.id, { status: newStatus });
      }

      toast.success(isDone ? 'Task reopened' : 'Task marked complete');
      await loadTimeline();
    } catch (err) {
      toast.error(err.message || 'Failed to update task');
    }
  };

  // Visual mapping for timeline items matching website semantic tokens
  const getItemVisuals = (item) => {
    switch (item.sourceType) {
      case 'activity':
        if (item.eventType.includes('Call')) return { Icon: PhoneCall, circleBg: 'bg-[var(--primary-subtle)] border border-[var(--primary-border)] text-[var(--primary)]', badge: 'Outbound Call' };
        if (item.eventType.includes('WhatsApp')) return { Icon: MessageCircle, circleBg: 'crm-whatsapp-pill', badge: 'WhatsApp Message' };
        if (item.eventType.includes('Email')) return { Icon: Mail, circleBg: 'bg-[var(--primary-subtle)] border border-[var(--primary-border)] text-[var(--primary)]', badge: 'Email Communication' };
        if (item.eventType.includes('Meeting')) return { Icon: Calendar, circleBg: 'bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success)]', badge: 'Meeting' };
        if (item.eventType.includes('Sample')) return { Icon: Package, circleBg: 'bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)]', badge: 'Sample Trial' };
        if (item.eventType.includes('Note')) return { Icon: FileText, circleBg: 'bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)]', badge: 'Internal Note' };
        return { Icon: FileText, circleBg: 'bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink-muted)]', badge: 'Logged Activity' };
      case 'note':
        return { Icon: FileText, circleBg: 'bg-[var(--warning-bg)] border border-[var(--warning-border)] text-[var(--warning)]', badge: 'Internal Note' };
      case 'task':
        if (item.eventType.includes('Approval')) {
          return { Icon: ShieldCheck, circleBg: 'bg-[var(--primary-subtle)] border border-[var(--primary-border)] text-[var(--primary)]', badge: 'Stage Gate Review' };
        }
        return { Icon: CheckSquare, circleBg: 'bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success)]', badge: 'Follow-up Task' };
      case 'stage_gate':
        return { Icon: ShieldCheck, circleBg: 'bg-[var(--primary-subtle)] border border-[var(--primary-border)] text-[var(--primary)]', badge: 'Stage Gate Evaluation' };
      case 'audit':
        if (item.eventType.includes('Stage')) return { Icon: ArrowRight, circleBg: 'bg-[var(--primary-subtle)] border border-[var(--primary-border)] text-[var(--primary)]', badge: 'Stage Advancement' };
        if (item.eventType.includes('Value')) return { Icon: DollarSign, circleBg: 'bg-[var(--success-bg)] border border-[var(--success-border)] text-[var(--success)]', badge: 'Deal Value Update' };
        return { Icon: Clock, circleBg: 'bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink-muted)]', badge: 'System Audit' };
      default:
        return { Icon: Clock, circleBg: 'bg-[var(--canvas)] border border-[var(--border)] text-[var(--ink-muted)]', badge: 'System Event' };
    }
  };

  const guidanceInfo = STAGE_GUIDANCE_MAP[stageCode(selectedStageObj || currentActualStage)] || {
    guidance: 'Complete key stage requirements to advance this lead through the sales pipeline.',
    keyQuestions: ['Confirm next steps with the customer', 'Update deal value and close date']
  };

  const setDetailTab = tab => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'history') next.set('detail', 'history');
    else next.delete('detail');
    setSearchParams(next);
  };

  const closeFollowUp = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('followUp');
    setSearchParams(next);
  };

  const waDigits = formatWhatsAppPhone(lead.contactPhone);

  const openWhatsAppModal = () => {
    if (!whatsappEnabled) {
      toast.error('WhatsApp messaging is currently disabled by your administrator.');
      return;
    }
    if (!waDigits) return;
    const draft = buildWhatsAppDraft({
      lead,
      stageCode: stageCode(currentActualStage),
      currentUser,
    });
    setWhatsAppMessage(draft);
    setLogWhatsAppActivity(true);
    setIsWhatsAppModalOpen(true);
  };

  const resetWhatsAppDraft = () => {
    setWhatsAppMessage(buildWhatsAppDraft({
      lead,
      stageCode: stageCode(currentActualStage),
      currentUser,
    }));
  };

  const handleOpenWhatsApp = async () => {
    if (!whatsappEnabled) {
      toast.error('WhatsApp messaging is currently disabled by your administrator.');
      setIsWhatsAppModalOpen(false);
      return;
    }
    if (!waDigits || isSendingWhatsApp || isOpeningChannelRef.current) return;
    isOpeningChannelRef.current = true;
    const text = whatsAppMessage.trim().slice(0, 1000);
    try {
      if (logWhatsAppActivity) {
        setIsSendingWhatsApp(true);
        const actPayload = {
          type: 'WhatsApp Message',
          description: text || `Opened WhatsApp chat with ${lead.contactPhone}`,
          timestamp: new Date().toISOString(),
          linkedType: linkedDeal ? 'Deal' : 'Lead',
          linkedId: linkedDeal ? linkedDeal.id : lead.id,
          linkedTitle: lead.title,
          authorId: currentUser?.id,
          authorName: currentUser?.name || 'Sales Rep',
          performedByName: currentUser?.name || lead.ownerName || 'Sales Rep',
          assignedToName: lead.ownerName || currentUser?.name || 'Sales Rep',
          stageId: currentActualStage.id,
          stageName: currentActualStage.name,
          isOutbound: true,
          metadata: {
            channel: 'whatsapp',
            phone: lead.contactPhone,
            stageId: currentActualStage.id,
            stageName: currentActualStage.name,
          },
        };
        if (onCreateActivity) {
          await onCreateActivity(actPayload);
        } else {
          await createActivity(actPayload);
        }
        toast.success(`WhatsApp message logged under ${currentActualStage.name}`);
        await loadTimeline();
      }
      const url = text
        ? `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`
        : `https://wa.me/${waDigits}`;
      window.open(url, '_blank', 'noopener,noreferrer');
      setIsWhatsAppModalOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not start WhatsApp message.');
    } finally {
      setIsSendingWhatsApp(false);
      isOpeningChannelRef.current = false;
    }
  };

  const leadEmail = String(lead.contactEmail || '').trim();
  const isValidLeadEmail = /^[^\s@,;<>?]+@[^\s@,;<>?]+\.[^\s@,;<>?]+$/.test(leadEmail);

  const openEmailModal = () => {
    if (!emailEnabled) {
      toast.error('Email messaging is currently disabled by your administrator.');
      return;
    }
    if (!isValidLeadEmail) {
      toast.error('Add a valid email address in Lead 360 first.');
      return;
    }
    const draft = buildEmailDraft({
      lead,
      stageCode: stageCode(currentActualStage),
      currentUser,
    });
    setEmailSubject(draft.subject);
    setEmailBody(draft.body);
    setLogEmailActivity(true);
    setIsEmailModalOpen(true);
  };

  const resetEmailDraft = () => {
    const draft = buildEmailDraft({
      lead,
      stageCode: stageCode(currentActualStage),
      currentUser,
    });
    setEmailSubject(draft.subject);
    setEmailBody(draft.body);
  };

  const handleOpenEmail = async (mode = 'gmail') => {
    if (!emailEnabled) {
      toast.error('Email messaging is currently disabled by your administrator.');
      setIsEmailModalOpen(false);
      return;
    }
    if (!isValidLeadEmail || isSendingEmail || isOpeningChannelRef.current) return;
    isOpeningChannelRef.current = true;
    const subject = emailSubject.trim().slice(0, 200);
    const body = emailBody.trim().slice(0, 3000);
    try {
      if (logEmailActivity) {
        setIsSendingEmail(true);
        const actPayload = {
          type: 'Outbound Email',
          description: subject ? `${subject}\n\n${body}` : body || `Opened email draft to ${leadEmail}`,
          timestamp: new Date().toISOString(),
          linkedType: linkedDeal ? 'Deal' : 'Lead',
          linkedId: linkedDeal ? linkedDeal.id : lead.id,
          linkedTitle: lead.title,
          authorId: currentUser?.id,
          authorName: currentUser?.name || 'Sales Rep',
          performedByName: currentUser?.name || lead.ownerName || 'Sales Rep',
          assignedToName: lead.ownerName || currentUser?.name || 'Sales Rep',
          stageId: currentActualStage.id,
          stageName: currentActualStage.name,
          isOutbound: true,
          metadata: {
            channel: 'email',
            email: leadEmail,
            subject,
            stageId: currentActualStage.id,
            stageName: currentActualStage.name,
          },
        };
        if (onCreateActivity) {
          await onCreateActivity(actPayload);
        } else {
          await createActivity(actPayload);
        }
        toast.success(`Email draft logged under ${currentActualStage.name}`);
        await loadTimeline();
      }
      if (mode === 'gmail') {
        const gmailParams = new URLSearchParams();
        gmailParams.set('view', 'cm');
        gmailParams.set('fs', '1');
        gmailParams.set('to', leadEmail);
        if (subject) gmailParams.set('su', subject);
        if (body) gmailParams.set('body', body);
        window.open(`https://mail.google.com/mail/?${gmailParams.toString()}`, '_blank', 'noopener,noreferrer');
      } else {
        const params = new URLSearchParams();
        if (subject) params.set('subject', subject);
        if (body) params.set('body', body);
        const query = params.toString();
        window.open(`mailto:${encodeURIComponent(leadEmail)}${query ? `?${query}` : ''}`, '_blank', 'noopener,noreferrer');
      }
      setIsEmailModalOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not start email draft.');
    } finally {
      setIsSendingEmail(false);
      isOpeningChannelRef.current = false;
    }
  };

  return (
    <div className="p-3.5 sm:p-6 md:p-8 space-y-4 sm:space-y-6 bg-[var(--canvas)] min-h-screen text-[var(--ink)] font-sans">

      {/* ============================================================ */}
      {/* 1. SEAMLESS CRM SUMMARY PANEL (HEADER)                       */}
      {/* ============================================================ */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-6 shadow-2xs space-y-4 sm:space-y-5">

        {/* Top Breadcrumb & Actions Row */}
        <div className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 -ml-2 text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Leads</span>
          </button>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Left: Soft Avatar + Name + Calm Metadata */}
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" aria-hidden="true" />
              </div>

              <div className="min-w-0">
                <h1 className="font-display text-xl md:text-2xl font-bold text-[var(--ink)] tracking-tight truncate">
                  {lead.title}
                </h1>
                <div className="flex items-center gap-2 mt-0.5 text-xs text-[var(--ink-muted)] flex-wrap">
                  {lead.companyName && lead.companyName.trim().toLowerCase() !== (lead.title || '').trim().toLowerCase() && (
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--ink-muted)]">
                      <Building2 className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
                      <span>{lead.companyName}</span>
                    </span>
                  )}
                  {lead.companyName && lead.companyName.trim().toLowerCase() !== (lead.title || '').trim().toLowerCase() && (
                    <span className="opacity-40" aria-hidden="true">·</span>
                  )}
                  <span>{lead.isOutbound ? 'Outbound' : 'Inbound'}</span>
                </div>
              </div>
            </div>

            {/* Right: Compact Hover-Expanding Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenDrawer && onOpenDrawer('lead', lead)}
              aria-label="Open Lead 360"
              title="Edit lead details, deal value, and stage gates"
              className="crm-expand-btn crm-expand-btn--secondary"
            >
              <ExternalLink aria-hidden="true" />
              <span>Open Lead 360</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTargetStageId(currentActualStage.id);
                setStageTransitionNote('');
                setIsStageModalOpen(true);
              }}
              aria-label="Change Stage"
              title="Change Stage"
              className="crm-expand-btn crm-expand-btn--primary"
            >
              <Edit3 aria-hidden="true" />
              <span>Change Stage</span>
            </button>
            </div>
          </div>
        </div>

        {/* CRM Key Fields Ribbon (6 Responsive Cards Matching CRM Design System) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* 1. Lead Status */}
          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 space-y-1">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase tracking-wider block font-bold">
              {lead?.isRecurring ? 'Renewal Status' : 'Lead Status'}
            </span>
            {lead?.isRecurring ? (() => {
              const renewalStatus = getRecurringLeadRenewalStatus(lead, getLocalDateInputValue(), sortedStages);
              return (
                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${renewalStatus.badgeClass}`}>
                  {renewalStatus.label}
                </span>
              );
            })() : (
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${lead.status === 'Qualified' || lead.status === 'Converted'
                  ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                  : lead.status === 'Unqualified'
                    ? 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                    : 'bg-[var(--primary-subtle)] text-[var(--primary)] border-[var(--primary-border)]'
                }`}>
                {lead.status || 'New'}
              </span>
            )}
          </div>

          {/* 2. Pipeline Stage */}
          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 space-y-1">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase tracking-wider block font-bold">Pipeline Stage</span>
            <div className="flex items-center gap-1.5 font-bold text-xs text-[var(--primary)] truncate">
              <span className="w-2 h-2 rounded-full bg-[var(--primary)] animate-pulse shrink-0" />
              <span className="truncate">{currentActualStage.name}</span>
            </div>
          </div>

          {/* 3. Lead Owner */}
          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 space-y-1">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase tracking-wider block font-bold">Lead Owner</span>
            <div className="flex items-center gap-1.5 font-bold text-xs text-[var(--ink)] truncate">
              <div className="w-4 h-4 rounded-full bg-[var(--primary)] text-white text-[9px] font-extrabold flex items-center justify-center shrink-0">
                {lead.ownerName ? lead.ownerName.charAt(0) : 'U'}
              </div>
              <span className="truncate">{lead.ownerName || 'Unassigned'}</span>
            </div>
          </div>

          {/* 4. Estimated Value */}
          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 space-y-1">
            <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase tracking-wider block font-bold">Estimated Value</span>
            <span className="font-mono font-bold text-xs text-[var(--success)] block truncate">
              {linkedDeal?.value ? `₹${Number(linkedDeal.value).toLocaleString('en-IN')}` : '₹0'}
            </span>
          </div>

          {/* 5. Contact Email */}
          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase tracking-wider font-bold">Contact Email</span>
              {emailEnabled && isValidLeadEmail ? (
                <button
                  type="button"
                  onClick={openEmailModal}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--primary-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--primary-ink,var(--primary))] hover:opacity-85 transition-opacity cursor-pointer"
                  title="Preview stage-aware email draft"
                >
                  <Mail className="w-3 h-3" aria-hidden="true" />
                  <span>Email</span>
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-muted)] opacity-70 cursor-not-allowed"
                  title={!emailEnabled ? 'Email messaging is disabled by your administrator' : 'Add a valid email address in Lead 360 to compose an email'}
                >
                  <Mail className="w-3 h-3" aria-hidden="true" />
                  <span>{emailEnabled ? 'Email' : 'Email off'}</span>
                </span>
              )}
            </div>
            {leadEmail ? (
              emailEnabled && isValidLeadEmail ? (
                <button
                  type="button"
                  onClick={openEmailModal}
                  className="font-mono text-[11px] text-[var(--primary-ink,var(--primary))] hover:underline truncate block max-w-full text-left cursor-pointer"
                  title={leadEmail}
                >
                  {leadEmail}
                </button>
              ) : (
                <span className="font-mono text-[11px] text-[var(--ink-muted)] truncate block" title={leadEmail}>{leadEmail}</span>
              )
            ) : (
              <span className="font-mono text-[11px] text-[var(--ink-muted)] truncate block">No email registered</span>
            )}
          </div>

          {/* 6. Phone + WhatsApp */}
          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono text-[var(--ink-muted)] uppercase tracking-wider font-bold">Contact Phone</span>
              {whatsappEnabled && waDigits ? (
                <button
                  type="button"
                  onClick={openWhatsAppModal}
                  className="crm-whatsapp-pill inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer"
                  title="Preview stage-aware WhatsApp ice-breaker"
                >
                  <MessageCircle className="w-3 h-3" aria-hidden="true" />
                  <span>WhatsApp</span>
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-muted)] opacity-70 cursor-not-allowed"
                  title={!whatsappEnabled ? 'WhatsApp messaging is disabled by your administrator' : 'Add a phone number in Lead 360 to send a WhatsApp ice-breaker'}
                >
                  <MessageCircle className="w-3 h-3" aria-hidden="true" />
                  <span>{whatsappEnabled ? 'WhatsApp' : 'WA off'}</span>
                </span>
              )}
            </div>
            {lead.contactPhone ? (
              <a
                href={`tel:${lead.contactPhone}`}
                className="font-mono text-[11px] text-[var(--ink)] hover:text-[var(--primary)] hover:underline truncate block"
              >
                {lead.contactPhone}
              </a>
            ) : (
              <span className="font-mono text-[11px] text-[var(--ink-muted)] truncate block">No phone registered</span>
            )}
          </div>
        </div>

      </div>

      {lead.isRecurring && <nav ref={detailTabsRef} role="tablist" aria-label="Lead detail sections" className="relative flex gap-2 border-b border-[var(--border)]">
        {detailTabBox.ready && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 h-0.5 bg-[var(--primary)] transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
            style={{
              width: `${detailTabBox.width}px`,
              transform: `translateX(${detailTabBox.left}px)`,
            }}
          />
        )}
        {[['overview', 'Overview'], ['history', 'History']].map(([tab, label]) => <button key={tab} type="button" role="tab" aria-selected={detailTab === tab}
          onClick={() => setDetailTab(tab)} className={`relative z-10 min-h-10 px-4 text-sm font-semibold active:transform-none transition-colors duration-[140ms] ${detailTab === tab ? 'text-[var(--primary)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'}`}>
          {label}
        </button>)}
      </nav>}

      {followUpId && <RecurringFollowUpForm lead={lead} followUpId={followUpId} currentUser={currentUser}
        onClose={closeFollowUp} onSaved={onRecurringFollowUpSaved} />}

      {lead.isRecurring && detailTab === 'history' && (
        <div key="history" style={{ '--dir': 1 }} className="crm-tab-panel">
          <RecurringLeadHistory leadId={lead.id} />
        </div>
      )}
      {/* ============================================================ */}
      {/* 2. SIGNATURE INTERLOCKING CHEVRON STAGE PATH (FULL BAR)       */}
      {/* ============================================================ */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 sm:p-5 shadow-2xs space-y-3">

        {/* Mobile Swipe Hint */}
        <div className="flex items-center justify-between text-[11px] text-[var(--ink-muted)] font-semibold md:hidden px-1">
          <span>Stage Milestones</span>
          <span className="text-[var(--primary)] font-mono text-[10px] font-bold">Swipe to inspect ➔</span>
        </div>

        {/* Full-Width Interlocking Chevron Arrow Track */}
        <div className="w-full overflow-x-auto no-scrollbar scroll-smooth py-1">
          <div className="flex items-center w-full min-w-[760px] bg-[var(--border-subtle)] p-1 rounded-xl">
            {hybridPathStages.map((stage, idx) => {
              const status = getStageStatus(stage);
              const isSelected = selectedStageId === stage.id || (stage.isTarget && selectedStageId === stage.id);
              const isActualCurrent = stage.id === currentActualStage.id || (stage.isTarget && (isWon || isLost));
              const count = stageActivityCounts[stage.id] || 0;
              const isOffRamp = status === 'off_ramp';

              const isFirst = idx === 0;
              const isLast = idx === hybridPathStages.length - 1;

              // True interlocking chevron geometry with seamless overlap
              const clipStyle = isFirst
                ? 'polygon(0% 0%, calc(100% - 13px) 0%, 100% 50%, calc(100% - 13px) 100%, 0% 100%)'
                : isLast
                  ? 'polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 13px 50%)'
                  : 'polygon(0% 0%, calc(100% - 13px) 0%, 100% 50%, calc(100% - 13px) 100%, 0% 100%, 13px 50%)';

              // Stage interactability: upcoming stages cannot be inspected
              const isUpcoming = status === 'upcoming';
              const isInteractable = !isUpcoming;

              // Website Theme Tokens
              let chevronBg = 'bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[#F8F9FA] hover:text-[var(--ink)]';
              let iconElement = (
                <span className="w-4 h-4 rounded-full bg-[var(--canvas)] border border-[#CAD2DB] text-[9px] font-mono flex items-center justify-center font-bold text-[var(--ink-muted)] shrink-0">
                  {idx + 1}
                </span>
              );

              if (isUpcoming) {
                // Future stages — neutral, muted, not interactable
                chevronBg = 'bg-[#F0F1F3] text-[#A8B2BD] cursor-not-allowed opacity-60';
                iconElement = (
                  <span className="w-4 h-4 rounded-full bg-[var(--border)] border border-[#CAD2DB] text-[9px] font-mono flex items-center justify-center font-bold text-[#A8B2BD] shrink-0">
                    {idx + 1}
                  </span>
                );
              } else if (isOffRamp) {
                chevronBg = 'bg-[var(--warning-bg)] text-[var(--warning)] hover:bg-[#FDF0D5] font-bold';
                iconElement = (
                  <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" />
                );
              } else if (status === 'completed') {
                chevronBg = 'bg-[var(--success-bg)] text-[var(--success)] hover:bg-[#E2F2E9]';
                iconElement = (
                  <span className="w-4 h-4 rounded-full bg-[var(--success)] text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                );
              } else if (status === 'current') {
                chevronBg = 'bg-[var(--primary)] text-white font-extrabold hover:bg-[var(--primary-hover)] shadow-sm';
                iconElement = (
                  <Loader2 className="w-3.5 h-3.5 text-white shrink-0" />
                );
              } else if (status === 'closed_won') {
                chevronBg = 'bg-[var(--success)] text-white font-extrabold shadow-sm hover:bg-[#1C4731]';
                iconElement = <CheckCircle2 className="w-3.5 h-3.5 text-white shrink-0" />;
              } else if (status === 'closed_lost') {
                chevronBg = 'bg-[var(--danger)] text-white font-extrabold shadow-sm hover:bg-[#7D2620]';
                iconElement = <XCircle className="w-3.5 h-3.5 text-white shrink-0" />;
              } else if (stage.isTarget && !isWon && !isLost) {
                // In-flight "Closed" target — neutral colour, flag icon
                chevronBg = 'bg-[var(--surface)] text-[var(--ink-muted)] hover:bg-[#F8F9FA] hover:text-[var(--ink)]';
                iconElement = (
                  <Flag className="w-3.5 h-3.5 text-[var(--ink-muted)] shrink-0" />
                );
              }

              return (
                <button
                  key={stage.id}
                  disabled={isUpcoming}
                  onClick={() => {
                    if (isUpcoming) return;
                    if (stage.isTarget) {
                      // Resolve to the real Won / Lost stage when the deal has
                      // already reached a terminal state.  For custom pipelines
                      // that have no matching stage, fall back to 'ALL' so the
                      // user sees the full journey instead of an empty ghost view.
                      const actualTerminal = isWon
                        ? sortedStages.find(s => s.category === 'Won')
                        : isLost
                          ? sortedStages.find(s => s.category === 'Lost')
                          : null;
                      if (actualTerminal) {
                        setSelectedStageId(actualTerminal.id);
                      } else if (!stage.isTarget || isWon || isLost) {
                        // Unreachable in normal flow, but guards ghost-ID selection
                        setSelectedStageId('ALL');
                      }
                      // In-flight target chevron is visual-only; clicking shows nothing
                    } else {
                      setSelectedStageId(stage.id);
                    }
                  }}
                  style={{ clipPath: clipStyle }}
                  className={`relative flex-1 min-w-[105px] h-11 px-3 flex items-center justify-center gap-1.5 sm:gap-2 font-bold text-xs transition-[transform,opacity] select-none shrink-0 ${
                    isUpcoming ? 'cursor-not-allowed' : 'cursor-pointer'
                  } ${chevronBg} ${!isFirst ? '-ml-2.5' : 'rounded-l-xl'
                    } ${isLast ? 'rounded-r-xl' : ''} ${isSelected && isInteractable ? 'ring-2 ring-offset-1 ring-[var(--primary)] z-20 brightness-95' : 'z-10'
                    }`}
                  title={
                    isUpcoming
                      ? `${stage.name} — not yet reached`
                      : isOffRamp
                        ? `Deal dropped off at ${stage.name}`
                        : `Click to inspect ${stage.name} history`
                  }
                >
                  {iconElement}
                  <span className="truncate">{stage.name}</span>
                  {isOffRamp && (
                    <span className="hidden sm:inline-block text-[8px] font-mono px-1 py-0.2 rounded font-extrabold bg-[var(--warning-border)] text-[var(--warning)] uppercase">
                      Exit
                    </span>
                  )}
                  {count > 0 && !isOffRamp && (
                    <span className={`text-[9px] font-mono px-1.5 py-0.2 rounded-full font-extrabold ${status === 'current' || status === 'closed_won' || status === 'closed_lost'
                        ? 'bg-white/20 text-white'
                        : 'bg-black/5 text-[var(--ink-muted)]'
                      }`}>
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Off-Ramp Diagnostic Banner for Closed Lost Deals */}
        {isLost && offRampStageInfo && (
          <div className="bg-[var(--warning-bg)] border border-[var(--warning-border)] rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-[var(--warning)] shadow-2xs flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 text-[var(--warning)] shrink-0" />
              <div>
                <span className="font-bold">Deal Closed Lost at {offRampStageInfo.stageName}</span>
                {offRampStageInfo.reason && (
                  <span className="text-[11px] text-[var(--warning)]/90 ml-2">
                    • Loss Reason: <strong>{offRampStageInfo.reason}</strong>
                  </span>
                )}
              </div>
            </div>
            {offRampStageInfo.note && (
              <span className="text-[11px] text-[var(--ink-muted)] italic truncate max-w-xs hidden md:block">
                "{offRampStageInfo.note}"
              </span>
            )}
          </div>
        )}

        {/* Automated Repeat Replenishment Banner for Closed Won Deals */}
        {isWon && (
          <div className="bg-[var(--success-bg)] border border-[var(--success-border)] rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-[var(--success)] shadow-2xs flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--success)] shrink-0" />
              <div>
                <span className="font-bold">Deal Won & Converted Successfully</span>
                <span className="hidden sm:inline text-[11px] text-[var(--success)]/80 ml-2">
                  • Automated {linkedDeal?.recurrenceDays || 60}-day repeat replenishment cycle active
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[var(--success)] text-white">
                Replenishment Cycle (~{linkedDeal?.recurrenceDays || 60}d)
              </span>
            </div>
          </div>
        )}

        {/* Sub-bar: Journey Filters + Historical Read-only Indicator */}
        <div className="flex items-center justify-between text-xs pt-3 border-t border-[var(--border)] flex-wrap gap-2 text-[var(--ink-muted)]">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[var(--ink)]">Viewing:</span>
            <strong className="text-[var(--primary)] font-bold">
              {selectedStageId === 'ALL'
                ? 'All Stages (Full Customer Journey)'
                : selectedStageId === 'UNASSIGNED'
                  ? 'Stage Not Recorded'
                  : selectedStageObj?.name}
            </strong>

            {selectedStageObj && selectedStageObj.id !== currentActualStage.id && selectedStageId !== 'ALL' && selectedStageId !== 'UNASSIGNED' && (
              <span className="text-[10px] font-mono bg-[var(--warning-bg)] text-[var(--warning)] border border-[var(--warning-border)] px-2 py-0.5 rounded-full font-bold">
                Historical Review (Lead is currently in {currentActualStage.name})
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSelectedStageId('ALL')}
              className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${selectedStageId === 'ALL'
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-2xs'
                  : 'bg-[var(--surface)] text-[var(--ink-muted)] border-[var(--border)] hover:bg-[var(--canvas)]'
                }`}
            >
              All History ({stageActivityCounts.ALL})
            </button>

            {stageActivityCounts.UNASSIGNED > 0 && (
              <button
                onClick={() => setSelectedStageId('UNASSIGNED')}
                className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${selectedStageId === 'UNASSIGNED'
                    ? 'bg-[var(--warning)] text-white border-[var(--warning)] shadow-2xs'
                    : 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-border)]'
                  }`}
              >
                Unassigned ({stageActivityCounts.UNASSIGNED})
              </button>
            )}
          </div>
        </div>

      </div>
      {/* ============================================================ */}
      {/* 3. GUIDANCE FOR SUCCESS (ASSISTANT PANEL)                     */}
      {/* ============================================================ */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xs overflow-hidden">
        <button
          onClick={() => setIsGuidanceOpen(!isGuidanceOpen)}
          className="w-full px-5 py-3.5 bg-[var(--surface)] hover:bg-[var(--canvas)] border-b border-[var(--border)] flex items-center justify-between font-bold text-xs text-[var(--ink)] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] flex items-center justify-center shrink-0 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />
            </div>
            <div className="text-left">
              <span className="font-display font-bold text-xs text-[var(--ink)]">
                Guidance for Success — {selectedStageObj?.name || currentActualStage.name}
              </span>
              <span className="hidden sm:inline text-[11px] text-[var(--ink-muted)] font-normal ml-2">
                • Stage objectives & execution checklist
              </span>
            </div>
          </div>
          {isGuidanceOpen ? (
            <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
              <span>Hide</span>
              <ChevronUp className="w-4 h-4" />
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
              <span>Show</span>
              <ChevronDown className="w-4 h-4" />
            </div>
          )}
        </button>

        {isGuidanceOpen && (
          <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[var(--surface-tint)]">
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-2 shadow-2xs">
              <span className="text-[10px] uppercase font-mono font-bold text-[var(--primary)] tracking-wider block">
                Sales Best Practices
              </span>
              <p className="text-[var(--ink)] font-medium leading-relaxed">
                {guidanceInfo.guidance}
              </p>
            </div>

            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-4 space-y-2 shadow-2xs">
              <span className="text-[10px] uppercase font-mono font-bold text-[var(--ink-muted)] tracking-wider block">
                Key objectives
              </span>
              <ul className="space-y-2">
                {guidanceInfo.keyQuestions.map((q, idx) => (
                  <li key={idx} className="flex items-center gap-2.5 text-[var(--ink)] font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink-muted)] opacity-60 shrink-0" aria-hidden="true" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* 4. MAIN TWO-COLUMN WORKSPACE                                 */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* LEFT 2 COLUMNS: ACTIVITY COMPOSER & TIMELINE                */}
        <div className="lg:col-span-2 space-y-5">

          {/* Activity Composer Card */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xs overflow-hidden">

            {/* Segmented Composer Tabs */}
            <div className="flex items-center gap-1.5 p-2 bg-[var(--canvas)] border-b border-[var(--border)] overflow-x-auto no-scrollbar">
              {[
                { id: 'Call', label: 'Log a Call', icon: PhoneCall },
                { id: 'Task', label: 'New Task', icon: CheckSquare },
                { id: 'Email', label: 'Log Email', icon: Mail },
                { id: 'Event', label: 'Log Meeting', icon: Calendar },
                { id: 'Note', label: 'Add Note', icon: FileText }
              ].map(tab => {
                const Icon = tab.icon;
                const isSelected = composerTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setComposerTab(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-[transform,opacity] flex items-center gap-2 cursor-pointer whitespace-nowrap ${isSelected
                        ? 'bg-[var(--surface)] text-[var(--primary)] shadow-2xs border border-[var(--border)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)]/50'
                      }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-[var(--primary)]' : 'text-[var(--ink-muted)]'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
              <div className="ml-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={!emailEnabled || !isValidLeadEmail}
                  onClick={openEmailModal}
                  title={!emailEnabled ? 'Email messaging is disabled by your administrator' : isValidLeadEmail ? 'Open stage-aware email draft' : 'Add a valid email address in Lead 360 to compose an email'}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${emailEnabled && isValidLeadEmail
                      ? 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))] hover:opacity-85 cursor-pointer'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] opacity-60 cursor-not-allowed'
                    }`}
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{emailEnabled ? 'Email' : 'Email off'}</span>
                </button>
                <button
                  type="button"
                  disabled={!whatsappEnabled || !waDigits}
                  onClick={openWhatsAppModal}
                  title={!whatsappEnabled ? 'WhatsApp messaging is disabled by your administrator' : waDigits ? 'Open stage-aware WhatsApp ice-breaker' : 'Add a phone number in Lead 360 to message on WhatsApp'}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${whatsappEnabled && waDigits
                      ? 'crm-whatsapp-pill cursor-pointer'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] opacity-60 cursor-not-allowed'
                    }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{whatsappEnabled ? 'WhatsApp' : 'WA off'}</span>
                </button>
              </div>
            </div>

            {/* Composer Form Body */}
            <form onSubmit={handleComposerSubmit} className="p-5 space-y-4">
              {composerTab === 'Email' && !emailEnabled && (
                <div role="status" className="rounded-xl border border-[var(--warning-border)] bg-[var(--warning-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--warning)]">
                  Email messaging is currently disabled by your administrator. Use Calls, Tasks, Meetings, or Notes instead.
                </div>
              )}
              {/* Subject / Title */}
              <div>
                <input
                  type="text"
                  value={composerSubject}
                  onChange={(e) => setComposerSubject(e.target.value)}
                  placeholder={
                    composerTab === 'Call'
                      ? 'Call Subject: e.g. Discussed sample feedback with client'
                      : composerTab === 'Task'
                        ? 'Task Subject: e.g. Send revised spec sheets'
                        : composerTab === 'Email'
                          ? 'Email Subject: e.g. Quotation follow-up'
                          : composerTab === 'Event'
                            ? 'Event: e.g. Technical walkthrough meeting'
                            : 'Note Title: e.g. Client budget notes'
                  }
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]"
                />
              </div>

              {/* Body / Comments */}
              <div>
                <textarea
                  rows={2}
                  required={composerTab !== 'Task'}
                  value={composerDescription}
                  onChange={(e) => setComposerDescription(e.target.value)}
                  placeholder={
                    composerTab === 'Call'
                      ? 'Call comments, call outcome, client objections, commitments...'
                      : composerTab === 'Task'
                        ? 'Task instructions and details...'
                        : 'Details...'
                  }
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-3 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)] focus:ring-1 focus:ring-[var(--primary)]"
                />
              </div>

              {/* Assignee, optional Performer (Admin), optional Due Date (Task/Event) */}
              {(() => {
                const isAdminRole = currentUser?.role === 'Admin';
                const needsDueDate = composerTab === 'Task' || composerTab === 'Event';
                const colCount = 1 + (isAdminRole ? 1 : 0) + (needsDueDate ? 1 : 0);
                const gridCols = colCount === 3 ? 'sm:grid-cols-3' : colCount === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1';
                return (
                  <div className={`grid grid-cols-1 ${gridCols} gap-3 pt-1 text-xs`}>
                    <div>
                      <label className="block text-[10px] font-mono text-[var(--ink-muted)] uppercase font-bold mb-1">Assigned To</label>
                      <select
                        value={composerAssignedId}
                        onChange={(e) => setComposerAssignedId(e.target.value)}
                        className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                      >
                        {users.map(u => (
                          <option key={u.id} value={u.id}>{u.name}</option>
                        ))}
                      </select>
                    </div>

                    {isAdminRole && (
                      <div>
                        <label className="block text-[10px] font-mono text-[var(--ink-muted)] uppercase font-bold mb-1">Performed By</label>
                        <select
                          value={composerPerformerId}
                          onChange={(e) => setComposerPerformerId(e.target.value)}
                          className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        >
                          {users.map(u => (
                            <option key={u.id} value={u.id}>{u.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    {needsDueDate && (
                      <div>
                        <label className="block text-[10px] font-mono text-[var(--ink-muted)] uppercase font-bold mb-1">Due Date</label>
                        <input
                          type="date"
                          value={composerDueDate}
                          onChange={(e) => setComposerDueDate(e.target.value)}
                          className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Save Button Row */}
              <div className="flex items-center justify-between pt-3 border-t border-[var(--border)]">
                <span className="text-[11px] text-[var(--ink-muted)]">
                  Tagging to stage: <strong className="text-[var(--primary)]">{selectedStageObj?.name || currentActualStage.name}</strong>
                </span>

                <button
                  type="submit"
                  disabled={isSubmittingComposer || (composerTab === 'Email' && !emailEnabled)}
                  className="px-5 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingComposer ? (
                    <RefreshCw className="w-3.5 h-3.5" />
                  ) : (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  )}
                  <span>{composerTab === 'Email' ? 'Save Email Log' : composerTab === 'Event' ? 'Save Meeting Log' : `Save ${composerTab}`}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Upcoming & Overdue Tasks Section */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xs overflow-hidden">
            <button
              onClick={() => setIsUpcomingOpen(!isUpcomingOpen)}
              className="w-full px-5 py-3 bg-[var(--surface)] hover:bg-[var(--canvas)] border-b border-[var(--border)] flex items-center justify-between font-bold text-xs text-[var(--ink)] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--warning)]" />
                <span>Upcoming & Overdue Work ({pendingTasks.length})</span>
              </div>
              {isUpcomingOpen ? <ChevronUp className="w-4 h-4 text-[var(--ink-muted)]" /> : <ChevronDown className="w-4 h-4 text-[var(--ink-muted)]" />}
            </button>

            {isUpcomingOpen && (
              <div className="p-4 divide-y divide-[var(--border)]">
                {pendingTasks.length === 0 ? (
                  <div className="py-4 text-center text-xs text-[var(--ink-muted)] flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[var(--success)]" />
                    <span>No upcoming tasks overdue. Everything is on schedule.</span>
                  </div>
                ) : (
                  pendingTasks.map(task => {
                    const isOverdue = task.metadata?.dueDate && new Date(task.metadata.dueDate) < new Date();
                    return (
                      <div key={task.id} className="py-3 flex items-start justify-between gap-3 group">
                        <div className="flex items-start gap-3">
                          <button
                            onClick={() => handleToggleTaskStatus(task)}
                            className="mt-0.5 w-4 h-4 rounded border border-[var(--border)] hover:border-[var(--success)] flex items-center justify-center transition-colors cursor-pointer"
                            title="Mark task completed"
                          >
                            <span className="hidden group-hover:block text-[var(--success)] text-[10px]">✓</span>
                          </button>

                          <div>
                            <div className="font-bold text-xs text-[var(--ink)] flex items-center gap-2 flex-wrap">
                              <span>{task.title}</span>
                              {isOverdue && (
                                <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--danger-bg)] text-[var(--danger)] font-bold border border-[var(--danger-border)]">
                                  OVERDUE
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--ink-muted)] flex items-center gap-3 mt-1 font-mono">
                              <span>Due: {task.metadata?.dueDate ? formatDate(task.metadata.dueDate) : 'No due date'}</span>
                              <span>•</span>
                              <span>Assigned to: <strong className="text-[var(--ink)]">{task.assignedToName || task.authorName}</strong></span>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleTaskStatus(task)}
                          className="px-3 py-1 bg-[var(--surface)] hover:bg-[var(--canvas)] text-[var(--primary)] border border-[var(--border)] rounded-lg text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                        >
                          Complete
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Activity History Timeline Stream */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xs p-5 space-y-4">

            {/* Timeline Header & Filters */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
              <div className="font-bold text-xs text-[var(--ink)] flex items-center gap-2">
                <History className="w-4 h-4 text-[var(--primary)]" />
                <span>Activity History</span>
                <span className="text-[10px] font-mono text-[var(--ink-muted)] bg-[var(--canvas)] px-2 py-0.5 rounded-full font-bold">
                  {filteredTimelineItems.length}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search history..."
                  className="flex-1 sm:w-48 bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] placeholder-[var(--ink-muted)] focus:outline-none focus:border-[var(--primary)]"
                />

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl px-3 py-1.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                >
                  <option value="ALL">All Types</option>
                  <option value="call">Calls</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="email">Emails</option>
                  <option value="task">Tasks</option>
                  <option value="meeting">Meetings</option>
                  <option value="note">Notes</option>
                  <option value="stage">Stage Changes</option>
                </select>
              </div>
            </div>

            {/* Items List */}
            {loadingTimeline && !timelineItems.length ? (
              <TimelineSkeleton />
            ) : filteredTimelineItems.length === 0 ? (
              <div className="p-8 text-center bg-transparent border border-dashed border-[var(--border)] rounded-xl text-[var(--ink-muted)] space-y-2">
                <FileText className="w-6 h-6 mx-auto text-[var(--ink-muted)]/50" />
                <p className="font-bold text-xs text-[var(--ink)]">No activities recorded in this view</p>
                <p className="text-[11px]">Use the activity tabs above to log calls, emails, or tasks for this lead.</p>
              </div>
            ) : (
              <div className="relative pl-7 space-y-4 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--border)]">
                {filteredTimelineItems.map(item => {
                  const { Icon, circleBg, badge } = getItemVisuals(item);
                  const isExpanded = !!expandedItems[item.id];
                  const hasLongText = item.description && item.description.length > 150;

                  return (
                    <div key={item.id} className="relative group">
                      {/* Icon Bullet */}
                      <div className={`absolute -left-7 top-1.5 w-6 h-6 rounded-full ${circleBg} flex items-center justify-center shadow-2xs z-10`}>
                        <Icon className="w-3 h-3" />
                      </div>

                      {/* Card */}
                      <div className="bg-[var(--surface)] border border-[var(--border)] hover:border-[#CAD2DB] rounded-xl p-4 shadow-2xs space-y-2 transition-[transform,opacity]">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-[var(--ink)]">
                                {item.title}
                              </span>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--canvas)] text-[var(--ink-muted)] border border-[var(--border)] font-semibold">
                                {badge}
                              </span>
                              {item.stageLabel && (
                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] font-bold">
                                  {item.stageLabel}
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] text-[var(--ink-muted)] mt-1 flex items-center gap-2 flex-wrap">
                              <span>Done by: <strong className="text-[var(--ink)]">{item.performedByName || item.authorName}</strong></span>
                              {item.assignedToName && item.assignedToName !== item.performedByName && (
                                <>
                                  <span>•</span>
                                  <span>Assigned to: <strong className="text-[var(--ink)]">{item.assignedToName}</strong></span>
                                </>
                              )}
                            </div>
                          </div>

                          <span className="text-[10px] font-mono text-[var(--ink-muted)] shrink-0">
                            {formatDate(item.timestamp)}
                          </span>
                        </div>

                        {/* Description */}
                        {item.description && (
                          <div className="text-xs text-[var(--ink-muted)] leading-relaxed whitespace-pre-wrap pt-1 border-t border-[var(--canvas)]">
                            {hasLongText && !isExpanded ? (
                              <>
                                {item.description.slice(0, 150)}...
                                <button
                                  onClick={() => toggleExpand(item.id)}
                                  className="ml-1 text-[var(--primary)] font-bold hover:underline cursor-pointer"
                                >
                                  More
                                </button>
                              </>
                            ) : (
                              <>
                                {item.description}
                                {hasLongText && (
                                  <button
                                    onClick={() => toggleExpand(item.id)}
                                    className="ml-1 text-[var(--primary)] font-bold hover:underline cursor-pointer"
                                  >
                                    Less
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {/* Stage Transition Note if present */}
                        {(item.fromStageName || item.toStageName || item.metadata?.fromStage) && (
                          <div className="bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[11px] font-mono flex items-center gap-2 flex-wrap text-[var(--ink)]">
                            <span className="text-[var(--ink-muted)]">Transition:</span>
                            <span>{item.fromStageName || item.metadata?.fromStage || 'Initial'}</span>
                            <ArrowRight className="w-3 h-3 text-[var(--primary)]" />
                            <strong className="text-[var(--primary)]">{item.toStageName || item.metadata?.toStage || item.stageName}</strong>
                            {item.metadata?.reason && (
                              <span className="text-[var(--ink-muted)] text-[10px] block w-full mt-0.5">
                                Reason: {item.metadata.reason}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                {timelineNextCursor && (
                  <div className="pt-2 text-center">
                    <button
                      type="button"
                      onClick={() => loadTimeline(timelineNextCursor)}
                      disabled={loadingMoreTimeline}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--canvas)] text-xs font-semibold text-[var(--primary)] disabled:opacity-50 transition cursor-pointer"
                    >
                      {loadingMoreTimeline ? (
                        <TimelineSkeleton rows={1} />
                      ) : (
                        <span>Load older activities</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

        </div>

        {/* RIGHT 1 COLUMN: RECORD DETAILS & COLLABORATORS              */}
        <div className="space-y-5">

          {/* Lead Details Card */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-2xs space-y-4">
            <h3 className="font-bold text-xs text-[var(--ink)] flex items-center gap-1.5 uppercase font-mono tracking-wider">
              <Info className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Lead Information</span>
            </h3>

            <div className="space-y-2.5 text-xs divide-y divide-[var(--canvas)]">
              <div className="flex items-center justify-between pt-1">
                <span className="text-[var(--ink-muted)]">Company</span>
                <span className="font-bold text-[var(--ink)]">{lead.companyName || 'Unlinked'}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-[var(--ink-muted)]">Contact Name</span>
                <span className="font-bold text-[var(--ink)]">{lead.contactName || 'Unassigned'}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-[var(--ink-muted)]">Lead Source</span>
                <span className="font-bold text-[var(--ink)]">{lead.source || 'Website'}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-[var(--ink-muted)]">Pipeline Type</span>
                <span className="font-mono text-[var(--ink)] font-semibold">{lead.isOutbound ? 'Cold Outbound' : 'Inbound'}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-[var(--ink-muted)]">Created Date</span>
                <span className="font-mono text-[var(--ink-muted)]">{formatDate(lead.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-[var(--ink-muted)]">Last Activity</span>
                <span className="font-mono text-[var(--ink-muted)]">{formatDate(lead.lastActivityDate)}</span>
              </div>
            </div>
          </div>

          {/* Opportunity / Deal Link Card */}
          {linkedDeal && (
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-2xs space-y-3">
              <h3 className="font-bold text-xs text-[var(--ink)] flex items-center gap-1.5 uppercase font-mono tracking-wider">
                <DollarSign className="w-3.5 h-3.5 text-[var(--success)]" />
                <span>Linked Opportunity</span>
              </h3>

              <div className="space-y-2 text-xs">
                <div className="font-bold text-xs text-[var(--primary)] truncate">{linkedDeal.title}</div>
                <div className="flex items-center justify-between py-1 border-t border-[var(--canvas)]">
                  <span className="text-[var(--ink-muted)]">Deal Value</span>
                  <span className="font-mono font-bold text-[var(--success)]">
                    ₹{Number(linkedDeal.value || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1 border-t border-[var(--canvas)]">
                  <span className="text-[var(--ink-muted)]">Expected Close</span>
                  <span className="font-mono text-[var(--ink-muted)]">{formatDate(linkedDeal.expectedCloseDate)}</span>
                </div>
                <div className="flex items-center justify-between py-1 border-t border-[var(--canvas)]">
                  <span className="text-[var(--ink-muted)]">Recurring Order</span>
                  <span className="font-bold text-[var(--ink)]">{linkedDeal.isRecurring ? `Yes (${linkedDeal.recurrenceDays || 60}d)` : 'No'}</span>
                </div>
              </div>
            </div>
          )}

          {/* Collaborators / Team Card */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 shadow-2xs space-y-3">
            <h3 className="font-bold text-xs text-[var(--ink)] flex items-center gap-1.5 uppercase font-mono tracking-wider">
              <User className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Sales Team & Ownership</span>
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-xl bg-[var(--primary)] text-white text-xs font-bold flex items-center justify-center shadow-2xs">
                    {lead.ownerName ? lead.ownerName.charAt(0) : 'U'}
                  </div>
                  <div>
                    <div className="font-bold text-[var(--ink)]">{lead.ownerName || 'Unassigned'}</div>
                    <div className="text-[10px] text-[var(--ink-muted)]">Record Owner</div>
                  </div>
                </div>
              </div>

              {currentUser && currentUser.name !== lead.ownerName && (
                <div className="flex items-center justify-between pt-2.5 border-t border-[var(--canvas)]">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-xl bg-[var(--success)] text-white text-xs font-bold flex items-center justify-center shadow-2xs">
                      {currentUser.name.charAt(0)}
                    </div>
                    <div>
                      <div className="font-bold text-[var(--ink)]">{currentUser.name}</div>
                      <div className="text-[10px] text-[var(--ink-muted)]">Active Contributor ({currentUser.role})</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Card 4: Files & Attachments */}
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 space-y-3 shadow-2xs">
            <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--ink)] border-b border-[var(--border)] pb-2.5 flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-[var(--primary)]" />
              <span>Files & Attachments</span>
            </h3>
            <AttachmentsPanel recordType="Lead" recordId={lead.id} />
          </div>

        </div>

      </div>

      {/* ============================================================ */}
      {/* MODAL: STAGE-AWARE EMAIL DRAFT                               */}
      {/* ============================================================ */}
      {isEmailModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="email-draft-title" className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]">
                  <Mail className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="email-draft-title" className="font-display text-sm font-bold text-[var(--ink)]">
                    Email Draft
                  </h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    To {leadEmail} · Stage: <strong className="text-[var(--ink)]">{currentActualStage.name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close email draft"
                onClick={() => setIsEmailModalOpen(false)}
                className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label htmlFor="email-draft-subject" className="font-semibold text-[var(--ink-muted)]">
                    Subject
                  </label>
                  <button
                    type="button"
                    onClick={resetEmailDraft}
                    className="text-[var(--primary-ink,var(--primary))] hover:underline cursor-pointer"
                  >
                    Reset to stage draft
                  </button>
                </div>
                <input
                  id="email-draft-subject"
                  type="text"
                  maxLength={200}
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-xs text-[var(--ink)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-subtle)]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="email-draft-body" className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  Message (edit as needed)
                </label>
                <textarea
                  id="email-draft-body"
                  rows={6}
                  maxLength={3000}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-3 text-xs leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-subtle)]"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={logEmailActivity}
                onChange={(e) => setLogEmailActivity(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--primary)] cursor-pointer"
              />
              <span>Log &ldquo;Email draft opened&rdquo; in Activity History</span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={() => handleOpenEmail('mailto')}
                className="text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] underline-offset-2 hover:underline cursor-pointer disabled:opacity-50"
              >
                Use default mail app
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSendingEmail}
                  onClick={() => handleOpenEmail('gmail')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isSendingEmail ? 'Opening…' : 'Open in Gmail'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: STAGE-AWARE WHATSAPP ICE-BREAKER                      */}
      {/* ============================================================ */}
      {isWhatsAppModalOpen && (
        <div role="dialog" aria-modal="true" aria-labelledby="whatsapp-draft-title" className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl text-[var(--ink)]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="crm-whatsapp-pill flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="whatsapp-draft-title" className="font-display text-sm font-bold text-[var(--ink)]">
                    WhatsApp Ice-Breaker
                  </h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    To {lead.contactPhone} · Stage: <strong className="text-[var(--ink)]">{currentActualStage.name}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close WhatsApp preview"
                onClick={() => setIsWhatsAppModalOpen(false)}
                className="rounded-full p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <label htmlFor="whatsapp-draft-text" className="font-semibold text-[var(--ink-muted)]">
                  Message (edit as needed)
                </label>
                <button
                  type="button"
                  onClick={resetWhatsAppDraft}
                  className="text-[var(--primary-ink,var(--primary))] hover:underline cursor-pointer"
                >
                  Reset to stage draft
                </button>
              </div>
              <textarea
                id="whatsapp-draft-text"
                rows={4}
                maxLength={1000}
                value={whatsAppMessage}
                onChange={(e) => setWhatsAppMessage(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-3 text-xs leading-relaxed text-[var(--ink)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary-subtle)]"
              />
              <div className="text-right text-[10px] text-[var(--ink-muted)] tabular-nums">
                {whatsAppMessage.length} / 1000 chars
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--ink-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={logWhatsAppActivity}
                onChange={(e) => setLogWhatsAppActivity(e.target.checked)}
                className="h-4 w-4 rounded accent-[var(--primary)] cursor-pointer"
              />
              <span>Log &ldquo;WhatsApp message opened&rdquo; in Activity History</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setIsWhatsAppModalOpen(false)}
                className="rounded-full px-4 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSendingWhatsApp}
                onClick={handleOpenWhatsApp}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#16A34A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15803D] transition-colors cursor-pointer disabled:opacity-50"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSendingWhatsApp ? 'Opening…' : 'Open WhatsApp'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL: DELIBERATE STAGE ADVANCE / TRANSITION                 */}
      {/* ============================================================ */}
      {isStageModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl text-[var(--ink)]">

            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)] flex items-center justify-center shadow-2xs">
                  <ArrowRight className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm text-[var(--ink)]">
                    Change Pipeline Stage
                  </h3>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    Current Stage: <strong className="text-[var(--primary)]">{currentActualStage.name}</strong>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsStageModalOpen(false)}
                className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const selectedTarget = sortedStages.find(s => s.id === targetStageId);
              const isLostTarget = Boolean(selectedTarget && isLostStage(selectedTarget));
              const isBackward = Boolean(selectedTarget && isBackwardStageMove(currentActualStage, selectedTarget));
              const isAllowedForward = Boolean(selectedTarget && allowedStageTargets(currentActualStage, sortedStages).some(s => s.id === selectedTarget.id));
              const isSkip = Boolean(selectedTarget && !isAllowedForward && !isBackward && selectedTarget.id !== currentActualStage.id);
              const requiresReason = isLostTarget || isBackward || isSkip;
              const reasonLabel = isLostTarget
                ? 'Closed Lost Reason *'
                : isBackward
                  ? 'Demotion Reason *'
                  : isSkip
                    ? 'Admin Override Reason *'
                    : 'Reason / Transition Note';
              const reasonPlaceholder = isLostTarget
                ? 'Required: e.g. Pricing, Competitor, Timing...'
                : isBackward
                  ? 'Required: explain why this deal is moving backward...'
                  : isSkip
                    ? 'Required: explain why stages are being skipped...'
                    : 'Reason for advancing or moving to this stage...';

              return (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!targetStageId || targetStageId === currentActualStage.id) {
                      toast.info('Please select a different stage.');
                      return;
                    }
                    if (requiresReason && !stageTransitionNote.trim()) {
                      toast.error(`Please provide a ${reasonLabel.replace(' *', '').toLowerCase()}.`);
                      return;
                    }
                    setIsSubmittingStage(true);
                    try {
                      const ok = await handleStageTransition(selectedTarget, stageTransitionNote);
                      if (ok) setIsStageModalOpen(false);
                    } finally {
                      setIsSubmittingStage(false);
                    }
                  }}
                  className="space-y-3.5 text-xs"
                >
                  <div>
                    <label className="block text-[var(--ink-muted)] font-semibold mb-1">Destination Stage *</label>
                    <select
                      value={targetStageId}
                      onChange={(e) => setTargetStageId(e.target.value)}
                      className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                    >
                      {sortedStages.map(s => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.id === currentActualStage.id ? '(Current)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[var(--ink-muted)] font-semibold mb-1">{reasonLabel}</label>
                    <textarea
                      rows={2}
                      required={requiresReason}
                      value={stageTransitionNote}
                      onChange={(e) => setStageTransitionNote(e.target.value)}
                      placeholder={reasonPlaceholder}
                      className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                    <button
                      type="button"
                      onClick={() => setIsStageModalOpen(false)}
                      className="px-4 py-2 border border-[var(--border)] text-[var(--ink-muted)] hover:bg-[var(--canvas)] font-bold rounded-xl text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingStage || targetStageId === currentActualStage.id}
                      className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
                    >
                      {isSubmittingStage ? (
                        <RefreshCw className="w-3.5 h-3.5" />
                      ) : (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      )}
                      <span>Confirm Stage Change</span>
                    </button>
                  </div>
                </form>
              );
            })()}

          </div>
        </div>
      )}

    </div>
  );
};
