/**
 * Centralized on-demand dual-CDN ESM loader for heavy visualization and export libraries.
 * Uses pinned semver URLs (jsDelivr primary -> esm.sh fallback) with in-flight deduplication,
 * memory caching, timeouts, and automatic retry reset on failure.
 */

export const CDN_LIBRARY_URLS = {
  mermaid: [
    'https://cdn.jsdelivr.net/npm/mermaid@12.4.1/+esm',
    'https://esm.sh/mermaid@12.4.1',
  ],
  echarts: [
    'https://cdn.jsdelivr.net/npm/echarts@6.1.0/+esm',
    'https://esm.sh/echarts@6.1.0',
  ],
  plotly: [
    'https://cdn.jsdelivr.net/npm/plotly.js-dist-min@4.3.1/+esm',
    'https://esm.sh/plotly.js-dist-min@4.3.1',
  ],
  antvInfographic: [
    'https://esm.sh/@antv/infographic@0.2.20?bundle',
    'https://cdn.jsdelivr.net/npm/@antv/infographic@0.2.20/dist/infographic.min.js/+esm',
  ],
  jspdf: [
    'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm',
    'https://esm.sh/jspdf@4.2.1',
  ],
  jspdfAutotable: [
    'https://cdn.jsdelivr.net/npm/jspdf-autotable@5.0.9/+esm',
    'https://esm.sh/jspdf-autotable@5.0.9',
  ],
} as const;

export type CdnLibraryKey = keyof typeof CDN_LIBRARY_URLS;

const DEFAULT_LOAD_TIMEOUT_MS = 18_000;
const loadedModules = new Map<string, Promise<unknown>>();

async function importWithTimeout(url: string, timeoutMs: number): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      import(/* @vite-ignore */ url),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`Timeout memuat modul dari CDN (${Math.round(timeoutMs / 1000)} dtk).`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

export function loadCdnLibrary<T = Record<string, unknown>>(
  key: CdnLibraryKey,
  options?: { timeoutMs?: number }
): Promise<T> {
  const existing = loadedModules.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const urls = CDN_LIBRARY_URLS[key];
  const timeoutMs = options?.timeoutMs ?? DEFAULT_LOAD_TIMEOUT_MS;

  const task = (async (): Promise<T> => {
    let lastError: unknown = null;
    for (const url of urls) {
      try {
        const mod = await importWithTimeout(url, timeoutMs);
        if (mod && (typeof mod === 'object' || typeof mod === 'function')) {
          return mod as T;
        }
      } catch (err) {
        lastError = err;
      }
    }
    throw new Error(
      `Gagal memuat pustaka "${key}" dari CDN (periksa koneksi internet Anda lalu coba lagi). ${
        lastError instanceof Error ? lastError.message : ''
      }`.trim()
    );
  })().catch((err) => {
    // Clear cache on failure so clicking Retry always attempts a fresh fetch.
    loadedModules.delete(key);
    throw err;
  });

  loadedModules.set(key, task);
  return task;
}

export function clearCdnLibraryCache(key?: CdnLibraryKey): void {
  if (key) {
    loadedModules.delete(key);
  } else {
    loadedModules.clear();
  }
}
