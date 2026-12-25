import { createHash, randomBytes, randomUUID } from 'node:crypto';
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createApp } from '../backend/app.js';
import { prisma } from '../backend/prisma.js';
import { invalidateReferenceCache } from '../backend/utils/referenceCache.js';
import { getMessagingSettings, updateBranding } from '../backend/services/systemService.js';
import {
  formatWhatsAppPhone,
  buildWhatsAppDraft,
  buildEmailDraft,
  formatSourceLabel,
  getOwnerInitials,
  getOwnerAvatarTone,
} from '../frontend/utils/crmHelpers.js';

function startServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

describe('Admin WhatsApp & Email toggles, RBAC, spam guard & helpers', () => {
  const tag = randomUUID().slice(0, 8);
  let server;
  let baseUrl;
  let adminUser;
  let repUser;
  let coordUser;
  let testLeadId;
  let originalBranding;
  const createdUserIds = [];
  const createdActivityIds = [];
  const createdAuditIds = [];
  const createdSessionHashes = [];

  async function issueCookie(user) {
    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    await prisma.session.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    createdSessionHashes.push(tokenHash);
    return `crm_session=${token}`;
  }

  async function api(path, { method = 'GET', cookie = '', body } = {}) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = null; }
    return { status: res.status, json, headers: res.headers, text };
  }

  beforeAll(async () => {
    originalBranding = await prisma.branding.findUnique({ where: { id: 'default' } });
    const app = createApp();
    const started = await startServer(app);
    server = started.server;
    baseUrl = started.baseUrl;

    adminUser = await prisma.user.create({
      data: {
        id: `usr-adm-${tag}`,
        name: `QA Admin ${tag}`,
        email: `qa-adm-${tag}@nexus-qa.local`,
        role: 'Admin',
        active: true,
        passwordHash: 'unused-in-session-test',
      },
    });
    repUser = await prisma.user.create({
      data: {
        id: `usr-rep-${tag}`,
        name: `QA Rep ${tag}`,
        email: `qa-rep-${tag}@nexus-qa.local`,
        role: 'Sales Rep',
        active: true,
        passwordHash: 'unused-in-session-test',
      },
    });
    coordUser = await prisma.user.create({
      data: {
        id: `usr-crd-${tag}`,
        name: `QA Coord ${tag}`,
        email: `qa-crd-${tag}@nexus-qa.local`,
        role: 'Coordinator',
        active: true,
        passwordHash: 'unused-in-session-test',
      },
    });
    createdUserIds.push(adminUser.id, repUser.id, coordUser.id);

    const lead = await prisma.lead.create({
      data: {
        id: `ld-msg-${tag}`,
        title: `QA Messaging Lead ${tag}`,
        contactName: 'Ravi Sharma',
        contactEmail: `ravi-${tag}@example.com`,
        contactPhone: '9876543210',
        companyName: `Acme Rubber ${tag}`,
        source: 'Customer workbook import',
        status: 'New',
        ownerId: repUser.id,
        ownerName: repUser.name,
        createdAt: '2026-12-26',
        lastActivityDate: '2026-12-20',
      },
    });
    testLeadId = lead.id;
  });

  afterAll(async () => {
    if (createdActivityIds.length) {
      await prisma.activity.deleteMany({ where: { id: { in: createdActivityIds } } });
    }
    if (testLeadId) {
      await prisma.activity.deleteMany({ where: { linkedId: testLeadId } });
      await prisma.lead.deleteMany({ where: { id: testLeadId } });
    }
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: createdUserIds } },
          ...(createdAuditIds.length ? [{ id: { in: createdAuditIds } }] : []),
        ],
      },
    });
    if (createdSessionHashes.length) {
      await prisma.session.deleteMany({ where: { tokenHash: { in: createdSessionHashes } } });
    } else if (createdUserIds.length) {
      await prisma.session.deleteMany({ where: { userId: { in: createdUserIds } } });
    }
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (originalBranding) {
      await prisma.branding.update({
        where: { id: 'default' },
        data: { customFields: originalBranding.customFields },
      });
    }
    invalidateReferenceCache('branding');
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthenticated and non-admin requests to /api/settings/messaging', async () => {
    const unauthGet = await api('/api/settings/messaging');
    expect(unauthGet.status).toBe(401);

    const unauthPut = await api('/api/settings/messaging', {
      method: 'PUT',
      body: { whatsappEnabled: false, emailEnabled: false },
    });
    expect(unauthPut.status).toBe(401);

    const repCookie = await issueCookie(repUser);
    const repGet = await api('/api/settings/messaging', { cookie: repCookie });
    expect(repGet.status).toBe(403);
    const repPut = await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: repCookie,
      body: { whatsappEnabled: false, emailEnabled: true },
    });
    expect(repPut.status).toBe(403);

    const coordCookie = await issueCookie(coordUser);
    const coordGet = await api('/api/settings/messaging', { cookie: coordCookie });
    expect(coordGet.status).toBe(403);
    const coordPut = await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: coordCookie,
      body: { whatsappEnabled: false, emailEnabled: true },
    });
    expect(coordPut.status).toBe(403);
  });

  it('validates toggle payload and persists admin updates across cache clear without losing other customFields', async () => {
    const adminCookie = await issueCookie(adminUser);

    const badType = await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: adminCookie,
      body: { whatsappEnabled: 'no', emailEnabled: true },
    });
    expect(badType.status).toBe(400);

    const extraField = await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: adminCookie,
      body: { whatsappEnabled: false, emailEnabled: true, sneaky: 1 },
    });
    expect(extraField.status).toBe(400);

    const setRes = await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: adminCookie,
      body: { whatsappEnabled: false, emailEnabled: false },
    });
    expect(setRes.status).toBe(200);
    expect(setRes.json).toEqual({ whatsappEnabled: false, emailEnabled: false });

    // Simulate server restart by clearing in-memory reference cache
    invalidateReferenceCache('branding');
    const persisted = await getMessagingSettings();
    expect(persisted).toEqual({ whatsappEnabled: false, emailEnabled: false });

    // Partial updateBranding must preserve messaging toggles
    await updateBranding({ customFields: { testKey: `keep-${tag}` } });
    invalidateReferenceCache('branding');
    const afterBrandingUpdate = await getMessagingSettings();
    expect(afterBrandingUpdate).toEqual({ whatsappEnabled: false, emailEnabled: false });

    // Verify audit log written
    const audit = await prisma.auditLog.findFirst({
      where: { actorId: adminUser.id, action: 'MESSAGING_SETTINGS_UPDATED' },
      orderBy: { timestamp: 'desc' },
    });
    expect(audit).toBeTruthy();
    if (audit) createdAuditIds.push(audit.id);
  });

  it('enforces toggles on POST /api/activities without breaking unrelated workflows', async () => {
    const adminCookie = await issueCookie(adminUser);
    const repCookie = await issueCookie(repUser);

    // Ensure both OFF
    await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: adminCookie,
      body: { whatsappEnabled: false, emailEnabled: false },
    });

    // Blocked by type
    const waBlocked = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'WhatsApp Message',
        description: `Hello WA ${tag}`,
        linkedType: 'Lead',
        linkedId: testLeadId,
      },
    });
    expect(waBlocked.status).toBe(403);

    // Blocked by metadata.channel spoof attempt
    const waSpoofBlocked = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'Custom Outreach',
        description: `Sneaky WA ${tag}`,
        linkedType: 'Lead',
        linkedId: testLeadId,
        metadata: { channel: 'whatsapp' },
      },
    });
    expect(waSpoofBlocked.status).toBe(403);

    const emailBlocked = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'Outbound Email',
        description: `Hello email ${tag}`,
        linkedType: 'Lead',
        linkedId: testLeadId,
      },
    });
    expect(emailBlocked.status).toBe(403);

    // Unrelated note mentioning "whatsapp" and "email" in text MUST still succeed
    const noteOk = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'Internal Note',
        description: `Client asked us to send whatsapp and email next week (${tag})`,
        linkedType: 'Lead',
        linkedId: testLeadId,
      },
    });
    expect(noteOk.status).toBe(201);
    if (noteOk.json?.id) createdActivityIds.push(noteOk.json.id);

    // Re-enable both
    const reenable = await api('/api/settings/messaging', {
      method: 'PUT',
      cookie: adminCookie,
      body: { whatsappEnabled: true, emailEnabled: true },
    });
    expect(reenable.status).toBe(200);

    // Now WhatsApp succeeds and updates lastContactedDate
    const waOk = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'WhatsApp Message',
        description: `Intro WA ${tag}`,
        linkedType: 'Lead',
        linkedId: testLeadId,
        timestamp: '2020-01-01T00:00:00.000Z', // attempt to spoof timestamp to dodge dup guard
        metadata: { channel: 'whatsapp' },
      },
    });
    expect(waOk.status).toBe(201);
    if (waOk.json?.id) createdActivityIds.push(waOk.json.id);

    // Rapid duplicate within 3s blocked with 429 even with backdated timestamp
    const waDup = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'WhatsApp Message',
        description: `Intro WA ${tag}`,
        linkedType: 'Lead',
        linkedId: testLeadId,
        timestamp: '2020-01-01T00:00:00.000Z',
        metadata: { channel: 'whatsapp' },
      },
    });
    expect(waDup.status).toBe(429);

    // Verify lastContactedDate updated
    const refreshedLead = await prisma.lead.findUnique({ where: { id: testLeadId } });
    expect(refreshedLead.lastContactedDate).toBeTruthy();

    // Verify Email succeeds
    const emailOk = await api('/api/activities', {
      method: 'POST',
      cookie: repCookie,
      body: {
        type: 'Outbound Email',
        description: `Intro Email ${tag}`,
        linkedType: 'Lead',
        linkedId: testLeadId,
        metadata: { channel: 'email' },
      },
    });
    expect(emailOk.status).toBe(201);
    if (emailOk.json?.id) createdActivityIds.push(emailOk.json.id);
  });

  it('formats WhatsApp phones, stage-aware drafts, source labels, and avatars safely', () => {
    expect(formatWhatsAppPhone('9876543210')).toBe('919876543210');
    expect(formatWhatsAppPhone('09876543210')).toBe('919876543210');
    expect(formatWhatsAppPhone('+1 (555) 123-4567')).toBe('15551234567');
    expect(formatWhatsAppPhone('123')).toBe('');
    expect(formatWhatsAppPhone('')).toBe('');

    const missingContact = buildWhatsAppDraft({
      lead: { title: 'Chitra Rubber', companyName: 'Chitra Rubber', contactName: 'Unassigned' },
      stageCode: 'NEW_LEAD',
      currentUser: { name: 'Vishal Singh' },
    });
    expect(missingContact).toContain('Hi team');
    expect(missingContact).not.toContain('Unassigned');
    expect(missingContact).toContain('Chitra Rubber');

    const renewalEmail = buildEmailDraft({
      lead: { title: 'Ravi Sharma', companyName: 'Acme Pvt Ltd', contactName: 'Ravi Sharma' },
      stageCode: 'RENEWAL',
      currentUser: { name: 'Dev Solanki' },
    });
    expect(renewalEmail.subject).toContain('Acme Pvt Ltd');
    expect(renewalEmail.body).toContain('Hi Ravi');
    expect(renewalEmail.body).toContain('Dev Solanki');

    expect(formatSourceLabel('Customer workbook import')).toBe('Import');
    expect(formatSourceLabel('Website')).toBe('Website');
    expect(getOwnerInitials('Ashutosh Kumar')).toBe('AK');
    expect(getOwnerInitials('Vishal')).toBe('VI');
    expect(getOwnerAvatarTone('Vishal')).toMatch(/^crm-avatar-tone-[0-5]$/);
  });
});
