import { randomUUID } from 'node:crypto';
import { describe, it, expect, afterAll } from 'vitest';
import { prisma } from '../backend/prisma.js';
import { createContact, updateContact, importContacts } from '../backend/services/contactService.js';

describe('Contact email partial unique index', () => {
  const createdIds = [];
  const tag = randomUUID().slice(0, 8);

  afterAll(async () => {
    if (createdIds.length) {
      await prisma.contact.deleteMany({ where: { id: { in: createdIds } } });
    }
  });

  async function owner() {
    const user = await prisma.user.findFirst({ where: { active: true }, select: { id: true, name: true } });
    expect(user).toBeTruthy();
    return user;
  }

  it('allows multiple contacts with blank or null emails', async () => {
    const u = await owner();
    const c1 = await createContact({ id: `cnt-b1-${tag}`, name: `Blank1 ${tag}`, email: '', ownerId: u.id, ownerName: u.name });
    const c2 = await createContact({ id: `cnt-b2-${tag}`, name: `Blank2 ${tag}`, email: null, ownerId: u.id, ownerName: u.name });
    createdIds.push(c1.id, c2.id);
    expect(c1.email).toBe('');
    expect(c2.email).toBe('');
  });

  it('normalizes case/whitespace and rejects duplicate non-empty emails with 409', async () => {
    const u = await owner();
    const email = `alice-${tag}@nexus-qa.local`;
    const c1 = await createContact({ id: `cnt-e1-${tag}`, name: 'Alice', email, ownerId: u.id, ownerName: u.name });
    createdIds.push(c1.id);
    expect(c1.email).toBe(email);

    await expect(createContact({
      id: `cnt-e2-${tag}`, name: 'Alice Upper', email: email.toUpperCase(), ownerId: u.id, ownerName: u.name,
    })).rejects.toMatchObject({ statusCode: 409 });

    // Updating self with different casing succeeds
    const updatedSelf = await updateContact(c1.id, { email: email.toUpperCase(), jobTitle: 'VP' });
    expect(updatedSelf.email).toBe(email);
    expect(updatedSelf.jobTitle).toBe('VP');

    // Updating another contact to take Alice's email fails with 409
    const other = await createContact({ id: `cnt-e3-${tag}`, name: 'Bob', email: `bob-${tag}@nexus-qa.local`, ownerId: u.id, ownerName: u.name });
    createdIds.push(other.id);
    await expect(updateContact(other.id, { email })).rejects.toMatchObject({ statusCode: 409 });
  });

  it('allows only 1 winner when 20 callers create the same contact email concurrently', async () => {
    const u = await owner();
    const raceEmail = `race-${tag}@nexus-qa.local`;
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) =>
        createContact({
          id: `cnt-race-${tag}-${i}`,
          name: `Race Contact ${i}`,
          email: raceEmail,
          ownerId: u.id,
          ownerName: u.name,
        })
      )
    );
    const ok = results.filter(r => r.status === 'fulfilled');
    const conflicts = results.filter(r => r.status === 'rejected' && r.reason?.statusCode === 409);
    ok.forEach(r => createdIds.push(r.value.id));

    expect(ok).toHaveLength(1);
    expect(conflicts).toHaveLength(19);
    expect(await prisma.contact.count({ where: { email: raceEmail } })).toBe(1);
  });

  it('rejects duplicate emails inside an importContacts batch with 409', async () => {
    const u = await owner();
    const dupEmail = `impdup-${tag}@nexus-qa.local`;
    await expect(importContacts([
      { name: 'Imp 1', email: dupEmail, ownerId: u.id, ownerName: u.name },
      { name: 'Imp 2', email: dupEmail.toUpperCase(), ownerId: u.id, ownerName: u.name },
    ])).rejects.toMatchObject({ statusCode: 409 });
    expect(await prisma.contact.count({ where: { email: dupEmail } })).toBe(0);
  });
});
