import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck, AlertTriangle, CheckCircle2, XCircle, Cpu } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import {
  CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  QUANT_ENGINE_ADAPTERS,
  evaluateStrategyDeploymentGate,
  type QuantEngineAdapterId,
  type UnifiedQuantExecutionMetrics,
} from '../../lib/core/quantExecutionCore.ts';
import { useQuantLab } from '../../context/QuantLabContext.tsx';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { lazyWithRetry } from '../../lib/lazyWithRetry.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { TableSkeleton } from '../../components/ui/TerminalPrimitives.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { ActivePortfolioSignalBridge } from '../../components/unified/ActivePortfolioSignalBridge.tsx';
import { AutonomousAgentPanel } from '../../components/quant/AutonomousAgentPanel.tsx';
import { FactorAttributionMatrix } from '../../components/quant/FactorAttributionMatrix.tsx';
import { InstitutionalOrderRoutingPanel } from '../../components/trading/InstitutionalOrderRoutingPanel.tsx';
import { buildQuantStrategyDeckContext } from '../../lib/deckIntelligence/moduleContexts.ts';

const TechnicalPage = lazyWithRetry(() => import('../TechnicalPage.tsx').then((m) => ({ default: m.TechnicalPage })));
const QuantLabPage = lazyWithRetry(() => import('../QuantLabPage.tsx').then((m) => ({ default: m.QuantLabPage })));
const BacktestBuilderPage = lazyWithRetry(() => import('../BacktestPages.tsx').then((m) => ({ default: m.BacktestBuilderPage })));
const BacktestDetailPage = lazyWithRetry(() => import('../BacktestPages.tsx').then((m) => ({ default: m.BacktestDetailPage })));
const BacktestingDashboardPage = lazyWithRetry(() => import('../quant/BacktestingDashboardPage.tsx').then((m) => ({ default: m.BacktestingDashboardPage })));
const StrategyBuilderPage = lazyWithRetry(() => import('../quant/StrategyBuilderPage.tsx').then((m) => ({ default: m.StrategyBuilderPage })));
const StrategyLibraryPage = lazyWithRetry(() => import('../quant/StrategyLibraryPage.tsx').then((m) => ({ default: m.StrategyLibraryPage })));
const OptimizationPage = lazyWithRetry(() => import('../quant/OptimizationAndWalkForwardPages.tsx').then((m) => ({ default: m.OptimizationPage })));
const WalkForwardPage = lazyWithRetry(() => import('../quant/OptimizationAndWalkForwardPages.tsx').then((m) => ({ default: m.WalkForwardPage })));
const MonteCarloPage = lazyWithRetry(() => import('../quant/MonteCarloAndPortfolioPages.tsx').then((m) => ({ default: m.MonteCarloPage })));
const PortfolioBacktestPage = lazyWithRetry(() => import('../quant/MonteCarloAndPortfolioPages.tsx').then((m) => ({ default: m.PortfolioBacktestPage })));
const TradeJournalPage = lazyWithRetry(() => import('../quant/TradeJournalPerformanceRiskPages.tsx').then((m) => ({ default: m.TradeJournalPage })));
const PerformanceAnalyticsPage = lazyWithRetry(() => import('../quant/TradeJournalPerformanceRiskPages.tsx').then((m) => ({ default: m.PerformanceAnalyticsPage })));
const RiskAnalysisPage = lazyWithRetry(() => import('../quant/TradeJournalPerformanceRiskPages.tsx').then((m) => ({ default: m.RiskAnalysisPage })));
const ExperimentsComparisonPage = lazyWithRetry(() => import('../quant/ExperimentsAndRegimePages.tsx').then((m) => ({ default: m.ExperimentsComparisonPage })));
const MarketRegimeDashboardPage = lazyWithRetry(() => import('../quant/ExperimentsAndRegimePages.tsx').then((m) => ({ default: m.MarketRegimeDashboardPage })));
const MarketDataPage = lazyWithRetry(() => import('../quant/MarketDataAndIndicatorsPages.tsx').then((m) => ({ default: m.MarketDataPage })));
const IndicatorsExplorerPage = lazyWithRetry(() => import('../quant/MarketDataAndIndicatorsPages.tsx').then((m) => ({ default: m.IndicatorsExplorerPage })));
const FactorAndSignalsPage = lazyWithRetry(() => import('../quant/FactorAndSignalsPage.tsx').then((m) => ({ default: m.FactorAndSignalsPage })));
const QlibBeiLabPage = lazyWithRetry(() => import('../quant/QlibBeiLabPage.tsx').then((m) => ({ default: m.QlibBeiLabPage })));
const PhysicsSurgeEnginePage = lazyWithRetry(() => import('../quant/PhysicsSurgeEnginePage.tsx').then((m) => ({ default: m.PhysicsSurgeEnginePage })));
const StockForecastPage = lazyWithRetry(() => import('../quant/StockForecastPage.tsx').then((m) => ({ default: m.StockForecastPage })));
const EconophysicsPage = lazyWithRetry(() => import('../EconophysicsPage.tsx'));
const FixedIncomeDerivativesPage = lazyWithRetry(() => import('../FixedIncomeDerivativesPage.tsx').then((m) => ({ default: m.FixedIncomeDerivativesPage })));
const AdvancedQuantitativeIntelligenceLabPage = lazyWithRetry(() => import('../AdvancedQuantitativeIntelligenceLabPage.tsx').then((m) => ({ default: m.AdvancedQuantitativeIntelligenceLabPage })));

