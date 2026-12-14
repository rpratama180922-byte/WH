import { IDX_MARKET_RULES } from '../phase2Quantitative.ts';

/**
 * Shared Core Service 07:
 * Quant Execution Core — standardizes execution assumptions, BEI trading rules,
 * engine adapter contracts, and pre-deployment risk & validation gating.
 */

export type QuantEngineAdapterId =
  | 'LEGACY_PYTHON_BACKTESTER'
  | 'QUANT_ENGINE_V2'
  | 'QLIB_BEI_LGBM'
  | 'PHYSICS_SURGE_ENGINE'
  | 'ECONOPHYSICS_ABM'
  | 'ALGO_TRADING_DESK';

export interface StandardExecutionAssumptions {
  lotSize: number;
  buyFeePct: number;
  sellFeePct: number;
  slippagePct: number;
  settlementCycle: 'T+2';
  corporateActionAdjusted: boolean;
  lookaheadGuardEnforced: boolean;
}

export const CANONICAL_IDX_EXECUTION_ASSUMPTIONS: StandardExecutionAssumptions = {
  lotSize: IDX_MARKET_RULES.lotSize,
  buyFeePct: IDX_MARKET_RULES.defaultBuyFeePct,
  sellFeePct: IDX_MARKET_RULES.defaultSellFeePct,
  slippagePct: 0.001,
  settlementCycle: IDX_MARKET_RULES.settlementCycle,
  corporateActionAdjusted: true,
  lookaheadGuardEnforced: true,
};

export interface QuantEngineAdapterSpec {
  id: QuantEngineAdapterId;
  label: string;
  methodologyFamily: string;
  scientificDistinction: string;
  executionBackend: 'PYTHON' | 'TYPESCRIPT' | 'HYBRID';
  defaultAssumptions: StandardExecutionAssumptions;
}

export const QUANT_ENGINE_ADAPTERS: QuantEngineAdapterSpec[] = [
  {
    id: 'LEGACY_PYTHON_BACKTESTER',
    label: 'Python Multi-Asset Backtester',
    methodologyFamily: 'Rule & Factor Backtesting',
    scientificDistinction: 'Simulasi portofolio multi-saham berbasis Python dengan kontribusi bulanan & Walk-Forward dasar.',
    executionBackend: 'PYTHON',
    defaultAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  },
  {
    id: 'QUANT_ENGINE_V2',
    label: 'Quant Engine V2 (Strategy DSL)',
    methodologyFamily: 'Event-Driven Next-Bar OHLCV Simulation',
    scientificDistinction: 'Eksekusi sinyal DSL IF/AND/OR/NOT bar-by-bar, optimasi grid/Bayesian, Walk-Forward IS/OOS & Monte Carlo bootstrap.',
    executionBackend: 'HYBRID',
    defaultAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  },
  {
    id: 'QLIB_BEI_LGBM',
    label: 'Microsoft Qlib BEI (Alpha158/360)',
    methodologyFamily: 'Cross-Sectional ML Factor Mining & Top-K Dropout',
    scientificDistinction: 'Ekstraksi 158–360 fitur time-series & pelatihan LightGBM untuk ranking cross-sectional maksimal 50 emiten pilihan manual.',
    executionBackend: 'PYTHON',
    defaultAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  },
  {
    id: 'PHYSICS_SURGE_ENGINE',
    label: 'Physics Surge Prediction Engine',
    methodologyFamily: 'Econophysics Thermodynamics & Criticality',
    scientificDistinction: 'Mengukur energi pasar, entropi Shannon, Hurst exponent, criticality & Hawkes intensity.',
    executionBackend: 'PYTHON',
    defaultAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  },
  {
    id: 'ECONOPHYSICS_ABM',
    label: 'Econophysics Network & ABM Lab',
    methodologyFamily: 'Complex Systems, RMT & Agent-Based Modeling',
    scientificDistinction: 'MF-DFA multifractal, Random Matrix Theory eigenvalue cleaning & simulasi perilaku agen.',
    executionBackend: 'TYPESCRIPT',
    defaultAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  },
  {
    id: 'ALGO_TRADING_DESK',
    label: 'Algorithmic Trading Governance Desk',
    methodologyFamily: 'Systematic Signal Execution & Kill-Switch Governance',
    scientificDistinction: 'Manajemen mandat risiko harian, deteksi sinyal eksekusi & approval paper trading.',
    executionBackend: 'TYPESCRIPT',
    defaultAssumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  },
];

