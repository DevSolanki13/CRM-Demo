import { randomUUID } from 'node:crypto';
import { prisma } from '../prisma.js';
import { getLocalDateString, getLocalDateStringAfterDays, localDateInTimeZone } from '../utils/dateUtils.js';
import { isLostStage, semanticStageCode } from '../constants/stageConstants.js';
import { createApprovalRequestInTransaction } from './approvalExecutionService.js';

const fail = (message, statusCode) => Object.assign(new Error(message), { statusCode });

const optionalValue = value => (typeof value === 'string' && value.trim() ? value.trim() : null);

export const DEFAULT_LEAD_FOLLOW_UP_DAYS = 2;

export function resolveLeadFollowUpDate(explicitDate) {
  return optionalValue(explicitDate) || getLocalDateStringAfterDays(DEFAULT_LEAD_FOLLOW_UP_DAYS);
}

async function notifyManagement(tx, { eventType, title, body, href, dedupePrefix }) {
  const recipients = await tx.user.findMany({
    where: { active: true, role: { in: ['Admin', 'Coordinator', 'Manager'] } },
    select: { id: true },
  });
  for (const recipient of recipients) {
    await tx.userNotification.upsert({
      where: { dedupeKey: `${dedupePrefix}:${recipient.id}` },
      create: {
        id: `ntf-${randomUUID()}`,
        userId: recipient.id,
        eventType,
        title,
        body,
        href,
        dedupeKey: `${dedupePrefix}:${recipient.id}`,
      },
      update: {},
    });
  }
}

export async function syncAssignedLeadFollowUp(tx, lead, { dueDate, now = new Date() } = {}) {
  if (!lead || lead.isRecurring || !lead.ownerId) return null;
  const targetDueDate = resolveLeadFollowUpDate(dueDate ?? lead.nextFollowUpDate);
  const owner = await tx.user.findUnique({
    where: { id: lead.ownerId },
    select: { id: true, name: true, timeZone: true },
  });
  const localToday = localDateInTimeZone(now, owner?.timeZone || 'UTC');
  const status = targetDueDate < localToday ? 'overdue' : 'pending';

  const existing = await tx.task.findFirst({
    where: {
      linkedType: 'Lead',
      linkedId: lead.id,
      status: { in: ['pending', 'overdue'] },
      type: { not: 'Approval' },
      stageGateCheckId: null,
      NOT: { id: { startsWith: 'recurrence' } },
    },
    orderBy: { createdAt: 'desc' },
  });

  if (existing) {
    return tx.task.update({
      where: { id: existing.id },
      data: {
        ownerId: lead.ownerId,
        ownerName: owner?.name || lead.ownerName || 'Assigned Rep',
        dueDate: targetDueDate,
        status,
        linkedTitle: lead.title,
      },
    });
  }

  return tx.task.create({
    data: {
      id: `tsk-lead-fu-${randomUUID()}`,
      title: `Follow up on lead: ${lead.title}`,
      dueDate: targetDueDate,
      type: 'Call',
      linkedType: 'Lead',
      linkedId: lead.id,
      linkedTitle: lead.title,
      ownerId: lead.ownerId,
      ownerName: owner?.name || lead.ownerName || 'Assigned Rep',
      status,
      note: `Lead assigned follow-up due ${targetDueDate}.`,
      createdAt: getLocalDateString(now),
    },
  });
}

export async function processOverdueLeadFollowUps(now = new Date(), database = prisma) {
  const pendingTasks = await database.task.findMany({
    where: {
      status: 'pending',
      type: { not: 'Approval' },
      stageGateCheckId: null,
      NOT: { id: { startsWith: 'recurrence' } },
    },
  });

  if (!pendingTasks.length) return { overdueCount: 0 };

  const ownerIds = [...new Set(pendingTasks.map(task => task.ownerId).filter(Boolean))];
  const owners = ownerIds.length
    ? await database.user.findMany({
        where: { id: { in: ownerIds } },
        select: { id: true, timeZone: true },
      })
    : [];
  const timeZoneByOwner = new Map(owners.map(owner => [owner.id, owner.timeZone || 'UTC']));

  let overdueCount = 0;
  for (const task of pendingTasks) {
    const dueDate = String(task.dueDate || '').slice(0, 10);
    if (!dueDate) continue;
    const localToday = localDateInTimeZone(now, timeZoneByOwner.get(task.ownerId) || 'UTC');
    if (dueDate >= localToday) continue;

    await database.$transaction(async (tx) => {
      const updated = await tx.task.updateMany({
        where: { id: task.id, status: 'pending' },
        data: { status: 'overdue' },
      });
      if (!updated.count) return;
      overdueCount++;

      await notifyManagement(tx, {
        eventType: 'lead_follow_up_overdue',
        title: 'Follow-up task overdue',
        body: `${task.ownerName || 'Employee'} missed the follow-up deadline (${dueDate}) for ${task.linkedTitle || task.title}.`,
        href: '/tasks?queue=followups&scope=all',
        dedupePrefix: `lead-followup-overdue:${task.id}`,
      });
    });
  }

  return { overdueCount };
}

