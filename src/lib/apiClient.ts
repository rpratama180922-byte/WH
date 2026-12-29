import { getGoogleIdentityIdToken } from './firebase.ts';

export interface FetchJsonOptions {
  retries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
  fetchFn?: typeof fetch;
}

const TRANSIENT_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_REQUEST_TIMEOUT_MS = 35_000;
const SHORT_GET_CACHE_TTL_MS = 12_000;
const CACHEABLE_GET_PREFIXES = ['/api/market/overview', '/api/market/stocks', '/api/qlib/status'];
const inFlightGets = new Map<string, Promise<unknown>>();
const shortGetCache = new Map<string, { data: unknown; expiresAt: number }>();

function isShortCacheableGet(url: string): boolean {
  return CACHEABLE_GET_PREFIXES.some((p) => url === p || url.startsWith(`${p}?`));
}

export function invalidateClientApiCache(prefix?: string): void {
  if (!prefix) {
    shortGetCache.clear();
    return;
  }
  for (const key of shortGetCache.keys()) {
    if (key.includes(prefix)) shortGetCache.delete(key);
  }
}

export function getApiBaseUrl(overrideBaseUrl?: string): string {
  const envVal =
    overrideBaseUrl ??
    ((import.meta as unknown as { env?: Record<string, string | undefined> })?.env
      ?.VITE_API_BASE_URL ??
      '');
  const trimmed = String(envVal).trim().replace(/\/+$/, '');
  if (!trimmed || !/^https?:\/\/[^\s]+$/i.test(trimmed)) return '';
  try {
    new URL(trimmed);
    return trimmed;
  } catch {
    return '';
  }
}

export function resolveApiUrl(
  input: RequestInfo | URL,
  overrideBaseUrl?: string
): RequestInfo | URL {
  if (typeof input !== 'string') return input;
  if (!input.startsWith('/')) return input;
  const baseUrl = getApiBaseUrl(overrideBaseUrl);
  return baseUrl ? `${baseUrl}${input}` : input;
}

