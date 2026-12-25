import { randomUUID } from 'node:crypto';
import { describe, it, expect, afterAll, vi } from 'vitest';
import { prisma } from '../backend/prisma.js';
import { actorContext } from '../backend/auth/identity.js';
import { createLead } from '../backend/services/leadService.js';

describe('non-recurring createLead atomicity', () => {
  const createdLeadIds = [];

  afterAll(async () => {
    if (createdLeadIds.length) {
      await prisma.task.deleteMany({ where: { linkedId: { in: createdLeadIds } } });
      await prisma.auditLog.deleteMany({ where: { entityId: { in: createdLeadIds } } });
      await prisma.lead.deleteMany({ where: { id: { in: createdLeadIds } } });
    }
  });

  it('commits lead, follow-up task, and audit log together with actor attribution', async () => {
    const owner = await prisma.user.findFirst({
      where: { active: true, role: 'Sales Rep' },
      select: { id: true, name: true },
    });
    expect(owner).toBeTruthy();

    const id = `ld-atom-${randomUUID()}`;
    createdLeadIds.push(id);
    const saved = await actorContext.run(
      { id: owner.id, name: owner.name, role: 'Sales Rep' },
      () => createLead({
        id,
        title: `Atomicity Lead ${id.slice(-6)}`,
        contactName: 'Atomic Tester',
        source: 'Website',
        ownerId: owner.id,
        ownerName: owner.name,
      })
    );

    expect(saved.id).toBe(id);
    expect(await prisma.lead.count({ where: { id } })).toBe(1);
    expect(await prisma.task.count({ where: { linkedType: 'Lead', linkedId: id } })).toBe(1);
    const audit = await prisma.auditLog.findFirst({ where: { entityId: id, action: 'LEAD_CREATED' } });
    expect(audit).toBeTruthy();
    expect(audit.actorId).toBe(owner.id);
    expect(audit.id).toMatch(/^aud-[0-9a-f-]{36}$/);
  });

  it('rolls back lead and follow-up task if audit log creation fails', async () => {
    const owner = await prisma.user.findFirst({
      where: { active: true, role: 'Sales Rep' },
      select: { id: true, name: true },
    });
    const id = `ld-atom-fail-${randomUUID()}`;
    createdLeadIds.push(id);

    const originalTx = prisma.$transaction.bind(prisma);
    const spy = vi.spyOn(prisma, '$transaction').mockImplementationOnce(async (fn, options) => {
      return originalTx(async tx => {
        const proxy = new Proxy(tx, {
          get(target, prop) {
            if (prop === 'auditLog') {
              return {
                create: async () => {
                  throw new Error('Simulated audit failure');
                },
              };
            }
            return target[prop];
          },
        });
        return fn(proxy);
      }, options);
    });

    try {
      await expect(createLead({
        id,
        title: `Rollback Lead ${id.slice(-6)}`,
        contactName: 'Rollback Tester',
        source: 'Website',
        ownerId: owner.id,
        ownerName: owner.name,
      })).rejects.toThrow('Simulated audit failure');
    } finally {
      spy.mockRestore();
    }

    expect(await prisma.lead.count({ where: { id } })).toBe(0);
    expect(await prisma.task.count({ where: { linkedType: 'Lead', linkedId: id } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { entityId: id } })).toBe(0);
  });

  it('rejects duplicate explicit lead ID instead of overwriting existing lead', async () => {
    const existingId = createdLeadIds[0];
    const owner = await prisma.user.findFirst({
      where: { active: true, role: 'Sales Rep' },
      select: { id: true, name: true },
    });
    await expect(createLead({
      id: existingId,
      title: 'Overwrite Attempt',
      contactName: 'Should Fail',
      ownerId: owner.id,
      ownerName: owner.name,
    })).rejects.toMatchObject({ code: 'P2002' });

    const stillOriginal = await prisma.lead.findUnique({ where: { id: existingId } });
    expect(stillOriginal.title).toContain('Atomicity Lead');
  });
});
