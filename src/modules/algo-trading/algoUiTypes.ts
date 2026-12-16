import type {
  AlgoAuditLogEntry,
  AlgoBacktestResult,
  AlgoCorporateAction,
  AlgoDataAuditReport,
  AlgoModuleConfig,
  AlgoOhlcvBar,
  AlgoPaperPosition,
  AlgoPaperProposal,
  AlgoPaperReconciliationSnapshot,
  AlgoPaperSignalCycle,
  AlgoRiskMandate,
  AlgoScreeningConfig,
  AlgoScreeningItem,
  AlgoSignalCategory,
  AlgoSignalOutput,
  AlgoStrategyDefinition,
  AlgoValidationVerdict,
  ScreeningBucket,
} from '../../lib/algoTradingTypes.ts';

export interface AlgoOverviewResponse {
  asOf: string;
  config: AlgoModuleConfig;
  mandate: AlgoRiskMandate;
  marketOverview: {
    benchmark: {
      symbol: string;
      name: string;
      close: number | null;
      changePct: number;
      priceDate: string | null;
      sourceProvider: string;
      sparkline: Array<{ date: string; close: number }>;
    };
    breadth: {
      advancers: number;
      decliners: number;
      unchanged: number;
      totalActive: number;
      advanceRatioPct: number;
    };
    totalTradingValueIdr: number;
    totalVolume: number;
    marketVolatilityPct: number | null;
    feedStatus: 'LIVE' | 'DELAYED' | 'HISTORICAL' | 'INCOMPLETE';
    latestDate: string | null;
    sectorRanking: Array<{
      sector: string;
      avgChangePct: number;
      stocksCount: number;
      tradingValueIdr: number;
    }>;
  };
  strategies: AlgoStrategyDefinition[];
  experimentsCount: number;
  recentExperiments: Array<{
    experimentId: string;
    reproducibilityHash: string;
    createdAt: string;
    ticker: string;
    strategyId: string;
    strategyName: string;
    strategyVersion: string;
    simulationMode: 'EVENT_DRIVEN' | 'VECTORIZED';
    isReturnPct: number;
    oosReturnPct: number;
    maxDrawdownPct: number;
    sharpeRatio: number;
    totalTrades: number;
    overfittingLevel: 'LOW' | 'MODERATE' | 'HIGH';
    verdict: AlgoValidationVerdict;
  }>;
  paperTrading: {
    positions: AlgoPaperPosition[];
    paperCashIdr: number;
    positionsValueIdr: number;
    totalEquityIdr: number;
    peakEquityIdr: number;
    drawdownPct: number;
    totalExposurePct: number;
    realizedPnlIdr: number;
    sectorExposurePct: Record<string, number>;
    pendingProposalsCount: number;
    proposals: AlgoPaperProposal[];
    reconciliationHistory: AlgoPaperReconciliationSnapshot[];
    paperSignalCycles: AlgoPaperSignalCycle[];
  };
  kpi: {
    dataQuality: {
      freshnessStatus: string;
      coveragePct: number;
      validEquities: number;
      totalUniverse: number;
    };
    research: {
      totalExperiments: number;
      passedOosCount: number;
      oosPassRatePct: number | null;
      registeredStrategies: number;
    };
    execution: {
      totalPaperOrders: number;
      pendingApproval: number;
      rejectedProposals: number;
      avgActualSlippageBps: number | null;
    };
    safety: {
      killSwitchActive: boolean;
      brokerIntegration: string;
      liveTradingEnabled: boolean;
      ownerMandateConfirmed: boolean;
      auditLogEntries: number;
      unauthorizedOrderAttempts: number;
    };
  };
  auditLog: AlgoAuditLogEntry[];
  prompts: {
    masterSystemPrompt: string;
    operationalPrompts: Record<string, string>;
  };
}

