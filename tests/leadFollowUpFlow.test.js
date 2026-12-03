import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../backend/prisma.js';
import { getLocalDateStringAfterDays } from '../backend/utils/dateUtils.js';
import { authorizeCRM } from '../backend/auth/permissions.js';
import { createLead, updateLead } from '../backend/services/leadService.js';
import { approveStageGateCheck, rejectStageGateCheck } from '../backend/services/stageGateService.js';
import { processOverdueLeadFollowUps, submitLeadFollowUpUpdate } from '../backend/services/leadFollowUpService.js';
import { cleanupTestRecords } from '../e2e/support/cleanupTestRecords.js';

const suffix = randomUUID();
const rep = { id: `fu-rep-${suffix}`, name: 'Follow-up Rep', role: 'Sales Rep' };
const repTwo = { id: `fu-rep2-${suffix}`, name: 'Follow-up Rep Two', role: 'Sales Rep' };
const admin = { id: `fu-admin-${suffix}`, name: 'Follow-up Admin', role: 'Admin' };
const leadIds = [];
const dealIds = [];
const taskIds = [];

beforeAll(async () => {
  for (const user of [rep, repTwo, admin]) {
    await prisma.user.create({
      data: { ...user, email: `${user.id}@example.test`, active: true },
    });
  }
}, 30000);

afterAll(async () => {
  await prisma.userNotification.deleteMany({
    where: {
      OR: [
        { userId: { in: [rep.id, repTwo.id, admin.id] } },
        ...leadIds.map(id => ({ href: { contains: id } })),
        ...taskIds.map(id => ({ dedupeKey: { contains: id } })),
        { body: { contains: suffix } },
      ],
    },
  });
  await prisma.task.deleteMany({ where: { id: { in: taskIds } } });
  await cleanupTestRecords({ leadIds, dealIds });
  await prisma.user.deleteMany({ where: { id: { in: [rep.id, repTwo.id, admin.id] } } });
}, 30000);

