import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Activity, Database, Wifi, Sparkles, Terminal } from 'lucide-react';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { fetchJson } from '../../lib/apiClient.ts';
import { StatusTextBadge } from '../ui/TerminalPrimitives.tsx';

export type SubsystemBadgeStatus = 'LIVE' | 'DELAYED' | 'STALE' | 'MOCK' | 'OFFLINE' | 'ERROR' | 'RECONNECTING';

export interface SystemHealthSnapshot {
  checkedAt: string;
  overallStatus: SubsystemBadgeStatus;
  backend: { status: SubsystemBadgeStatus; uptimeSec: number; latencyMs: number };
  database: {
    status: SubsystemBadgeStatus;
    mode: string;
    isMock: boolean;
    engine: string;
    fallbackReason: string | null;
    latencyMs: number;
  };
  marketData: {
    status: SubsystemBadgeStatus;
    latestDate: string | null;
    daysOld: number;
    lastJob: {
      providerCode: string;
      jobType: string;
      status: string;
      recordsProcessed: number;
      recordsRejected: number;
      startedAt: string;
      errorSummary: string | null;
    } | null;
    providersCount: number;
    providersHealthy: number;
  };
  websocket: { status: SubsystemBadgeStatus; connectedClients: number };
  ai: { status: SubsystemBadgeStatus; configured: boolean; provider?: string; providerLabel?: string };
  pythonEngine: { status: SubsystemBadgeStatus; version: string | null };
}

function statusToTone(status: SubsystemBadgeStatus): 'positive' | 'warning' | 'negative' | 'neutral' {
  if (status === 'LIVE') return 'positive';
  if (status === 'DELAYED' || status === 'MOCK' || status === 'RECONNECTING') return 'warning';
  if (status === 'ERROR' || status === 'STALE' || status === 'OFFLINE') return 'negative';
  return 'neutral';
}

