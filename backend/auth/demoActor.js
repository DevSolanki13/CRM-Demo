import { prisma } from '../prisma.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { requireSession } from './sessions.js';

export const getWorkspaceIdentity = asyncHandler(async (req, res) => {
  res.json({ user: req.user, authMode: 'session', accounts: [] });
});

export const attachWorkspaceActor = asyncHandler(async (req, res, next) => {
  if (process.env.REQUIRE_ADMIN_AUTH === 'true') {
    const configuredAdmin = await prisma.user.findFirst({
      where: { active: true, role: 'Admin', passwordHash: { not: null } },
      select: { id: true },
    });
    if (!configuredAdmin) {
      return res.status(503).json({ error: 'Administrator sign-in is not configured. Run npm run admin:create on the server.' });
    }
  }
  req.authMode = 'session';
  return requireSession(req, res, next);
});