describe('Regular lead follow-up lifecycle', () => {
  it('defaults follow-up to +2 days when unassigned date and respects explicit nextFollowUpDate', async () => {
    const leadA = await createLead({
      title: `Default FollowUp ${suffix}`,
      contactName: 'Alice Prospect',
      companyName: 'Alpha Co',
      ownerId: rep.id,
      ownerName: rep.name,
    });
    leadIds.push(leadA.id);

    expect(leadA.nextFollowUpDate).toBe(getLocalDateStringAfterDays(2));
    const taskA = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadA.id, status: 'pending' },
    });
    expect(taskA).toBeTruthy();
    expect(taskA.dueDate).toBe(getLocalDateStringAfterDays(2));
    expect(taskA.ownerId).toBe(rep.id);
    taskIds.push(taskA.id);

    const customDate = getLocalDateStringAfterDays(5);
    const leadB = await createLead({
      title: `Custom FollowUp ${suffix}`,
      contactName: 'Bob Prospect',
      companyName: 'Beta Co',
      ownerId: rep.id,
      ownerName: rep.name,
      nextFollowUpDate: customDate,
    });
    leadIds.push(leadB.id);

    expect(leadB.nextFollowUpDate).toBe(customDate);
    const taskB = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadB.id, status: 'pending' },
    });
    expect(taskB).toBeTruthy();
    expect(taskB.dueDate).toBe(customDate);
    taskIds.push(taskB.id);

    const reassigned = await updateLead(leadB.id, {
      ownerId: repTwo.id,
      ownerName: repTwo.name,
    });
    expect(reassigned.nextFollowUpDate).toBe(getLocalDateStringAfterDays(2));
    const updatedTaskB = await prisma.task.findUnique({ where: { id: taskB.id } });
    expect(updatedTaskB.ownerId).toBe(repTwo.id);
    expect(updatedTaskB.dueDate).toBe(getLocalDateStringAfterDays(2));
  }, 30000);

  it('moves past-due pending follow-ups to overdue and notifies Admin', async () => {
    const pastDate = getLocalDateStringAfterDays(-2);
    const leadC = await createLead({
      title: `Overdue Lead ${suffix}`,
      contactName: 'Cara Prospect',
      companyName: 'Gamma Co',
      ownerId: rep.id,
      ownerName: rep.name,
      nextFollowUpDate: pastDate,
    });
    leadIds.push(leadC.id);

    const taskC = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadC.id },
    });
    expect(taskC).toBeTruthy();
    taskIds.push(taskC.id);

    // Force pending first to verify processOverdueLeadFollowUps transitions it
    await prisma.task.update({ where: { id: taskC.id }, data: { status: 'pending', dueDate: pastDate } });
    await processOverdueLeadFollowUps(new Date());

    const afterTask = await prisma.task.findUnique({ where: { id: taskC.id } });
    expect(afterTask.status).toBe('overdue');

    const adminNotif = await prisma.userNotification.findUnique({
      where: { dedupeKey: `lead-followup-overdue:${taskC.id}:${admin.id}` },
    });
    expect(adminNotif).toBeTruthy();
    expect(adminNotif.eventType).toBe('lead_follow_up_overdue');
  }, 30000);

  it('submits stage move for Admin verification on Update Task and notifies Admin when contact is not done', async () => {
    const leadD = await createLead({
      title: `Update Task Done ${suffix}`,
      contactName: 'Dan Prospect',
      companyName: 'Delta Co',
      ownerId: rep.id,
      ownerName: rep.name,
    });
    leadIds.push(leadD.id);

    const taskD = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadD.id, status: 'pending' },
    });
    taskIds.push(taskD.id);

    const resultDone = await submitLeadFollowUpUpdate(taskD.id, {
      contactDone: true,
      targetStageId: 'stg-2',
      answers: {
        'Reached decision-maker or identified who they are': true,
        'Confirmed genuine need/use-case': true,
        'Rough budget range known': false,
        'Realistic timeline known': false,
      },
      note: 'Spoke with procurement lead.',
    }, rep);

    if (resultDone.deal?.id) dealIds.push(resultDone.deal.id);
    expect(resultDone.task.status).toBe('completed');
    expect(resultDone.task.resolution).toBe('Contact Done');
    expect(resultDone.approvalCheck?.status).toBe('pending_review');
    expect(resultDone.approvalCheck?.targetStageId).toBe('stg-2');

    const approvalTask = await prisma.task.findFirst({
      where: { stageGateCheckId: resultDone.approvalCheck.id, ownerId: admin.id },
    });
    expect(approvalTask).toBeTruthy();
    expect(Object.values(approvalTask.answers || {}).filter(Boolean).length).toBe(2);
    taskIds.push(approvalTask.id);

    const leadE = await createLead({
      title: `Update Task No Move ${suffix}`,
      contactName: 'Eve Prospect',
      companyName: 'Epsilon Co',
      ownerId: rep.id,
      ownerName: rep.name,
    });
    leadIds.push(leadE.id);

    const taskE = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadE.id, status: 'pending' },
    });
    taskIds.push(taskE.id);

    const resultNoContact = await submitLeadFollowUpUpdate(taskE.id, {
      contactDone: false,
      targetStageId: null,
      note: 'No answer on phone.',
    }, rep);

    if (resultNoContact.deal?.id) dealIds.push(resultNoContact.deal.id);
    expect(resultNoContact.task.status).toBe('completed');
    expect(resultNoContact.task.resolution).toBe('Not Contacted');
    expect(resultNoContact.noMovementNotified).toBe(true);

    const noMoveNotif = await prisma.userNotification.findUnique({
      where: { dedupeKey: `no-movement:${taskE.id}:${admin.id}` },
    });
    expect(noMoveNotif).toBeTruthy();
    expect(noMoveNotif.eventType).toBe('lead_no_activity_movement');
  }, 30000);

  it('authorizes URL-encoded task IDs containing colons in authorizeCRM', async () => {
    const encodedLead = await createLead({
      title: `Encoded Task ${suffix}`,
      contactName: 'Fay Prospect',
      companyName: 'Zeta Co',
      ownerId: rep.id,
      ownerName: rep.name,
    });
    leadIds.push(encodedLead.id);

    const task = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: encodedLead.id, status: 'pending' },
    });
    expect(task.id).toContain(':');
    taskIds.push(task.id);

    const nextErr = await new Promise(resolve => authorizeCRM(
      {
        path: `/tasks/${encodeURIComponent(task.id)}/follow-up-update`,
        method: 'POST',
        user: rep,
        body: { contactDone: true, targetStageId: 'stg-2' },
        query: {},
      },
      {},
      resolve,
    ));
    expect(nextErr).toBeUndefined();
  }, 30000);

  it('schedules next follow-up (+2 days default or given date) after approval or rejection', async () => {
    const leadApprove = await createLead({
      title: `Approve FollowUp ${suffix}`,
      contactName: 'Grace Prospect',
      companyName: 'Theta Co',
      ownerId: rep.id,
      ownerName: rep.name,
    });
    leadIds.push(leadApprove.id);

    const taskApprove = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadApprove.id, status: 'pending' },
    });
    taskIds.push(taskApprove.id);

    const submittedApprove = await submitLeadFollowUpUpdate(taskApprove.id, {
      contactDone: true,
      targetStageId: 'stg-2',
      answers: { 'Reached decision-maker or identified who they are': true },
      note: 'Ready for approval.',
    }, rep);
    if (submittedApprove.deal?.id) dealIds.push(submittedApprove.deal.id);

    await approveStageGateCheck(submittedApprove.approvalCheck.id, admin);

    const nextTaskDefault = await prisma.task.findUnique({
      where: { id: `tsk-decision-fu-${submittedApprove.approvalCheck.id}` },
    });
    expect(nextTaskDefault).toBeTruthy();
    expect(nextTaskDefault.dueDate).toBe(getLocalDateStringAfterDays(2));
    taskIds.push(nextTaskDefault.id);

    const updatedLeadApprove = await prisma.lead.findUnique({ where: { id: leadApprove.id } });
    expect(updatedLeadApprove.nextFollowUpDate).toBe(getLocalDateStringAfterDays(2));

    const leadReject = await createLead({
      title: `Reject FollowUp ${suffix}`,
      contactName: 'Hank Prospect',
      companyName: 'Iota Co',
      ownerId: rep.id,
      ownerName: rep.name,
    });
    leadIds.push(leadReject.id);

    const taskReject = await prisma.task.findFirst({
      where: { linkedType: 'Lead', linkedId: leadReject.id, status: 'pending' },
    });
    taskIds.push(taskReject.id);

    const submittedReject = await submitLeadFollowUpUpdate(taskReject.id, {
      contactDone: true,
      targetStageId: 'stg-2',
      answers: { 'Reached decision-maker or identified who they are': false },
      note: 'Needs more info.',
    }, rep);
    if (submittedReject.deal?.id) dealIds.push(submittedReject.deal.id);

    const customAdminDate = getLocalDateStringAfterDays(4);
    await rejectStageGateCheck(submittedReject.approvalCheck.id, admin, 'Need budget confirmation', customAdminDate);

    const nextTaskCustom = await prisma.task.findUnique({
      where: { id: `tsk-decision-fu-${submittedReject.approvalCheck.id}` },
    });
    expect(nextTaskCustom).toBeTruthy();
    expect(nextTaskCustom.dueDate).toBe(customAdminDate);
    taskIds.push(nextTaskCustom.id);

    const updatedLeadReject = await prisma.lead.findUnique({ where: { id: leadReject.id } });
    expect(updatedLeadReject.nextFollowUpDate).toBe(customAdminDate);
  }, 30000);

  it('enforces Sales Rep ownership on regular lead assignment when active Sales Reps exist', async () => {
    const adminOwnerErr = await new Promise(resolve => authorizeCRM(
      {
        path: '/leads',
        method: 'POST',
        user: admin,
        body: { title: `Admin Rejected Owner ${suffix}`, contactName: 'Test', ownerId: admin.id },
        query: {},
      },
      {},
      resolve,
    ));
    expect(adminOwnerErr?.statusCode).toBe(400);

    const autoBody = { title: `Auto Sales Rep Owner ${suffix}`, contactName: 'Test' };
    const autoErr = await new Promise(resolve => authorizeCRM(
      { path: '/leads', method: 'POST', user: admin, body: autoBody, query: {} },
      {},
      resolve,
    ));
    expect(autoErr).toBeUndefined();
    const assignedUser = await prisma.user.findUnique({ where: { id: autoBody.ownerId } });
    expect(assignedUser?.role).toBe('Sales Rep');
  }, 30000);
});
