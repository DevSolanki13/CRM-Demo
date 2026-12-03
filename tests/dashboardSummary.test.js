import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../backend/prisma.js';
import { getLocalDateString, getLocalDateStringAfterDays } from '../backend/utils/dateUtils.js';
import { getWorkspaceSummary } from '../backend/services/dashboardService.js';
import { submitLeadFollowUpUpdate } from '../backend/services/leadFollowUpService.js';
import { cleanupTestRecords } from '../e2e/support/cleanupTestRecords.js';

const suffix = randomUUID();
const rep = { id: `dash-rep-${suffix}`, name: 'Dash Rep', role: 'Sales Rep', monthlyTarget: 500000 };
const manager = { id: `dash-mgr-${suffix}`, name: 'Dash Manager', role: 'Manager' };
const admin = { id: `dash-adm-${suffix}`, name: 'Dash Admin', role: 'Admin' };
const leadIds = [];
const dealIds = [];
const taskIds = [];

beforeAll(async () => {
  for (const user of [rep, manager, admin]) {
    await prisma.user.create({
      data: { ...user, email: `${user.id}@example.test`, active: true },
    });
  }

  const today = getLocalDateString();
  const yesterday = getLocalDateStringAfterDays(-1);
  const d = new Date();
  d.setMonth(d.getMonth() - 2);
  const twoMonthsAgo = getLocalDateString(d);

  const inboundLead = await prisma.lead.create({
    data: {
      id: `ld-in-${suffix}`,
      title: `Inbound Lead ${suffix}`,
      isOutbound: false,
      ownerId: rep.id,
      ownerName: rep.name,
      nextFollowUpDate: getLocalDateStringAfterDays(1),
    },
  });
  const outboundLead = await prisma.lead.create({
    data: {
      id: `ld-out-${suffix}`,
      title: `Outbound Lead ${suffix}`,
      isOutbound: true,
      ownerId: rep.id,
      ownerName: rep.name,
    },
  });
  leadIds.push(inboundLead.id, outboundLead.id);

  await prisma.deal.createMany({
    data: [
      {
        id: `dl-in-${suffix}`,
        title: `Inbound Active ${suffix}`,
        value: 120000,
        stageId: 'stg-2',
        stageName: 'Contacted',
        status: 'Active',
        leadId: inboundLead.id,
        ownerId: rep.id,
        ownerName: rep.name,
        lastActivityDate: today,
      },
      {
        id: `dl-direct-${suffix}`,
        title: `Direct Active ${suffix}`,
        value: 80000,
        stageId: 'stg-2',
        stageName: 'Contacted',
        status: 'Active',
        leadId: null,
        ownerId: rep.id,
        ownerName: rep.name,
        lastActivityDate: today,
      },
      {
        id: `dl-out-${suffix}`,
        title: `Outbound Won This Month ${suffix}`,
        value: 250000,
        stageId: 'stg-6',
        stageName: 'Closed Won',
        status: 'Won',
        leadId: outboundLead.id,
        ownerId: rep.id,
        ownerName: rep.name,
        actualCloseDate: today,
      },
      {
        id: `dl-old-${suffix}`,
        title: `Old Won Deal ${suffix}`,
        value: 900000,
        stageId: 'stg-6',
        stageName: 'Closed Won',
        status: 'Won',
        leadId: inboundLead.id,
        ownerId: rep.id,
        ownerName: rep.name,
        actualCloseDate: twoMonthsAgo,
      },
    ],
  });
  dealIds.push(`dl-in-${suffix}`, `dl-direct-${suffix}`, `dl-out-${suffix}`, `dl-old-${suffix}`);

  await prisma.task.createMany({
    data: [
      {
        id: `tsk-over-${suffix}`,
        title: 'Overdue Rep Follow-up',
        dueDate: yesterday,
        status: 'overdue',
        type: 'Call',
        ownerId: rep.id,
        ownerName: rep.name,
      },
      {
        id: `tsk-soon-${suffix}`,
        title: 'Due Soon Follow-up',
        dueDate: getLocalDateStringAfterDays(1),
        status: 'pending',
        type: 'Call',
        linkedType: 'Lead',
        linkedId: inboundLead.id,
        ownerId: rep.id,
        ownerName: rep.name,
      },
    ],
  });
  taskIds.push(`tsk-over-${suffix}`, `tsk-soon-${suffix}`);
}, 30000);

afterAll(async () => {
  await prisma.userNotification.deleteMany({
    where: {
      OR: [
        { userId: { in: [rep.id, manager.id, admin.id] } },
        { dedupeKey: { contains: suffix } },
      ],
    },
  });
  await prisma.task.deleteMany({ where: { id: { in: taskIds } } });
  await cleanupTestRecords({ leadIds, dealIds });
  await prisma.user.deleteMany({ where: { id: { in: [rep.id, manager.id, admin.id] } } });
}, 30000);

describe('Dashboard My Desk & Team Pulse summary', () => {
  it('computes monthly won revenue separately from prior months and returns rep target stats', async () => {
    const summary = await getWorkspaceSummary(rep);
    expect(summary.totalPipelineValue).toBe(200000);
    expect(summary.monthlyWonCount).toBe(1);
    expect(summary.monthlyWonRevenue).toBe(250000);
    expect(summary.wonRevenue).toBe(1150000);
    expect(summary.dueSoonCount).toBeGreaterThanOrEqual(1);
    expect(summary.myOverdueCount).toBeGreaterThanOrEqual(1);

    const repStat = summary.ownerStats.find(row => row.id === rep.id);
    expect(repStat.monthlyTarget).toBe(500000);
    expect(repStat.monthlyWonRevenue).toBe(250000);
    expect(repStat.overdueCount).toBeGreaterThanOrEqual(1);
  }, 30000);

  it('filters Team Pulse metrics by inbound and outbound lead source and rejects invalid sources', async () => {
    const outbound = await getWorkspaceSummary(manager, { source: 'outbound' });
    const inbound = await getWorkspaceSummary(manager, { source: 'inbound' });
    const all = await getWorkspaceSummary(manager, { source: 'all' });

    const outRep = outbound.ownerStats.find(row => row.id === rep.id);
    const inRep = inbound.ownerStats.find(row => row.id === rep.id);
    const allRep = all.ownerStats.find(row => row.id === rep.id);

    expect(outRep.deals).toBe(0);
    expect(outRep.monthlyWonRevenue).toBe(250000);
    expect(inRep.deals).toBe(2);
    expect(inRep.value).toBe(200000);
    expect(inRep.monthlyWonRevenue).toBe(0);
    expect(allRep.monthlyWonRevenue).toBe(250000);

    await expect(getWorkspaceSummary(manager, { source: 'referral' })).rejects.toMatchObject({ statusCode: 400 });
  }, 30000);

  it('alerts active Manager as well as Admin on no-movement follow-up updates', async () => {
    const result = await submitLeadFollowUpUpdate(`tsk-soon-${suffix}`, {
      contactDone: false,
      note: 'Prospect unavailable',
    }, rep);
    expect(result.noMovementNotified).toBe(true);

    const [admNote, mgrNote] = await Promise.all([
      prisma.userNotification.findUnique({ where: { dedupeKey: `no-movement:tsk-soon-${suffix}:${admin.id}` } }),
      prisma.userNotification.findUnique({ where: { dedupeKey: `no-movement:tsk-soon-${suffix}:${manager.id}` } }),
    ]);
    expect(admNote?.eventType).toBe('lead_no_activity_movement');
    expect(mgrNote?.eventType).toBe('lead_no_activity_movement');
  }, 30000);
});
