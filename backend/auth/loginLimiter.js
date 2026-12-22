import { createHash } from 'node:crypto';
import { prisma } from '../prisma.js';

const WINDOWS = {
  ip: { ms: 15 * 60 * 1000, max: 100 },
  account: { ms: 15 * 60 * 1000, max: 8 },
  dailyAccount: { ms: 24 * 60 * 60 * 1000, max: 50 },
  resetIp: { ms: 15 * 60 * 1000, max: 10 },
  resetEmail: { ms: 60 * 60 * 1000, max: 3 },
};
const keyFor = (kind, value) => createHash('sha256').update(`${kind}:${value}`).digest('hex');

async function recordAttempt(kind, value) {
  const { ms, max } = WINDOWS[kind];
  const keyHash = keyFor(kind, value);
  const windowEndsAt = new Date(Date.now() + ms);
  const [entry] = await prisma.$queryRaw`
    INSERT INTO "LoginAttempt" ("keyHash", "count", "windowEndsAt")
    VALUES (${keyHash}, 1, ${windowEndsAt})
    ON CONFLICT ("keyHash") DO UPDATE SET
      "count" = CASE WHEN "LoginAttempt"."windowEndsAt" <= now()
        THEN 1 ELSE "LoginAttempt"."count" + 1 END,
      "windowEndsAt" = CASE WHEN "LoginAttempt"."windowEndsAt" <= now()
        THEN EXCLUDED."windowEndsAt" ELSE "LoginAttempt"."windowEndsAt" END
    RETURNING "count", "windowEndsAt"`;
  return { blocked: entry.count > max, retryAfter: Math.max(1,
    Math.ceil((entry.windowEndsAt.getTime() - Date.now()) / 1000)) };
}

export async function recordLoginAttempt(ip, email) {
  const [network, account, daily] = await Promise.all([
    recordAttempt('ip', ip),
    recordAttempt('account', `${ip}:${email}`),
    recordAttempt('dailyAccount', email),
  ]);
  return {
    blocked: network.blocked || account.blocked || daily.blocked,
    retryAfter: Math.max(
      network.blocked ? network.retryAfter : 0,
      account.blocked ? account.retryAfter : 0,
      daily.blocked ? daily.retryAfter : 0,
    ),
  };
}

export async function recordResetAttempt(ip, email) {
  const [network, account] = await Promise.all([
    recordAttempt('resetIp', ip),
    recordAttempt('resetEmail', email),
  ]);
  return {
    blocked: network.blocked || account.blocked,
    retryAfter: Math.max(
      network.blocked ? network.retryAfter : 0,
      account.blocked ? account.retryAfter : 0,
    ),
  };
}

export async function clearLoginAttempts(ip, email) {
  await prisma.loginAttempt.deleteMany({ where: { keyHash: { in: [
    keyFor('ip', ip),
    keyFor('account', `${ip}:${email}`),
    keyFor('dailyAccount', email),
  ] } } });
}