export async function submitLeadFollowUpUpdate(taskId, input, actor) {
  if (!actor?.id) throw fail('An authenticated user is required.', 401);

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.findUnique({ where: { id: taskId } });
    if (!task) throw fail('Follow-up task not found.', 404);
    if (/^recurrence(?:-review|-action)?:/.test(task.id)) {
      throw fail('Update recurring follow-ups through the Recurring Leads workflow.', 409);
    }
    if (task.type === 'Approval' || task.stageGateCheckId) {
      throw fail('Approval tasks are resolved through Coordinator Approvals.', 409);
    }
    if (!['pending', 'overdue'].includes(task.status)) {
      throw fail('This follow-up task has already been completed.', 409);
    }

    const today = getLocalDateString();
    let deal = null;
    let lead = null;

    if (task.linkedType === 'Deal' && task.linkedId) {
      deal = await tx.deal.findUnique({ where: { id: task.linkedId } });
      if (deal?.leadId) {
        lead = await tx.lead.findUnique({ where: { id: deal.leadId } });
      }
    } else if (task.linkedType === 'Lead' && task.linkedId) {
      lead = await tx.lead.findUnique({ where: { id: task.linkedId } });
      if (lead) {
        deal = await tx.deal.findFirst({
          where: { leadId: lead.id, isRebuy: false },
          orderBy: { createdAt: 'asc' },
        }) || await tx.deal.findFirst({
          where: { leadId: lead.id },
          orderBy: { createdAt: 'asc' },
        });
      }
    }

    const targetStageId = optionalValue(input.targetStageId);
    const targetStage = targetStageId
      ? await tx.stage.findUnique({ where: { id: targetStageId } })
      : null;
    if (targetStageId && !targetStage) throw fail('Target stage not found.', 400);

    const targetCode = targetStage ? semanticStageCode(targetStage) : null;
    const isPreConversionStage = Boolean(
      targetStage && (isLostStage(targetStage) || ['NEW_LEAD', 'CONTACTED'].includes(targetCode))
    );
    const movesPastContacted = Boolean(targetStage && !isPreConversionStage);

    // A Lead stays a Lead in New Lead and Contacted; it converts to a Deal only when moving past Contacted.
    if (!deal && lead && movesPastContacted) {
      const stages = await tx.stage.findMany({
        where: { pipelineId: targetStage.pipelineId || 'pipeline-sales' },
        orderBy: { order: 'asc' },
      });
      const sourceStage = stages.find((s) => semanticStageCode(s) === 'CONTACTED') || stages[0];
      if (!sourceStage) throw fail('Initial sales pipeline stage not found.', 409);
      deal = await tx.deal.create({
        data: {
          id: `dl-${randomUUID()}`,
          pipelineId: sourceStage.pipelineId,
          leadId: lead.id,
          title: `${lead.companyName || lead.title} - Opportunity`,
          value: 0,
          currency: 'INR',
          stageId: sourceStage.id,
          stageName: sourceStage.name,
          expectedCloseDate: getLocalDateStringAfterDays(30),
          contactName: lead.contactName || '',
          companyName: lead.companyName || '',
          ownerId: lead.ownerId || actor.id,
          ownerName: lead.ownerName || actor.name,
          isRecurring: false,
          isRebuy: false,
          status: 'Active',
          createdAt: today,
          updatedAt: today,
          lastActivityDate: today,
          daysInStage: 0,
          valueHistory: [{ date: today, value: 0, stage: sourceStage.name, reason: 'Converted when moving past Contacted' }],
          customFields: {},
        },
      });
      await tx.lead.update({
        where: { id: lead.id },
        data: { status: 'Converted', lastActivityDate: today },
      });
    }

    const noteText = optionalValue(input.note) || '';
    const contactDone = Boolean(input.contactDone);
    const resolution = contactDone ? 'Contact Done' : 'Not Contacted';

    const updatedTask = await tx.task.update({
      where: { id: task.id },
      data: {
        status: 'completed',
        resolution,
        note: noteText || task.note,
        submittedBy: actor.id,
        submittedByName: actor.name,
        submittedAt: new Date().toISOString(),
        reviewedByName: actor.name,
      },
    });

    if (lead) {
      const leadUpdates = { lastActivityDate: today };
      if (contactDone) leadUpdates.lastContactedDate = today;
      if (!deal && !movesPastContacted) {
        if (targetStage && isLostStage(targetStage)) {
          leadUpdates.status = 'Unqualified';
        } else if (contactDone || targetCode === 'CONTACTED') {
          if (['New', 'Follow up', 'Working'].includes(lead.status || 'New')) {
            leadUpdates.status = 'Contacted';
          }
        }
      }
      await tx.lead.update({
        where: { id: lead.id },
        data: leadUpdates,
      });
    }

    const shouldMoveStage = Boolean(deal && targetStage && targetStage.id !== deal.stageId);
    let approvalCheck = null;

    if (shouldMoveStage) {
      const answers = input.answers && typeof input.answers === 'object' ? input.answers : {};
      const answerEntries = Object.values(answers);
      const passedSummary = answerEntries.length
        ? ` (${answerEntries.filter(Boolean).length}/${answerEntries.length} checks passed)`
        : '';
      approvalCheck = await createApprovalRequestInTransaction(tx, {
        dealId: deal.id,
        fromStageId: deal.stageId,
        targetStageId: targetStage.id,
        submittedBy: actor.id,
        submittedByName: actor.name,
        outcome: isLostStage(targetStage) ? 'lost' : 'advanced',
        answers,
        lostReason: isLostStage(targetStage) ? (optionalValue(input.lostReason) || noteText || 'Not contacted / lost during follow-up') : undefined,
        note: noteText || (contactDone ? 'Contact done via follow-up update.' : 'Contact not done; stage movement submitted for verification.'),
      });

      await notifyManagement(tx, {
        eventType: 'stage_verification_requested',
        title: 'Stage movement pending verification',
        body: `${actor.name} updated follow-up (${resolution}) for ${lead?.title || deal.title} and requested stage move to ${targetStage.name}${passedSummary}.`,
        href: '/tasks?queue=approvals',
        dedupePrefix: `stage-verify:${approvalCheck.id}`,
      });
    }

    await tx.activity.create({
      data: {
        id: `act-fu-${randomUUID()}`,
        type: contactDone ? (task.type || 'Call') : 'Follow-up Update',
        description: contactDone
          ? `Follow-up updated: Contact done.${targetStage ? ` Requested stage move to "${targetStage.name}" for Admin verification.` : ''}${noteText ? ` Note: ${noteText}` : ''}`
          : `Follow-up updated: Contact NOT done (no movement in activity).${targetStage ? ` Requested stage move to "${targetStage.name}" for Admin verification.` : ''}${noteText ? ` Note: ${noteText}` : ''}`,
        timestamp: new Date().toISOString(),
        linkedType: deal ? 'Deal' : (task.linkedType || 'Lead'),
        linkedId: deal ? deal.id : task.linkedId,
        linkedTitle: deal ? deal.title : task.linkedTitle,
        authorId: actor.id,
        authorName: actor.name,
        performedByName: actor.name,
        createdAt: new Date().toISOString(),
      },
    });

    if (!contactDone || !shouldMoveStage) {
      await notifyManagement(tx, {
        eventType: 'lead_no_activity_movement',
        title: 'No movement in lead activity',
        body: `${actor.name} updated follow-up for ${lead?.title || deal?.title || task.linkedTitle}: ${!contactDone ? 'Contact not done' : 'No stage movement happened'}.${noteText ? ` (${noteText})` : ''}`,
        href: lead ? `/leads/${lead.id}` : '/tasks?queue=followups&scope=all',
        dedupePrefix: `no-movement:${task.id}`,
      });
    }

    return {
      task: updatedTask,
      deal,
      approvalCheck,
      noMovementNotified: !contactDone || !shouldMoveStage,
    };
  }, { isolationLevel: 'Serializable', timeout: 15000 });
}
