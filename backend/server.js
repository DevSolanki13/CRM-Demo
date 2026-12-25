import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express from 'express';
import { createApp } from './app.js';

const app = createApp();
const PORT = process.env.PORT || 3000;
const COMPRESSIBLE_RE = /\.(?:html|js|mjs|css|json|svg|txt|xml)$/i;

function serveCompressedStatic(distPath) {
  const resolvedDist = path.resolve(distPath);
  const indexHtmlPath = path.join(resolvedDist, 'index.html');
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api')) return next();
    const acceptEncoding = req.headers['accept-encoding'] || '';
    const allowsEncoding = (token) => {
      const match = acceptEncoding.match(new RegExp(`(?:^|,)\\s*${token}\\s*(?:;\\s*q\\s*=\\s*([0-9.]+))?`, 'i'));
      if (!match) return false;
      return match[1] === undefined ? true : Number(match[1]) > 0;
    };
    const acceptBrotli = allowsEncoding('br');
    const acceptGzip = allowsEncoding('gzip');
    if (!acceptBrotli && !acceptGzip) return next();
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(req.path);
    } catch {
      return res.status(400).end();
    }
    const safeRel = path.normalize(decodedPath).replace(/^[/\\]+/, '');
    if (!safeRel || !COMPRESSIBLE_RE.test(safeRel)) return next();
    const fullPath = path.resolve(resolvedDist, safeRel);
    if (!fullPath.startsWith(resolvedDist + path.sep)) return next();
    let stat;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      return next();
    }
    if (!stat.isFile()) return next();
    if (req.path.startsWith('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    }
    res.type(path.extname(fullPath));
    res.setHeader('Content-Encoding', acceptBrotli ? 'br' : 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    const stream = fs.createReadStream(fullPath);
    stream.on('error', () => {
      if (!res.headersSent) next();
      else res.destroy();
    });
    const encoder = acceptBrotli
      ? zlib.createBrotliCompress({ params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } })
      : zlib.createGzip({ level: 6 });
    return stream.pipe(encoder).pipe(res);
  });
  app.use(express.static(resolvedDist, {
    setHeaders(res, filePath) {
      if (filePath.includes(`${path.sep}assets${path.sep}`)) {
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      }
    },
  }));
  // Never serve index.html for missing hashed static assets
  app.get('/assets/*', (_req, res) => res.status(404).end());
  app.get('*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtmlPath);
  });
}

// Vite / Static file serving
if (process.env.NODE_ENV !== "production") {
  async function setupViteDevServer() {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, ...(process.env.CRM_HMR_PORT ? { hmr: { port: Number(process.env.CRM_HMR_PORT) } } : {}) },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }
  setupViteDevServer().catch(console.error);
  // Real 404 for missing static assets in dev too
  app.get('/assets/*', (_req, res) => res.status(404).end());
} else {
  serveCompressedStatic(path.join(process.cwd(), 'dist'));
}

if (!process.env.VERCEL) {
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`CRM Express backend server running on http://localhost:${PORT}`);
  });
}

export default app;
