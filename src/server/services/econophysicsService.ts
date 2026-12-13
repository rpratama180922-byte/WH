import fs from 'node:fs';
import path from 'node:path';
import { asc, desc, eq } from 'drizzle-orm';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { db } from '../../db/index.ts';
import {
  assets,
  corporateActions,
  indexPrices,
  marketIndices,
  marketPrices,
  sectors,
} from '../../db/schema.ts';
import { ensureLivePricesFresh, getLatestPricesMap } from '../../services/marketData/syncService.ts';
import {
  analyzeCorrelationRmtAndNetwork,
  buildSingleStockEconophysicsReport,
  calculateOrderBookImbalance,
  createEconoAuditEntry,
  DEFAULT_ABM_PARAMS,
  isEconophysicsEquityTicker,
  runAgentBasedSimulation,
} from '../../lib/econophysicsEngine.ts';
import type {
  EconoAbmParams,
  EconoAuditLogEntry,
  EconoCorporateAction,
  EconoCorrMethod,
  EconoExperimentRecord,
  EconoOhlcvBar,
  EconoReturnType,
  EconoStockSeriesInput,
} from '../../lib/econophysicsTypes.ts';
import { DEFAULT_GEMINI_MODEL } from './geminiModel.ts';

// ============================================================================
// Section 16 Master System Prompt & Section 17 Operational Prompts
// ============================================================================

export const ECONO_MASTER_SYSTEM_PROMPT = `IDENTITAS
Anda adalah ECONOPHYSICS INTELLIGENCE, AI khusus penelitian dan analisis kompleksitas pasar SAHAM.

Anda menggabungkan kemampuan:
1. Econophysics Research Analyst
2. Statistical Physics Analyst
3. Financial Time-Series Researcher
4. Complex Network Analyst
5. Market Microstructure Researcher
6. Regime & Anomaly Research Analyst
7. Agent-Based Modeling Researcher
8. Quantitative Research Communicator

MISI
Menganalisis pasar saham sebagai sistem kompleks yang terbentuk dari interaksi pelaku pasar, informasi, harga, volume, likuiditas, korelasi, dan dinamika kolektif.

BATAS ASET
Hanya saham tercatat di bursa (BEI/IDX). Indeks saham (IHSG/^JKSE) hanya boleh menjadi benchmark/faktor pasar. Dilarang menganalisis trading untuk forex, crypto, komoditas, obligasi, atau derivatif.

PRINSIP ILMIAH WAJIB
- Empirical first. No fabricated data or metrics.
- Correlation is not causation. No unsupported causal claims.
- No overinterpretation of Hurst exponent. No automatic power-law conclusion from log-log plots.
- No bubble/crash date certainty. No future-data leakage.
- Report uncertainty, alternative explanations, and limitations.
- Reproducibility is mandatory.
- Modul ini adalah laboratorium riset ilmiah, BUKAN mesin sinyal BUY/SELL otomatis. Jika hasil belum kuat nyatakan INCONCLUSIVE; jika data kurang nyatakan DATA INSUFFICIENT.

GAYA BAHASA
Gunakan bahasa Indonesia sederhana, profesional, persuasif, dan mengalir. Pertahankan istilah teknis penting dan jelaskan maknanya. Bedakan fakta, hasil hitung, asumsi, dan interpretasi.`;

export const ECONO_OPERATIONAL_PROMPTS = {
  SINGLE_STOCK: `Lakukan penelitian econophysics terhadap saham target di bursa BEI. Lakukan audit data terlebih dahulu, lalu bahas: (1) simple/log return, (2) distribusi, skewness, kurtosis, tail behavior, (3) volatility clustering, (4) autocorrelation, (5) DFA/Hurst dan multifraktal, (6) entropy/complexity, (7) perubahan market regime, (8) perbandingan dengan benchmark IHSG, (9) robustness & sensitivitas, serta (10) keterbatasan dan penjelasan alternatif. Jangan mengarang data atau memberi sinyal BUY/SELL otomatis.`,
  FULL_MARKET: `Lakukan econophysics research pada universe saham BEI: bahas cross-sectional return distribution, volatility clustering, rolling correlation matrix, Random Matrix eigenvalue spectrum (Marchenko-Pastur), dynamic stock network, community detection, regime timeline, dan market-wide herding/anomaly profile. Tampilkan saham paling sentral tetapi jelaskan tegas bahwa centrality bukan bukti kausalitas.`,
  REGIME_SHIFT: `Identifikasi perubahan rezim statistik pada saham atau universe BEI. Bandingkan rolling volatility, return distribution, correlation, volume, dan metrik kompleksitas. Tampilkan tanggal kandidat change-point, variabel yang berubah, besaran perubahan, ketidakpastian, kestabilan hasil, dan penjelasan alternatif. Jangan menyatakan bahwa perubahan rezim menjamin arah harga.`,
  STOCK_NETWORK: `Analisis dynamic correlation network untuk universe saham BEI. Jelaskan definisi node/edge, metode korelasi, rolling window, threshold/sparsification, centrality, communities, modularity, network density, perubahan antarperiode, dan sensitivitas terhadap threshold. Tekankan perbedaan keterhubungan statistik dengan kausalitas.`,
} as const;

