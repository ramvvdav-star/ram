import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createApiApp } from './server/app.ts';
import { ensureDemoBuilt, isDemoBuilt, isValidDemoSlug, warmAllDemosInBackground } from './server/demoBuilder.ts';

const PORT = 3000;

async function startServer() {
  const app = createApiApp();

  const isProd = process.env.NODE_ENV === 'production';
  const distDemosDir = path.resolve(process.cwd(), 'dist', 'demos');
  const demosRoot = fs.existsSync(distDemosDir) ? distDemosDir : '/tmp/demos-dist';
  fs.mkdirSync(demosRoot, { recursive: true });

  // Safe same-origin iframe embedding policy strictly for /demos/*
  app.use('/demos', (_req: Request, res: Response, next) => {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Content-Security-Policy', "frame-ancestors 'self'");
    next();
  });

  // Redirect bare /demos/:slug -> /demos/:slug/ so relative paths resolve properly
  app.get('/demos/:slug', (req: Request, res: Response, next) => {
    if (!req.originalUrl.endsWith('/')) {
      return res.redirect(301, `/demos/${encodeURIComponent(req.params.slug)}/`);
    }
    return next();
  });

  // Serve built assets & SPA routes for each real demo (auto-building on demand if /tmp was cleared)
  app.use('/demos/:slug', async (req: Request, res: Response, next) => {
    const slug = path.basename(req.params.slug || '');
    if (!slug) return next();

    if (!isDemoBuilt(demosRoot, slug)) {
      if (!isValidDemoSlug(slug)) {
        return res.status(404).send(`Demo bundle for "${slug}" was not found.`);
      }
      const built = await ensureDemoBuilt(demosRoot, slug);
      if (!built) {
        return res.status(503).send(`Demo "${slug}" is still initializing. Please refresh in a few seconds.`);
      }
    }

    const demoDir = path.join(demosRoot, slug);
    const reqSubPath = req.path === '/' ? '/index.html' : req.path;
    const candidate = path.resolve(demoDir, '.' + reqSubPath);
    if (candidate.startsWith(demoDir + path.sep) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return res.sendFile(candidate);
    }

    // Do not fall back to index.html for missing static files
    if (/\.(js|mjs|css|map|png|jpe?g|gif|svg|webp|ico|woff2?|ttf|pdf|docx)$/i.test(reqSubPath)) {
      return res.status(404).send('Demo asset not found.');
    }

    const indexHtml = path.join(demoDir, 'index.html');
    if (fs.existsSync(indexHtml)) {
      return res.sendFile(indexHtml);
    }
    return next();
  });

  // Referer-scoped fallback if an embedded demo requests /assets/* or /uploads/* from root
  app.use(['/assets', '/uploads', '/images'], (req: Request, res: Response, next) => {
    const referer = req.headers.referer || '';
    const match = referer.match(/\/demos\/([a-z0-9-]+)(?:\/|$)/i);
    if (match) {
      const slug = path.basename(match[1]);
      const demoDir = path.join(demosRoot, slug);
      const candidate = path.resolve(demoDir, '.' + req.originalUrl.split('?')[0]);
      if (candidate.startsWith(demoDir + path.sep) && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return res.sendFile(candidate);
      }
    }
    return next();
  });

  // Vite dev middleware or production static assets
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
    warmAllDemosInBackground(demosRoot);
  });
}

startServer();
