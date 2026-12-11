import express from 'express';
import { crmRouter } from './routes/crmRoutes.js';
import { authRouter } from './auth/sessions.js';
import { automationCronRouter } from './routes/automationCronRoutes.js';
import { integrationRouter } from './routes/integrationRoutes.js';
import { isTransactionConflict } from './services/transactionRetry.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:");
    }
    next();
  });
  if (process.env.TRUST_PROXY) {
    app.set('trust proxy', process.env.TRUST_PROXY);
  } else if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }
  app.get('/favicon.ico', (_req, res) => res.status(204).end());
  app.use(express.json({ limit: '10mb' }));
  app.use('/api', (req, res, next) => {
    const isSafeRead = (req.method === 'GET' || req.method === 'HEAD')
      && !req.path.startsWith('/auth')
      && !req.path.startsWith('/integrations')
      && !req.path.startsWith('/internal');
    res.set('Cache-Control', isSafeRead ? 'private, no-cache' : 'no-store');
    next();
  });
  app.use('/api/auth', authRouter);
  app.use('/api/internal/automation', automationCronRouter);
  app.use('/api/integrations', integrationRouter);
  app.use('/api', crmRouter);
  app.all('/api/*', (_req, res) => res.status(404).json({ error: 'API endpoint not found' }));
  app.use((err, _req, res, _next) => {
    const prismaErrors = {
      P2002: [409, 'A record with these unique details already exists.'],
      P2003: [400, 'A linked record no longer exists. Refresh and choose a valid record.'],
      P2025: [404, 'The requested record no longer exists.'],
      P2000: [400, 'A field exceeds its allowed length.'],
      P2006: [400, 'A field contains an invalid value.'],
      P2011: [400, 'A required field is missing.'],
      P2034: [409, 'A competing update changed this record. Refresh and try again.'],
    };
    const mapped = isTransactionConflict(err) ? prismaErrors.P2034 : prismaErrors[err.code];
    const status = err.statusCode || err.status || mapped?.[0] || 500;
    if (status >= 500) console.error('[API Error]', err.message);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : mapped?.[1] || err.message, statusCode: status });
  });
  return app;
}