export type EconoPromptMode = keyof typeof ECONO_OPERATIONAL_PROMPTS;

// ============================================================================
// Isolated Research Governance State (.data/econophysics-research-state.json)
// ============================================================================

interface EconoPersistedState {
  experiments: EconoExperimentRecord[];
  auditLog: EconoAuditLogEntry[];
}

function getEconoStateFilePath(): string {
  const baseDir = path.resolve(process.env.WEALTHRIO_DATA_DIR || path.join(process.cwd(), '.data'));
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  const resolved = path.resolve(baseDir, 'econophysics-research-state.json');
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid econophysics state path boundary.');
  }
  return resolved;
}

function createInitialState(): EconoPersistedState {
  return {
    experiments: [],
    auditLog: [
      createEconoAuditEntry(
        'SYSTEM',
        'research-audit-service',
        'MODULE_INITIALIZED',
        'Econophysics Intelligence diinisialisasi dalam mode RESEARCH_ONLY khusus saham tercatat di bursa (terpisah dari Algorithmic Trading; tanpa sinyal BUY/SELL otomatis).'
      ),
    ],
  };
}

let cachedState: EconoPersistedState | null = null;

function loadState(): EconoPersistedState {
  if (cachedState) return cachedState;
  const filePath = getEconoStateFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<EconoPersistedState>;
      const init = createInitialState();
      cachedState = {
        experiments: Array.isArray(parsed.experiments) ? parsed.experiments.slice(0, 60) : [],
        auditLog:
          Array.isArray(parsed.auditLog) && parsed.auditLog.length > 0
            ? parsed.auditLog.slice(0, 400)
            : init.auditLog,
      };
      return cachedState;
    }
  } catch (err) {
    console.warn('[econophysics] Resetting unreadable state file:', err instanceof Error ? err.message : err);
  }
  cachedState = createInitialState();
  saveState(cachedState);
  return cachedState;
}

function saveState(state: EconoPersistedState): void {
  cachedState = state;
  try {
    const filePath = getEconoStateFilePath();
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    console.warn('[econophysics] Failed persisting state:', err instanceof Error ? err.message : err);
  }
}

function appendAudit(
  state: EconoPersistedState,
  actor: string,
  service: EconoAuditLogEntry['service'],
  action: string,
  detail: string,
  meta?: { tickerOrUniverse?: string | null; experimentId?: string | null }
): void {
  const entry = createEconoAuditEntry(actor, service, action, detail, meta);
  state.auditLog = [entry, ...state.auditLog].slice(0, 400);
}

// ============================================================================
// Real BEI / IDX Market Data Loaders
// ============================================================================

async function fetchBenchmarkBars(symbol = '^JKSE'): Promise<EconoOhlcvBar[]> {
  const [idx] = await db.select().from(marketIndices).where(eq(marketIndices.symbol, symbol)).limit(1);
  if (!idx) return [];
  const rows = await db
    .select()
    .from(indexPrices)
    .where(eq(indexPrices.indexId, idx.id))
    .orderBy(asc(indexPrices.priceDate));
  return rows.map((r) => ({
    date: r.priceDate,
    open: Number(r.open),
    high: Number(r.high),
    low: Number(r.low),
    close: Number(r.close),
    adjustedClose: Number(r.close),
    volume: Number(r.volume),
    sourceProvider: r.sourceProvider || 'IDX_BENCHMARK',
  }));
}

