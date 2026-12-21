import React, { useEffect, useRef, useState } from 'react';
import { loadEChartsCore, type ECharts, type EChartsCoreOption } from '../../lib/echartsLoader.ts';
import type {
  EconoAbmParams,
  EconoAuditLogEntry,
  EconoExperimentRecord,
} from '../../lib/econophysicsTypes.ts';

export type EconoPromptMode = 'SINGLE_STOCK' | 'FULL_MARKET' | 'REGIME_SHIFT' | 'STOCK_NETWORK';

export type EconoTabId =
  | 'overview-distribution'
  | 'scaling-complexity'
  | 'correlation-network'
  | 'regime-instability'
  | 'microstructure-abm'
  | 'report-ai'
  | 'governance-architecture';

export interface EconoLiquidTicker {
  ticker: string;
  name: string;
  sector: string;
  listingStatus: string;
  close: number;
  changePct: number;
  tradingValueIdr: number;
  priceDate: string | null;
}

export interface EconoOverviewResponse {
  asOf: string;
  moduleMeta: {
    name: string;
    version: string;
    scope: string;
    mode: string;
    exchange: string;
    benchmarkSymbol: string;
    autoTradingSignalsDisabled: boolean;
    orderBookL2Status: string;
  };
  marketSummary: {
    totalEquitiesTracked: number;
    equitiesWithPrices: number;
    sectorCount: number;
    latestPriceDate: string | null;
    benchmarkClose: number | null;
    benchmarkChangePct: number;
    benchmarkBarsCount: number;
  };
  topLiquidTickers: EconoLiquidTicker[];
  dataKpis: {
    completenessPct: number;
    timestampConsistencyPct: number;
    corporateActionCoverage: string;
    dataFreshnessLabel: string;
    reproducibilityRatePct: number;
    experimentsLoggedCount: number;
  };
  experiments: EconoExperimentRecord[];
  auditLog: EconoAuditLogEntry[];
  defaultAbmParams: EconoAbmParams;
  masterPrompt: string;
  operationalPrompts: Record<EconoPromptMode, string>;
}

export interface EconoObiResult {
  valid: boolean;
  obi: number | null;
  interpretation: string;
}

export interface EconoRiskHandoffPayload {
  handoffSchemaVersion: string;
  sourceModule: string;
  tradingSignalIncluded: boolean;
  warning: string;
  ticker: string;
  exchange: string;
  datasetVersion: string;
  dataStatus: string;
  asOf: string | null;
  riskContext: {
    annualizedVolPct: number;
    tailClassification: string;
    excessKurtosis: number;
    hillTailIndexAlpha: number | null;
    volatilityClusteringDetected: boolean;
    hurstConsensus: number | null;
    permutationEntropy: number | null;
    currentRegime: string;
    bubbleAnomalyStatus: string;
    downsideTailCoMovementPct: number | null;
    liquidityRegime: string;
    orderBookL2Status: string;
  };
}

export interface EconoAiResearchResponse {
  asOf: string;
  mode: EconoPromptMode;
  ticker: string;
  experimentId: string;
  datasetVersion: string;
  provider: string;
  model: string;
  analysisMarkdown: string;
  structuredStockReport: string;
}

export const ECONO_TABS: Array<{ id: EconoTabId; label: string; shortLabel: string }> = [
  { id: 'overview-distribution', label: 'Overview & Stylized Facts', shortLabel: 'Distribusi' },
  { id: 'scaling-complexity', label: 'Scaling, MF-DFA & Entropi', shortLabel: 'Scaling' },
  { id: 'correlation-network', label: 'Korelasi, RMT & Jaringan', shortLabel: 'RMT & Jaringan' },
  { id: 'regime-instability', label: 'Rezim, Herding & Bubble', shortLabel: 'Rezim & Bubble' },
  { id: 'microstructure-abm', label: 'Mikrostruktur & Simulasi ABM', shortLabel: 'ABM & Amihud' },
  { id: 'report-ai', label: 'Laporan Riset & AI Lab', shortLabel: 'Laporan & AI' },
  { id: 'governance-architecture', label: 'Arsitektur & Tata Kelola', shortLabel: 'Tata Kelola' },
];