export interface AlgoScreeningResponse {
  asOf: string;
  config: AlgoScreeningConfig;
  summary: {
    totalScanned: number;
    eligibleCount: number;
    watchlistCount: number;
    excludedCount: number;
    byBucket: Record<ScreeningBucket, number>;
  };
  items: AlgoScreeningItem[];
}

export interface AlgoStockSignalResponse {
  found: boolean;
  stock: {
    ticker: string;
    name: string;
    exchange: string;
    sector: string;
    listingStatus?: string;
    close: number;
    changePct: number;
    volume: number;
    tradingValue: number;
    marketCap: number | null;
    priceDate: string | null;
    sourceProvider: string;
    fundamentals: {
      per: number | null;
      pbv: number | null;
      roePct: number | null;
      der: number | null;
      dividendYieldPct: number | null;
    };
  };
  audit: AlgoDataAuditReport;
  indicators: {
    ma20: number | null;
    ma50: number | null;
    rsi14: number | null;
    adx14: number | null;
    atr14: number | null;
    zScore20: number | null;
    bbUpper: number | null;
    bbLower: number | null;
    avgDailyValueIdr: number;
    volRatio: number;
    ret20dPct: number | null;
    rsVsIhsgPct: number | null;
    annualizedVolPct: number | null;
  };
  signal: AlgoSignalOutput;
  corporateActions: AlgoCorporateAction[];
  chart: {
    bars: AlgoOhlcvBar[];
    overlays: {
      sma20: Array<number | null>;
      sma50: Array<number | null>;
      bbUpper: Array<number | null>;
      bbLower: Array<number | null>;
      atr14: Array<number | null>;
    };
  };
  existingPosition: AlgoPaperPosition | null;
  latestExperiment: {
    experimentId: string;
    verdict: AlgoValidationVerdict;
    oosReturnPct: number;
    oosTrades: number;
  } | null;
}

export interface AlgoAiResearchResponse {
  mode: string;
  provider: string;
  model: string;
  generatedAt: string;
  markdown: string;
  groundedSummary: Record<string, unknown>;
}

export function signalTone(signal: AlgoSignalCategory): 'positive' | 'negative' | 'warning' | 'info' | 'neutral' {
  switch (signal) {
    case 'BUY':
      return 'positive';
    case 'SELL':
    case 'RISK BLOCKED':
      return 'negative';
    case 'DATA INSUFFICIENT':
      return 'warning';
    case 'WATCHLIST':
    case 'HOLD':
      return 'info';
    default:
      return 'neutral';
  }
}

export function getDataQualityLabel(score: number): 'BAGUS' | 'CUKUP' | 'LEMAH' {
  if (score >= 80) return 'BAGUS';
  if (score >= 60) return 'CUKUP';
  return 'LEMAH';
}

export function verdictTone(verdict: AlgoValidationVerdict): 'positive' | 'negative' | 'warning' | 'info' | 'neutral' {
  switch (verdict) {
    case 'PASS FOR PAPER TRADING':
      return 'positive';
    case 'REJECT':
    case 'INVALID BACKTEST':
      return 'negative';
    case 'REVISE':
    case 'PAUSE':
    case 'INCONCLUSIVE':
      return 'warning';
    case 'NEEDS MORE VALIDATION':
      return 'info';
    default:
      return 'neutral';
  }
}

export function dataStatusTone(status: string): 'positive' | 'warning' | 'negative' | 'info' {
  if (status === 'LIVE' || status === 'VALID') return 'positive';
  if (status === 'DELAYED') return 'info';
  if (status === 'HISTORICAL') return 'warning';
  return 'negative';
}