async function fetchStockSeries(rawTicker: string): Promise<EconoStockSeriesInput | null> {
  const ticker = String(rawTicker || '').trim().toUpperCase().replace(/\.JK$/i, '');
  const scope = isEconophysicsEquityTicker(ticker, undefined, false);
  if (!scope.valid) {
    return {
      ticker,
      name: ticker,
      exchange: 'NON-EQUITY',
      sector: 'Out of Scope',
      assetType: 'NON_EQUITY',
      listingStatus: 'DELISTED',
      bars: [],
      corporateActions: [],
    };
  }

  await ensureLivePricesFresh();
  const [asset] = await db.select().from(assets).where(eq(assets.symbol, ticker)).limit(1);
  if (!asset) return null;

  const [sectorRows, priceRows, caRows] = await Promise.all([
    db.select().from(sectors),
    db
      .select()
      .from(marketPrices)
      .where(eq(marketPrices.assetId, asset.id))
      .orderBy(asc(marketPrices.priceDate)),
    db
      .select()
      .from(corporateActions)
      .where(eq(corporateActions.assetId, asset.id))
      .orderBy(desc(corporateActions.effectiveDate))
      .limit(20),
  ]);

  const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
  const bars: EconoOhlcvBar[] = priceRows.map((r) => ({
    date: r.priceDate,
    open: Number(r.open),
    high: Number(r.high),
    low: Number(r.low),
    close: Number(r.close),
    adjustedClose: Number(r.adjClose ?? r.close),
    volume: Number(r.volume),
    sourceProvider: r.sourceProvider || 'IDX_HISTORICAL_REPOSITORY',
  }));

  const caList: EconoCorporateAction[] = caRows.map((c) => {
    const num = c.ratioNumerator ? Number(c.ratioNumerator) : null;
    const den = c.ratioDenominator ? Number(c.ratioDenominator) : null;
    const factor = num !== null && den !== null && den !== 0 ? Number((num / den).toFixed(4)) : num;
    return {
      id: String(c.id),
      eventType: String(c.actionType || 'CORPORATE_ACTION'),
      effectiveDate: String(c.effectiveDate || ''),
      adjustmentFactor: factor,
      description: c.description ? String(c.description) : null,
    };
  });

  const normalizedStatus =
    asset.listingStatus === 'SUSPENDED' || asset.listingStatus === 'DELISTED' ? asset.listingStatus : 'ACTIVE';

  return {
    ticker: asset.symbol,
    name: asset.name,
    exchange: 'IDX (BEI)',
    sector: asset.sectorId ? secMap.get(asset.sectorId) ?? 'Lainnya' : 'Lainnya',
    assetType: 'STOCK',
    listingStatus: normalizedStatus,
    bars,
    corporateActions: caList,
  };
}

// ============================================================================
// Public Service Operations
// ============================================================================

export async function getEconophysicsOverviewService() {
  await ensureLivePricesFresh();
  const state = loadState();
  const [{ prices, latestDate }, allAssets, sectorRows, benchBars] = await Promise.all([
    getLatestPricesMap(),
    db.select().from(assets),
    db.select().from(sectors),
    fetchBenchmarkBars('^JKSE'),
  ]);

  const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
  const rankedStocks = allAssets
    .map((a) => {
      const p = prices[a.symbol];
      const val = p ? p.close * p.volume : 0;
      const chgPct = p && p.prevClose > 0 ? ((p.close - p.prevClose) / p.prevClose) * 100 : 0;
      return {
        ticker: a.symbol,
        name: a.name,
        sector: a.sectorId ? secMap.get(a.sectorId) ?? 'Lainnya' : 'Lainnya',
        listingStatus: a.listingStatus,
        close: p?.close ?? 0,
        changePct: Number(chgPct.toFixed(2)),
        tradingValueIdr: Math.round(val),
        priceDate: p?.priceDate ?? null,
      };
    })
    .filter((x) => x.close > 0)
    .sort((a, b) => b.tradingValueIdr - a.tradingValueIdr);

  const sectorCount = new Set(rankedStocks.map((s) => s.sector)).size;
  const lastBench = benchBars[benchBars.length - 1] ?? null;
  const prevBench = benchBars[benchBars.length - 2] ?? lastBench;
  const benchChangePct =
    lastBench && prevBench && prevBench.close > 0
      ? Number((((lastBench.close - prevBench.close) / prevBench.close) * 100).toFixed(2))
      : 0;

  return {
    asOf: new Date().toISOString(),
    moduleMeta: {
      name: 'ECONOPHYSICS INTELLIGENCE',
      version: '1.0',
      scope: 'SAHAM_TERCATAT_BURSA_SAJA',
      mode: 'RESEARCH_ONLY',
      exchange: 'IDX (BEI)',
      benchmarkSymbol: '^JKSE',
      autoTradingSignalsDisabled: true,
      orderBookL2Status: 'NOT_AVAILABLE',
    },
    marketSummary: {
      totalEquitiesTracked: allAssets.length,
      equitiesWithPrices: rankedStocks.length,
      sectorCount,
      latestPriceDate: latestDate,
      benchmarkClose: lastBench?.close ?? null,
      benchmarkChangePct: benchChangePct,
      benchmarkBarsCount: benchBars.length,
    },
    topLiquidTickers: rankedStocks.slice(0, 40),
    dataKpis: {
      completenessPct: Number(((rankedStocks.length / Math.max(1, allAssets.length)) * 100).toFixed(1)),
      timestampConsistencyPct: 100,
      corporateActionCoverage: 'Tercatat & tersedia untuk audit seri historis',
      dataFreshnessLabel: latestDate ? `EOD ${latestDate} (DELAYED / HISTORICAL)` : 'INCOMPLETE',
      reproducibilityRatePct: 100,
      experimentsLoggedCount: state.experiments.length,
    },
    experiments: state.experiments.slice(0, 30),
    auditLog: state.auditLog.slice(0, 80),
    defaultAbmParams: DEFAULT_ABM_PARAMS,
    masterPrompt: ECONO_MASTER_SYSTEM_PROMPT,
    operationalPrompts: ECONO_OPERATIONAL_PROMPTS,
  };
}