export const ECONO_MERMAID_DIAGRAMS: Array<{
  id: string;
  title: string;
  subtitle: string;
  code: string;
}> = [
  {
    id: 'econo-system-architecture',
    title: 'Bagian 3 — Arsitektur Sistem Econophysics Intelligence',
    subtitle: 'Alur dari data pasar saham BEI (EOD & benchmark IHSG) menuju mesin statistik fisika, RMT, jaringan, ABM, hingga API handoff read-only tanpa sinyal order.',
    code: `flowchart TB
    A[Equity Market Data Layer<br/>BEI OHLCV · Corporate Actions · Sektor · ^JKSE] --> B[Data Quality & Normalization<br/>Audit Missing/Outlier · Adjusted Return · Versi Dataset]
    B --> C1[Statistical Physics Engine<br/>Fat Tails · QQ · ACF/PACF · Vol Clustering]
    B --> C2[Scaling & Complexity Engine<br/>DFA/DMA/R-S Hurst · MF-DFA · Entropi & LZ]
    B --> C3[Correlation, RMT & Network<br/>Jacobi Eigen · Marchenko-Pastur · Graf & CSAD]
    B --> C4[Regime, Bubble & Microstructure<br/>Change-Point · LPPL-Candidate · Amihud ILLIQ]
    D[6-Agent ABM Sandbox<br/>SIMULASI — BUKAN DATA AKTUAL] --> E[Research Lab Dashboard & AI Analyst]
    C1 --> E
    C2 --> E
    C3 --> E
    C4 --> E
    E --> F[Experiment Registry & Audit Log<br/>experiment_id · seed · limitations]
    E -. Read-Only Risk Context<br/>NO BUY/SELL SIGNALS .-> G[Risk & Quant Modules]`,
  },
  {
    id: 'econo-viz-pipeline',
    title: 'Bagian 13.4 — Pipeline Visualisasi Ilmiah & Pengungkapan Ketidakpastian',
    subtitle: 'Transformasi dari seri return teraudit menjadi visualisasi ECharts beserta interval ketidakpastian, label data aktual vs simulasi, dan batas interpretasi.',
    code: `flowchart LR
    A[Return Series r_t<br/>Log / Simple] --> B{Data Audit Gate}
    B -- INCOMPLETE --> X[Tampilkan NOT AVAILABLE<br/>Tolak Klaim Statistik]
    B -- DELAYED / HISTORICAL --> C[Komputasi Deterministik]
    C --> D1[Histogram + Gaussian vs t-4 + QQ]
    C --> D2[Log-Log DFA/DMA & MF-DFA Surrogate]
    C --> D3[Spektrum Eigen vs Marchenko-Pastur]
    C --> D4[Force Network + Threshold Sensitivity]
    D1 --> E[Anatomi Panel Ilmiah<br/>Periode · Sampel · Caveat · Non-Kausalitas]
    D2 --> E
    D3 --> E
    D4 --> E`,
  },
  {
    id: 'econo-governance-pipeline',
    title: 'Bagian 14 — Tata Kelola Riset, Reproducibility & Anti-Data-Snooping',
    subtitle: 'Siklus eksperimen ilmiah yang dapat direproduksi penuh dengan pencatatan hipotesis, seed acak, versi dataset, dan pemisahan ketat dari eksekusi trading.',
    code: `flowchart TD
    A[Pra-Registrasi Hipotesis<br/>Universe · Periode · Metode] --> B[Verifikasi Cakupan Saham<br/>Tolak Kripto/Forex/Komoditas]
    B --> C[Eksekusi Analisis / Simulasi<br/>Catat Parameter Set & Random Seed]
    C --> D[Uji Sensitivitas & Surrogate<br/>Rolling Window · Threshold · Shuffled Series]
    D --> E[Dokumentasi Keterbatasan<br/>Sample Warning · Alternative Explanations]
    E --> F[Simpan ke Experiment Registry & Audit Log<br/>Status: COMPLETED / INCONCLUSIVE]
    F --> G[Boundary Check<br/>Mode RESEARCH_ONLY · Auto Signal = OFF]`,
  },
];