export const ALGO_MERMAID_DIAGRAMS = [
  {
    id: 'module-position',
    title: '01. Posisi Modul & Pemisahan Kewenangan (Section 2)',
    description: 'Arsitektur terisolasi dengan pemisahan ketat antara AI Research, Strategy Engine, Risk Engine, Human Approval Gate, Broker Adapter (Nonaktif Default), dan Audit Log.',
    code: `flowchart TB
    A["OWNER / INVESTOR"] --> B["ALGORITHMIC TRADING MODULE"]
    B --> C["Market Data Engine"]
    B --> D["Quant Research Engine"]
    B --> E["Strategy Engine"]
    B --> F["Backtesting & Validation"]
    B --> G["Risk Management Engine"]
    B --> H["Signal & Decision Engine"]
    H --> I["Dashboard & Reports"]
    H --> J["Human Approval Gate"]
    J --> K["Broker Integration - Disabled Default"]
    K --> L["Order & Execution Monitor"]
    L --> M["Audit Log (Append-Only)"]
    C --> M
    D --> M
    E --> M
    F --> M
    G --> M`,
  },
  {
    id: 'research-lifecycle',
    title: '02. Strategy Research Lifecycle (Section 6)',
    description: 'Siklus riset anti-overfitting: Hypothesis Registration -> Data Audit -> In-Sample -> Purge/Embargo -> Out-of-Sample & Walk-Forward -> Paper Trading -> Human Approval.',
    code: `flowchart TD
    A["Research Question"] --> B["Data Audit"]
    B --> C{"Data Valid?"}
    C -- "No" --> D["Reject / Repair Dataset"]
    D --> B
    C -- "Yes" --> E["Define Hypothesis"]
    E --> F["Specify Rules & Parameters"]
    F --> G["Baseline Backtest"]
    G --> H["Cost & Slippage Model"]
    H --> I["Out-of-Sample / Walk Forward"]
    I --> J["Robustness & Stress Test"]
    J --> K{"Pass Governance?"}
    K -- "No" --> L["Reject / Revise with New Experiment ID"]
    K -- "Yes" --> M["Paper Trading"]
    M --> N{"Live Monitoring Stable?"}
    N -- "No" --> O["Pause / Investigate"]
    N -- "Yes" --> P["Human Approval for Limited Deployment"]
    P --> Q["Continuous Monitoring"]`,
  },
  {
    id: 'risk-gate',
    title: '03. Sequential Risk Gate & Circuit Breaker (Section 8.2)',
    description: 'Setiap kandidat sinyal wajib lulus validasi data, position sizing, likuiditas, exposure saham/sektor/total, drawdown, dan human approval.',
    code: `flowchart TD
    A["Candidate Signal"] --> B["Validate Data & Timestamp"]
    B --> C{"Data Fresh & Valid?"}
    C -- "No" --> X["BLOCK: DATA INSUFFICIENT"]
    C -- "Yes" --> D["Calculate Position Size (IDX Lot)"]
    D --> E["Check Liquidity & Spread"]
    E --> F["Check Portfolio & Sector Exposure"]
    F --> G["Check Drawdown & Circuit Breakers"]
    G --> H{"All Checks Pass?"}
    H -- "No" --> Y["BLOCK: RISK BLOCKED"]
    H -- "Yes" --> I["Create Trade Proposal"]
    I --> J["Human Approval Gate"]
    J --> K["Paper Execution / Broker Optional"]`,
  },
  {
    id: 'strategy-loop',
    title: '04. Alur Proses Strategi & Feedback Audit (Section 10 & 11.5)',
    description: 'Siklus tertutup dari Market Data BEI hingga Performance Monitoring dan evaluasi drift.',
    code: `flowchart LR
    A["BEI Stock Universe"] --> B["Screening 6 Kategori"]
    B --> C["Data Audit & Corporate Action"]
    C --> D["Indicators & Features"]
    D --> E["Strategy Rules"]
    E --> F["Risk Gate"]
    F --> G["Signal JSON + Proposal"]
    G --> H["Human Approval"]
    H --> I["Paper Execution & Audit Log"]
    I --> D`,
  },
];