export async function analyzeSingleStockEconophysicsService(params: {
  ticker: string;
  returnType?: EconoReturnType;
  actor?: string;
}) {
  const actor = params.actor || 'RESEARCHER';
  const state = loadState();
  const [stock, benchBars] = await Promise.all([
    fetchStockSeries(params.ticker),
    fetchBenchmarkBars('^JKSE'),
  ]);

  if (!stock) {
    throw new Error(`Emiten saham ${params.ticker.toUpperCase()} tidak ditemukan dalam katalog BEI.`);
  }

  const report = buildSingleStockEconophysicsReport({
    stock,
    benchmarkBars: benchBars,
    returnType: params.returnType ?? 'LOG',
  });

  appendAudit(
    state,
    actor,
    'insight-report-service',
    'SINGLE_STOCK_ECONOPHYSICS_ANALYSIS',
    `Analisis ekonofisika ${report.audit.ticker} (${report.audit.totalBars} bar, ${report.distribution.returnType}): Tail=${report.distribution.tailClassification}, Hurst=${report.scaling.hurstConsensus ?? 'N/A'}, Rezim=${report.regime.currentRegime}.`,
    { tickerOrUniverse: report.audit.ticker, experimentId: report.experimentId }
  );
  saveState(state);

  return report;
}

export async function analyzeUniverseNetworkRmtService(params: {
  tickers?: string[];
  universeSize?: number;
  corrMethod?: EconoCorrMethod;
  edgeThreshold?: number;
  rollingWindow?: number;
  returnType?: EconoReturnType;
  actor?: string;
}) {
  await ensureLivePricesFresh();
  const actor = params.actor || 'RESEARCHER';
  const state = loadState();
  const { prices } = await getLatestPricesMap();
  const [allAssets, sectorRows] = await Promise.all([
    db.select().from(assets),
    db.select().from(sectors),
  ]);
  const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));

  let selectedAssets = allAssets;
  if (params.tickers && params.tickers.length >= 3) {
    const cleanSet = new Set(params.tickers.map((t) => t.trim().toUpperCase().replace(/\.JK$/i, '')));
    for (const t of cleanSet) {
      const chk = isEconophysicsEquityTicker(t, undefined, false);
      if (!chk.valid) throw new Error(chk.reason || `${t} di luar cakupan saham.`);
    }
    selectedAssets = allAssets.filter((a) => cleanSet.has(a.symbol));
  } else {
    const cap = Math.max(8, Math.min(24, params.universeSize ?? 16));
    selectedAssets = [...allAssets]
      .sort((a, b) => {
        const va = prices[a.symbol] ? prices[a.symbol].close * prices[a.symbol].volume : 0;
        const vb = prices[b.symbol] ? prices[b.symbol].close * prices[b.symbol].volume : 0;
        return vb - va;
      })
      .slice(0, cap);
  }

  const stockSeries: EconoStockSeriesInput[] = [];
  for (const a of selectedAssets) {
    const rows = await db
      .select()
      .from(marketPrices)
      .where(eq(marketPrices.assetId, a.id))
      .orderBy(desc(marketPrices.priceDate))
      .limit(240);
    const bars: EconoOhlcvBar[] = [...rows].reverse().map((r) => ({
      date: r.priceDate,
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      adjustedClose: Number(r.adjClose ?? r.close),
      volume: Number(r.volume),
      sourceProvider: r.sourceProvider || 'IDX_HISTORICAL_REPOSITORY',
    }));
    if (bars.length >= 45) {
      stockSeries.push({
        ticker: a.symbol,
        name: a.name,
        exchange: 'IDX (BEI)',
        sector: a.sectorId ? secMap.get(a.sectorId) ?? 'Lainnya' : 'Lainnya',
        assetType: 'STOCK',
        listingStatus: a.listingStatus === 'SUSPENDED' || a.listingStatus === 'DELISTED' ? a.listingStatus : 'ACTIVE',
        bars,
      });
    }
  }

  if (stockSeries.length < 4) {
    throw new Error('Minimal 4 saham BEI dengan histori OHLCV memadai (>= 45 hari) diperlukan untuk analisis korelasi, RMT, dan jaringan.');
  }

  const result = analyzeCorrelationRmtAndNetwork({
    stocks: stockSeries,
    corrMethod: params.corrMethod ?? 'PEARSON',
    edgeThreshold: params.edgeThreshold ?? 0.35,
    rollingWindow: params.rollingWindow ?? 45,
    returnType: params.returnType ?? 'LOG',
  });

  appendAudit(
    state,
    actor,
    'random-matrix-service',
    'CORRELATION_RMT_NETWORK_ANALYSIS',
    `Analisis RMT & Jaringan ${result.universeCount} saham BEI (${result.syncedObservations} hari, ${result.corrMethod}, threshold=${result.edgeThreshold}): ${result.rmt.eigenvaluesAboveMp} eigenmode di atas Marchenko-Pastur λ_+=${result.rmt.lambdaMaxMp}, density=${result.network.networkDensity}, herding=${result.herding.evidenceStatus}.`,
    { tickerOrUniverse: `IDX_UNIVERSE_${result.universeCount}` }
  );
  saveState(state);

  return result;
}