export const ECONO_ACCEPTANCE_CHECKLIST: Array<{
  code: string;
  criterion: string;
  verification: string;
}> = [
  { code: 'AC-01', criterion: 'Cakupan instrumen khusus saham tercatat bursa (BEI) & menolak non-saham', verification: 'Guard isEconophysicsEquityTicker aktif di engine & API' },
  { code: 'AC-02', criterion: 'Pemisahan penuh dari Algorithmic Trading (tanpa sinyal BUY/SELL otomatis)', verification: 'Mode RESEARCH_ONLY & handoff tradingSignalIncluded = false' },
  { code: 'AC-03', criterion: 'Data Quality & Normalization Audit transparan pada setiap analisis', verification: 'Audit missing bars, outlier, aksi korporasi, & datasetVersion' },
  { code: 'AC-04', criterion: 'Distribusi return, fat tails, Hill alpha, QQ plot, dan perbandingan Gaussian vs Student-t', verification: 'Histogram + overlay Gaussian & t(df=4) + uji KS & Jarque-Bera' },
  { code: 'AC-05', criterion: 'Volatility clustering (rolling 20d vol, ACF/PACF |r| & r², proxy ARCH/GARCH)', verification: 'Grafik klaster volatilitas & korelogram lag 1–20' },
  { code: 'AC-06', criterion: 'Aggregational Gaussianity (1D vs 5D vs 20D) & Gain-Loss Asymmetry', verification: 'Tabel komparasi kurtosis & skewness lintas horizon' },
  { code: 'AC-07', criterion: 'Scaling Hurst multi-metode (DFA, DMA, R/S) dengan penjelasan skala log-log', verification: 'Konsensus Hurst + uncertainty band + catatan log-log wajib' },
  { code: 'AC-08', criterion: 'Multifraktal MF-DFA h(q) & f(α) dengan uji surrogate teracak (seeded)', verification: 'Komparasi lebar spektrum Δα aktual vs surrogate' },
  { code: 'AC-09', criterion: 'Entropi & kompleksitas (Shannon, Permutation, Sample, Approximate, LZ, Transfer Entropy)', verification: 'Metrik entropi + seri rolling + sensitivitas panjang sampel' },
  { code: 'AC-10', criterion: 'Matriks korelasi lintas saham (Pearson, Spearman, Kendall) dapat dipilih', verification: 'Heatmap korelasi sinkron lintas emiten BEI' },
  { code: 'AC-11', criterion: 'Random Matrix Theory (Jacobi eigensolver & batas teoretis Marchenko-Pastur)', verification: 'Pemisahan Market Mode, Sector Modes, dan Noise Bulk' },
  { code: 'AC-12', criterion: 'Jaringan saham dinamis (Degree, Betweenness, Eigenvector, Komunitas, Modularitas)', verification: 'Force-directed graph + peringatan centrality ≠ kausalitas' },
  { code: 'AC-13', criterion: 'Deteksi rezim pasar, matriks transisi, kandidat change-point, dan contagion IHSG', verification: 'Timeline rezim 8-kelas + daftar kandidat perubahan struktural' },
  { code: 'AC-14', criterion: 'Monitor Herding (CSAD/CSSD) & Bubble-like / LPPL-candidate dengan false-positive warning', verification: 'Penjelasan alternatif & peringatan false positive eksplisit' },
  { code: 'AC-15', criterion: 'Mikrostruktur jujur: Order Book Level-2 berlabel NOT AVAILABLE + Amihud & kalkulator OBI', verification: 'Disclosure eksplisit L2 + seri Amihud ILLIQ + OBI formula' },
  { code: 'AC-16', criterion: 'Simulasi Agent-Based Model 6-agen dengan label SIMULASI_ABM_BUKAN_DATA_AKTUAL', verification: 'Reproducible seed + verifikasi kemunculan stylized facts' },
  { code: 'AC-17', criterion: 'Laporan riset Bagian 12, AI Analyst Bagian 16–17, Experiment Registry, & Audit Log', verification: 'Persistensi lokal eksperimen + metadata reproduksibilitas' },
];

