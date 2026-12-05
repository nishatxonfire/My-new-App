export interface SiteAnalyticsStats {
  uniqueVisitors: number;
  totalVisits: number;
  totalDownloads: number;
  downloadsByTemplate: Record<string, number>;
}

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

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

export async function registerSiteVisit(): Promise<SiteAnalyticsStats | null> {
  try {
    const res = await fetch('/api/analytics/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!res.ok) return null;
    return normalizeStats(await res.json());
  } catch {
    return null;
  }
}

export async function fetchSiteStats(): Promise<SiteAnalyticsStats | null> {
  try {
    const res = await fetch('/api/analytics/stats', { cache: 'no-store' });
    if (!res.ok) return null;
    return normalizeStats(await res.json());
  } catch {
    return null;
  }
}

export async function trackTemplateDownload(templateId: string): Promise<SiteAnalyticsStats | null> {
  if (!VALID_ID_RE.test(templateId)) return null;
  try {
    const res = await fetch('/api/analytics/download', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ templateId }),
    });
    if (!res.ok) return null;
    return normalizeStats(await res.json());
  } catch {
    return null;
  }
}
