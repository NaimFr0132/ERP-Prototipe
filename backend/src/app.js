import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { config } from './config.js';
import { HttpError } from './lib/http.js';
import { storeRouter } from './routes/store.js';

const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self'; script-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

function securityHeaders(req, res, next) {
  req.id = crypto.randomUUID();
  res.set({
    'X-Request-Id': req.id,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': CSP,
  });
  if (config.production) res.set('Strict-Transport-Security', 'max-age=15552000');
  next();
}

function toHttpError(err) {
  if (err instanceof HttpError) return err;
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Ukuran file maksimal 5 MB' : 'Unggahan file tidak valid';
    return new HttpError(400, msg, { [err.field ?? 'file']: msg });
  }
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return new HttpError(400, 'Format permintaan tidak valid.');
  return null;
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy ? 1 : false);
  app.use(securityHeaders);

  const api = express.Router();
  api.use(express.json({ limit: '100kb' }));
  api.use(storeRouter);
  api.use((req, res, next) => next(new HttpError(404, 'Endpoint tidak ditemukan')));
  app.use('/api', api);

  // Production: serve the built frontend from the same origin, with SPA fallback.
  const dist = path.resolve(import.meta.dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, req, res, next) => {
    const httpErr = toHttpError(err) ?? (err.status === 404 ? new HttpError(404, 'File tidak ditemukan') : null);
    const status = httpErr?.status ?? 500;
    if (status >= 500) console.error(`[${req.id}]`, err);
    res.status(status).json({
      error: httpErr?.message ?? 'Terjadi kesalahan pada server. Coba lagi beberapa saat lagi.',
      fields: httpErr?.fields,
      requestId: req.id,
    });
  });
  return app;
}