export const ECONO_ROADMAP_PHASES: Array<{
  phase: string;
  title: string;
  deliverables: string[];
  status: string;
}> = [
  {
    phase: 'Fase 1',
    title: 'Fondasi Data Audit & Stylized Facts Saham',
    deliverables: ['Scope guard khusus saham BEI', 'Audit kualitas OHLCV & corporate actions', 'Distribusi, fat tails, QQ, ACF/PACF, volatility clustering'],
    status: 'Aktif di Lab',
  },
  {
    phase: 'Fase 2',
    title: 'Scaling, Multifraktal & Entropi Kompleksitas',
    deliverables: ['Hurst DFA / DMA / R-S', 'MF-DFA h(q) & f(α) + surrogate test', 'Shannon, Permutation, Sample, Approximate, LZ, Transfer Entropy'],
    status: 'Aktif di Lab',
  },
  {
    phase: 'Fase 3',
    title: 'Random Matrix Theory, Jaringan Saham & Herding',
    deliverables: ['Jacobi eigenvalue spectrum vs Marchenko-Pastur', 'Dynamic correlation graph & deteksi komunitas', 'CSAD/CSSD cross-sectional herding regression'],
    status: 'Aktif di Lab',
  },
  {
    phase: 'Fase 4',
    title: 'Rezim Pasar, Change-Point, Mikrostruktur & ABM 6-Agen',
    deliverables: ['Timeline rezim & change-point candidates', 'Amihud ILLIQ + Roll/Corwin-Schultz + OBI calculator', '6-Agent ABM sandbox reproducible ber-seed'],
    status: 'Aktif di Lab',
  },
  {
    phase: 'Fase 5',
    title: 'Tata Kelola Riset, AI Analyst & Controlled Handoff',
    deliverables: ['Format Laporan Bagian 12 & AI Analyst Bagian 16–17', 'Experiment Registry & Research Audit Log', 'Read-only Risk Handoff API tanpa sinyal order'],
    status: 'Aktif di Lab',
  },
];

export const ECONO_ACADEMIC_REFERENCES: Array<{
  authors: string;
  year: string;
  title: string;
  relevance: string;
}> = [
  {
    authors: 'Mantegna, R. N., & Stanley, H. E.',
    year: '2000',
    title: 'An Introduction to Econophysics: Correlations and Complexity in Finance (Cambridge University Press)',
    relevance: 'Fondasi distribusi ekor berat, scaling return, dan pemetaan struktur korelasi saham.',
  },
  {
    authors: 'Cont, R.',
    year: '2001',
    title: 'Empirical Properties of Asset Returns: Stylized Facts and Statistical Issues (Quantitative Finance)',
    relevance: 'Referensi utama stylized facts: fat tails, absence of linear autocorrelation, volatility clustering, aggregational Gaussianity.',
  },
  {
    authors: 'Laloux, L., Cizeau, P., Bouchaud, J.-P., & Potters, M.',
    year: '1999',
    title: 'Noise Dressing of Financial Correlation Matrices (Physical Review Letters)',
    relevance: 'Aplikasi Random Matrix Theory dan hukum Marchenko-Pastur untuk memisahkan mode pasar/sektor dari noise.',
  },
  {
    authors: 'Kantelhardt, J. W., et al.',
    year: '2002',
    title: 'Multifractal Detrended Fluctuation Analysis of Nonstationary Time Series (Physica A)',
    relevance: 'Metodologi MF-DFA h(q), spektrum singularitas f(α), dan verifikasi dengan surrogate series.',
  },
  {
    authors: 'Chang, E. C., Cheng, J. W., & Khorana, A.',
    year: '2000',
    title: 'An Examination of Herd Behavior in Equity Markets: An International Perspective (Journal of Banking & Finance)',
    relevance: 'Model regresi non-linear CSAD (Cross-Sectional Absolute Deviation) untuk pengujian herding pasar saham.',
  },
];

