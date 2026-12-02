import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: connectionString || '', max: 1 }),
});

const WIPE_MODELS = [
  'userNotification',
  'auditLog',
  'recurringLeadFollowUp',
  'leadRecurrenceCycle',
  'attachment',
  'activity',
  'note',
  'task',
  'stageGateCheck',
  'deal',
  'lead',
  'contact',
  'company',
  'automationEvent',
  'automationRun',
  'orphanReference',
  'integrationOAuthState',
  'integrationConnection',
];

if (!process.argv.includes('--confirm')) {
  console.error('Refusing to wipe CRM data without --confirm.');
  console.error('Run: npm run db:blank -- --confirm');
  await prisma.$disconnect();
  process.exit(1);
}

try {
  const deleted = {};
  await prisma.$transaction(async (tx) => {
    // Archive leads first so the append-only LeadHistory trigger allows admin cleanup.
    await tx.lead.updateMany({ where: { archivedAt: null }, data: { archivedAt: new Date() } });
    const historyLeads = await tx.leadHistory.findMany({ distinct: ['leadId'], select: { leadId: true } });
    let deletedHistory = 0;
    for (const { leadId } of historyLeads) {
      await tx.$queryRaw`SELECT set_config('crm.admin_delete_archived_lead_id', ${leadId}, true)`;
      deletedHistory += (await tx.leadHistory.deleteMany({ where: { leadId } })).count;
    }
    if (deletedHistory > 0) deleted.leadHistory = deletedHistory;
    for (const model of WIPE_MODELS) {
      const result = await tx[model].deleteMany({});
      if (result.count > 0) deleted[model] = result.count;
    }
    await tx.branding.updateMany({
      where: { id: 'default', appName: 'Sales CRM' },
      data: { appName: 'ClientDesk', logoIcon: 'ClientDesk', primaryColor: '#111111' },
    });
  }, { timeout: 60000 });
  console.log(JSON.stringify({ status: 'completed', preserved: ['branding', 'pipelines', 'stages', 'users'], deleted }));
} finally {
  await prisma.$disconnect();
}
