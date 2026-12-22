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
  Workflow,
} from 'lucide-react';
import { PageHeader, Panel, TableSkeleton } from '../components/ui/TerminalPrimitives.tsx';
import { useTerminal } from '../context/TerminalContext.tsx';
import type {
  AlgoBacktestResult,
  AlgoRiskMandate,
  AlgoIntelligenceReview,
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
import { IntelligenceCommandView } from '../modules/algo-trading/IntelligenceCommandView.tsx';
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
  | 'intelligence-command'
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
  { id: 'intelligence-command', label: 'Komando Intelijen', icon: Bot },
  { id: 'market-screening', label: 'Pasar & Screening', icon: Globe },
  { id: 'signal-detail', label: 'Analisis & Sinyal', icon: Target },
  { id: 'strategy-backtest', label: 'Strategi & Backtest', icon: FlaskConical },
  { id: 'risk-governance', label: 'Risiko & Tata Kelola', icon: ShieldAlert },
  { id: 'paper-approval', label: 'Paper & Persetujuan', icon: ClipboardCheck },
  { id: 'ai-analyst', label: 'Analis Kuantitatif AI', icon: Bot },
  { id: 'architecture-kpi', label: 'Arsitektur & KPI', icon: Workflow },
  { id: 'audit-log', label: 'Log Audit', icon: Activity },
];