export function SystemHealthControl() {
  const { realtimeConnected, syncLiveMarket, syncingLive } = useTerminal();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [health, setHealth] = useState<SystemHealthSnapshot | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [backendAlive, setBackendAlive] = useState<boolean | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryAttemptRef = useRef(0);
  const inFlightRef = useRef(false);
  const healthRef = useRef<SystemHealthSnapshot | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    healthRef.current = health;
  }, [health]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      activeControllerRef.current?.abort();
    };
  }, []);

  const clearScheduledRetry = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  const fetchSystemHealth = useCallback(async (force = false) => {
    if (inFlightRef.current && !force) return;
    clearScheduledRetry();
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;
    inFlightRef.current = true;

    if (mountedRef.current) {
      setLoading(true);
    }

    try {
      const data = await fetchJson<SystemHealthSnapshot>(
        force ? '/api/health/system?refresh=1' : '/api/health/system',
        { signal: controller.signal },
        { retries: 2, retryDelayMs: 600, timeoutMs: 15_000 }
      );
      if (!mountedRef.current || controller.signal.aborted) return;
      retryAttemptRef.current = 0;
      setHealth(data);
      setLastError(null);
      setBackendAlive(true);
    } catch (err) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && err.name === 'AbortError') ||
        (err instanceof DOMException && err.name === 'AbortError')
      ) {
        return;
      }
      if (!mountedRef.current) return;
      const errMsg = err instanceof Error ? err.message : 'Gagal menghubungi endpoint kesehatan sistem.';
      setLastError(errMsg);

      if (!healthRef.current) {
        try {
          await fetchJson<unknown>(
            '/api/health',
            { signal: controller.signal },
            { retries: 1, retryDelayMs: 300, timeoutMs: 4_000 }
          );
          if (!mountedRef.current || controller.signal.aborted) return;
          setBackendAlive(true);
        } catch {
          if (!mountedRef.current || controller.signal.aborted) return;
          setBackendAlive(false);
        }
      }

      // Auto-recover quickly instead of waiting a full 60s poll interval after a cold-start hiccup.
      const attempt = retryAttemptRef.current;
      retryAttemptRef.current = attempt + 1;
      const delayMs = Math.min(30_000, 4_000 * Math.pow(2, Math.min(attempt, 3)));
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        if (mountedRef.current && document.visibilityState === 'visible') {
          void fetchSystemHealth(false);
        }
      }, delayMs);
    } finally {
      if (activeControllerRef.current === controller) {
        inFlightRef.current = false;
      }
      if (mountedRef.current && activeControllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, [clearScheduledRetry]);

  useEffect(() => {
    void fetchSystemHealth(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchSystemHealth(false);
      }
    }, 60_000);
    return () => {
      window.clearInterval(timer);
    };
  }, [fetchSystemHealth]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const handleToggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && (!health || lastError) && !inFlightRef.current) {
        void fetchSystemHealth(false);
      }
      return next;
    });
  };

  const dbStatus: SubsystemBadgeStatus = !health
    ? 'OFFLINE'
    : health.database.status;
  const dbBadgeLabel =
    !health ? 'OFFLINE' : health.database.isMock ? 'LOCAL' : health.database.status;
  const pillLabel = !health
    ? loading
      ? 'Checking...'
      : backendAlive === true
        ? 'Degraded'
        : 'Offline'
    : lastError
      ? 'Reconnecting'
      : health.database.isMock
        ? 'In-Memory'
        : health.marketData.status === 'STALE'
          ? 'Stale Data'
          : 'Live';

  const dotColor = !health
    ? loading
      ? 'bg-[var(--wt-warning)]'
      : 'bg-[#EF4444]'
    : lastError || health.marketData.status !== 'LIVE'
      ? 'bg-[var(--wt-warning)]'
      : 'bg-[#16A34A]';

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        data-testid="db-status-indicator"
        onClick={handleToggleOpen}
        aria-expanded={open}
        aria-label={`Status Kesehatan Sistem: ${pillLabel}`}
        title={
          health
            ? lastError
              ? `Pembaruan gagal (${lastError}) · menampilkan data terakhir (${health.database.engine})`
              : `${health.database.engine} (${health.database.latencyMs}ms) · Pasar: ${health.marketData.status}`
            : backendAlive === true
              ? 'Server aktif, diagnostik subsistem sedang dimuat ulang'
              : 'Periksa kesehatan sistem & database'
        }
        className="wt-btn-secondary !h-9 sm:!h-7 sm:!min-h-0 !px-2 gap-1.5"
      >
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} aria-hidden="true" />
        <span className="hidden lg:inline font-mono text-[10.5px]">{pillLabel}</span>
        {health && (
          <span className="hidden 2xl:inline font-mono tabular-nums text-[10px] text-[var(--wt-muted)]">
            {health.database.latencyMs}ms
          </span>
        )}
      </button>

      {open && (
        <div
          data-testid="system-health-popover"
          className="absolute right-0 top-10 z-50 w-[min(calc(100vw-1rem),22rem)] rounded-lg border border-[var(--wt-border-strong)] bg-[var(--wt-navy)] shadow-2xl p-3 space-y-2.5 text-xs"
        >
          <div className="flex items-center justify-between border-b border-[var(--wt-border)] pb-2">
            <div>
              <div className="font-heading font-semibold text-[var(--wt-text)]">
                Kesehatan Sistem &amp; Kualitas Data
              </div>
              <div className="font-mono text-[10px] text-[var(--wt-muted)]">
                {health
                  ? `Diperiksa ${new Date(health.checkedAt).toLocaleTimeString('id-ID')} WIB${lastError ? ' · gagal memperbarui' : ''}`
                  : loading
                    ? 'Memeriksa koneksi server...'
                    : backendAlive === true
                      ? 'Server aktif · diagnostik tertunda'
                      : 'Tidak dapat menjangkau API'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchSystemHealth(true)}
              disabled={loading}
              className="wt-btn-secondary !h-7 !px-2"
              title="Uji ulang semua subsistem"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {health ? (
            <div className="space-y-1.5">
              {lastError && (
                <div className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 text-[var(--wt-warning)] text-[10.5px]">
                  <span className="min-w-0 truncate" title={lastError}>
                    Menampilkan snapshot terakhir · {lastError}
                  </span>
                  <button
                    type="button"
                    onClick={() => void fetchSystemHealth(true)}
                    disabled={loading}
                    className="shrink-0 font-semibold underline hover:opacity-80"
                  >
                    Coba Ulang
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                <div className="flex items-center gap-2 min-w-0">
                  <Database className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--wt-text)] truncate">
                      {health.database.isMock ? 'Mode In-Memory (Mock Snapshot)' : health.database.engine}
                    </div>
                    <div className="font-mono text-[10px] text-[var(--wt-muted)]">
                      {health.database.isMock
                        ? health.database.fallbackReason === 'CONNECTION_UNREACHABLE'
                          ? 'PostgreSQL belum terjangkau · data tersimpan sementara'
                          : `Tanpa SQL · snapshot lokal (.data) · ${health.database.latencyMs} ms`
                        : `Latensi ${health.database.latencyMs} ms`}
                    </div>
                  </div>
                </div>
                <StatusTextBadge label={dbBadgeLabel} tone={health.database.isMock ? 'warning' : statusToTone(dbStatus)} />
              </div>

              <div className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                <div className="flex items-center gap-2 min-w-0">
                  <Activity className="w-3.5 h-3.5 text-[var(--wt-muted)] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--wt-text)]">Feed Data Pasar BEI</div>
                    <div className="font-mono text-[10px] text-[var(--wt-muted)] truncate">
                      Bar: {health.marketData.latestDate ?? '—'} ({health.marketData.daysOld}h) · {health.marketData.providersHealthy}/{health.marketData.providersCount} sehat
                    </div>
                  </div>
                </div>
                <StatusTextBadge label={health.marketData.status} tone={statusToTone(health.marketData.status)} />
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1">
                  <div className="flex items-center gap-1 text-[var(--wt-muted)]">
                    <Wifi className="w-3 h-3" />
                    <span>WebSocket</span>
                  </div>
                  <StatusTextBadge
                    label={realtimeConnected ? 'LIVE' : 'RECONNECTING'}
                    tone={realtimeConnected ? 'positive' : 'warning'}
                  />
                </div>
                <div
                  className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1"
                  title={health.ai.providerLabel || 'Mesin AI'}
                >
                  <div className="flex items-center gap-1 text-[var(--wt-muted)]">
                    <Sparkles className="w-3 h-3" />
                    <span>{health.ai.provider === 'WEALTHRIO_QUANT_AI' ? 'AI Lokal' : 'Gemini AI'}</span>
                  </div>
                  <StatusTextBadge
                    label={health.ai.provider === 'WEALTHRIO_QUANT_AI' ? 'RULES' : health.ai.status}
                    tone={health.ai.provider === 'WEALTHRIO_QUANT_AI' ? 'neutral' : statusToTone(health.ai.status)}
                  />
                </div>
                <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] space-y-1">
                  <div className="flex items-center gap-1 text-[var(--wt-muted)]">
                    <Terminal className="w-3 h-3" />
                    <span>Python</span>
                  </div>
                  <StatusTextBadge
                    label={health.pythonEngine.status}
                    tone={statusToTone(health.pythonEngine.status)}
                  />
                </div>
              </div>

              {health.marketData.lastJob && (
                <div className="text-[10px] font-mono text-[var(--wt-muted)] px-1">
                  Sync terakhir: {health.marketData.lastJob.providerCode} ({health.marketData.lastJob.status}) · {health.marketData.lastJob.recordsProcessed} diproses, {health.marketData.lastJob.recordsRejected} ditolak
                </div>
              )}
            </div>
          ) : loading ? (
            <div className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[var(--wt-muted)] text-[11px]">
              Memeriksa status server dan subsistem...
            </div>
          ) : backendAlive === true ? (
            <div className="p-3 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/10 text-[var(--wt-warning)] text-[11px] space-y-2">
              <div>
                Server backend aktif, namun diagnostik sistem masih inisialisasi atau mengalami gangguan sementara.
              </div>
              {lastError && (
                <div className="font-mono text-[10px] opacity-85 break-words">
                  Detail: {lastError}
                </div>
              )}
              <button
                type="button"
                onClick={() => void fetchSystemHealth(true)}
                className="wt-btn-secondary !h-7 !text-[11px]"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Coba Ulang</span>
              </button>
            </div>
          ) : (
            <div className="p-3 rounded border border-[#EF4444]/40 bg-[#EF4444]/10 text-[#B91C1C] dark:text-[#F87171] text-[11px] space-y-2">
              <div>
                Tidak dapat menjangkau server kesehatan saat ini. Periksa koneksi jaringan atau coba muat ulang beberapa saat lagi.
              </div>
              <button
                type="button"
                onClick={() => void fetchSystemHealth(true)}
                className="wt-btn-secondary !h-7 !text-[11px]"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Coba Ulang</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--wt-border)]">
            <button
              type="button"
              onClick={() => syncLiveMarket()}
              disabled={syncingLive}
              className="wt-btn-secondary !h-7"
            >
              <RefreshCw className={`w-3 h-3 ${syncingLive ? 'animate-spin' : ''}`} />
              <span>{syncingLive ? 'Menyinkronkan...' : 'Sync Pasar BEI'}</span>
            </button>
            <Link
              to="/data-center"
              onClick={() => setOpen(false)}
              className="text-[11px] font-medium text-[var(--wt-blue)] hover:underline"
            >
              Pusat Data &amp; Log →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