export const ECONO_SEPARATION_TABLE: Array<{
  dimension: string;
  econophysics: string;
  algoTrading: string;
}> = [
  {
    dimension: 'Tujuan Utama',
    econophysics: 'Riset ilmiah struktur kompleksitas, statistik fisika, scaling, jaringan, dan rezim pasar saham.',
    algoTrading: 'Perancangan aturan strategi, backtest dengan biaya transaksi, paper trading, dan risk guard.',
  },
  {
    dimension: 'Mode Operasional',
    econophysics: 'RESEARCH_ONLY — murni deskriptif, eksploratif, dan diagnostik.',
    algoTrading: 'STRATEGY_VALIDATION & PAPER_EXECUTION (tidak pernah live order tanpa gate).',
  },
  {
    dimension: 'Sinyal BUY / SELL',
    econophysics: 'DILARANG keras menghasilkan sinyal transaksi otomatis.',
    algoTrading: 'Menghasilkan sinyal teruji aturan strategi & manajemen risiko.',
  },
  {
    dimension: 'Integrasi Lintas Modul',
    econophysics: 'Hanya mengekspor konteks risiko read-only (/api/econophysics/handoff/:ticker).',
    algoTrading: 'Mengkonsumsi konteks risiko secara terpisah bila diperlukan analis.',
  },
  {
    dimension: 'Validasi Utama',
    econophysics: 'Uji hipotesis, surrogate test, sensitivitas jendela/threshold, dan reproduksibilitas eksperimen.',
    algoTrading: 'Out-of-sample backtest, walk-forward, slippage/fee, drawdown, dan kill switch.',
  },
];

export function useIsDarkTheme(): boolean {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
}

export function getEconoChartPalette(isDark: boolean) {
  return {
    text: isDark ? '#CBD5E1' : '#334155',
    muted: isDark ? '#94A3B8' : '#64748B',
    grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
    axis: isDark ? 'rgba(148, 163, 184, 0.30)' : 'rgba(15, 23, 42, 0.18)',
    tooltipBg: isDark ? '#0F172A' : '#FFFFFF',
    tooltipBorder: isDark ? '#334155' : '#CBD5E1',
    primary: isDark ? '#38BDF8' : '#0284C7',
    secondary: isDark ? '#A78BFA' : '#7C3AED',
    accent: isDark ? '#F59E0B' : '#D97706',
    positive: isDark ? '#34D399' : '#059669',
    danger: isDark ? '#F87171' : '#DC2626',
    neutral: isDark ? '#94A3B8' : '#64748B',
    communities: isDark
      ? ['#38BDF8', '#A78BFA', '#34D399', '#FBBF24', '#F87171', '#2DD4BF', '#FB7185']
      : ['#0284C7', '#7C3AED', '#059669', '#D97706', '#DC2626', '#0D9488', '#E11D48'],
  };
}

export function EconoEChart({
  option,
  height = 300,
  ariaLabel,
}: {
  option: EChartsCoreOption;
  height?: number;
  ariaLabel?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const optionRef = useRef<EChartsCoreOption>(option);
  optionRef.current = option;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    let disposed = false;
    let ro: ResizeObserver | null = null;

    loadEChartsCore()
      .then((runtime) => {
        if (disposed || !hostRef.current) return;
        const instance = runtime.init(hostRef.current);
        chartRef.current = instance;
        instance.setOption(optionRef.current, { notMerge: true, lazyUpdate: true });
        ro = new ResizeObserver(() => {
          instance.resize();
        });
        ro.observe(hostRef.current);
      })
      .catch(() => {
        // leave empty container on dynamic chunk error
      });

    return () => {
      disposed = true;
      ro?.disconnect();
      if (chartRef.current) {
        chartRef.current.dispose();
        chartRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.setOption(option, { notMerge: true, lazyUpdate: true });
  }, [option]);

  return React.createElement('div', {
    ref: hostRef,
    role: 'img',
    'aria-label': ariaLabel || 'Grafik riset ekonofisika',
    style: { width: '100%', height: `${height}px` },
  });
}

export function formatNum(val: number | null | undefined, digits = 2, suffix = ''): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'NOT AVAILABLE';
  return `${val.toFixed(digits)}${suffix}`;
}