const POPULAR_IDX_TICKERS = ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII', 'ICBP'];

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
    return valid ? valid.id : ALGO_TABS[0].id;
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

  const [screening, setScreening] = useState<AlgoScreeningResponse | null>(null);
  const [screeningLoading, setScreeningLoading] = useState(false);
  const [paperCycleLoading, setPaperCycleLoading] = useState(false);
  const [paperCycleError, setPaperCycleError] = useState<string | null>(null);
  const [paperCycleResult, setPaperCycleResult] = useState<AlgoPaperSignalCycle | null>(null);
  const [intelligenceReview, setIntelligenceReview] = useState<AlgoIntelligenceReview | null>(null);
  const [intelligenceReviewLoading, setIntelligenceReviewLoading] = useState(false);
  const [intelligenceReviewError, setIntelligenceReviewError] = useState<string | null>(null);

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
      const res = await apiFetch<any>('/api/algo-trading/overview');
      const raw: AlgoOverviewResponse = (res?.data && !res?.paperTrading) ? res.data : res;
      // === Runtime validation of API envelope ===
      // 1. Verify paperTrading exists and has valid structure
      if (!raw?.paperTrading) {
        throw new Error('Invalid overview: missing paperTrading section');
      }
      // 2. Validate pendingProposalsCount is a non-negative integer
      const pendingCount = Number(raw.paperTrading.pendingProposalsCount);
      if (!Number.isInteger(pendingCount) || pendingCount < 0) {
        throw new Error('Invalid pendingProposalsCount: expected non-negative integer');
      }
      // 3. Validate proposals array exists
      if (!Array.isArray(raw.paperTrading.proposals)) {
        throw new Error('Invalid overview: missing paperTrading.proposals array');
      }
      // 4. Warn if kpi.execution.pendingApproval mismatches paperTrading.pendingProposalsCount
      const kpiPending = raw.kpi?.execution?.pendingApproval;
      if (kpiPending !== undefined && Number.isInteger(kpiPending)) {
        if (kpiPending !== pendingCount) {
          console.warn(
            `[AlgoTrading] KPI pendingApproval (${kpiPending}) mismatches paperTrading.pendingProposalsCount (${pendingCount})`
          );
        }
      }
      // 5. Store validated data
      setOverview(raw);
      // 6. Propagate pending count to parent via callback
      onPendingProposalsCountChange?.(pendingCount);
      // 7. Optionally sync intelligence review from overview
      if (raw.recentIntelligenceReviews?.[0]) {
        setIntelligenceReview((current) => current ?? raw.recentIntelligenceReviews[0]);
      }
      // 7. If validation passes, also try to set kpi.execution.pendingApproval to match
      // (ensures consistency even if backend changes)
    } catch (err) {
      setOverviewError(
        err instanceof Error ? err.message : 'Gagal memuat modul Algorithmic Trading.'
      );
      // Preserve last-known-good overview on failure - jangan reset ke nol
      setOverview(prev => prev ?? null);
      // Jangan mengubah pending count saat gagal - tetapkan nilai sebelumnya
      // melalui callback yang sudah terinstall olehAlgoTradingPage
    } finally {
      setOverviewLoading(false);
    }
  }, [apiFetch, onPendingProposalsCountChange]);

  const handleRunScreening = useCallback(
    async (cfg: Partial<AlgoScreeningConfig> & { limit?: number } = {}) => {
      setScreeningLoading(true);
      try {
        const resRaw = await apiFetch<any>('/api/algo-trading/screen', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cfg),
        });
        const res: AlgoScreeningResponse = (resRaw?.data && !resRaw?.items) ? resRaw.data : resRaw;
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
      const cycleRaw = await apiFetch<any>('/api/algo-trading/paper/cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ maxCandidates: 15 }),
      });
      const cycle: AlgoPaperSignalCycle = (cycleRaw?.data && !cycleRaw?.proposalIds) ? cycleRaw.data : cycleRaw;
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

  const handleRunIntegratedReview = useCallback(
    async (ticker: string, stratId: string) => {
      setIntelligenceReviewLoading(true);
      setIntelligenceReviewError(null);
      setIntelligenceReview(null);
      try {
        const reviewRaw = await apiFetch<any>('/api/algo-trading/intelligence/review', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker, strategyId: stratId }),
        });
        const review: AlgoIntelligenceReview = (reviewRaw?.data && !reviewRaw?.decision) ? reviewRaw.data : reviewRaw;
        setIntelligenceReview(review);
        setSelectedTicker(ticker);
        setSelectedStrategyId(stratId);
        void loadOverview();
      } catch (err) {
        setIntelligenceReviewError(
          err instanceof Error ? err.message : 'Gagal menjalankan integrated intelligence review.'
        );
      } finally {
        setIntelligenceReviewLoading(false);
      }
    },
    [apiFetch, loadOverview]
  );

  const handleEvaluateSignal = useCallback(
    async (ticker: string, stratId: string) => {
      setSignalLoading(true);
      setSignalError(null);
      try {
        const resRaw = await apiFetch<any>('/api/algo-trading/signal', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker, strategyId: stratId }),
        });
        const res: AlgoStockSignalResponse = (resRaw?.data && !resRaw?.ticker) ? resRaw.data : resRaw;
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
        const resRaw = await apiFetch<any>('/api/algo-trading/backtest', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const res: AlgoBacktestResult = (resRaw?.data && !resRaw?.experimentId) ? resRaw.data : resRaw;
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
    async (
      ticker: string,
      stratId: string,
      side: 'BUY' | 'SELL',
      manualTicket?: {
        orderType: 'MARKET' | 'LIMIT';
        lots: number;
        limitPrice?: number;
        stopLoss?: number | null;
        targetPrice?: number | null;
        note?: string;
      }
    ) => {
      setProposalSubmitting(true);
      try {
        const prop = await apiFetch<{ proposalId: string }>('/api/algo-trading/paper/proposals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ticker, strategyId: stratId, side, manualTicket }),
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

  const handleBatchDecideProposals = useCallback(
    async (decision: 'APPROVE' | 'REJECT', note?: string) => {
      setBusyProposalId('__BATCH__');
      try {
        const res = await apiFetch<{ processedCount: number; errorCount: number }>(
          '/api/algo-trading/paper/proposals/batch-decide',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ decision, note }),
          }
        );
        notify(
          res.errorCount > 0 ? 'info' : 'success',
          `${res.processedCount} proposal diproses (${decision === 'APPROVE' ? 'disetujui' : 'ditolak'})${res.errorCount > 0 ? `, ${res.errorCount} tertahan oleh Risk Engine` : ''}.`
        );
        await loadOverview();
      } catch (err) {
        notify('error', err instanceof Error ? err.message : 'Gagal memproses proposal massal.');
      } finally {
        setBusyProposalId(null);
      }
    },
    [apiFetch, loadOverview, notify]
  );

  const handleSimulateBrackets = useCallback(async () => {
    try {
      const res = await apiFetch<{ checkedCount: number; triggeredCount: number }>(
        '/api/algo-trading/paper/simulate-brackets',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      notify(
        'info',
        res.triggeredCount > 0
          ? `${res.triggeredCount} posisi menyentuh SL/TP dan proposal SELL dikirim ke Approval Gate.`
          : `${res.checkedCount} posisi diperiksa — belum ada yang menyentuh SL/TP.`
      );
      await loadOverview();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memeriksa pemicu bracket SL/TP.');
    }
  }, [apiFetch, loadOverview, notify]);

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
        const resRaw = await apiFetch<any>('/api/algo-trading/ai-research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(params),
        });
        const res: AlgoAiResearchResponse = (resRaw?.data && !resRaw?.markdown) ? resRaw.data : resRaw;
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
      {activeTab === 'intelligence-command' && (
        <IntelligenceCommandView
          ticker={selectedTicker}
          strategyId={selectedStrategyId}
          review={intelligenceReview}
          loading={intelligenceReviewLoading}
          error={intelligenceReviewError}
          onChangeTicker={setSelectedTicker}
          onRunReview={(ticker, stratId) => void handleRunIntegratedReview(ticker, stratId)}
        />
      )}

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
          onBatchDecideProposals={handleBatchDecideProposals}
          onSimulateBrackets={handleSimulateBrackets}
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