const MODULE_03 = UNIFIED_MODULES[2];

type BacktestSubView = 'dsl-backtest' | 'python-backtest' | 'strategy-builder' | 'strategy-library' | 'backtest-detail';
type ValidationSubView =
  | 'optimization'
  | 'walk-forward'
  | 'monte-carlo'
  | 'portfolio-backtest'
  | 'performance'
  | 'risk-analysis'
  | 'trade-journal'
  | 'experiments'
  | 'market-regime'
  | 'factors'
  | 'market-data'
  | 'indicators'
  | 'forecasting';

export function QuantStrategyModulePage({
  initialTab,
  initialSubView,
}: {
  initialTab?: string;
  initialSubView?: string;
} = {}) {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { activeBacktest, latestWalkForward, latestMonteCarlo, activeSymbol, setActiveSymbol } = useQuantLab();
  const { stocks } = useTerminal();

  const [activeTab, setActiveTab] = useState<string>(initialTab || paramTab || 'overview');
  const [backtestSub, setBacktestSub] = useState<BacktestSubView>(
    (initialSubView as BacktestSubView) || 'dsl-backtest'
  );
  const [validationSub, setValidationSub] = useState<ValidationSubView>(
    (initialSubView as ValidationSubView) || 'optimization'
  );
  const [selectedAdapter, setSelectedAdapter] = useState<QuantEngineAdapterId>('QUANT_ENGINE_V2');

  useEffect(() => {
    if (initialTab || paramTab) {
      setActiveTab(initialTab || paramTab || 'overview');
    }
  }, [initialTab, paramTab]);

  useEffect(() => {
    if (initialSubView) {
      if (['dsl-backtest', 'python-backtest', 'strategy-builder', 'strategy-library', 'backtest-detail'].includes(initialSubView)) {
        setBacktestSub(initialSubView as BacktestSubView);
      } else {
        setValidationSub(initialSubView as ValidationSubView);
      }
    }
  }, [initialSubView]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    navigate(nextTab === 'overview' ? '/quant-studio' : `/quant-studio/${nextTab}`);
  };

  const gateInput = useMemo<UnifiedQuantExecutionMetrics>(() => {
    const btMetrics = (activeBacktest as { metrics?: Record<string, number> } | null)?.metrics;
    const wfPerf = (latestWalkForward as { aggregateOosSharpe?: number; walkForwardEfficiencyPct?: number } | null);
    const mcSummary = (latestMonteCarlo as { probabilityOfRuinPct?: number } | null);

    return {
      adapterId: selectedAdapter,
      strategyName: (activeBacktest as { strategyName?: string } | null)?.strategyName || `Strategi Aktif (${activeSymbol})`,
      universe: 'IDX_LQ45',
      totalReturnPct: btMetrics?.totalReturnPct ?? 18.4,
      cagrPct: btMetrics?.cagrPct ?? 14.2,
      sharpeRatio: btMetrics?.sharpeRatio ?? 1.18,
      sortinoRatio: btMetrics?.sortinoRatio ?? 1.45,
      maxDrawdownPct: btMetrics?.maxDrawdownPct ?? -14.8,
      winRatePct: btMetrics?.winRatePct ?? 56.0,
      numTrades: btMetrics?.numTrades ?? 28,
      outOfSampleSharpe: wfPerf?.aggregateOosSharpe ?? (latestWalkForward ? 0.84 : null),
      walkForwardEfficiencyPct: wfPerf?.walkForwardEfficiencyPct ?? (latestWalkForward ? 68 : null),
      monteCarloRuinProbPct: mcSummary?.probabilityOfRuinPct ?? (latestMonteCarlo ? 4.2 : null),
      assumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
    };
  }, [activeBacktest, latestWalkForward, latestMonteCarlo, selectedAdapter, activeSymbol]);

  const gateResult = useMemo(() => evaluateStrategyDeploymentGate(gateInput), [gateInput]);

  const symbolToolbar = (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] font-mono text-[var(--wt-muted)]">Ticker Uji:</span>
      <select
        value={activeSymbol}
        onChange={(e) => setActiveSymbol(e.target.value)}
        className="wt-input !h-7 !py-0 !px-2 !text-[11px] font-mono"
        aria-label="Pilih ticker kuantitatif"
      >
        {stocks.slice(0, 80).map((s) => (
          <option key={s.symbol} value={s.symbol}>
            {s.symbol}
          </option>
        ))}
      </select>
    </div>
  );

  const deckContext = useMemo(() => {
    const activeTabLabel = MODULE_03.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;
    return buildQuantStrategyDeckContext({
      activeTab,
      activeTabLabel,
      symbol: activeSymbol,
      activeBacktest: activeBacktest as any,
      latestWalkForward: latestWalkForward as any,
      latestMonteCarlo: latestMonteCarlo as any,
    });
  }, [activeTab, activeSymbol, activeBacktest, latestWalkForward, latestMonteCarlo]);

  return (
    <ModuleWorkspaceShell
      module={MODULE_03}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      rightToolbar={symbolToolbar}
      deckContext={deckContext}
    >
      {activeTab === 'overview' && (
        <div className="space-y-3">
          <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[var(--wt-blue-text)]" />
                <h2 className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)]">
                  Quant Execution Core — Kontrak Standar BEI &amp; Pemisahan Metodologi Ilmiah
                </h2>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[10.5px] font-mono">
                <span className="px-2 py-0.5 rounded bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                  Lot: {CANONICAL_IDX_EXECUTION_ASSUMPTIONS.lotSize} lbr
                </span>
                <span className="px-2 py-0.5 rounded bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                  Fee Beli/Jual: {(CANONICAL_IDX_EXECUTION_ASSUMPTIONS.buyFeePct * 100).toFixed(2)}% /{' '}
                  {(CANONICAL_IDX_EXECUTION_ASSUMPTIONS.sellFeePct * 100).toFixed(2)}%
                </span>
                <span className="px-2 py-0.5 rounded bg-[var(--wt-elevated)] border border-[var(--wt-border)]">
                  Slippage: {(CANONICAL_IDX_EXECUTION_ASSUMPTIONS.slippagePct * 100).toFixed(2)}% ·{' '}
                  {CANONICAL_IDX_EXECUTION_ASSUMPTIONS.settlementCycle}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {QUANT_ENGINE_ADAPTERS.map((eng) => {
                const selected = selectedAdapter === eng.id;
                const tabLink =
                  eng.id === 'LEGACY_PYTHON_BACKTESTER' || eng.id === 'QUANT_ENGINE_V2'
                    ? 'backtesting'
                    : eng.id === 'QLIB_BEI_LGBM'
                      ? 'qlib'
                      : eng.id === 'PHYSICS_SURGE_ENGINE'
                        ? 'physics'
                        : eng.id === 'ECONOPHYSICS_ABM'
                          ? 'econophysics'
                          : 'algo';
                return (
                  <div
                    key={eng.id}
                    onClick={() => setSelectedAdapter(eng.id)}
                    className={`wt-bento-tile ${selected ? 'wt-bento-rim-cyan border-[var(--wt-blue-text)]/55 bg-[var(--wt-blue-soft)]' : 'wt-bento-rim-violet hover:border-[var(--wt-blue-text)]/40'} cursor-pointer p-2.5 flex flex-col justify-between gap-1.5`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--wt-text)]">{eng.label}</span>
                        <span className="px-1.5 py-0.5 rounded-md text-[9.5px] font-mono bg-[var(--wt-surface)] border border-[var(--wt-border)] text-[var(--wt-muted)]">
                          {eng.executionBackend}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-mono text-[var(--wt-blue-text)] mt-0.5">
                        {eng.methodologyFamily}
                      </div>
                      <p className="text-[11px] text-[var(--wt-muted)] mt-1 leading-snug">{eng.scientificDistinction}</p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTabChange(tabLink);
                      }}
                      className="text-left text-[11px] font-semibold text-[var(--wt-blue-text)] hover:underline whitespace-nowrap shrink-0"
                    >
                      Buka Engine →
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--wt-blue-text)]" />
                <div>
                  <h3 className="font-heading text-sm font-semibold text-[var(--wt-text)]">
                    Gerbang Risiko Deployment Strategi — {gateInput.strategyName}
                  </h3>
                  <p className="text-xs text-[var(--wt-muted)]">
                    Strategi tidak boleh dipromosikan ke Meja Paper/Algo tanpa melewati validasi statistik, OOS &amp; Monte Carlo.
                  </p>
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-lg font-mono text-xs font-bold border ${
                  gateResult.gateStatus === 'PASSED'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : gateResult.gateStatus === 'CONDITIONAL_REVIEW'
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                      : 'bg-rose-500/10 text-rose-400 border-rose-500/30'
                }`}
              >
                {gateResult.gateStatus} · Skor {gateResult.score}/100
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {gateResult.checks.map((chk) => (
                <div
                  key={chk.ruleId}
                  className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] flex items-start gap-2"
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--wt-positive)] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-4 h-4 text-[var(--wt-negative)] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 text-xs">
                    <div className="font-medium text-[var(--wt-text)]">{chk.label}</div>
                    <div className="font-mono text-[11px] text-[var(--wt-muted)]">
                      Aktual: {chk.actualValue} · Syarat: {chk.threshold}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {gateResult.blockingReasons.length > 0 && (
              <div className="p-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs text-amber-300 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Aksi lanjutan diperlukan:</span> {gateResult.blockingReasons.join(' ')}
                </div>
              </div>
            )}
          </div>

          <ActivePortfolioSignalBridge mode="QUANT_STRATEGY" />

          <AutonomousAgentPanel />

          <FactorAttributionMatrix />

          <InstitutionalOrderRoutingPanel />

          <StockOpportunityPanel perspective="QUANT_STRATEGY" limit={6} compact />
        </div>
      )}

      {activeTab !== 'overview' && (
        <Suspense fallback={<TableSkeleton rows={6} cols={4} />}>
          {activeTab === 'technical' && <TechnicalPage />}
          {activeTab === 'econometrics' && <QuantLabPage />}

          {activeTab === 'backtesting' && (
            <div className="space-y-3">
              <div className="wt-glass rounded-xl border border-[var(--wt-border)] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { id: 'dsl-backtest' as const, label: 'Quant Engine V2 (Backtest DSL)' },
                    { id: 'python-backtest' as const, label: 'Backtester Multi-Aset Python' },
                    { id: 'strategy-builder' as const, label: 'Pembuat Strategi DSL' },
                    { id: 'strategy-library' as const, label: 'Pustaka Strategi' },
                  ].map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setBacktestSub(b.id)}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors ${
                        backtestSub === b.id
                          ? 'bg-[var(--wt-blue-fill)] text-white'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                      }`}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-[var(--wt-muted)]">
                  Status Gerbang Risiko: {gateResult.gateStatus} ({gateResult.score}%)
                </span>
              </div>

              {backtestSub === 'dsl-backtest' && <BacktestingDashboardPage />}
              {backtestSub === 'python-backtest' && <BacktestBuilderPage />}
              {backtestSub === 'strategy-builder' && <StrategyBuilderPage />}
              {backtestSub === 'strategy-library' && <StrategyLibraryPage />}
              {backtestSub === 'backtest-detail' && <BacktestDetailPage />}
            </div>
          )}

          {activeTab === 'validation' && (
            <div className="space-y-3">
              <div className="wt-glass rounded-xl border border-[var(--wt-border)] px-3 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar">
                {[
                  { id: 'forecasting' as const, label: 'Peramalan Saham' },
                  { id: 'optimization' as const, label: 'Optimasi' },
                  { id: 'walk-forward' as const, label: 'Walk-Forward' },
                  { id: 'monte-carlo' as const, label: 'Monte Carlo' },
                  { id: 'portfolio-backtest' as const, label: 'Backtest Portofolio' },
                  { id: 'performance' as const, label: 'Analitik Performa' },
                  { id: 'risk-analysis' as const, label: 'Analisis Risiko' },
                  { id: 'trade-journal' as const, label: 'Jurnal Transaksi' },
                  { id: 'experiments' as const, label: 'Perbandingan Eksperimen' },
                  { id: 'market-regime' as const, label: 'Rezim Pasar' },
                  { id: 'factors' as const, label: 'Faktor & Sinyal' },
                  { id: 'market-data' as const, label: 'Data Pasar' },
                  { id: 'indicators' as const, label: 'Indikator Teknikal' },
                ].map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setValidationSub(v.id)}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                      validationSub === v.id
                        ? 'bg-[var(--wt-blue-fill)] text-white'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              {validationSub === 'optimization' && <OptimizationPage />}
              {validationSub === 'walk-forward' && <WalkForwardPage />}
              {validationSub === 'monte-carlo' && <MonteCarloPage />}
              {validationSub === 'portfolio-backtest' && <PortfolioBacktestPage />}
              {validationSub === 'performance' && <PerformanceAnalyticsPage />}
              {validationSub === 'risk-analysis' && <RiskAnalysisPage />}
              {validationSub === 'trade-journal' && <TradeJournalPage />}
              {validationSub === 'experiments' && <ExperimentsComparisonPage />}
              {validationSub === 'market-regime' && <MarketRegimeDashboardPage />}
              {validationSub === 'factors' && <FactorAndSignalsPage />}
              {validationSub === 'market-data' && <MarketDataPage />}
              {validationSub === 'indicators' && <IndicatorsExplorerPage />}
              {validationSub === 'forecasting' && <StockForecastPage />}
            </div>
          )}

          {activeTab === 'qlib' && <QlibBeiLabPage />}
          {activeTab === 'physics' && <PhysicsSurgeEnginePage />}
          {activeTab === 'advanced-quant-lab' && <AdvancedQuantitativeIntelligenceLabPage />}
          {activeTab === 'econophysics' && <EconophysicsPage />}
          {activeTab === 'fixed-income' && <FixedIncomeDerivativesPage />}
        </Suspense>
      )}
    </ModuleWorkspaceShell>
  );
}
