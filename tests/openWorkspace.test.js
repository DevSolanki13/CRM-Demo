import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../backend/app.js';
import { hashPassword } from '../backend/auth/passwords.js';
import { prisma } from '../backend/prisma.js';

let server;
let baseUrl;
const suffix = randomUUID();
const password = 'StrongTestPassword123!';
const testUsers = [
  { id: `auth-adm-${suffix}`, name: 'Auth Admin', email: `auth-adm-${suffix}@example.test`, role: 'Admin' },
  { id: `auth-mgr-${suffix}`, name: 'Auth Manager', email: `auth-mgr-${suffix}@example.test`, role: 'Manager' },
  { id: `auth-rep-${suffix}`, name: 'Auth Rep', email: `auth-rep-${suffix}@example.test`, role: 'Sales Rep' },
];

async function loginCookie(email) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(response.status).toBe(200);
  const raw = response.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

beforeAll(async () => {
  const passwordHash = await hashPassword(password);
  for (const user of testUsers) {
    await prisma.user.create({ data: { ...user, active: true, passwordHash } });
  }
  server = await new Promise(resolve => {
    const running = createApp().listen(0, '127.0.0.1', () => resolve(running));
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}, 30000);

afterAll(async () => {
  if (server) await new Promise(resolve => server.close(resolve));
  await prisma.session.deleteMany({ where: { userId: { in: testUsers.map(u => u.id) } } });
  await prisma.user.deleteMany({ where: { id: { in: testUsers.map(u => u.id) } } });
}, 30000);

describe('authenticated CRM workspace', () => {
  it('requires a session cookie without exposing accounts, even with an account selection header', async () => {
    const res = await fetch(`${baseUrl}/api/me`, { headers: { 'X-CRM-Workspace-User': testUsers[0].id } });
    expect(res.status).toBe(401);
  });

  it('logs in via email/password, returns session authMode with no switchable accounts, and enforces role permissions', async () => {
    const adminCookie = await loginCookie(testUsers[0].email);
    const adminMe = await (await fetch(`${baseUrl}/api/me`, { headers: { Cookie: adminCookie } })).json();
    expect(adminMe.authMode).toBe('session');
    expect(adminMe.accounts).toEqual([]);
    expect(adminMe.user).toMatchObject({ id: testUsers[0].id, role: 'Admin' });
    expect(adminMe.user).not.toHaveProperty('passwordHash');

    for (const roleUser of [testUsers[1], testUsers[2]]) {
      const cookie = await loginCookie(roleUser.email);
      const headers = { Cookie: cookie };
      const identity = await (await fetch(`${baseUrl}/api/me`, { headers })).json();
      expect(identity.user).toMatchObject({ id: roleUser.id, role: roleUser.role });
      expect(identity.accounts).toEqual([]);

      const dealsRes = await fetch(`${baseUrl}/api/pages/deals?limit=100`, { headers });
      expect(dealsRes.status).toBe(200);
      const dealsPage = await dealsRes.json();
      if (roleUser.role === 'Sales Rep') {
        expect(dealsPage.items.every(deal => deal.ownerId === roleUser.id)).toBe(true);
      }

      const forbidden = await fetch(`${baseUrl}/api/branding`, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: '{}',
      });
      expect(forbidden.status).toBe(403);
    }
  });

  it('scopes collections, summary, reports and admin routes to a signed-in sales rep', async () => {
    const rep = testUsers[2];
    const admin = testUsers[0];
    const repCookie = await loginCookie(rep.email);
    const headers = { Cookie: repCookie };
    const read = async path => {
      const response = await fetch(`${baseUrl}${path}`, { headers });
      expect(response.status, path).toBe(200);
      return response.json();
    };
    const state = await read('/api/state');
    expect(state.users.map(account => account.id)).toEqual([rep.id]);
    for (const resource of ['leads', 'deals', 'contacts', 'tasks']) {
      expect(state[resource].every(record => record.ownerId === rep.id)).toBe(true);
    }
    const summary = await read('/api/workspace-summary');
    expect(summary.ownerStats.map(owner => owner.id)).toEqual([rep.id]);
    const month = new Date().toISOString().slice(0, 7);
    const ownReport = await read(`/api/reports/summary?month=${month}&rep=All`);
    expect(await read(`/api/reports/summary?month=${month}&rep=${admin.id}`)).toEqual(ownReport);
    for (const [method, path] of [['POST', '/users'], ['POST', '/stages'], ['POST', '/pipelines'], ['PUT', '/settings/automation-rules'], ['POST', '/stage-gate-checks/missing/approve']]) {
      const response = await fetch(`${baseUrl}/api${path}`, {
        method, headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
      });
      expect(response.status, path).toBe(403);
    }
  });

  it('mounts the login endpoint and validates credentials', async () => {
    const response = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    expect(response.status).toBe(400);
  });

  it('rejects invalid account setup links', async () => {
    const response = await fetch(`${baseUrl}/api/auth/accept-invitation`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'invalid', password: 'strong-password-123' }),
    });
    expect(response.status).toBe(400);
  });

  it('authorizes task writes with point lookups and rejects an invisible link', async () => {
    const adminCookie = await loginCookie(testUsers[0].email);
    const title = `Authorization check ${randomUUID()}`;
    let id;
    const write = (path, method, body) => fetch(`${baseUrl}${path}`, {
      method, headers: { Cookie: adminCookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    try {
      const created = await write('/api/tasks', 'POST', { title, type: 'Call' });
      expect(created.status).toBe(201);
      id = (await created.json()).id;

      const rejected = await write(`/api/tasks/${id}`, 'PUT', {
        linkedType: 'Deal', linkedId: `missing-${randomUUID()}`,
      });
      expect(rejected.status).toBe(404);

      const updated = await write(`/api/tasks/${id}`, 'PUT', { status: 'completed' });
      expect(updated.status).toBe(200);
      expect((await updated.json()).status).toBe('completed');

      const deleted = await write(`/api/tasks/${id}`, 'DELETE', {});
      expect(deleted.status).toBe(200);
      expect((await deleted.json()).success).toBe(true);
      id = null;
    } finally {
      if (id) await prisma.task.deleteMany({ where: { id } });
    }
  });
});
