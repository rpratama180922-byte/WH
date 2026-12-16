import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Database, Pause, Play, RefreshCw, Sparkles } from 'lucide-react';
import { fetchJson } from '../../lib/apiClient.ts';
import { readSelectedIssuerSymbols } from '../../lib/selectedIssuers.ts';
import { Panel } from '../ui/TerminalPrimitives.tsx';
import { SemanticLegendBadge } from '../ui/SemanticLegend.tsx';

interface AutoRefreshStatusPayload {
  configured: boolean;
  enabled: boolean;
  intervalMinutes: number;
  running: boolean;
  selectedSymbolsCount: number;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastDurationMs: number | null;
  lastEngine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK' | null;
  lastUpdatedSymbols: number;
  totalCatalogSymbols: number;
  fxRates: Record<string, number>;
  sources: Array<{ name: string; status: 'ACTIVE' | 'STANDBY' | 'DEGRADED' }>;
}

function formatWibTime(iso: string | null): string {
  if (!iso) return 'Menunggu siklus';
  try {
    return (
      new Date(iso).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZone: 'Asia/Jakarta',
      }) + ' WIB'
    );
  } catch {
    return iso.slice(11, 19);
  }
}

export function PublicCompaniesAutoRefreshBar({
  totalCompanies,
  onDatasetRefreshed,
}: {
  totalCompanies: number;
  onDatasetRefreshed?: () => void;
}) {
  const [status, setStatus] = useState<AutoRefreshStatusPayload | null>(null);
  const [triggering, setTriggering] = useState(false);
  const [updatingCfg, setUpdatingCfg] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    try {
      const data = await fetchJson<AutoRefreshStatusPayload>('/api/market/auto-refresh/status');
      if (!data.configured) {
        const symbols = readSelectedIssuerSymbols();
        if (symbols.length > 0) {
          const configured = await fetchJson<{ status: AutoRefreshStatusPayload }>(
            '/api/market/auto-refresh/config',
            {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ enabled: true, intervalMinutes: 1440, symbols }),
            }
          );
          setStatus(configured.status);
          setBannerMsg('Sinkronisasi harian diaktifkan untuk emiten yang dipilih (maksimal 50).');
          return;
        }
      }
      setStatus(data);
    } catch {
      // non-blocking
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const id = setInterval(() => void loadStatus(), 30_000);
    const handleSelectionChange = () => void loadStatus();
    window.addEventListener('selected-issuers-changed', handleSelectionChange);
    return () => {
      clearInterval(id);
      window.removeEventListener('selected-issuers-changed', handleSelectionChange);
    };
  }, [loadStatus]);

  const handleTrigger = async () => {
    const symbols = readSelectedIssuerSymbols();
    if (symbols.length === 0) {
      setBannerMsg('Pilih 1–50 emiten pada modul Qlib BEI sebelum menjalankan sinkronisasi.');
      return;
    }
    if (symbols.length > 50) {
      setBannerMsg('Pilih maksimal 50 emiten sebelum menjalankan sinkronisasi.');
      return;
    }
    setTriggering(true);
    setBannerMsg(null);
    try {
      const res = await fetchJson<{
        ok: boolean;
        run?: { message?: string; updatedSymbols?: number };
        status?: AutoRefreshStatusPayload;
      }>('/api/market/auto-refresh/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols, range: '1y' }),
      });
      if (res.status) setStatus(res.status);
      if (res.run?.message) setBannerMsg(res.run.message);
      onDatasetRefreshed?.();
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal menjalankan pembaruan Python multi-sumber.');
    } finally {
      setTriggering(false);
    }
  };

  const handleUpdateConfig = async (patch: { enabled?: boolean; intervalMinutes?: number }) => {
    const symbols = readSelectedIssuerSymbols();
    if (patch.enabled && symbols.length === 0) {
      setBannerMsg('Pilih 1–50 emiten pada modul Qlib BEI sebelum mengaktifkan jadwal.');
      return;
    }
    setUpdatingCfg(true);
    try {
      const res = await fetchJson<{ ok: boolean; status: AutoRefreshStatusPayload }>(
        '/api/market/auto-refresh/config',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...patch, symbols }),
        }
      );
      if (res.status) setStatus(res.status);
    } catch (err) {
      setBannerMsg(err instanceof Error ? err.message : 'Gagal memperbarui jadwal pembaruan otomatis.');
    } finally {
      setUpdatingCfg(false);
    }
  };

  const FX_PRIORITY = ['USD_IDR', 'SGD_IDR', 'EUR_IDR', 'JPY_IDR', 'MYR_IDR', 'CNY_IDR'];
  const fxEntries = Object.entries(status?.fxRates ?? {})
    .sort(([a], [b]) => {
      const ia = FX_PRIORITY.indexOf(a);
      const ib = FX_PRIORITY.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .slice(0, 4);

  return (
    <Panel className="p-3 sm:p-3.5 space-y-2.5" testId="public-companies-auto-refresh-bar">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Database className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
            <span className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)]">
              Dataset Perusahaan Terbuka (katalog {totalCompanies} emiten; proses hanya pilihan, maks. 50)
            </span>
            <SemanticLegendBadge
              type={status?.enabled ? 'live' : 'benchmark'}
              label={
                status?.enabled
                  ? status.intervalMinutes >= 1440
                    ? 'Sinkronisasi Harian'
                    : `Otomatis Setiap ${status.intervalMinutes} Menit`
                  : 'Jadwal Dijeda'
              }
              compact
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--wt-muted)]">
            <span>
              Semesta:               <strong className="text-[var(--wt-text)]">{status?.selectedSymbolsCount ?? 0}/50 emiten pilihan</strong>
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[var(--wt-positive)]" />
              <span>
                Terakhir: <strong className="text-[var(--wt-text)] font-mono tabular-nums">{formatWibTime(status?.lastRunAt ?? null)}</strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-[var(--wt-blue)]" />
              <span>
                Berikutnya: <strong className="text-[var(--wt-text)] font-mono tabular-nums">{formatWibTime(status?.nextRunAt ?? null)}</strong>
              </span>
            </span>
            <span>
              Mesin:{' '}
              <strong className="text-[var(--wt-text)]">
                {status?.lastEngine === 'TS_PROVIDER_FALLBACK'
                  ? 'Sinkronisasi Cadangan Node'
                  : 'Kolektor Python Multi-Sumber'}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Interval pembaruan otomatis"
            value={status?.intervalMinutes ?? 1440}
            disabled={updatingCfg}
            onChange={(e) => void handleUpdateConfig({ intervalMinutes: Number(e.target.value) })}
            className="wt-select !h-8 text-[11px]"
          >
            <option value={5}>Setiap 5 Menit</option>
            <option value={15}>Setiap 15 Menit</option>
            <option value={30}>Setiap 30 Menit</option>
            <option value={60}>Setiap 60 Menit</option>
            <option value={1440}>Setiap Hari</option>
          </select>

          <button
            type="button"
            disabled={updatingCfg}
            onClick={() => void handleUpdateConfig({ enabled: !(status?.enabled ?? true) })}
            className="wt-btn-secondary !h-8 !px-2.5 text-[11px]"
          >
            {status?.enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{status?.enabled ? 'Jeda' : 'Aktifkan'}</span>
          </button>

          <button
            type="button"
            disabled={triggering || status?.running}
            onClick={() => void handleTrigger()}
            className="wt-btn-primary !h-8 !px-3 text-[11px]"
            data-testid="trigger-python-refresh-btn"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${triggering || status?.running ? 'animate-spin' : ''}`} />
            <span>{triggering || status?.running ? 'Memperbarui data BEI & perusahaan...' : 'Sync latest BEI + company data'}</span>
          </button>
        </div>
      </div>

      {/* Multi-Source Provenance & Live Reconciled FX Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--wt-border)] text-[10.5px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[var(--wt-muted)]">Sumber Aktif:</span>
          {(status?.sources ?? [
            { name: 'Cache lokal BEI', status: 'STANDBY' as const },
            { name: 'Yahoo Finance IDX (.JK)', status: 'STANDBY' as const },
            { name: 'Yahoo Finance Fundamentals', status: 'STANDBY' as const },
          ]).map((src) => (
            <span
              key={src.name}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-text)]"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  src.status === 'ACTIVE'
                    ? 'bg-[var(--wt-positive)]'
                    : src.status === 'STANDBY'
                      ? 'bg-[var(--wt-warning)]'
                      : 'bg-[var(--wt-negative)]'
                }`}
              />
              <span>{src.name}</span>
            </span>
          ))}
        </div>

        {fxEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[var(--wt-muted)]">
            {fxEntries.map(([pair, rate]) => (
              <span key={pair} className="px-2 py-0.5 rounded bg-[var(--wt-elevated)]/70 border border-[var(--wt-border)]">
                {pair.replace('_', '/')}: <strong className="text-[var(--wt-text)]">Rp {rate.toLocaleString('id-ID')}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {bannerMsg && (
        <div className="px-3 py-1.5 rounded-lg bg-[var(--wt-legend-live-bg)] border border-[var(--wt-legend-live-border)] text-[var(--wt-legend-live)] text-[11px] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}
    </Panel>
  );
}
