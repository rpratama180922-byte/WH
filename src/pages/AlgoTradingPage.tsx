import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Bot,
  ClipboardCheck,
  FlaskConical,
  Globe,
  RefreshCw,
  ShieldAlert,
  Target,
  Wifi,
  WifiOff,
  Workflow,
} from 'lucide-react';
import { PageHeader, Panel, TableSkeleton } from '../components/ui/TerminalPrimitives.tsx';
import { useTerminal } from '../context/TerminalContext.tsx';
import { readSelectedIssuerSymbols } from '../lib/selectedIssuers.ts';
import type {
  AlgoBacktestResult,
  AlgoRiskMandate,
  AlgoPaperSignalCycle,
  AlgoScreeningConfig,
  AlgoStrategyFamily,
} from '../lib/algoTradingTypes.ts';
import type {
  AlgoAiResearchResponse,
  AlgoOverviewResponse,
  AlgoScreeningResponse,
  AlgoStockSignalResponse,
} from '../modules/algo-trading/algoUiTypes.ts';
import { MarketAndScreeningView } from '../modules/algo-trading/MarketAndScreeningView.tsx';
import { StockSignalDetailView } from '../modules/algo-trading/StockSignalDetailView.tsx';
import { StrategyBacktestView } from '../modules/algo-trading/StrategyBacktestView.tsx';
import { RiskGovernanceView } from '../modules/algo-trading/RiskGovernanceView.tsx';
import {
  AiQuantAnalystView,
  ArchitectureAndKpiView,
  AuditLogView,
  PaperTradingApprovalView,
} from '../modules/algo-trading/PaperAiArchitectureViews.tsx';

type AlgoTabId =
  | 'market-screening'
  | 'signal-detail'
  | 'strategy-backtest'
  | 'risk-governance'
  | 'paper-approval'
  | 'ai-analyst'
  | 'architecture-kpi'
  | 'audit-log';

const ALGO_TABS: Array<{
  id: AlgoTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'market-screening', label: 'Market & Screening', icon: Globe },
  { id: 'signal-detail', label: 'Analisis & Sinyal', icon: Target },
  { id: 'strategy-backtest', label: 'Strategy & Backtest', icon: FlaskConical },
  { id: 'risk-governance', label: 'Risk & Governance', icon: ShieldAlert },
  { id: 'paper-approval', label: 'Paper & Approval', icon: ClipboardCheck },
  { id: 'ai-analyst', label: 'AI Quant Analyst', icon: Bot },
  { id: 'architecture-kpi', label: 'Arsitektur & KPI', icon: Workflow },
  { id: 'audit-log', label: 'Audit Log', icon: Activity },
];

const POPULAR_IDX_TICKERS = ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'ICBP'];

interface ManualSyncStatus {
  lastSuccessfulSyncAt: string | null;
}

interface ManualSyncRun {
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  message: string;
  engine: 'PYTHON_MULTI_SOURCE' | 'TS_PROVIDER_FALLBACK';
  updatedSymbols: number;
  requestedSymbols: number;
  sources: string[];
}