export const IDX_COMPLIANCE_CHECKLIST = [
  {
    item: 'Cakupan Aset Saham Saja (Equity-Only Guard)',
    authority: 'Blueprint §1.1 & BEI',
    status: 'ENFORCED',
    note: 'Sistem menolak otomatis crypto, forex, komoditas, obligasi, dan derivatif; IHSG hanya dipakai sebagai benchmark.',
  },
  {
    item: 'Aturan Lot Size (100 lembar) & Fraksi Harga (Tick Size BEI)',
    authority: 'Bursa Efek Indonesia (IDX)',
    status: 'ENFORCED',
    note: 'Position sizing otomatis dibulatkan ke kelipatan 100 lembar dan harga entry/stop/target mengikuti 5 jenjang fraksi harga BEI.',
  },
  {
    item: 'Struktur Biaya & Pajak Transaksi Saham Indonesia',
    authority: 'BEI / Broker / DJP',
    status: 'CONFIGURABLE',
    note: 'Default fee beli 0,15% dan fee jual + PPh final 0,25% dapat disesuaikan dengan jadwal biaya broker aktual owner.',
  },
  {
    item: 'Larangan Manipulasi Pasar (Anti-Spoofing/Layering/Wash Trading)',
    authority: 'OJK / UU P2SK & Pasar Modal',
    status: 'ENFORCED',
    note: 'Master System Prompt dan Strategy Engine melarang keras strategi manipulatif atau frekuensi order semu.',
  },
  {
    item: 'Short Selling Tidak Diasumsikan Tersedia Secara Bebas',
    authority: 'BEI / KSEI',
    status: 'ENFORCED',
    note: 'Paper Trading dan Backtest hanya mengeksekusi transaksi long-only pada saham yang dimiliki sesuai aturan bursa domestik.',
  },
  {
    item: 'Broker Integration & Live Execution Terkunci Nonaktif',
    authority: 'Blueprint §2.1 & §12.3',
    status: 'LOCKED_OFF',
    note: 'Tidak ada kredensial broker di frontend. Live trading membutuhkan tinjauan hukum/OJK, API broker resmi berizin, dan otorisasi dua langkah.',
  },
];

export const ROADMAP_PHASES = [
  {
    phase: 'Phase 1',
    title: 'Research Foundation',
    status: 'ACTIVE',
    items: ['Semesta saham BEI', 'Historical OHLCV & Validasi Data', 'Indikator teknikal reproducible', 'Screening 6 kategori', 'Dashboard Market Overview'],
  },
  {
    phase: 'Phase 2',
    title: 'Strategy Lab',
    status: 'ACTIVE',
    items: ['Strategy Registry berversi', 'Trend Following, Momentum, Mean Reversion, Breakout, Sector Rotation', 'Baseline Backtesting', 'Benchmark IHSG Comparison'],
  },
  {
    phase: 'Phase 3',
    title: 'Validation & Risk Engine',
    status: 'ACTIVE',
    items: ['In-Sample / Embargo / Out-of-Sample', 'Walk-Forward & Sensitivity', 'Model Fee, Pajak, Spread & Slippage', '8-Step Risk Gate & Audit Trail'],
  },
  {
    phase: 'Phase 4',
    title: 'Paper Trading & Approval',
    status: 'ACTIVE',
    items: ['Signal Engine JSON Standar', 'Human Approval Gate + Idempotency Key', 'Simulated Paper Orders & Slippage Monitor', 'Emergency Kill Switch'],
  },
  {
    phase: 'Phase 5',
    title: 'Controlled Broker Integration',
    status: 'LOCKED_OPTIONAL',
    items: ['API Broker Resmi Berizin OJK/BEI', 'Least-Privilege Scope & Secret Manager', 'Two-Step Live Activation', 'Position Reconciliation Broker'],
  },
  {
    phase: 'Phase 6',
    title: 'Advanced Quant Intelligence',
    status: 'ROADMAP',
    items: ['Regime Detection Adaptif', 'ML Feature Research Terkalibrasi', 'Multi-Strategy Ensemble', 'Automated Drift & Anomaly Surveillance'],
  },
];
