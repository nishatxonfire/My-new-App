export interface SiteAnalyticsStats {
  uniqueVisitors: number;
  totalVisits: number;
  totalDownloads: number;
  downloadsByTemplate: Record<string, number>;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;
const STATS_CACHE_KEY = 'nishat-studio-analytics-cache-v1';
const PENDING_DOWNLOADS_KEY = 'nishat-studio-pending-downloads-v1';

const EMPTY_STATS: SiteAnalyticsStats = {
  uniqueVisitors: 0,
  totalVisits: 0,
  totalDownloads: 0,
  downloadsByTemplate: {},
};

function normalizeStats(data: unknown): SiteAnalyticsStats | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Partial<SiteAnalyticsStats>;
  const downloadsByTemplate: Record<string, number> = {};
  if (obj.downloadsByTemplate && typeof obj.downloadsByTemplate === 'object') {
    for (const [k, v] of Object.entries(obj.downloadsByTemplate)) {
      if (VALID_ID_RE.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        downloadsByTemplate[k] = Math.floor(v);
      }
    }
  }
  return {
    uniqueVisitors:
      typeof obj.uniqueVisitors === 'number' && Number.isFinite(obj.uniqueVisitors)
        ? Math.max(0, Math.floor(obj.uniqueVisitors))
        : 0,
    totalVisits:
      typeof obj.totalVisits === 'number' && Number.isFinite(obj.totalVisits)
        ? Math.max(0, Math.floor(obj.totalVisits))
        : 0,
    totalDownloads:
      typeof obj.totalDownloads === 'number' && Number.isFinite(obj.totalDownloads)
        ? Math.max(0, Math.floor(obj.totalDownloads))
        : 0,
    downloadsByTemplate,
  };
}

export function loadCachedSiteStats(): SiteAnalyticsStats {
  try {
    const raw = localStorage.getItem(STATS_CACHE_KEY);
    if (!raw) return { ...EMPTY_STATS, downloadsByTemplate: {} };
    const parsed = normalizeStats(JSON.parse(raw));
    return parsed ?? { ...EMPTY_STATS, downloadsByTemplate: {} };
  } catch {
    return { ...EMPTY_STATS, downloadsByTemplate: {} };
  }
}

function saveCachedSiteStats(stats: SiteAnalyticsStats): void {
  try {
    localStorage.setItem(STATS_CACHE_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota failures
  }
}

function loadPendingDownloads(): string[] {
  try {
    const raw = localStorage.getItem(PENDING_DOWNLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && VALID_ID_RE.test(id)).slice(0, 100)
      : [];
  } catch {
    return [];
  }
}

function savePendingDownloads(queue: string[]): void {
  try {
    localStorage.setItem(PENDING_DOWNLOADS_KEY, JSON.stringify(queue.slice(0, 100)));
  } catch {
    // ignore
  }
}

function mergeStats(primary: SiteAnalyticsStats, secondary: SiteAnalyticsStats): SiteAnalyticsStats {
  const downloadsByTemplate: Record<string, number> = { ...secondary.downloadsByTemplate };
  for (const [id, count] of Object.entries(primary.downloadsByTemplate)) {
    downloadsByTemplate[id] = Math.max(count, downloadsByTemplate[id] ?? 0);
  }
  const perTemplateSum = Object.values(downloadsByTemplate).reduce((acc, n) => acc + n, 0);
  return {
    uniqueVisitors: Math.max(primary.uniqueVisitors, secondary.uniqueVisitors),
    totalVisits: Math.max(primary.totalVisits, secondary.totalVisits),
    totalDownloads: Math.max(primary.totalDownloads, secondary.totalDownloads, perTemplateSum),
    downloadsByTemplate,
  };
}

async function postJson<T>(url: string, body?: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      keepalive: true,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function flushPendingDownloads(): Promise<SiteAnalyticsStats | null> {
  const queue = loadPendingDownloads();
  if (queue.length === 0) return null;
  let latest: SiteAnalyticsStats | null = null;
  const remaining: string[] = [];

  for (let i = 0; i < queue.length; i += 1) {
    const tplId = queue[i];
    const data = await postJson<unknown>('/api/analytics/download', { templateId: tplId });
    const parsed = normalizeStats(data);
    if (parsed) {
      latest = parsed;
    } else {
      remaining.push(...queue.slice(i));
      break;
    }
  }

  savePendingDownloads(remaining);
  return latest;
}

export function recordLocalDownload(templateId: string): SiteAnalyticsStats {
  const cached = loadCachedSiteStats();
  if (!VALID_ID_RE.test(templateId)) return cached;

  const next: SiteAnalyticsStats = {
    ...cached,
    totalDownloads: cached.totalDownloads + 1,
    downloadsByTemplate: {
      ...cached.downloadsByTemplate,
      [templateId]: (cached.downloadsByTemplate[templateId] ?? 0) + 1,
    },
  };
  saveCachedSiteStats(next);

  const pending = loadPendingDownloads();
  pending.push(templateId);
  savePendingDownloads(pending);

  return next;
}

export async function registerSiteVisit(): Promise<SiteAnalyticsStats> {
  const cached = loadCachedSiteStats();
  await flushPendingDownloads();

  const data = await postJson<unknown>('/api/analytics/visit');
  const serverStats = normalizeStats(data);
  if (serverStats) {
    const merged = mergeStats(serverStats, loadCachedSiteStats());
    saveCachedSiteStats(merged);
    return merged;
  }

  const fallback: SiteAnalyticsStats = {
    ...cached,
    uniqueVisitors: Math.max(1, cached.uniqueVisitors),
    totalVisits: cached.totalVisits + 1,
  };
  saveCachedSiteStats(fallback);
  return fallback;
}

export async function fetchSiteStats(): Promise<SiteAnalyticsStats | null> {
  try {
    const res = await fetch('/api/analytics/stats', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) return null;
    const serverStats = normalizeStats(await res.json());
    if (!serverStats) return null;
    const merged = mergeStats(serverStats, loadCachedSiteStats());
    saveCachedSiteStats(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function trackTemplateDownload(templateId: string): Promise<SiteAnalyticsStats> {
  const localUpdated = recordLocalDownload(templateId);
  if (!VALID_ID_RE.test(templateId)) return localUpdated;

  const data = await postJson<unknown>('/api/analytics/download', { templateId });
  const serverStats = normalizeStats(data);
  if (serverStats) {
    const pending = loadPendingDownloads();
    const idx = pending.lastIndexOf(templateId);
    if (idx !== -1) {
      pending.splice(idx, 1);
      savePendingDownloads(pending);
    }
    const merged = mergeStats(serverStats, loadCachedSiteStats());
    saveCachedSiteStats(merged);
    return merged;
  }

  return localUpdated;
}