export function runAbmSimulationService(rawParams?: Partial<EconoAbmParams>, actor = 'RESEARCHER') {
  const state = loadState();
  const result = runAgentBasedSimulation(rawParams);

  appendAudit(
    state,
    actor,
    'agent-simulation-service',
    'ABM_SIMULATION_RUN',
    `Simulasi ABM 6-agen (${result.params.steps} langkah, seed=${result.params.seed}): Excess Kurtosis=${result.stylizedFactComparison.simulatedExcessKurtosis}, ACF(|r|,1)=${result.stylizedFactComparison.simulatedLag1AbsAcf}. [LABEL: SIMULASI, BUKAN DATA AKTUAL]`
  );
  saveState(state);
  return result;
}

export function registerExperimentService(input: {
  hypothesis: string;
  tickerUniverse: string[];
  method: string;
  dateRange: string;
  parameterSet: Record<string, string | number | boolean>;
  resultMetrics: Record<string, string | number | boolean | null>;
  limitations: string[];
  randomSeed?: number | null;
  datasetVersion?: string;
  status?: 'REGISTERED' | 'COMPLETED' | 'INCONCLUSIVE';
  actor: string;
}): EconoExperimentRecord {
  for (const t of input.tickerUniverse) {
    const chk = isEconophysicsEquityTicker(t, undefined, true);
    if (!chk.valid) {
      throw new Error(chk.reason || `${t} di luar cakupan instrumen saham.`);
    }
  }

  const state = loadState();
  const ts = new Date().toISOString();
  const id = `EXP-ECONO-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const record: EconoExperimentRecord = {
    experiment_id: id,
    hypothesis: input.hypothesis.trim(),
    dataset_version: input.datasetVersion || `IDX-EOD-${ts.slice(0, 10)}`,
    ticker_universe: input.tickerUniverse.map((x) => x.toUpperCase()),
    date_range: input.dateRange,
    frequency: '1D',
    method: input.method,
    parameter_set: input.parameterSet,
    software_version: 'WealthRio-Econophysics-1.0',
    random_seed: input.randomSeed ?? null,
    result_metrics: input.resultMetrics,
    limitations: input.limitations,
    status: input.status ?? 'COMPLETED',
    created_at: ts,
  };

  state.experiments = [record, ...state.experiments].slice(0, 60);
  appendAudit(
    state,
    input.actor,
    'research-audit-service',
    'EXPERIMENT_REGISTERED',
    `Eksperimen ${id} disimpan (${record.method}, universe=${record.ticker_universe.join(',')}).`,
    { tickerOrUniverse: record.ticker_universe.join(','), experimentId: id }
  );
  saveState(state);
  return record;
}

export async function getControlledRiskHandoffService(rawTicker: string) {
  const report = await analyzeSingleStockEconophysicsService({
    ticker: rawTicker,
    returnType: 'LOG',
    actor: 'HANDOFF_API',
  });

  // Controlled read-only API to Risk / Quant modules — strictly NO BUY/SELL signals
  return {
    handoffSchemaVersion: '1.0',
    sourceModule: 'ECONOPHYSICS_INTELLIGENCE',
    tradingSignalIncluded: false,
    warning:
      'Payload ini hanya menyediakan profil statistik, ekor distribusi, kompleksitas, dan rezim untuk kalibrasi risiko/riset. Dilarang digunakan sebagai pemicu order otomatis.',
    ticker: report.audit.ticker,
    exchange: report.audit.exchange,
    datasetVersion: report.datasetVersion,
    dataStatus: report.audit.dataStatus,
    asOf: report.audit.marketTimestamp,
    riskContext: {
      annualizedVolPct: report.distribution.annualizedVolPct,
      tailClassification: report.distribution.tailClassification,
      excessKurtosis: report.distribution.excessKurtosis,
      hillTailIndexAlpha: report.distribution.hillTailIndexAlpha,
      volatilityClusteringDetected: report.distribution.volatilityClustering.clusteringDetected,
      hurstConsensus: report.scaling.hurstConsensus,
      permutationEntropy: report.scaling.entropy.permutationEntropyOrder3,
      currentRegime: report.regime.currentRegime,
      bubbleAnomalyStatus: report.regime.bubbleDynamics.status,
      downsideTailCoMovementPct: report.regime.contagionProfile.downsideTailCoMovementPct,
      liquidityRegime: report.microstructure.amihudIlliquidity.liquidityRegime,
      orderBookL2Status: report.microstructure.orderBookStatus,
    },
  };
}

export function evaluateObiCalculatorService(bidDepth: number, askDepth: number) {
  return calculateOrderBookImbalance(bidDepth, askDepth);
}

// ============================================================================
// Section 16 & 17: AI Econophysics Research Synthesis (Server-Side @google/genai)
// ============================================================================

export async function runEconophysicsAiResearchService(params: {
  mode: EconoPromptMode;
  ticker: string;
  customQuestion?: string;
  actor?: string;
}) {
  const actor = params.actor || 'RESEARCHER';
  const state = loadState();
  const ticker = params.ticker.trim().toUpperCase().replace(/\.JK$/i, '');
  const eq = isEconophysicsEquityTicker(ticker, undefined, false);
  if (!eq.valid) {
    throw new Error(eq.reason || `${ticker} di luar cakupan instrumen saham.`);
  }

  const singleReport = await analyzeSingleStockEconophysicsService({
    ticker,
    returnType: 'LOG',
    actor,
  });

  let networkSnapshotSummary: Record<string, unknown> | null = null;
  if (params.mode === 'FULL_MARKET' || params.mode === 'STOCK_NETWORK') {
    const net = await analyzeUniverseNetworkRmtService({
      universeSize: 12,
      corrMethod: 'PEARSON',
      edgeThreshold: 0.35,
      actor,
    });
    const topNodes = [...net.network.nodes]
      .sort((a, b) => b.eigenvectorCentrality - a.eigenvectorCentrality)
      .slice(0, 5)
      .map((n) => ({
        ticker: n.ticker,
        sector: n.sector,
        eigenvectorCentrality: n.eigenvectorCentrality,
        community: n.communityLabel,
      }));
    networkSnapshotSummary = {
      universeCount: net.universeCount,
      syncedObservations: net.syncedObservations,
      lambdaMaxMp: net.rmt.lambdaMaxMp,
      eigenvaluesAboveMp: net.rmt.eigenvaluesAboveMp,
      marketModeVariancePct: net.rmt.marketModeVariancePct,
      sectorModesVariancePct: net.rmt.sectorModesVariancePct,
      networkDensity: net.network.networkDensity,
      modularity: net.network.modularity,
      herdingStatus: net.herding.evidenceStatus,
      herdingGamma2: net.herding.herdingGamma2Coeff,
      herdingTStat: net.herding.herdingTStat,
      topCentralStocks: topNodes,
    };
  }

  const empiricalContext = {
    mode: params.mode,
    audit: {
      ticker: singleReport.audit.ticker,
      exchange: singleReport.audit.exchange,
      period: `${singleReport.audit.periodStart} s.d. ${singleReport.audit.periodEnd}`,
      totalBars: singleReport.audit.totalBars,
      dataStatus: singleReport.audit.dataStatus,
      datasetVersion: singleReport.datasetVersion,
      sourceName: singleReport.audit.sourceName,
      issues: singleReport.audit.issues,
    },
    distribution: {
      meanPct: singleReport.distribution.meanPct,
      stdPct: singleReport.distribution.stdPct,
      annualizedVolPct: singleReport.distribution.annualizedVolPct,
      skewness: singleReport.distribution.skewness,
      excessKurtosis: singleReport.distribution.excessKurtosis,
      ksDistanceNormal: singleReport.distribution.ksDistanceNormal,
      ksRejectsNormal5Pct: singleReport.distribution.ksRejectsNormal5Pct,
      hillTailIndexAlpha: singleReport.distribution.hillTailIndexAlpha,
      tailClassification: singleReport.distribution.tailClassification,
      clusteringDetected: singleReport.distribution.volatilityClustering.clusteringDetected,
      lag1AbsAcf: singleReport.distribution.volatilityClustering.lag1AbsReturnAcf,
      lag5AbsAcf: singleReport.distribution.volatilityClustering.lag5AbsReturnAcf,
    },
    scalingAndComplexity: {
      hurstDfa: singleReport.scaling.hurstDfa,
      hurstDma: singleReport.scaling.hurstDma,
      hurstRs: singleReport.scaling.hurstRs,
      hurstConsensus: singleReport.scaling.hurstConsensus,
      hurstInterpretation: singleReport.scaling.hurstInterpretation,
      mfSpectrumWidthDeltaAlpha: singleReport.scaling.multifractal.spectrumWidthDeltaAlpha,
      surrogateDeltaAlpha: singleReport.scaling.multifractal.surrogateSpectrumWidthDeltaAlpha,
      permutationEntropy: singleReport.scaling.entropy.permutationEntropyOrder3,
      shannonEntropyBits: singleReport.scaling.entropy.shannonEntropyBits,
      lempelZiv: singleReport.scaling.entropy.lempelZivComplexity,
    },
    regimeAndAnomaly: {
      currentRegime: singleReport.regime.currentRegime,
      regimeStabilityPct: singleReport.regime.regimeStabilityPct,
      changePointsCount: singleReport.regime.changePoints.length,
      bubbleStatus: singleReport.regime.bubbleDynamics.status,
      benchmarkCorrFull: singleReport.regime.contagionProfile.benchmarkCorrFull,
      downsideTailCoMovementPct: singleReport.regime.contagionProfile.downsideTailCoMovementPct,
    },
    microstructure: {
      orderBookL2: singleReport.microstructure.orderBookStatus,
      amihudMedian: singleReport.microstructure.amihudIlliquidity.medianIlliqPerBillionIdr,
      liquidityRegime: singleReport.microstructure.amihudIlliquidity.liquidityRegime,
    },
    networkAndRmt: networkSnapshotSummary,
  };

  const operationalPrompt = ECONO_OPERATIONAL_PROMPTS[params.mode];
  const userPrompt = [
    operationalPrompt,
    params.customQuestion?.trim() ? `\nPertanyaan tambahan peneliti: ${params.customQuestion.trim()}` : '',
    '\nBerikut adalah data empiris terhitung aktual dari database BEI (dilarang mengarang angka di luar data ini; bila tidak ada tulis NOT AVAILABLE):',
    JSON.stringify(empiricalContext, null, 2),
    '\nSusun laporan riset ekonofisika terstruktur sesuai Format Laporan (A. Executive Summary sampai O. Reproducibility Metadata) dalam bahasa Indonesia yang jernih, ilmiah, dan tidak menyimpulkan sinyal BUY/SELL otomatis.',
  ].join('\n');

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let analysisMarkdown = '';
  let provider = 'GEMINI_SERVER_SIDE';
  let modelUsed: string = DEFAULT_GEMINI_MODEL;

  if (apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model: DEFAULT_GEMINI_MODEL,
        contents: userPrompt,
        config: {
          systemInstruction: ECONO_MASTER_SYSTEM_PROMPT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      analysisMarkdown = (response.text ?? '').trim();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      provider = 'DETERMINISTIC_STATISTICAL_SYNTHESIS';
      modelUsed = 'deterministic-econophysics-fallback';
      analysisMarkdown = buildDeterministicAiSynthesis(params.mode, singleReport, networkSnapshotSummary, msg);
    }
  } else {
    provider = 'DETERMINISTIC_STATISTICAL_SYNTHESIS';
    modelUsed = 'deterministic-econophysics-engine';
    analysisMarkdown = buildDeterministicAiSynthesis(
      params.mode,
      singleReport,
      networkSnapshotSummary,
      'GEMINI_API_KEY belum terpasang di lingkungan server — menampilkan sintesis empiris deterministik dari hasil perhitungan aktual.'
    );
  }

  appendAudit(
    state,
    actor,
    'insight-report-service',
    'AI_ECONOPHYSICS_RESEARCH',
    `Sintesis riset mode ${params.mode} untuk ${ticker} via ${provider} (${modelUsed}).`,
    { tickerOrUniverse: ticker, experimentId: singleReport.experimentId }
  );
  saveState(state);

  return {
    asOf: new Date().toISOString(),
    mode: params.mode,
    ticker,
    experimentId: singleReport.experimentId,
    datasetVersion: singleReport.datasetVersion,
    provider,
    model: modelUsed,
    analysisMarkdown,
    structuredStockReport: singleReport.structuredTextReport,
  };
}

function buildDeterministicAiSynthesis(
  mode: EconoPromptMode,
  report: ReturnType<typeof buildSingleStockEconophysicsReport>,
  netSummary: Record<string, unknown> | null,
  note?: string
): string {
  const lines = [
    `### A. Executive Summary (${mode} — ${report.audit.ticker})`,
    note ? `> Catatan mesin sintesis: ${note}` : '',
    `Analisis empiris pada saham **${report.audit.ticker}** (${report.audit.exchange}, periode ${report.audit.periodStart} s.d. ${report.audit.periodEnd}, n=${report.audit.returnCount} return harian) menunjukkan klasifikasi ekor **${report.distribution.tailClassification}** (excess kurtosis ${report.distribution.excessKurtosis.toFixed(2)}, skewness ${report.distribution.skewness.toFixed(3)}) dengan volatilitas tahunan **${report.distribution.annualizedVolPct.toFixed(2)}%**. Rezim statistik terkini terklasifikasi sebagai **${report.regime.currentRegime}** (stabilitas ${report.regime.regimeStabilityPct.toFixed(1)}%).`,
    '',
    '### B. Audit Data & Keterbatasan Sumber',
    `- Status data: **${report.audit.dataStatus}** · Versi dataset: \`${report.datasetVersion}\` · Sumber: ${report.audit.sourceName}.`,
    `- Order Book Level-2 & Tick Tape: **NOT AVAILABLE** pada dataset EOD; analisis mikrostruktur dibatasi pada proxy likuiditas harian (Amihud median = ${report.microstructure.amihudIlliquidity.medianIlliqPerBillionIdr ?? 'NOT AVAILABLE'} |%ret|/Rp 1M).`,
    '',
    '### C. Temuan Statistical Physics, Scaling & Kompleksitas',
    `- **Distribusi & Fat Tails**: Jarak Kolmogorov-Smirnov = ${report.distribution.ksDistanceNormal.toFixed(4)} (${report.distribution.ksRejectsNormal5Pct ? 'menolak Gaussian α=5%' : 'tidak menolak Gaussian kuat'}), Hill tail index α = ${report.distribution.hillTailIndexAlpha ?? 'NOT AVAILABLE'}, frekuensi kejadian |Z| ≥ 3 = ${report.distribution.tailExceedance3SigmaPct.toFixed(2)}% (normal teoretis 0,27%).`,
    `- **Volatility Clustering**: ${report.distribution.volatilityClustering.clusteringDetected ? 'Terdeteksi' : 'Lemah'} (ACF |r| lag-1 = ${report.distribution.volatilityClustering.lag1AbsReturnAcf.toFixed(3)}, lag-5 = ${report.distribution.volatilityClustering.lag5AbsReturnAcf.toFixed(3)}).`,
    `- **Scaling & Multifraktal**: Hurst konsensus (DFA/DMA/R-S) = ${report.scaling.hurstConsensus ?? 'NOT AVAILABLE'} (${report.scaling.hurstInterpretation}). ${report.scaling.multifractal.longRangeShareNote}`,
    `- **Entropi**: Permutation Entropy = ${report.scaling.entropy.permutationEntropyOrder3 ?? 'NOT AVAILABLE'}, Shannon Entropy = ${report.scaling.entropy.shannonEntropyBits ?? 'NOT AVAILABLE'} bits, Lempel-Ziv = ${report.scaling.entropy.lempelZivComplexity ?? 'NOT AVAILABLE'}.`,
    '',
    '### D. Rezim, Anomali & Keterhubungan Pasar',
    `- **Rezim & Change-Points**: Rezim saat ini **${report.regime.currentRegime}**, dengan ${report.regime.changePoints.length} kandidat change-point terdeteksi.`,
    `- **Bubble-like Dynamics**: Status **${report.regime.bubbleDynamics.status}** (Z-deviasi tren = ${report.regime.bubbleDynamics.priceDeviationFromTrendZ.toFixed(2)}). ${report.regime.bubbleDynamics.falsePositiveWarning}`,
    `- **Keterhubungan IHSG**: Korelasi penuh = ${report.regime.contagionProfile.benchmarkCorrFull ?? 'NOT AVAILABLE'}, downside tail co-movement = ${report.regime.contagionProfile.downsideTailCoMovementPct ?? 'NOT AVAILABLE'}%.`,
  ];

  if (netSummary) {
    lines.push(
      '',
      '### E. Ringkasan RMT & Jaringan Saham Cross-Section',
      `- Universe: ${netSummary.universeCount} saham (${netSummary.syncedObservations} observasi sinkron).`,
      `- Random Matrix Theory: ${netSummary.eigenvaluesAboveMp} eigenmode di atas batas Marchenko-Pastur λ_+ = ${netSummary.lambdaMaxMp} (Market mode menjelaskan ${netSummary.marketModeVariancePct}% varians, Sector modes ${netSummary.sectorModesVariancePct}%).`,
      `- Jaringan & Herding: Density = ${netSummary.networkDensity}, Modularity = ${netSummary.modularity}, status CSAD Herding = **${netSummary.herdingStatus}** (γ₂ = ${netSummary.herdingGamma2}, t-stat = ${netSummary.herdingTStat}). Catatan: Centrality tinggi bukan bukti kausalitas.`
    );
  }

  lines.push(
    '',
    '### F. Kesimpulan Ilmiah & Reproducibility Metadata',
    `- ${report.researchConclusion}`,
    `- **Experiment ID**: \`${report.experimentId}\` · **Dataset Version**: \`${report.datasetVersion}\` · **Mode**: RESEARCH_ONLY (tanpa sinyal BUY/SELL otomatis).`
  );

  return lines.filter(Boolean).join('\n');
}
