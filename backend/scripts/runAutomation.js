import { prisma } from '../prisma.js';
import { createAutomationWorker } from '../services/automationWorker.js';

const CLEANUP_MODELS = [
  'userNotification',
  'auditLog',
  'activity',
  'note',
  'task',
  // LeadHistory is append-only; skip deleting history rows in --cleanup.
  'recurringLeadFollowUp',
  'leadRecurrenceCycle',
  'deal',
  'automationEvent',
];

async function snapshotIds() {
  const entries = await Promise.all(
    CLEANUP_MODELS.map(async (model) => {
      const rows = await prisma[model].findMany({ select: { id: true } });
      return [model, rows.map((row) => row.id)];
    }),
  );
  return Object.fromEntries(entries);
}

async function deleteCreatedRecords(beforeIds) {
  const deleted = {};
  await prisma.$transaction(async (tx) => {
    for (const model of CLEANUP_MODELS) {
      const existing = beforeIds[model] || [];
      const where = existing.length ? { id: { notIn: existing } } : {};
      const result = await tx[model].deleteMany({ where });
      if (result.count > 0) deleted[model] = result.count;
    }
  });
  return deleted;
}

const worker = createAutomationWorker();
const isOnce = process.argv.includes('--once');
const shouldCleanup = process.argv.includes('--cleanup');

const beforeIds = shouldCleanup ? await snapshotIds() : null;
const success = await worker.runOnce();

if (shouldCleanup) {
  const deleted = await deleteCreatedRecords(beforeIds);
  console.log(JSON.stringify({ status: 'cleanup_completed', deleted }));
}

if (isOnce) {
  await prisma.$disconnect();
  if (!success) process.exitCode = 1;
} else {
  worker.start({ runImmediately: false });
  let stopping = false;
  const shutdown = async () => {
    if (stopping) return;
    stopping = true;
    const deadline = setTimeout(() => process.exit(1), 30_000);
    deadline.unref();
    await worker.stop();
    await prisma.$disconnect();
    clearTimeout(deadline);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