export function AlgoTradingPage({
  basePath = '/algo-trading',
  activeTabOverride,
  showTabNavigation = true,
  onPendingProposalsCountChange,
}: {
  basePath?: string;
  activeTabOverride?: string;
  showTabNavigation?: boolean;
  onPendingProposalsCountChange?: (count: number) => void;
} = {}) {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { apiFetch, notify } = useTerminal();
  const routeBase = basePath.replace(/\/+$/, '');

  const activeTab: AlgoTabId = useMemo(() => {
    const valid = ALGO_TABS.find((t) => t.id === (activeTabOverride ?? tab));
    return valid ? valid.id : 'market-screening';
  }, [activeTabOverride, tab]);

  const setActiveTab = useCallback(
    (next: AlgoTabId) => {
      navigate(`${routeBase}/${next}`);
    },
    [navigate, routeBase]
  );

  const [overview, setOverview] = useState<AlgoOverviewResponse | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [manualSyncStatus, setManualSyncStatus] = useState<ManualSyncStatus | null>(null);
  const [manualSyncRun, setManualSyncRun] = useState<ManualSyncRun | null>(null);
  const [manualSyncError, setManualSyncError] = useState<string | null>(null);
  const [manualSyncing, setManualSyncing] = useState(false);
  const [connectionOnline, setConnectionOnline] = useState(
    () => typeof navigator === 'undefined' || navigator.onLine
  );

  const [screening, setScreening] = useState<AlgoScreeningResponse | null>(null);
  const [screeningLoading, setScreeningLoading] = useState(false);
  const [paperCycleLoading, setPaperCycleLoading] = useState(false);
  const [paperCycleError, setPaperCycleError] = useState<string | null>(null);
  const [paperCycleResult, setPaperCycleResult] = useState<AlgoPaperSignalCycle | null>(null);

  const [selectedTicker, setSelectedTicker] = useState('BBCA');
  const [selectedStrategyId, setSelectedStrategyId] = useState('STRAT_TREND_01');

  const [signalData, setSignalData] = useState<AlgoStockSignalResponse | null>(null);
  const [signalLoading, setSignalLoading] = useState(false);
  const [signalError, setSignalError] = useState<string | null>(null);

  const [backtestResult, setBacktestResult] = useState<AlgoBacktestResult | null>(null);
  const [backtestLoading, setBacktestLoading] = useState(false);
  const [backtestError, setBacktestError] = useState<string | null>(null);

  const [savingMandate, setSavingMandate] = useState(false);
  const [togglingKill, setTogglingKill] = useState(false);
  const [proposalSubmitting, setProposalSubmitting] = useState(false);
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null);

  const [aiResult, setAiResult] = useState<AlgoAiResearchResponse | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      setOverviewError(null);
      const data = await apiFetch<AlgoOverviewResponse>('/api/algo-trading/overview');
      setOverview(data);
    } catch (err) {
      setOverviewError(err instanceof Error ? err.message : 'Gagal memuat modul Algorithmic Trading.');
    } finally {
      setOverviewLoading(false);
    }
  }, [apiFetch]);

  const loadManualSyncStatus = useCallback(async () => {
    try {
      const status = await apiFetch<ManualSyncStatus>('/api/market/auto-refresh/status');
      setManualSyncStatus(status);
    } catch (err) {
      setManualSyncError(
        err instanceof Error ? `Status sinkronisasi tidak tersedia: ${err.message}` : 'Status sinkronisasi tidak tersedia.'
      );
    }
  }, [apiFetch]);

  const handleRunScreening = useCallback(
    async (cfg: Partial<AlgoScreeningConfig> & { limit?: number } = {}) => {
      setScreeningLoading(true);
      try {
        const res = await apiFetch<AlgoScreeningResponse>('/api/algo-trading/screen', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg),
        });
        setScreening(res);
        void loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal menjalankan screening saham.');
      } finally {
        setScreeningLoading(false);
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleRunPaperCycle = useCallback(async () => {
    setPaperCycleLoading(true);
    setPaperCycleError(null);
    try {
      const cycle = await apiFetch<AlgoPaperSignalCycle>('/api/algo-trading/paper/cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxCandidates: 15 }),
      });
      setPaperCycleResult(cycle);
      notify(
        'success',
        `Siklus paper selesai: ${cycle.proposalIds.length} proposal menunggu persetujuan; tidak ada order live.`
      );
      await loadOverview();
      if (cycle.proposalIds.length > 0) setActiveTab('paper-approval');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menjalankan siklus Paper Trading.';
      setPaperCycleError(message);
      notify('error', message);
    } finally {
      setPaperCycleLoading(false);
    }
  }, [apiFetch, loadOverview, notify, setActiveTab]);

  const handleEvaluateSignal = useCallback(
    async (ticker: string, stratId: string) => {
      setSignalLoading(true);
      setSignalError(null);
      try {
        const res = await apiFetch<AlgoStockSignalResponse>('/api/algo-trading/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker, strategyId: stratId }),
        });
        setSignalData(res);
        void loadOverview();
      } catch (err) {
        setSignalError(err instanceof Error ? err.message : 'Gagal mengevaluasi sinyal saham.');
      } finally {
        setSignalLoading(false);
      }
    },
    [apiFetch, loadOverview]
  );

  const handleManualMarketSync = useCallback(async () => {
    if (!connectionOnline) {
      setManualSyncError('Perangkat sedang offline. Data lokal tetap dapat dibaca; sambungkan internet untuk sinkronisasi.');
      return;
    }

    const savedSymbols = readSelectedIssuerSymbols();
    const symbols = savedSymbols.length > 0 ? savedSymbols : [selectedTicker];
    setManualSyncing(true);
    setManualSyncError(null);
    try {
      const response = await apiFetch<{ run: ManualSyncRun }>('/api/market/auto-refresh/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ symbols, range: '1y' }),
      });
      setManualSyncRun(response.run);

      if (response.run.status === 'FAILED') {
        const message = 'Sinkronisasi gagal; cache lokal terakhir dipertahankan. Periksa koneksi dan sumber data.';
        setManualSyncError(message);
        notify('error', message);
      } else if (response.run.status === 'PARTIAL') {
        const message = `Sinkronisasi parsial (${response.run.updatedSymbols}/${response.run.requestedSymbols} emiten); data lokal lainnya tetap tersedia.`;
        setManualSyncError(message);
        notify('error', message);
      } else {
        notify(
          'success',
          `Sinkronisasi selesai: ${response.run.updatedSymbols} emiten diperbarui melalui ${response.run.engine}.`
        );
      }

      await Promise.all([loadManualSyncStatus(), loadOverview()]);
      if (activeTab === 'signal-detail') {
        await handleEvaluateSignal(selectedTicker, selectedStrategyId);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? `Sinkronisasi gagal; cache lokal terakhir dipertahankan. ${err.message}`
          : 'Sinkronisasi gagal; cache lokal terakhir dipertahankan.';
      setManualSyncError(message);
      notify('error', message);
    } finally {
      setManualSyncing(false);
    }
  }, [
    activeTab,
    apiFetch,
    connectionOnline,
    handleEvaluateSignal,
    loadManualSyncStatus,
    loadOverview,
    notify,
    selectedStrategyId,
    selectedTicker,
  ]);

  const handleRunBacktest = useCallback(
    async (params: {
      ticker: string;
      strategyId: string;
      simulationMode: 'EVENT_DRIVEN' | 'VECTORIZED';
      inSampleRatio: number;
      embargoDays: number;
    }) => {
      setBacktestLoading(true);
      setBacktestError(null);
      try {
        const res = await apiFetch<AlgoBacktestResult>('/api/algo-trading/backtest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        setBacktestResult(res);
        notify('success', `Backtest ${res.experimentId} selesai — Verdict: ${res.verdict}`);
        void loadOverview();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal menjalankan backtest.';
        setBacktestError(msg);
        notify('error', msg);
      } finally {
        setBacktestLoading(false);
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleRegisterStrategy = useCallback(
    async (payload: {
      name: string;
      family: AlgoStrategyFamily;
      version: string;
      hypothesis: string;
      timeframe: '1D' | '1H' | '4H' | '15m';
      horizon: 'intraday' | 'swing' | 'position';
      entryRules: string[];
      exitRules: string[];
      invalidationCriteria: string[];
    }) => {
      try {
        const created = await apiFetch<{ strategyId: string; name: string }>('/api/algo-trading/strategies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        setSelectedStrategyId(created.strategyId);
        notify('success', `Strategi ${created.strategyId} berhasil didaftarkan (Status: UNVALIDATED).`);
        await loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal mendaftarkan strategi.');
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleSaveMandate = useCallback(
    async (patch: Partial<AlgoRiskMandate>) => {
      setSavingMandate(true);
      try {
        await apiFetch('/api/algo-trading/mandate', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
        notify('success', 'Mandat risiko owner berhasil disimpan dan dicatat ke Audit Log.');
        await loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal menyimpan mandat risiko.');
      } finally {
        setSavingMandate(false);
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleToggleKillSwitch = useCallback(
    async (active: boolean, reason: string) => {
      setTogglingKill(true);
      try {
        const res = await apiFetch<{ cancelledCount: number }>('/api/algo-trading/kill-switch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active, reason }),
        });
        notify(
          active ? 'error' : 'success',
          active
            ? `Kill Switch DIAKTIFKAN. ${res.cancelledCount} proposal terbuka dibatalkan.`
            : 'Kill Switch dinonaktifkan kembali.'
        );
        await loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal mengubah status Kill Switch.');
      } finally {
        setTogglingKill(false);
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleCreateProposal = useCallback(
    async (ticker: string, stratId: string, side: 'BUY' | 'SELL') => {
      setProposalSubmitting(true);
      try {
        const prop = await apiFetch<{ proposalId: string }>('/api/algo-trading/paper/proposals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker, strategyId: stratId, side }),
        });
        notify('success', `Trade Proposal ${prop.proposalId} dikirim ke Human Approval Gate.`);
        await loadOverview();
        setActiveTab('paper-approval');
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Proposal diblokir oleh Risk Engine.');
      } finally {
        setProposalSubmitting(false);
      }
    },
    [apiFetch, loadOverview, notify, setActiveTab]
  );

  const handleDecideProposal = useCallback(
    async (proposalId: string, decision: 'APPROVE' | 'REJECT', note?: string) => {
      setBusyProposalId(proposalId);
      try {
        await apiFetch(`/api/algo-trading/paper/proposals/${encodeURIComponent(proposalId)}/decide`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ decision, note }),
        });
        notify(
          'success',
          decision === 'APPROVE'
            ? `Proposal ${proposalId} disetujui dan dieksekusi pada akun Paper Trading.`
            : `Proposal ${proposalId} ditolak dan dicatat di Audit Log.`
        );
        await loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal memproses persetujuan proposal.');
      } finally {
        setBusyProposalId(null);
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleResetPaper = useCallback(async () => {
    try {
      await apiFetch('/api/algo-trading/paper/reset', {
        method: 'POST',
      });
      notify('success', 'Akun simulasi Paper Trading berhasil direset ke modal mandat.');
      await loadOverview();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mereset akun paper trading.');
    }
  }, [apiFetch, loadOverview, notify]);

  const handleReconcilePaper = useCallback(async () => {
    try {
      await apiFetch('/api/algo-trading/paper/reconcile', {
        method: 'POST',
      });
      notify('success', 'Posisi Paper Trading berhasil direkonsiliasi terhadap harga pasar terbaru.');
      await loadOverview();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal merekonsiliasi akun paper trading.');
    }
  }, [apiFetch, loadOverview, notify]);

  const handleRunAiResearch = useCallback(
    async (params: {
      mode: 'STOCK_SCREENING' | 'BACKTESTING_AUDIT' | 'SINGLE_STOCK_ANALYSIS' | 'STRATEGY_EVALUATION';
      ticker: string;
      strategyId: string;
      customQuestion?: string;
    }) => {
      setAiLoading(true);
      setAiError(null);
      try {
        const res = await apiFetch<AlgoAiResearchResponse>('/api/algo-trading/ai-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        setAiResult(res);
        void loadOverview();
      } catch (err) {
        setAiError(err instanceof Error ? err.message : 'Gagal menjalankan analisis AI.');
      } finally {
        setAiLoading(false);
      }
    },
    [apiFetch, loadOverview]
  );

  // Initial hydration
  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    void loadManualSyncStatus();
    const updateConnection = () => setConnectionOnline(navigator.onLine);
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    updateConnection();
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, [loadManualSyncStatus]);

  useEffect(() => {
    if (overview) {
      onPendingProposalsCountChange?.(overview.paperTrading.pendingProposalsCount);
    }
  }, [overview, onPendingProposalsCountChange]);

  useEffect(() => {
    if (activeTab === 'market-screening' && !screening && !screeningLoading) {
      void handleRunScreening({ limit: 60 });
    }
  }, [activeTab, screening, screeningLoading, handleRunScreening]);

  useEffect(() => {
    if (activeTab === 'signal-detail' && !signalData && !signalLoading) {
      void handleEvaluateSignal(selectedTicker, selectedStrategyId);
    }
  }, [activeTab, signalData, signalLoading, selectedTicker, selectedStrategyId, handleEvaluateSignal]);

  if (overviewLoading) {
    return (
      <div className="space-y-4">
        <Panel>
          <TableSkeleton rows={6} cols={5} />
        </Panel>
      </div>
    );
  }

  if (overviewError || !overview) {
    return (
      <Panel>
        <div className="p-6 text-center space-y-3 text-xs">
          <div className="font-heading text-sm font-semibold text-[var(--wt-negative)]">
            Gagal Memuat Algorithmic Trading Intelligence
          </div>
          <p className="text-[var(--wt-muted)]">{overviewError || 'Data tidak tersedia.'}</p>
          <button type="button" onClick={() => void loadOverview()} className="wt-btn-primary">
            Muat Ulang
          </button>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Autonomous Trading Intelligence (Saham BEI)"
        subtitle="Riset kuantitatif, screening 6 kategori, validasi Out-of-Sample & Walk-Forward, 8-tahap Risk Gate, Paper Trading dengan Human Approval, dan Audit Log — khusus instrumen saham."
        meta={[
          `Mode: ${overview.config.executionMode.replace(/_/g, ' ')}`,
          `Broker: ${overview.config.brokerIntegration}`,
          `Feed: ${overview.marketOverview.feedStatus}`,
          `IHSG: ${overview.marketOverview.latestDate ?? 'N/A'}`,
        ]}
        actions={
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="wt-btn-secondary whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Segarkan Data</span>
          </button>
        }
      />

      <Panel className="p-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${connectionOnline ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-warning)]'}`}>
                {connectionOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                {connectionOnline ? 'Koneksi perangkat tersedia' : 'Offline'}
              </span>
              <span className="text-[var(--wt-muted)]">
                Sinkronisasi sukses terakhir:{' '}
                <strong className="text-[var(--wt-text)]">
                  {manualSyncStatus?.lastSuccessfulSyncAt
                    ? new Date(manualSyncStatus.lastSuccessfulSyncAt).toLocaleString('id-ID')
                    : 'belum tercatat'}
                </strong>
              </span>
            </div>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Analisis membaca data lokal tersimpan. Pembacaan tidak memicu sinkronisasi; gunakan tombol ini untuk memperbarui manual. Jadwal terpisah hanya berjalan jika diaktifkan pengguna.
            </p>
            {manualSyncRun && (
              <p className="text-[10px] text-[var(--wt-muted)]">
                Percobaan terakhir: {manualSyncRun.engine} · {manualSyncRun.sources.join(', ') || 'sumber belum tersedia'}
              </p>
            )}
            {manualSyncError && (
              <p role="status" className="text-[11px] text-[var(--wt-warning)]">
                {manualSyncError}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleManualMarketSync()}
            disabled={manualSyncing || !connectionOnline}
            title={!connectionOnline ? 'Sambungkan internet untuk sinkronisasi manual.' : 'Perbarui data cache lokal sekarang.'}
            className="wt-btn-secondary inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-45"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${manualSyncing ? 'animate-spin' : ''}`} />
            {manualSyncing
              ? 'Menyinkronkan...'
              : `Sinkronkan sekarang (${readSelectedIssuerSymbols().length || 1} emiten)`}
          </button>
        </div>
      </Panel>

      {showTabNavigation && (
        <div
          role="tablist"
          aria-label="Submodul Algorithmic Trading Intelligence"
          className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-[var(--wt-border)]"
        >
          {ALGO_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            const pendingCount =
              t.id === 'paper-approval' ? overview.paperTrading.pendingProposalsCount : 0;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[var(--wt-blue-fill)] text-[var(--wt-blue)] bg-[var(--wt-blue-soft)]/50 font-semibold'
                    : 'border-transparent text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{t.label}</span>
                {pendingCount > 0 && (
                  <span className="font-mono text-[10px] font-bold text-[var(--wt-warning)]">
                    ({pendingCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Tab Content */}
      {activeTab === 'market-screening' && (
        <MarketAndScreeningView
          overview={overview}
          screening={screening}
          screeningLoading={screeningLoading}
          paperCycleLoading={paperCycleLoading}
          paperCycleError={paperCycleError}
          paperCycleResult={paperCycleResult}
          onRunScreening={(cfg) => void handleRunScreening(cfg)}
          onRunPaperCycle={() => void handleRunPaperCycle()}
          onSelectStockForSignal={(t, stratId) => {
            const nextStrat = stratId || selectedStrategyId;
            setSelectedTicker(t);
            setSelectedStrategyId(nextStrat);
            setActiveTab('signal-detail');
            void handleEvaluateSignal(t, nextStrat);
          }}
        />
      )}

      {activeTab === 'signal-detail' && (
        <StockSignalDetailView
          ticker={selectedTicker}
          strategyId={selectedStrategyId}
          strategies={overview.strategies}
          popularTickers={POPULAR_IDX_TICKERS}
          signalData={signalData}
          loading={signalLoading}
          error={signalError}
          onChangeTicker={setSelectedTicker}
          onChangeStrategy={setSelectedStrategyId}
          onEvaluate={(t, s) => void handleEvaluateSignal(t, s)}
          onCreatePaperProposal={(side) => void handleCreateProposal(selectedTicker, selectedStrategyId, side)}
          proposalSubmitting={proposalSubmitting}
          onRunBacktestForCurrent={() => {
            setActiveTab('strategy-backtest');
            void handleRunBacktest({
              ticker: selectedTicker,
              strategyId: selectedStrategyId,
              simulationMode: 'EVENT_DRIVEN',
              inSampleRatio: 0.7,
              embargoDays: 5,
            });
          }}
        />
      )}

      {activeTab === 'strategy-backtest' && (
        <StrategyBacktestView
          overview={overview}
          ticker={selectedTicker}
          strategyId={selectedStrategyId}
          backtestResult={backtestResult}
          running={backtestLoading}
          error={backtestError}
          onChangeTicker={setSelectedTicker}
          onChangeStrategy={setSelectedStrategyId}
          onRunBacktest={(p) => void handleRunBacktest(p)}
          onRegisterStrategy={handleRegisterStrategy}
        />
      )}

      {activeTab === 'risk-governance' && (
        <RiskGovernanceView
          overview={overview}
          savingMandate={savingMandate}
          togglingKillSwitch={togglingKill}
          onSaveMandate={handleSaveMandate}
          onToggleKillSwitch={handleToggleKillSwitch}
        />
      )}

      {activeTab === 'paper-approval' && (
        <PaperTradingApprovalView
          overview={overview}
          ticker={selectedTicker}
          strategyId={selectedStrategyId}
          busyProposalId={busyProposalId}
          onCreateProposal={handleCreateProposal}
          onDecideProposal={handleDecideProposal}
          onResetPaper={handleResetPaper}
          onReconcilePaper={handleReconcilePaper}
        />
      )}

      {activeTab === 'ai-analyst' && (
        <AiQuantAnalystView
          overview={overview}
          ticker={selectedTicker}
          strategyId={selectedStrategyId}
          aiResult={aiResult}
          loading={aiLoading}
          error={aiError}
          onRunAiResearch={handleRunAiResearch}
        />
      )}

      {activeTab === 'architecture-kpi' && <ArchitectureAndKpiView overview={overview} />}

      {activeTab === 'audit-log' && <AuditLogView logs={overview.auditLog} />}
    </div>
  );
}
