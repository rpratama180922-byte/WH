import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchJson } from '../lib/apiClient.ts';

export interface EngineRuntimeHealth {
  status: string;
  checkedAt: string;
  latencyMs: number;
  pythonRuntimeAvailable: boolean;
  pythonConfiguredBin?: string;
  pythonExecutable: string;
  pythonVersion: string | null;
  pythonLatencyMs?: number;
  pythonStartupLatencyMs?: number | null;
  pythonProbeMode?: 'WARM_WORKER' | 'SUBPROCESS' | 'CACHED_BUSY';
  pythonProbeDeferred?: boolean;
  pythonCheckRequestMs?: number;
  pythonError?: string | null;
  quantEngineModulesAvailable: boolean;
  physicsEngineReady?: boolean;
  quantCheckedModules?: string[];
  quantMissingModules?: string[];
}

export type EngineConnectionState = 'checking' | 'connected' | 'degraded' | 'disconnected';

export interface UseEngineStatusResult {
  status: EngineConnectionState;
  isConnected: boolean;
  isPartial: boolean;
  checking: boolean;
  health: EngineRuntimeHealth | null;
  frontendBackendLatencyMs: number | null;
  probeError: string | null;
  lastCheckedAt: string | null;
  tooltip: string;
  refresh: () => Promise<void>;
}

/**
 * Periodically pings the backend runtime health endpoint (`/api/runtime/health`)
 * to verify Python Quantitative & Physics Engine connectivity.
 */
export function useEngineStatus(pollIntervalMs = 45_000): UseEngineStatusResult {
  const [health, setHealth] = useState<EngineRuntimeHealth | null>(null);
  const [checking, setChecking] = useState<boolean>(true);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [frontendBackendLatencyMs, setFrontendBackendLatencyMs] = useState<number | null>(null);
  const probeInFlight = useRef<Promise<void> | null>(null);

  const probeEngine = useCallback((forceRefresh = false, signal?: AbortSignal) => {
    if (probeInFlight.current) return probeInFlight.current;
    const request = (async () => {
      const startedAt = performance.now();
      setChecking(true);
      setProbeError(null);
      try {
        const qs = forceRefresh ? '?refresh=1' : '';
        const res = await fetchJson<EngineRuntimeHealth>(
          `/api/runtime/health${qs}`,
          { signal },
          { retries: 2, timeoutMs: 8000 }
        );
        setFrontendBackendLatencyMs(Math.max(1, Math.round(performance.now() - startedAt)));
        setHealth(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setFrontendBackendLatencyMs(Math.max(1, Math.round(performance.now() - startedAt)));
        setProbeError(err instanceof Error ? err.message : 'Gagal menghubungi runtime Python');
      } finally {
        probeInFlight.current = null;
        setChecking(false);
      }
    })();
    probeInFlight.current = request;
    return request;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void probeEngine(false, controller.signal);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void probeEngine(false, controller.signal);
      }
    }, pollIntervalMs);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [pollIntervalMs, probeEngine]);

  const refresh = useCallback(async () => {
    await probeEngine(true);
  }, [probeEngine]);

  const isConnected = Boolean(!probeError && health?.pythonRuntimeAvailable && health?.quantEngineModulesAvailable);
  const isPartial = Boolean(!probeError && health?.pythonRuntimeAvailable && !health?.quantEngineModulesAvailable);

  const status: EngineConnectionState =
    checking && !health
      ? 'checking'
      : probeError
        ? 'disconnected'
      : isConnected
        ? 'connected'
        : isPartial
          ? 'degraded'
          : 'disconnected';

  const configuredBin = health?.pythonConfiguredBin || health?.pythonExecutable || 'python3';
  const tooltip =
    status === 'checking'
      ? 'Python Engine: Memeriksa konektivitas runtime...'
      : status === 'connected'
        ? `Python Engine Connected (${configuredBin}${health?.pythonVersion ? ` · ${health.pythonVersion}` : ''}${health?.pythonStartupLatencyMs != null ? ` · cold import ${health.pythonStartupLatencyMs}ms` : ''}${health?.pythonCheckRequestMs !== undefined ? ` · probe request ${health.pythonCheckRequestMs}ms` : ''}${health?.latencyMs !== undefined ? ` · server ${health.latencyMs}ms` : ''}${frontendBackendLatencyMs !== null ? ` · round trip ${frontendBackendLatencyMs}ms` : ''})`
        : status === 'degraded'
          ? `Python Engine Degraded (${configuredBin} aktif, modul hilang: ${health?.quantMissingModules?.join(', ') || 'unknown'})`
          : `Python Engine Disconnected (${probeError || health?.pythonError || 'Backend Python tidak merespons'})`;

  return {
    status,
    isConnected,
    isPartial,
    checking,
    health,
    frontendBackendLatencyMs,
    probeError,
    lastCheckedAt: health?.checkedAt ?? null,
    tooltip,
    refresh,
  };
}