export interface UnifiedQuantExecutionMetrics {
  adapterId: QuantEngineAdapterId;
  strategyName: string;
  universe: string;
  totalReturnPct: number;
  cagrPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  maxDrawdownPct: number;
  winRatePct: number;
  numTrades: number;
  outOfSampleSharpe?: number | null;
  walkForwardEfficiencyPct?: number | null;
  monteCarloRuinProbPct?: number | null;
  assumptions: StandardExecutionAssumptions;
}

export interface StrategyDeploymentGateResult {
  approvedForPaperDeployment: boolean;
  gateStatus: 'PASSED' | 'CONDITIONAL_REVIEW' | 'BLOCKED';
  score: number;
  checks: Array<{
    ruleId: string;
    label: string;
    passed: boolean;
    actualValue: string;
    threshold: string;
  }>;
  blockingReasons: string[];
}

export function evaluateStrategyDeploymentGate(
  metrics: UnifiedQuantExecutionMetrics
): StrategyDeploymentGateResult {
  const maxDdMag = Math.abs(metrics.maxDrawdownPct);
  const oosSharpe = metrics.outOfSampleSharpe ?? null;
  const wfEff = metrics.walkForwardEfficiencyPct ?? null;
  const mcRuin = metrics.monteCarloRuinProbPct ?? null;

  const checks = [
    {
      ruleId: 'GATE_MIN_TRADES',
      label: 'Kecukupan Sampel Transaksi',
      passed: metrics.numTrades >= 15,
      actualValue: `${metrics.numTrades} transaksi`,
      threshold: '>= 15 transaksi',
    },
    {
      ruleId: 'GATE_SHARPE_MIN',
      label: 'Minimum Risk-Adjusted Sharpe',
      passed: metrics.sharpeRatio >= 0.75,
      actualValue: metrics.sharpeRatio.toFixed(2),
      threshold: '>= 0.75',
    },
    {
      ruleId: 'GATE_MAX_DD',
      label: 'Batas Maksimum Drawdown Historis',
      passed: maxDdMag <= 25,
      actualValue: `-${maxDdMag.toFixed(1)}%`,
      threshold: '<= 25.0%',
    },
    {
      ruleId: 'GATE_WALK_FORWARD',
      label: 'Validasi Out-of-Sample / Walk-Forward',
      passed: oosSharpe !== null ? oosSharpe >= 0.4 && (wfEff === null || wfEff >= 50) : false,
      actualValue: oosSharpe !== null ? `OOS Sharpe ${oosSharpe.toFixed(2)}` : 'Belum diuji OOS',
      threshold: 'OOS Sharpe >= 0.40 & WF >= 50%',
    },
    {
      ruleId: 'GATE_MONTE_CARLO',
      label: 'Ketahanan Monte Carlo (Risk of Ruin)',
      passed: mcRuin !== null ? mcRuin <= 15 : false,
      actualValue: mcRuin !== null ? `${mcRuin.toFixed(1)}%` : 'Belum diuji MC',
      threshold: '<= 15.0% Risk of Ruin',
    },
    {
      ruleId: 'GATE_EXECUTION_COST',
      label: 'Kepatuhan Biaya & Lot BEI Standar',
      passed:
        metrics.assumptions.lotSize === 100 &&
        metrics.assumptions.buyFeePct >= 0.0015 &&
        metrics.assumptions.sellFeePct >= 0.0025 &&
        metrics.assumptions.lookaheadGuardEnforced,
      actualValue: `Lot ${metrics.assumptions.lotSize}, Fee ${(metrics.assumptions.buyFeePct * 100).toFixed(2)}%/${(metrics.assumptions.sellFeePct * 100).toFixed(2)}%`,
      threshold: 'Lot 100, Fee >= 0.15%/0.25%, No Lookahead',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const blockingReasons = checks
    .filter((c) => !c.passed)
    .map((c) => `${c.label} gagal (${c.actualValue}; syarat ${c.threshold}).`);

  const score = Math.round((passedCount / checks.length) * 100);
  const approvedForPaperDeployment = checks.every((c) => c.passed);
  const gateStatus: StrategyDeploymentGateResult['gateStatus'] = approvedForPaperDeployment
    ? 'PASSED'
    : passedCount >= 4
      ? 'CONDITIONAL_REVIEW'
      : 'BLOCKED';

  return {
    approvedForPaperDeployment,
    gateStatus,
    score,
    checks,
    blockingReasons,
  };
}