export function resolveWsUrl(wsPath: string, overrideBaseUrl?: string): string {
  const normalizedPath = wsPath.startsWith('/') ? wsPath : `/${wsPath}`;
  const baseUrl = getApiBaseUrl(overrideBaseUrl);
  if (baseUrl && /^https?:\/\//i.test(baseUrl)) {
    const parsed = new URL(baseUrl);
    const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    const prefix = parsed.pathname.replace(/\/+$/, '');
    return `${wsProto}//${parsed.host}${prefix}${normalizedPath}`;
  }
  if (typeof window !== 'undefined' && window.location?.host) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}${normalizedPath}`;
  }
  return normalizedPath;
}

function isHtmlPayload(contentType: string, bodyText: string): boolean {
  if (contentType.toLowerCase().includes('text/html')) return true;
  const trimmed = bodyText.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<');
}

export function isTransientProxyError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const flagged = (err as Error & { isTransientHtml?: boolean }).isTransientHtml === true;
  if (flagged) return true;
  const msg = err.message.toLowerCase();
  return (
    err.name === 'TypeError' ||
    msg.includes('halaman html') ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('batas waktu')
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function withCacheBust(input: RequestInfo | URL, attempt: number): RequestInfo | URL {
  if (attempt <= 0 || typeof input !== 'string') return input;
  const sep = input.includes('?') ? '&' : '?';
  return `${input}${sep}_cb=${Date.now()}_${attempt}`;
}

export async function fetchJson<T = unknown>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchJsonOptions = {}
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const isCustomFetch = Boolean(options.fetchFn);
  const urlKey = typeof input === 'string' ? input : '';

  if (method !== 'GET' && method !== 'HEAD') {
    if (urlKey.includes('/market')) invalidateClientApiCache('/api/market');
    if (urlKey.includes('/qlib')) invalidateClientApiCache('/api/qlib');
  }

  if (method === 'GET' && !isCustomFetch && !init.signal && urlKey && isShortCacheableGet(urlKey)) {
    const cached = shortGetCache.get(urlKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.data as T;
    }
    const existing = inFlightGets.get(urlKey);
    if (existing) {
      return existing as Promise<T>;
    }
    const reqPromise = executeFetchJson<T>(input, init, options)
      .then((data) => {
        shortGetCache.set(urlKey, { data, expiresAt: Date.now() + SHORT_GET_CACHE_TTL_MS });
        return data;
      })
      .finally(() => {
        inFlightGets.delete(urlKey);
      });
    inFlightGets.set(urlKey, reqPromise);
    return reqPromise;
  }

  return executeFetchJson<T>(input, init, options);
}

async function executeFetchJson<T = unknown>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: FetchJsonOptions = {}
): Promise<T> {
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const retries = isOffline ? 0 : (options.retries ?? 7);
  const retryDelayMs = options.retryDelayMs ?? 800;
  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const doFetch = options.fetchFn ?? fetch;
  const method = (init.method ?? 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';

  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const attemptController = new AbortController();
    let timedOut = false;
    let timeoutHandle: ReturnType<typeof setTimeout> | null = null;

    const externalSignal = init.signal;
    const onExternalAbort = () => {
      attemptController.abort();
    };
    if (externalSignal) {
      if (externalSignal.aborted) {
        attemptController.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    if (timeoutMs > 0) {
      timeoutHandle = setTimeout(() => {
        timedOut = true;
        attemptController.abort();
      }, timeoutMs);
    }

    try {
      const headers = new Headers(init.headers);
      if (!headers.has('Accept')) {
        headers.set('Accept', 'application/json');
      }
      if (!headers.has('Authorization')) {
        try {
          const idToken = await getGoogleIdentityIdToken();
          if (idToken) headers.set('Authorization', `Bearer ${idToken}`);
        } catch {
          // Public/local API fallback remains available when auth state is unavailable.
        }
      }
      if (attempt > 0 && isIdempotent) {
        headers.set('Cache-Control', 'no-cache, no-store');
        headers.set('Pragma', 'no-cache');
      }
      const resolvedInput = resolveApiUrl(input);
      const target = isIdempotent ? withCacheBust(resolvedInput, attempt) : resolvedInput;
      const res = await doFetch(target, {
        ...init,
        headers,
        signal: attemptController.signal,
        cache: attempt > 0 ? 'no-store' : init.cache ?? 'no-store',
      });
      const contentType = res.headers.get('content-type') || '';
      const rawText = await res.text();
      const htmlResponse = isHtmlPayload(contentType, rawText);

      // Reverse proxies / dev server restarts occasionally return an HTML 200/502/503/504 splash page.
      // Retry cleanly on transient HTML responses or idempotent 5xx/429 responses.
      const shouldRetry =
        attempt < retries &&
        (htmlResponse || (isIdempotent && TRANSIENT_STATUSES.has(res.status)));

      if (shouldRetry) {
        await sleep(Math.min(3000, retryDelayMs * (attempt + 1)));
        continue;
      }

      if (htmlResponse) {
        const htmlErr = new Error(
          `Server sementara mengembalikan halaman HTML (HTTP ${res.status}) alih-alih data JSON.`
        ) as Error & { isTransientHtml?: boolean };
        htmlErr.isTransientHtml = true;
        throw htmlErr;
      }

      let parsed: unknown = {};
      if (rawText.trim().length > 0) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          if (attempt < retries && isIdempotent) {
            await sleep(Math.min(3000, retryDelayMs * (attempt + 1)));
            continue;
          }
          throw new Error(`Respons API bukan JSON valid (HTTP ${res.status}).`);
        }
      }

      if (!res.ok) {
        const msg =
          parsed && typeof parsed === 'object' && 'message' in parsed && typeof (parsed as { message?: unknown }).message === 'string'
            ? (parsed as { message: string }).message
            : `HTTP ${res.status}`;
        throw new Error(msg);
      }

      return parsed as T;
    } catch (err) {
      if (timedOut) {
        lastError = new Error(
          `Permintaan ke server melebihi batas waktu (${Math.max(1, Math.round(timeoutMs / 1000))} dtk).`
        );
      } else {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
      const abortedByCaller = Boolean(externalSignal?.aborted) && !timedOut;
      const isNetworkError =
        !abortedByCaller &&
        (timedOut ||
          lastError.name === 'TypeError' ||
          lastError.message.toLowerCase().includes('fetch') ||
          lastError.message.toLowerCase().includes('network'));
      if (attempt < retries && isIdempotent && isNetworkError) {
        await sleep(Math.min(3000, retryDelayMs * (attempt + 1)));
        continue;
      }
      throw lastError;
    } finally {
      if (timeoutHandle !== null) {
        clearTimeout(timeoutHandle);
      }
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  throw lastError ?? new Error('Gagal memuat data API.');
}
