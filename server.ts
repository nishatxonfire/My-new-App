import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

interface PersistedAnalytics {
  salt: string;
  visitorHashes: string[];
  totalVisits: number;
  totalDownloads: number;
  downloadsByTemplate: Record<string, number>;
  updatedAt: number;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.resolve(DATA_DIR, 'analytics.json');
const MAX_STORED_VISITORS = 250000;
const TEMPLATE_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

function createEmptyAnalytics(): PersistedAnalytics {
  return {
    salt: crypto.randomBytes(32).toString('hex'),
    visitorHashes: [],
    totalVisits: 0,
    totalDownloads: 0,
    downloadsByTemplate: {},
    updatedAt: Date.now(),
  };
}

function loadAnalyticsSync(): PersistedAnalytics {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      return createEmptyAnalytics();
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAnalytics>;
    const downloadsByTemplate: Record<string, number> = {};
    if (parsed.downloadsByTemplate && typeof parsed.downloadsByTemplate === 'object') {
      for (const [k, v] of Object.entries(parsed.downloadsByTemplate)) {
        if (TEMPLATE_ID_RE.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          downloadsByTemplate[k] = Math.floor(v);
        }
      }
    }
    return {
      salt: typeof parsed.salt === 'string' && parsed.salt.length >= 16 ? parsed.salt : crypto.randomBytes(32).toString('hex'),
      visitorHashes: Array.isArray(parsed.visitorHashes)
        ? parsed.visitorHashes.filter((h): h is string => typeof h === 'string' && h.length === 64).slice(-MAX_STORED_VISITORS)
        : [],
      totalVisits: typeof parsed.totalVisits === 'number' && Number.isFinite(parsed.totalVisits) ? Math.max(0, Math.floor(parsed.totalVisits)) : 0,
      totalDownloads: typeof parsed.totalDownloads === 'number' && Number.isFinite(parsed.totalDownloads) ? Math.max(0, Math.floor(parsed.totalDownloads)) : 0,
      downloadsByTemplate,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return createEmptyAnalytics();
  }
}

const state = loadAnalyticsSync();
const visitorSet = new Set<string>(state.visitorHashes);

let writeQueue: Promise<void> = Promise.resolve();
let persistTimer: NodeJS.Timeout | null = null;

function schedulePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const snapshot: PersistedAnalytics = {
      salt: state.salt,
      visitorHashes: Array.from(visitorSet).slice(-MAX_STORED_VISITORS),
      totalVisits: state.totalVisits,
      totalDownloads: state.totalDownloads,
      downloadsByTemplate: { ...state.downloadsByTemplate },
      updatedAt: Date.now(),
    };
    writeQueue = writeQueue
      .then(async () => {
        await fs.promises.mkdir(DATA_DIR, { recursive: true });
        const tmpFile = path.resolve(DATA_DIR, 'analytics.json.tmp');
        await fs.promises.writeFile(tmpFile, JSON.stringify(snapshot), 'utf8');
        await fs.promises.rename(tmpFile, DATA_FILE);
      })
      .catch(() => {
        // Ignore transient disk write failures
      });
  }, 150);
}

function extractClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  let raw = '';
  if (typeof forwarded === 'string' && forwarded.trim()) {
    raw = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    raw = String(forwarded[0]).split(',')[0].trim();
  } else {
    raw = req.ip || req.socket.remoteAddress || 'unknown';
  }
  const normalized = raw.replace(/^::ffff:/i, '').trim();
  return normalized || 'unknown';
}

function hashIp(ip: string): string {
  const secret = process.env.VISITOR_HASH_SALT || state.salt;
  return crypto.createHmac('sha256', secret).update(ip).digest('hex');
}

const downloadRateBuckets = new Map<string, { count: number; resetAt: number }>();

function allowDownloadEvent(ipHash: string): boolean {
  const now = Date.now();
  const bucket = downloadRateBuckets.get(ipHash);
  if (!bucket || now > bucket.resetAt) {
    downloadRateBuckets.set(ipHash, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 60) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function publicStatsPayload(isNewVisitor?: boolean) {
  return {
    uniqueVisitors: visitorSet.size,
    totalVisits: state.totalVisits,
    totalDownloads: state.totalDownloads,
    downloadsByTemplate: state.downloadsByTemplate,
    ...(typeof isNewVisitor === 'boolean' ? { isNewVisitor } : {}),
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/analytics/stats', (_req: Request, res: Response) => {
    res.json(publicStatsPayload());
  });

  app.post('/api/analytics/visit', (req: Request, res: Response) => {
    const ip = extractClientIp(req);
    const ipHash = hashIp(ip);
    const isNew = !visitorSet.has(ipHash);

    if (isNew) {
      if (visitorSet.size >= MAX_STORED_VISITORS) {
        const oldest = visitorSet.values().next().value;
        if (oldest) visitorSet.delete(oldest);
      }
      visitorSet.add(ipHash);
    }
    state.totalVisits += 1;
    schedulePersist();

    res.json(publicStatsPayload(isNew));
  });

  app.post('/api/analytics/download', (req: Request, res: Response) => {
    const ip = extractClientIp(req);
    const ipHash = hashIp(ip);
    if (!allowDownloadEvent(ipHash)) {
      res.status(429).json({ error: 'অনুরোধের সীমা অতিক্রম করেছে, একটু পরে চেষ্টা করুন।' });
      return;
    }

    const body = req.body as { templateId?: unknown } | undefined;
    const rawId = typeof body?.templateId === 'string' ? body.templateId.trim() : '';
    if (!TEMPLATE_ID_RE.test(rawId)) {
      res.status(400).json({ error: 'Invalid templateId' });
      return;
    }

    if (!visitorSet.has(ipHash)) {
      visitorSet.add(ipHash);
    }

    state.downloadsByTemplate[rawId] = (state.downloadsByTemplate[rawId] ?? 0) + 1;
    state.totalDownloads += 1;
    schedulePersist();

    res.json(publicStatsPayload());
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Nishat Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Nishat Studio server:', err);
  process.exit(1);
});
