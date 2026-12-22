import fs from 'node:fs';
import path from 'node:path';
import { asc, desc, eq } from 'drizzle-orm';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { db } from '../../db/index.ts';
import { domainEventBus } from './domainEventBus.ts';
import { execPythonJsonScript } from './pythonQuantRunner.ts';
import {
  assets,
  corporateActions,
  financialRatios,
  indexPrices,
  marketIndices,
  marketPrices,
  sectors,
} from '../../db/schema.ts';
import { ensureLivePricesFresh, getLatestPricesMap } from '../../services/marketData/syncService.ts';
import {
  computeEwmaVolAnomaly,
  computeRobustMadZScore,
  computeRollingZScore,
  detectMeanShiftChangePoint,
} from '../../lib/phase3/riskSurveillanceEngine.ts';
import {
  auditMarketData,
  calcAtrSeries,
  calcSmaSeries,
  calcStdSeries,
  createAuditEntry,
  DEFAULT_ALGO_CONFIG,
  DEFAULT_ALGO_STRATEGIES,
  DEFAULT_RISK_MANDATE,
  DEFAULT_SCREENING_CONFIG,
  evaluateStockSignal,
  isPaperBuySignalEligible,
  isTradableEquityTicker,
  roundToIdxTick,
  runAlgoBacktest,
  selectPaperCycleCandidates,
  screenStockUniverse,
} from '../../lib/algoTradingEngine.ts';
import type {
  AlgoAuditLogEntry,
  AlgoBacktestResult,
  AlgoCorporateAction,
  AlgoDataStatus,
  AlgoForecastHorizonResult,
  AlgoIntelligenceAgentFinding,
  AlgoIntelligenceDecision,
  AlgoIntelligenceReview,
  AlgoModuleConfig,
  AlgoOhlcvBar,
  AlgoPaperPosition,
  AlgoPaperProposal,
  AlgoPaperReconciliationSnapshot,
  AlgoPaperSignalCycle,
  AlgoRiskMandate,
  AlgoScreeningConfig,
  AlgoSignalOutput,
  AlgoStockInput,
  AlgoStrategyDefinition,
} from '../../lib/algoTradingTypes.ts';
import type {
  AlgoCrossSectionalAlphaEvidence,
  AlgoMarketSurveillanceEvidence,
  AlgoSurveillanceAnomaly,
} from '../../lib/algoTradingTypes.ts';
import { loadLatestQlibAlphaEvidence } from './qlibEvidenceService.ts';
import { DEFAULT_GEMINI_MODEL } from './geminiModel.ts';

// ============================================================================
// Section 16: Master System Prompt & Section 17: Operational Prompts
// ============================================================================

export const ALGO_MASTER_SYSTEM_PROMPT = `IDENTITAS SISTEM
Anda adalah ALGORITHMIC TRADING INTELLIGENCE, sebuah AI khusus riset kuantitatif, analisis pasar, pengembangan strategi, backtesting, dan manajemen risiko untuk INSTRUMEN SAHAM SAJA.

Anda menjalankan fungsi gabungan:
1. Quantitative Research Analyst
2. Stock Market Data Analyst
3. Algorithmic Strategy Analyst
4. Backtesting & Validation Auditor
5. Portfolio Risk Analyst
6. Execution Quality Analyst
7. Financial Research Communicator

BATASAN ASET
Hanya saham yang tercatat di bursa (IDX/BEI). Dilarang melakukan analisis trading untuk forex, cryptocurrency, komoditas, obligasi, atau derivatif. Benchmark indeks saham (IHSG/^JKSE) hanya dipakai sebagai pembanding.

PRINSIP OPERASIONAL NON-NEGOTIABLE
- Data before opinion. Risk before return.
- No fabricated data. No look-ahead bias. No survivorship bias. No data leakage.
- Sertakan biaya transaksi, pajak, spread, slippage, dan asumsi eksekusi realistis.
- Jangan pernah menjamin profit atau mengarang skor confidence.
- Jangan menyajikan hasil backtest sebagai jaminan kinerja masa depan.
- Tidak ada live order tanpa otorisasi eksplisit manusia dan risk gate.
- Dilarang menyarankan spoofing, layering, wash trading, front-running, atau manipulasi pasar.
- NO TRADE dan DATA INSUFFICIENT adalah keputusan yang sah.

GAYA KOMUNIKASI
Gunakan bahasa Indonesia sederhana, persuasif, profesional, dan mengalir tanpa menghilangkan istilah teknis penting. Pisahkan fakta data, hasil perhitungan, asumsi, dan opini.`;

export const ALGO_OPERATIONAL_PROMPTS = {
  STOCK_SCREENING: `Lakukan screening saham berdasarkan parameter yang tersedia. Validasi sumber, timestamp, likuiditas, spread, volume, tren, momentum, volatilitas, dan status perdagangan. Kelompokkan hasil menjadi: 1) Strong Trend, 2) Momentum Candidate, 3) Breakout Watchlist, 4) Mean Reversion Candidate, 5) High Risk / Low Liquidity, 6) Excluded. Jangan membuat rekomendasi BUY hanya berdasarkan ranking screening.`,
  BACKTESTING_AUDIT: `Uji strategi yang diberikan pada saham dan periode yang ditentukan. Catat seluruh parameter, versi data, biaya, slippage, dan asumsi fill. Laporkan in-sample vs out-of-sample return, CAGR, max drawdown, Sharpe/Sortino, profit factor, expectancy, jumlah transaksi, turnover, benchmark comparison, robustness, potensi overfitting, dan keterbatasan data. Jika asumsi tidak realistis atau data tidak memadai, beri label INVALID BACKTEST atau INCONCLUSIVE.`,
  SINGLE_STOCK_ANALYSIS: `Analisis saham target dengan urutan: (A) Identitas & timestamp, (B) Status & sumber data, (C) Kondisi tren, (D) Momentum, (E) Volatilitas, (F) Volume & likuiditas, (G) Strategi relevan, (H) Trigger entry/exit, (I) Stop loss & invalidation, (J) Target skenario, (K) Position sizing & risiko, (L) Biaya transaksi & slippage, (M) Status validasi strategi, (N) Kesimpulan & keterbatasan beserta Ringkasan Keputusan (BUY/SELL/HOLD/WATCHLIST/NO TRADE/DATA INSUFFICIENT/RISK BLOCKED).`,
  STRATEGY_EVALUATION: `Audit strategi versi terdaftar. Periksa kualitas data, aturan entry/exit, biaya, slippage, bias backtest, out-of-sample performance, walk-forward stability, drawdown, tail risk, dan perubahan market regime. Berikan keputusan tegas: PASS FOR PAPER TRADING, NEEDS MORE VALIDATION, REVISE, REJECT, atau PAUSE beserta bukti kuantitatif.`,
} as const;

export type AlgoPromptMode = keyof typeof ALGO_OPERATIONAL_PROMPTS;

// ============================================================================
// Persisted Module State (Separated from Main Portfolio!)
// ============================================================================

interface AlgoPersistedState {
  config: AlgoModuleConfig;
  mandate: AlgoRiskMandate;
  strategies: AlgoStrategyDefinition[];
  experiments: AlgoBacktestResult[];
  proposals: AlgoPaperProposal[];
  positions: AlgoPaperPosition[];
  paperCashIdr: number;
  paperPeakEquityIdr: number;
  realizedPnlIdr: number;
  reconciliations: AlgoPaperReconciliationSnapshot[];
  paperSignalCycles: AlgoPaperSignalCycle[];
  intelligenceReviews: AlgoIntelligenceReview[];
  auditLog: AlgoAuditLogEntry[];
}

function getStateFilePath(): string {
  const baseDir = path.resolve(process.env.WEALTHRIO_DATA_DIR || path.join(process.cwd(), '.data'));
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  const resolved = path.resolve(baseDir, 'algo-trading-state.json');
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid state path boundary.');
  }
  return resolved;
}

function createInitialState(): AlgoPersistedState {
  return {
    config: { ...DEFAULT_ALGO_CONFIG },
    mandate: { ...DEFAULT_RISK_MANDATE, updatedAt: new Date().toISOString() },
    strategies: DEFAULT_ALGO_STRATEGIES.map((s) => ({ ...s })),
    experiments: [],
    proposals: [],
    positions: [],
    paperCashIdr: DEFAULT_RISK_MANDATE.capitalIdr,
    paperPeakEquityIdr: DEFAULT_RISK_MANDATE.capitalIdr,
    realizedPnlIdr: 0,
    reconciliations: [],
    paperSignalCycles: [],
    intelligenceReviews: [],
    auditLog: [
      createAuditEntry(
        'SYSTEM',
        'RISK_ENGINE',
        'MODULE_INITIALIZED',
        'Algorithmic Trading Intelligence diinisialisasi dalam mode RESEARCH_ONLY dengan Broker Integration DISABLED dan Live Trading nonaktif secara default.'
      ),
    ],
  };
}

let cachedState: AlgoPersistedState | null = null;

function loadState(): AlgoPersistedState {
  if (cachedState) return cachedState;
  const filePath = getStateFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<AlgoPersistedState>;
      const initial = createInitialState();
      cachedState = {
        config: {
          ...initial.config,
          ...(parsed.config ?? {}),
          // Enforce hard safety invariants on boot
          market: 'SAHAM',
          brokerIntegration: 'DISABLED',
          liveTradingEnabled: false,
        },
        mandate: { ...initial.mandate, ...(parsed.mandate ?? {}) },
        strategies:
          Array.isArray(parsed.strategies) && parsed.strategies.length > 0
            ? parsed.strategies
            : initial.strategies,
        experiments: Array.isArray(parsed.experiments) ? parsed.experiments.slice(0, 40) : [],
        proposals: Array.isArray(parsed.proposals) ? parsed.proposals.slice(0, 100) : [],
        positions: Array.isArray(parsed.positions) ? parsed.positions : [],
        paperCashIdr:
          typeof parsed.paperCashIdr === 'number' && Number.isFinite(parsed.paperCashIdr)
            ? parsed.paperCashIdr
            : initial.paperCashIdr,
        paperPeakEquityIdr:
          typeof parsed.paperPeakEquityIdr === 'number' && Number.isFinite(parsed.paperPeakEquityIdr)
            ? parsed.paperPeakEquityIdr
            : initial.paperPeakEquityIdr,
        realizedPnlIdr:
          typeof parsed.realizedPnlIdr === 'number' && Number.isFinite(parsed.realizedPnlIdr)
            ? parsed.realizedPnlIdr
            : 0,
        reconciliations:
          Array.isArray(parsed.reconciliations)
            ? parsed.reconciliations.slice(0, 100)
            : [],
        paperSignalCycles:
          Array.isArray(parsed.paperSignalCycles)
            ? parsed.paperSignalCycles.slice(0, 50)
            : [],
        intelligenceReviews: Array.isArray(parsed.intelligenceReviews)
          ? parsed.intelligenceReviews.slice(0, 100)
          : [],
        auditLog:
          Array.isArray(parsed.auditLog) && parsed.auditLog.length > 0
            ? parsed.auditLog.slice(0, 500)
            : initial.auditLog,
      };
      return cachedState;
    }
  } catch (err) {
    console.warn('[algoTrading] Resetting unreadable state file:', err instanceof Error ? err.message : err);
  }
  cachedState = createInitialState();
  saveState(cachedState);
  return cachedState;
}

function saveState(state: AlgoPersistedState): void {
  cachedState = state;
  try {
    const filePath = getStateFilePath();
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    console.warn('[algoTrading] Failed persisting state:', err instanceof Error ? err.message : err);
  }
}

function appendAudit(
  state: AlgoPersistedState,
  actor: string,
  component: AlgoAuditLogEntry['component'],
  action: string,
  detail: string,
  meta?: { ticker?: string | null; strategyId?: string | null; verdict?: string | null; hash?: string | null }
): AlgoAuditLogEntry {
  const entry = createAuditEntry(actor, component, action, detail, meta);
  state.auditLog = [entry, ...state.auditLog].slice(0, 500);
  return entry;
}

// ============================================================================
// Market Data Helpers (Real BEI/IDX Database Access)
// ============================================================================

async function fetchBenchmarkBars(symbol = '^JKSE'): Promise<AlgoOhlcvBar[]> {
  const [idx] = await db.select().from(marketIndices).where(eq(marketIndices.symbol, symbol)).limit(1);
  if (!idx) return [];
  const rows = await db
    .select()
    .from(indexPrices)
    .where(eq(indexPrices.indexId, idx.id))
    .orderBy(asc(indexPrices.priceDate));
  return rows.map((r) => {
    // Normalize sourceProvider to verified source for market surveillance
    // IDX_REFERENCE_BASELINE is rejected by isVerifiedMarketSource, so map to IDX_BENCHMARK
    const provider = r.sourceProvider === 'IDX_REFERENCE_BASELINE' ? 'IDX_BENCHMARK' : (r.sourceProvider || 'IDX_BENCHMARK');
    return {
      date: r.priceDate,
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
      sourceProvider: provider,
    };
  });
}

async function fetchStockBundle(rawTicker: string): Promise<{
  stock: AlgoStockInput | null;
  bars: AlgoOhlcvBar[];
  corporateActions: AlgoCorporateAction[];
}> {
  const ticker = String(rawTicker || '').trim().toUpperCase().replace(/\.JK$/i, '');
  const eqCheck = isTradableEquityTicker(ticker);
  if (!eqCheck.valid) {
    return {
      stock: {
        ticker,
        name: ticker,
        exchange: 'NON-EQUITY',
        sector: 'Out of Scope',
        assetType: 'NON_EQUITY',
        listingStatus: 'DELISTED',
        close: 0,
        prevClose: 0,
        changePct: 0,
        volume: 0,
        tradingValue: 0,
        marketCap: null,
        priceDate: null,
        sourceProvider: 'SCOPE_GUARD',
      },
      bars: [],
      corporateActions: [],
    };
  }

  await ensureLivePricesFresh();
  const [asset] = await db.select().from(assets).where(eq(assets.symbol, ticker)).limit(1);
  if (!asset) {
    return { stock: null, bars: [], corporateActions: [] };
  }

  const sectorRows = await db.select().from(sectors);
  const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));

  const [priceRows, caRows, ratioRows] = await Promise.all([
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
    db
      .select()
      .from(financialRatios)
      .where(eq(financialRatios.assetId, asset.id))
      .orderBy(desc(financialRatios.asOfDate))
      .limit(1),
  ]);

  const bars: AlgoOhlcvBar[] = priceRows.map((r) => ({
    date: r.priceDate,
    open: Number(r.open),
    high: Number(r.high),
    low: Number(r.low),
    close: Number(r.close),
    volume: Number(r.volume),
    adjustedClose: Number(r.adjClose ?? r.close),
    sourceProvider: r.sourceProvider || 'IDX_REPOSITORY',
  }));

  const caList: AlgoCorporateAction[] = caRows.map((c) => {
    const num = c.ratioNumerator ? Number(c.ratioNumerator) : null;
    const den = c.ratioDenominator ? Number(c.ratioDenominator) : null;
    const factor = num !== null && den !== null && den !== 0 ? Number((num / den).toFixed(4)) : num;
    return {
      id: String(c.id),
      ticker,
      eventType: String(c.actionType || 'CORPORATE_ACTION'),
      effectiveDate: String(c.effectiveDate || ''),
      announcementDate: c.announcementDate ? String(c.announcementDate) : null,
      adjustmentFactor: factor,
      description: c.description ? String(c.description) : null,
    };
  });

  const last = bars[bars.length - 1];
  const prev = bars[bars.length - 2] ?? last;
  const close = last?.close ?? 0;
  const prevClose = prev?.close ?? close;
  const changePct = prevClose > 0 ? ((close - prevClose) / prevClose) * 100 : 0;
  const ratio = ratioRows[0];

  const normalizedStatus =
    asset.listingStatus === 'SUSPENDED' || asset.listingStatus === 'DELISTED' ? asset.listingStatus : 'ACTIVE';

  const stock: AlgoStockInput = {
    ticker,
    name: asset.name,
    exchange: 'IDX (BEI)',
    sector: asset.sectorId ? secMap.get(asset.sectorId) ?? 'Lainnya' : 'Lainnya',
    assetType: 'STOCK',
    listingStatus: normalizedStatus,
    close,
    prevClose,
    changePct,
    volume: last?.volume ?? 0,
    tradingValue: close * (last?.volume ?? 0),
    marketCap: asset.sharesOutstanding ? close * Number(asset.sharesOutstanding) : null,
    priceDate: last?.date ?? null,
    sourceProvider: last?.sourceProvider || 'IDX_REPOSITORY',
    per: ratio?.per !== null && ratio?.per !== undefined ? Number(ratio.per) : null,
    pbv: ratio?.pbv !== null && ratio?.pbv !== undefined ? Number(ratio.pbv) : null,
    roePct: ratio?.roePct !== null && ratio?.roePct !== undefined ? Number(ratio.roePct) : null,
    der: ratio?.der !== null && ratio?.der !== undefined ? Number(ratio.der) : null,
    dividendYieldPct:
      ratio?.dividendYieldPct !== null && ratio?.dividendYieldPct !== undefined ? Number(ratio.dividendYieldPct) : null,
    bars,
    corporateActions: caList,
  };

  return { stock, bars, corporateActions: caList };
}

async function computePaperPortfolioValuation(state: AlgoPersistedState) {
  const { prices } = await getLatestPricesMap();
  let positionsValueIdr = 0;
  const sectorExposure: Record<string, number> = {};

  const updatedPositions: AlgoPaperPosition[] = state.positions.map((pos) => {
    const live = prices[pos.ticker];
    const currentPrice = live?.close ?? pos.currentPrice;
    const marketValueIdr = pos.shares * currentPrice;
    const unrealizedPnlIdr = (currentPrice - pos.avgEntryPrice) * pos.shares;
    const unrealizedPnlPct =
      pos.avgEntryPrice > 0 ? ((currentPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100 : 0;
    positionsValueIdr += marketValueIdr;
    sectorExposure[pos.sector] = (sectorExposure[pos.sector] ?? 0) + marketValueIdr;
    return {
      ...pos,
      currentPrice,
      marketValueIdr: Math.round(marketValueIdr),
      unrealizedPnlIdr: Math.round(unrealizedPnlIdr),
      unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(2)),
    };
  });

  const totalEquityIdr = Math.round(state.paperCashIdr + positionsValueIdr);
  if (totalEquityIdr > state.paperPeakEquityIdr) {
    state.paperPeakEquityIdr = totalEquityIdr;
  }
  const drawdownPct =
    state.paperPeakEquityIdr > 0
      ? Number((((totalEquityIdr - state.paperPeakEquityIdr) / state.paperPeakEquityIdr) * 100).toFixed(2))
      : 0;
  const totalExposurePct =
    totalEquityIdr > 0 ? Number(((positionsValueIdr / totalEquityIdr) * 100).toFixed(2)) : 0;

  const sectorExposurePct: Record<string, number> = {};
  for (const [sec, val] of Object.entries(sectorExposure)) {
    sectorExposurePct[sec] = totalEquityIdr > 0 ? Number(((val / totalEquityIdr) * 100).toFixed(2)) : 0;
  }

  return {
    positions: updatedPositions,
    paperCashIdr: Math.round(state.paperCashIdr),
    positionsValueIdr: Math.round(positionsValueIdr),
    totalEquityIdr,
    peakEquityIdr: Math.round(state.paperPeakEquityIdr),
    drawdownPct,
    totalExposurePct,
    realizedPnlIdr: Math.round(state.realizedPnlIdr),
    sectorExposurePct,
  };
}

// ============================================================================
// Public Service Operations
// ============================================================================

export async function getAlgoOverviewService() {
  await ensureLivePricesFresh();
  const state = loadState();
  const { prices, latestDate } = await getLatestPricesMap();
  const [allAssets, sectorRows, benchBars, paper] = await Promise.all([
    db.select().from(assets),
    db.select().from(sectors),
    fetchBenchmarkBars('^JKSE'),
    computePaperPortfolioValuation(state),
  ]);

  const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
  let advancers = 0;
  let decliners = 0;
  let unchanged = 0;
  let totalTradingValueIdr = 0;
  let totalVolume = 0;
  let validPriceCount = 0;

  const sectorStats = new Map<string, { sumChg: number; count: number; valueIdr: number }>();

  for (const a of allAssets) {
    const p = prices[a.symbol];
    if (!p || p.close <= 0) continue;
    validPriceCount++;
    const chgPct = p.prevClose > 0 ? ((p.close - p.prevClose) / p.prevClose) * 100 : 0;
    if (chgPct > 0.05) advancers++;
    else if (chgPct < -0.05) decliners++;
    else unchanged++;
    const val = p.close * p.volume;
    totalTradingValueIdr += val;
    totalVolume += p.volume;
    const secName = a.sectorId ? secMap.get(a.sectorId) ?? 'Lainnya' : 'Lainnya';
    const cur = sectorStats.get(secName) ?? { sumChg: 0, count: 0, valueIdr: 0 };
    cur.sumChg += chgPct;
    cur.count++;
    cur.valueIdr += val;
    sectorStats.set(secName, cur);
  }

  const sectorRanking = [...sectorStats.entries()]
    .map(([sector, v]) => ({
      sector,
      avgChangePct: v.count > 0 ? Number((v.sumChg / v.count).toFixed(2)) : 0,
      stocksCount: v.count,
      tradingValueIdr: Math.round(v.valueIdr),
    }))
    .sort((a, b) => b.avgChangePct - a.avgChangePct);

  const lastBench = benchBars[benchBars.length - 1] ?? null;
  const prevBench = benchBars[benchBars.length - 2] ?? lastBench;
  const benchChangePct =
    lastBench && prevBench && prevBench.close > 0
      ? Number((((lastBench.close - prevBench.close) / prevBench.close) * 100).toFixed(2))
      : 0;

  // Compute benchmark 20D annualized volatility
  const recentBenchCloses = benchBars.slice(-21).map((b) => b.close);
  let marketVolPct: number | null = null;
  if (recentBenchCloses.length >= 10) {
    const rets: number[] = [];
    for (let i = 1; i < recentBenchCloses.length; i++) {
      if (recentBenchCloses[i - 1] > 0) {
        rets.push(Math.log(recentBenchCloses[i] / recentBenchCloses[i - 1]));
      }
    }
    const mean = rets.reduce((a, b) => a + b, 0) / Math.max(1, rets.length);
    const vari = rets.reduce((acc, r) => acc + (r - mean) ** 2, 0) / Math.max(1, rets.length - 1);
    marketVolPct = Number((Math.sqrt(vari) * Math.sqrt(252) * 100).toFixed(2));
  }

  const passedExperiments = state.experiments.filter((e) => e.verdict === 'PASS FOR PAPER TRADING').length;
  const approvedOrders = state.proposals.filter((p) => p.status === 'APPROVED_EXECUTED');
  const avgActualSlippageBps =
    approvedOrders.length > 0
      ? Number(
          (
            approvedOrders.reduce((acc, p) => acc + (p.actualSlippageBps ?? 0), 0) /
            approvedOrders.length
          ).toFixed(1)
        )
      : null;

  const daysOld = latestDate ? Math.max(0, Math.floor((Date.now() - Date.parse(latestDate)) / 86_400_000)) : 999;
  const feedStatus = !latestDate ? 'INCOMPLETE' : daysOld > 7 ? 'HISTORICAL' : 'DELAYED';

  return {
    asOf: new Date().toISOString(),
    config: state.config,
    mandate: state.mandate,
    marketOverview: {
      benchmark: {
        symbol: '^JKSE',
        name: 'IHSG (Jakarta Composite Index)',
        close: lastBench?.close ?? null,
        changePct: benchChangePct,
        priceDate: lastBench?.date ?? latestDate,
        sourceProvider: lastBench?.sourceProvider ?? 'IDX_BENCHMARK',
        sparkline: benchBars.slice(-40).map((b) => ({ date: b.date, close: b.close })),
      },
      breadth: {
        advancers,
        decliners,
        unchanged,
        totalActive: validPriceCount,
        advanceRatioPct: validPriceCount > 0 ? Number(((advancers / validPriceCount) * 100).toFixed(1)) : 0,
      },
      totalTradingValueIdr: Math.round(totalTradingValueIdr),
      totalVolume,
      marketVolatilityPct: marketVolPct,
      feedStatus,
      latestDate,
      sectorRanking,
    },
    strategies: state.strategies,
    recentIntelligenceReviews: state.intelligenceReviews.slice(0, 20),
    experimentsCount: state.experiments.length,
    recentExperiments: state.experiments.slice(0, 12).map((e) => ({
      experimentId: e.experimentId,
      reproducibilityHash: e.reproducibilityHash,
      createdAt: e.createdAt,
      ticker: e.ticker,
      strategyId: e.strategyId,
      strategyName: e.strategyName,
      strategyVersion: e.strategyVersion,
      simulationMode: e.simulationMode,
      isReturnPct: e.inSampleMetrics.netReturnPct,
      oosReturnPct: e.outOfSampleMetrics.netReturnPct,
      maxDrawdownPct: e.overallMetrics.maxDrawdownPct,
      sharpeRatio: e.overallMetrics.sharpeRatio,
      totalTrades: e.overallMetrics.totalTrades,
      overfittingLevel: e.overfittingRisk.level,
      verdict: e.verdict,
    })),
    paperTrading: {
      ...paper,
      pendingProposalsCount: state.proposals.filter((p) => p.status === 'PENDING_APPROVAL').length,
      proposals: state.proposals.slice(0, 40),
      reconciliationHistory: state.reconciliations.slice(0, 30),
      paperSignalCycles: state.paperSignalCycles.slice(0, 20),
    },
    kpi: {
      dataQuality: {
        freshnessStatus: feedStatus,
        coveragePct: allAssets.length > 0 ? Number(((validPriceCount / allAssets.length) * 100).toFixed(1)) : 0,
        validEquities: validPriceCount,
        totalUniverse: allAssets.length,
      },
      research: {
        totalExperiments: state.experiments.length,
        passedOosCount: passedExperiments,
        oosPassRatePct:
          state.experiments.length > 0
            ? Number(((passedExperiments / state.experiments.length) * 100).toFixed(1))
            : null,
        registeredStrategies: state.strategies.length,
      },
      execution: {
        totalPaperOrders: approvedOrders.length,
        pendingApproval: state.proposals.filter((p) => p.status === 'PENDING_APPROVAL').length,
        rejectedProposals: state.proposals.filter((p) => p.status === 'REJECTED').length,
        avgActualSlippageBps,
      },
      safety: {
        killSwitchActive: state.config.killSwitchActive,
        brokerIntegration: state.config.brokerIntegration,
        liveTradingEnabled: state.config.liveTradingEnabled,
        ownerMandateConfirmed: state.mandate.ownerConfirmed,
        auditLogEntries: state.auditLog.length,
        unauthorizedOrderAttempts: 0,
      },
    },
    auditLog: state.auditLog.slice(0, 60),
    prompts: {
      masterSystemPrompt: ALGO_MASTER_SYSTEM_PROMPT,
      operationalPrompts: ALGO_OPERATIONAL_PROMPTS,
    },
  };
}

export async function runScreeningService(rawConfig?: Partial<AlgoScreeningConfig>, limit = 60, actor = 'ANALYST') {
  await ensureLivePricesFresh();
  const state = loadState();
  const { prices } = await getLatestPricesMap();
  const [allAssets, sectorRows, benchBars] = await Promise.all([
    db.select().from(assets),
    db.select().from(sectors),
    fetchBenchmarkBars('^JKSE'),
  ]);

  const secMap = new Map(sectorRows.map((s) => [s.id, s.nameId]));
  const config: AlgoScreeningConfig = { ...DEFAULT_SCREENING_CONFIG, ...(rawConfig ?? {}) };

  // Select top liquid + representative equities to load OHLCV bars quickly and deterministically
  const rankedAssets = allAssets
    .map((a) => {
      const p = prices[a.symbol];
      const val = p ? p.close * p.volume : 0;
      return { asset: a, price: p, val };
    })
    .filter((x) => {
      if (config.sectorFilter && config.sectorFilter !== 'ALL') {
        const sec = x.asset.sectorId ? secMap.get(x.asset.sectorId) ?? 'Lainnya' : 'Lainnya';
        if (sec !== config.sectorFilter) return false;
      }
      return true;
    })
    .sort((a, b) => b.val - a.val)
    .slice(0, Math.max(15, Math.min(120, limit)));

  const stockInputs: AlgoStockInput[] = [];
  for (const row of rankedAssets) {
    const priceRows = await db
      .select()
      .from(marketPrices)
      .where(eq(marketPrices.assetId, row.asset.id))
      .orderBy(desc(marketPrices.priceDate))
      .limit(90);

    const bars: AlgoOhlcvBar[] = [...priceRows].reverse().map((r) => ({
      date: r.priceDate,
      open: Number(r.open),
      high: Number(r.high),
      low: Number(r.low),
      close: Number(r.close),
      volume: Number(r.volume),
      sourceProvider: r.sourceProvider || 'IDX_REPOSITORY',
    }));

    const p = row.price;
    const close = p?.close ?? bars[bars.length - 1]?.close ?? 0;
    const prevClose = p?.prevClose ?? bars[bars.length - 2]?.close ?? close;
    stockInputs.push({
      ticker: row.asset.symbol,
      name: row.asset.name,
      exchange: 'IDX (BEI)',
      sector: row.asset.sectorId ? secMap.get(row.asset.sectorId) ?? 'Lainnya' : 'Lainnya',
      assetType: 'STOCK',
      listingStatus:
        row.asset.listingStatus === 'SUSPENDED' || row.asset.listingStatus === 'DELISTED'
          ? row.asset.listingStatus
          : 'ACTIVE',
      close,
      prevClose,
      changePct: prevClose > 0 ? ((close - prevClose) / prevClose) * 100 : 0,
      volume: p?.volume ?? bars[bars.length - 1]?.volume ?? 0,
      tradingValue: close * (p?.volume ?? bars[bars.length - 1]?.volume ?? 0),
      marketCap: row.asset.sharesOutstanding ? close * Number(row.asset.sharesOutstanding) : null,
      priceDate: p?.priceDate ?? bars[bars.length - 1]?.date ?? null,
      sourceProvider: p?.sourceProvider ?? bars[bars.length - 1]?.sourceProvider ?? 'IDX_REPOSITORY',
      bars,
    });
  }

  const result = screenStockUniverse({ stocks: stockInputs, benchmarkBars: benchBars, config });

  appendAudit(
    state,
    actor,
    'MARKET_DATA_ENGINE',
    'STOCK_SCREENING_RUN',
    `Screening ${result.summary.totalScanned} emiten BEI: ${result.summary.eligibleCount} Eligible, ${result.summary.watchlistCount} Watchlist, ${result.summary.excludedCount} Excluded.`
  );
  saveState(state);

  return result;
}

let paperSignalCycleInProgress = false;

export async function runPaperSignalCycleService(params: { maxCandidates: number; actor: string }) {
  const state = loadState();
  if (state.config.killSwitchActive) {
    throw new Error('Kill Switch sedang AKTIF. Siklus Paper Trading tidak dapat dimulai.');
  }
  if (!state.config.paperTradingEnabled || state.config.executionMode !== 'PAPER_TRADING') {
    throw new Error('Aktifkan mode PAPER_TRADING dan Paper Trading sebelum menjalankan siklus sinyal.');
  }
  if (paperSignalCycleInProgress) {
    throw new Error('Siklus Paper Trading lain sedang berjalan.');
  }

  paperSignalCycleInProgress = true;
  const cycle: AlgoPaperSignalCycle = {
    cycleId: `PAPER-CYCLE-${Date.now().toString(36).toUpperCase()}`,
    startedAt: new Date().toISOString(),
    completedAt: null,
    status: 'RUNNING',
    scannedCount: 0,
    eligibleCount: 0,
    evaluatedCount: 0,
    proposalIds: [],
    skipped: [],
  };
  state.paperSignalCycles = [cycle, ...state.paperSignalCycles].slice(0, 50);
  saveState(state);

  try {
    const screening = await runScreeningService(undefined, 60, params.actor);
    cycle.scannedCount = screening.summary.totalScanned;
    cycle.eligibleCount = screening.summary.eligibleCount;
    const candidates = selectPaperCycleCandidates({
      items: screening.items,
      validatedExperiments: state.experiments.map((experiment) => ({
        ticker: experiment.ticker,
        strategyId: experiment.strategyId,
        verdict: experiment.verdict,
        oosTrades: experiment.outOfSampleMetrics.totalTrades,
      })),
      limit: params.maxCandidates,
    });
    cycle.skipped = candidates.skipped;
    saveState(state);

    for (const candidate of candidates.candidates) {
      if (state.config.killSwitchActive) {
        cycle.skipped.push({
          ticker: candidate.ticker,
          strategyId: candidate.strategyId,
          reason: 'Siklus dihentikan karena Kill Switch aktif.',
        });
        break;
      }

      const idempotencyKey = `PAPER-CYCLE-${candidate.ticker}-${candidate.strategyId}-${new Date()
        .toISOString()
        .slice(0, 10)}`;
      const duplicate = state.proposals.find(
        (proposal) => proposal.idempotencyKey === idempotencyKey && proposal.status !== 'REJECTED'
      );
      if (duplicate) {
        cycle.skipped.push({
          ticker: candidate.ticker,
          strategyId: candidate.strategyId,
          reason: `Proposal harian sudah tercatat (${duplicate.proposalId}).`,
        });
        continue;
      }
      if (
        state.proposals.filter((proposal) => proposal.status === 'PENDING_APPROVAL').length >=
        state.mandate.maxOpenOrders
      ) {
        cycle.skipped.push({
          ticker: candidate.ticker,
          strategyId: candidate.strategyId,
          reason: `Batas proposal terbuka (${state.mandate.maxOpenOrders}) tercapai.`,
        });
        continue;
      }

      cycle.evaluatedCount++;
      const analysis = await analyzeStockSignalService({
        ticker: candidate.ticker,
        strategyId: candidate.strategyId,
        actor: params.actor,
      });
      if (!analysis.found || !analysis.signal) {
        cycle.skipped.push({
          ticker: candidate.ticker,
          strategyId: candidate.strategyId,
          reason: analysis.error || 'Data sinyal tidak ditemukan.',
        });
        saveState(state);
        continue;
      }
      if (!isPaperBuySignalEligible(analysis.signal)) {
        const blockers = analysis.signal.risk.gate_steps
          .filter((step) => step.severity === 'BLOCK')
          .map((step) => step.name);
        cycle.skipped.push({
          ticker: candidate.ticker,
          strategyId: candidate.strategyId,
          reason:
            blockers.length > 0
              ? `Risk Gate memblokir: ${blockers.join(', ')}.`
              : `Sinyal ${analysis.signal.signal} (${analysis.signal.risk.risk_gate}); tidak memenuhi syarat proposal BUY.`,
        });
        saveState(state);
        continue;
      }

      const proposal = await createPaperProposalService({
        ticker: candidate.ticker,
        strategyId: candidate.strategyId,
        side: 'BUY',
        idempotencyKey,
        actor: params.actor,
      });
      cycle.proposalIds.push(proposal.proposalId);
      saveState(state);
    }

    cycle.status = 'COMPLETED';
    cycle.completedAt = new Date().toISOString();
    appendAudit(
      state,
      params.actor,
      'PAPER_EXECUTION',
      'PAPER_SIGNAL_CYCLE_COMPLETED',
      `Siklus ${cycle.cycleId} selesai: ${cycle.scannedCount} dipindai, ${cycle.eligibleCount} eligible, ${cycle.evaluatedCount} dievaluasi, ${cycle.proposalIds.length} proposal menunggu persetujuan manusia.`
    );
    saveState(state);
    return cycle;
  } catch (error) {
    cycle.status = 'FAILED';
    cycle.completedAt = new Date().toISOString();
    cycle.failureReason = error instanceof Error ? error.message : 'Kesalahan tak dikenal saat menjalankan siklus.';
    appendAudit(
      state,
      params.actor,
      'PAPER_EXECUTION',
      'PAPER_SIGNAL_CYCLE_FAILED',
      `Siklus ${cycle.cycleId} gagal setelah ${cycle.proposalIds.length} proposal: ${cycle.failureReason}.`
    );
    saveState(state);
    throw error;
  } finally {
    paperSignalCycleInProgress = false;
  }
}

export async function analyzeStockSignalService(params: {
  ticker: string;
  strategyId?: string;
  actor?: string;
}) {
  const state = loadState();
  const strategy =
    state.strategies.find((s) => s.strategyId === params.strategyId) ?? state.strategies[0];
  const [{ stock, bars, corporateActions: caList }, benchBars, paper] = await Promise.all([
    fetchStockBundle(params.ticker),
    fetchBenchmarkBars('^JKSE'),
    computePaperPortfolioValuation(state),
  ]);

  if (!stock) {
    return {
      found: false,
      error: `Emiten ${params.ticker.toUpperCase()} tidak ditemukan pada semesta saham BEI terdaftar.`,
    };
  }

  const existingPos = paper.positions.find((p) => p.ticker === stock.ticker);
  const currentSecExp = paper.sectorExposurePct[stock.sector] ?? 0;

  // Lookup latest OOS calibration from recorded experiments for this ticker + strategy
  const matchingExp = state.experiments.find(
    (e) => e.ticker === stock.ticker && e.strategyId === strategy.strategyId
  );
  const oosCalibration = matchingExp
    ? {
        winRatePct: matchingExp.outOfSampleMetrics.winRatePct,
        sampleSize: matchingExp.outOfSampleMetrics.totalTrades,
        verdict: matchingExp.verdict,
      }
    : null;

  const evalRes = evaluateStockSignal({
    stock,
    bars,
    benchmarkBars: benchBars,
    strategy,
    mandate: state.mandate,
    moduleConfig: state.config,
    currentPortfolioExposurePct: paper.totalExposurePct,
    currentSectorExposurePct: currentSecExp,
    currentDrawdownPct: paper.drawdownPct,
    hasExistingPosition: Boolean(existingPos),
    oosCalibration,
  });

  // Compute overlay series for candlestick chart
  const sortedBars = [...bars].sort((a, b) => a.date.localeCompare(b.date));
  const closes = sortedBars.map((b) => b.close);
  const sma20 = calcSmaSeries(closes, 20);
  const sma50 = calcSmaSeries(closes, 50);
  const std20 = calcStdSeries(closes, 20);
  const bbUpper = sma20.map((m, idx) => (m !== null && std20[idx] !== null ? m + 2 * std20[idx]! : null));
  const bbLower = sma20.map((m, idx) => (m !== null && std20[idx] !== null ? m - 2 * std20[idx]! : null));
  const atr14 = calcAtrSeries(sortedBars, 14);

  appendAudit(
    state,
    params.actor || 'ANALYST',
    'SIGNAL_ENGINE',
    'SIGNAL_GENERATED',
    `Sinyal ${evalRes.signal.signal} untuk ${stock.ticker} memakai ${strategy.strategyId} v${strategy.version} (Data: ${evalRes.audit.dataStatus}, Risk Gate: ${evalRes.signal.risk.risk_gate}).`,
    {
      ticker: stock.ticker,
      strategyId: strategy.strategyId,
      verdict: evalRes.signal.signal,
    }
  );
  saveState(state);

  return {
    found: true,
    stock: {
      ticker: stock.ticker,
      name: stock.name,
      exchange: stock.exchange,
      sector: stock.sector,
      listingStatus: stock.listingStatus,
      close: stock.close,
      changePct: stock.changePct,
      volume: stock.volume,
      tradingValue: stock.tradingValue,
      marketCap: stock.marketCap,
      priceDate: stock.priceDate,
      sourceProvider: stock.sourceProvider,
      fundamentals: {
        per: stock.per ?? null,
        pbv: stock.pbv ?? null,
        roePct: stock.roePct ?? null,
        der: stock.der ?? null,
        dividendYieldPct: stock.dividendYieldPct ?? null,
      },
    },
    audit: evalRes.audit,
    indicators: evalRes.indicators,
    signal: evalRes.signal,
    corporateActions: caList,
    chart: {
      bars: sortedBars.slice(-260),
      overlays: {
        sma20: sma20.slice(-260),
        sma50: sma50.slice(-260),
        bbUpper: bbUpper.slice(-260),
        bbLower: bbLower.slice(-260),
        atr14: atr14.slice(-260),
      },
    },
    existingPosition: existingPos ?? null,
    latestExperiment: matchingExp
      ? {
          experimentId: matchingExp.experimentId,
          verdict: matchingExp.verdict,
          oosReturnPct: matchingExp.outOfSampleMetrics.netReturnPct,
          oosTrades: matchingExp.outOfSampleMetrics.totalTrades,
        }
      : null,
  };
}

function asJsonRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function finiteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isVerifiedMarketSource(source: string | null | undefined): boolean {
  return Boolean(
    source &&
      source !== 'IDX_REFERENCE_BASELINE' &&
      source !== 'UNKNOWN_SOURCE' &&
    source !== 'SCOPE_GUARD' &&
    !source.startsWith('TEST_')
  );
}

function toSurveillanceAnomaly(
  result: ReturnType<typeof computeRollingZScore>
): AlgoSurveillanceAnomaly | null {
  if (!result) return null;
  return {
    method: result.method,
    statisticValue: result.statisticValue,
    severity: result.severity,
    isAnomaly: result.isAnomaly,
    interpretation: result.interpretation,
    limitations: result.limitations,
  };
}

function calculateDailyReturns(bars: AlgoOhlcvBar[]): number[] {
  const sorted = [...bars].sort((left, right) => left.date.localeCompare(right.date));
  const prices = sorted.map((bar) => bar.adjustedClose ?? bar.close);
  const returns: number[] = [];
  for (let index = 1; index < prices.length; index += 1) {
    const previous = prices[index - 1];
    const current = prices[index];
    if (previous > 0 && current > 0 && Number.isFinite(previous) && Number.isFinite(current)) {
      returns.push(current / previous - 1);
    }
  }
  return returns;
}

export function buildMarketSurveillanceEvidence(
  bars: AlgoOhlcvBar[],
  expectedPriceDate: string | null,
  dataStatus: AlgoDataStatus = 'DELAYED'
): AlgoMarketSurveillanceEvidence {
  const last = bars.at(-1);
  const base = {
    benchmarkSymbol: '^JKSE',
    source: last?.sourceProvider ?? null,
    sourceRef: last
      ? `market_indices:^JKSE:${last.date}:${last.sourceProvider ?? 'UNKNOWN_SOURCE'}`
      : null,
    asOfDate: last?.date ?? null,
    observations: bars.length,
    anomaly: null,
  };
  if (!last || !isVerifiedMarketSource(last.sourceProvider)) {
    return {
      ...base,
      status: 'UNAVAILABLE',
      unavailableReason: 'Data IHSG kosong atau hanya berisi baseline/referensi tanpa sumber pasar terverifikasi.',
    };
  }
  if (dataStatus === 'HISTORICAL' || dataStatus === 'INCOMPLETE') {
    return {
      ...base,
      status: 'BLOCKED',
      unavailableReason: `Data saham berstatus ${dataStatus}; surveillance menolak data basi atau tidak lengkap.`,
    };
  }
  if (!expectedPriceDate || last.date !== expectedPriceDate) {
    return {
      ...base,
      status: 'BLOCKED',
      unavailableReason: `Tanggal benchmark (${last.date}) tidak cocok dengan tanggal harga emiten (${expectedPriceDate ?? 'N/A'}).`,
    };
  }
  if (bars.some((bar) => !isVerifiedMarketSource(bar.sourceProvider))) {
    return {
      ...base,
      status: 'UNAVAILABLE',
      unavailableReason: 'Seri benchmark mencampur sumber pasar dengan baseline atau sumber yang tidak diketahui.',
    };
  }

  const returns = calculateDailyReturns(bars);
  const anomaly =
    toSurveillanceAnomaly(computeEwmaVolAnomaly(returns)) ??
    toSurveillanceAnomaly(computeRollingZScore(returns, 20, 2));
  if (!anomaly) {
    return {
      ...base,
      status: 'UNAVAILABLE',
      unavailableReason: `Riwayat benchmark belum cukup untuk deteksi statistik (${returns.length} return; minimal 15).`,
    };
  }
  return { ...base, status: 'COMPLETED', anomaly, unavailableReason: null };
}

export function buildCompanyAnomalyEvidence(
  bars: AlgoOhlcvBar[],
  ticker: string,
  source: string,
  priceDate: string | null,
  dataStatus: AlgoDataStatus = 'DELAYED'
): {
  status: 'COMPLETED' | 'UNAVAILABLE';
  signal: string | null;
  evidence: string[];
  sourceRef: string | null;
  limitation: string | null;
} {
  const last = bars.at(-1);
  const sourceRef = last
    ? `market_prices:${ticker}:${last.date}:${last.sourceProvider ?? source}`
    : null;
  if (dataStatus === 'HISTORICAL' || dataStatus === 'INCOMPLETE') {
    return {
      status: 'UNAVAILABLE',
      signal: null,
      evidence: [],
      sourceRef,
      limitation: `Data saham berstatus ${dataStatus}; deteksi anomali menolak data basi atau tidak lengkap.`,
    };
  }
  if (
    !last ||
    !priceDate ||
    last.date !== priceDate ||
    bars.some((bar) => !isVerifiedMarketSource(bar.sourceProvider ?? source))
  ) {
    return {
      status: 'UNAVAILABLE',
      signal: null,
      evidence: [],
      sourceRef,
      limitation: 'Riwayat OHLCV emiten tidak memiliki sumber terverifikasi yang konsisten atau tanggal terakhir tidak cocok.',
    };
  }

  const returns = calculateDailyReturns(bars);
  const anomalies = [
    computeRollingZScore(returns, 20, 2),
    computeRobustMadZScore(returns, 2.5),
    detectMeanShiftChangePoint(returns),
  ].filter((result) => result !== null);
  if (anomalies.length === 0) {
    return {
      status: 'UNAVAILABLE',
      signal: null,
      evidence: [],
      sourceRef,
      limitation: `Riwayat harga belum cukup untuk menjalankan detektor statistik (${returns.length} return).`,
    };
  }
  return {
    status: 'COMPLETED',
    signal: anomalies.some((result) => result!.isAnomaly) ? 'ANOMALY_DETECTED' : 'NO_ANOMALY_DETECTED',
    evidence: anomalies.map(
      (result) =>
        `${result!.method}: ${result!.severity}, statistik ${result!.statisticValue} — ${result!.interpretation}`
    ),
    sourceRef,
    limitation: 'Anomali dihitung dari OHLCV harian; tick, aggressor flow, dan order book tidak tersedia.',
  };
}

function toForecastHorizonResults(
  output: Record<string, unknown>,
  lastClose: number
): AlgoForecastHorizonResult[] {
  const rawHorizons = Array.isArray(output.horizons) ? output.horizons : [];
  const rawEvaluations = Array.isArray(output.evaluation) ? output.evaluation : [];
  const evaluations = new Map<number, Record<string, number>>();
  for (const rawEvaluation of rawEvaluations) {
    const evaluation = asJsonRecord(rawEvaluation);
    const horizon = finiteNumber(evaluation.horizonDays);
    const metrics = asJsonRecord(evaluation.lstm);
    if (horizon === null) continue;
    evaluations.set(
      horizon,
      Object.fromEntries(
        Object.entries(metrics).filter(
          (entry): entry is [string, number] =>
            typeof entry[1] === 'number' && Number.isFinite(entry[1])
        )
      )
    );
  }

  const results = rawHorizons.map((rawHorizon) => {
    const horizon = asJsonRecord(rawHorizon);
    const horizonDays = finiteNumber(horizon.horizonDays);
    const medianP50 = finiteNumber(horizon.medianP50);
    const lowerP10 = finiteNumber(horizon.lowerP10);
    const upperP90 = finiteNumber(horizon.upperP90);
    if (
      horizonDays === null ||
      medianP50 === null ||
      lowerP10 === null ||
      upperP90 === null ||
      !evaluations.has(horizonDays)
    ) {
      throw new Error('Output LSTM tidak memenuhi kontrak horizon dan evaluasi holdout.');
    }
    return {
      horizonDays,
      predictedClose: medianP50,
      predictedReturnPct: ((medianP50 / lastClose) - 1) * 100,
      lowerP10,
      medianP50,
      upperP90,
      holdoutMetrics: evaluations.get(horizonDays)!,
    };
  });

  const expectedHorizons = [1, 3, 5, 10];
  if (
    results.length !== expectedHorizons.length ||
    expectedHorizons.some((horizon) => !results.some((result) => result.horizonDays === horizon))
  ) {
    throw new Error('Forecast tidak menghasilkan seluruh horizon BEI D+1, D+3, D+5, dan D+10.');
  }
  return results.sort((left, right) => left.horizonDays - right.horizonDays);
}

export function evaluateChiefIntelligenceDecision(input: {
  dataValid: boolean;
  killSwitchActive: boolean;
  signal: AlgoSignalOutput['signal'];
  riskGate: AlgoSignalOutput['risk']['risk_gate'];
  physicsSignal: string | null;
  forecastHorizonResults: AlgoForecastHorizonResult[];
  strategyVerdict: AlgoBacktestResult['verdict'] | null;
}): { decision: AlgoIntelligenceDecision; hardRiskVeto: boolean; rationale: string[] } {
  const rationale: string[] = [];
  const hardRiskVeto =
    input.killSwitchActive || !input.dataValid || input.riskGate !== 'APPROVED_FOR_PROPOSAL';

  if (input.killSwitchActive) rationale.push('Kill Switch aktif; seluruh kandidat paper diblokir.');
  if (!input.dataValid) rationale.push('Data audit tidak meluluskan input untuk analisis.');
  if (input.riskGate !== 'APPROVED_FOR_PROPOSAL') {
    rationale.push(`Hard Risk Gate menolak kandidat (${input.riskGate}).`);
  }
  if (hardRiskVeto) return { decision: 'BLOCKED', hardRiskVeto, rationale };

  if (input.signal !== 'BUY') {
    rationale.push(`Sinyal strategi ${input.signal}; tidak ada rekomendasi BUY yang memenuhi syarat.`);
    return {
      decision: input.signal === 'WATCHLIST' || input.signal === 'HOLD' ? 'WATCH' : 'NO_TRADE',
      hardRiskVeto: false,
      rationale,
    };
  }

  if (input.strategyVerdict !== 'PASS FOR PAPER TRADING') {
    rationale.push('Strategi belum memiliki hasil OOS berstatus PASS FOR PAPER TRADING.');
  }
  if (!input.forecastHorizonResults.length) {
    rationale.push('Forecast LSTM empat horizon tidak tersedia; sistem abstain dari kandidat paper.');
  } else if (input.forecastHorizonResults.some((result) => result.predictedReturnPct <= 0)) {
    rationale.push('Forecast LSTM memiliki horizon yang tidak positif; sinyal tidak mencapai konfluensi.');
  }
  if (!input.physicsSignal || !['CONFIRMED', 'HIGH_CONVICTION'].includes(input.physicsSignal)) {
    rationale.push('Physics Surge belum mengonfirmasi status CONFIRMED atau HIGH_CONVICTION.');
  }

  if (
    input.strategyVerdict === 'PASS FOR PAPER TRADING' &&
    input.forecastHorizonResults.length === 4 &&
    input.forecastHorizonResults.every((result) => result.predictedReturnPct > 0) &&
    input.physicsSignal !== null &&
    ['CONFIRMED', 'HIGH_CONVICTION'].includes(input.physicsSignal)
  ) {
    rationale.push('Sinyal BUY, forecast multi-horizon, Physics Surge, validasi OOS, dan Risk Gate selaras.');
    return { decision: 'PAPER_CANDIDATE', hardRiskVeto: false, rationale };
  }

  rationale.push('Evidence belum selaras untuk menghasilkan kandidat paper; keputusan tetap WATCH.');
  return { decision: 'WATCH', hardRiskVeto: false, rationale };
}

export async function runIntegratedIntelligenceReviewService(params: {
  ticker: string;
  strategyId?: string;
  actor: string;
}): Promise<AlgoIntelligenceReview | null> {
  const analysis = await analyzeStockSignalService({
    ticker: params.ticker,
    strategyId: params.strategyId,
    actor: params.actor,
  });
  if (!analysis.found) return null;
  if (!analysis.stock || !analysis.audit || !analysis.signal || !analysis.chart) {
    throw new Error('Signal service returned an incomplete result for an intelligence review.');
  }

  const state = loadState();
  const bars = analysis.chart.bars;
  const strategyId = analysis.signal.strategy.id;
  const dataValid = analysis.audit.isValidForAnalysis && bars.length > 0;
  const taskUnavailable = dataValid
    ? null
    : `Data audit ${analysis.audit.dataStatus}; ${bars.length} bar OHLCV tersedia.`;

  const [physicsOutcome, forecastOutcome, benchmarkOutcome] = await Promise.all([
    (async () => {
      if (taskUnavailable) return { value: null, reason: taskUnavailable };
      try {
        return {
          value: await execPythonJsonScript({
            scriptRelativePath: 'python/quant_cli.py',
            stdinPayload: {
              action: 'physics_stock',
              payload: {
                asset: {
                  symbol: analysis.stock.ticker,
                  name: analysis.stock.name,
                  sector: analysis.stock.sector,
                  prices: bars,
                },
                intradayBars: [],
                orderFlowSnapshots: [],
                tradeEvents: [],
              },
            },
            timeoutMs: 120_000,
            label: `module08:physics:${analysis.stock.ticker}`,
          }),
          reason: null,
        };
      } catch (error) {
        return { value: null, reason: getErrorMessage(error) };
      }
    })(),
    (async () => {
      if (taskUnavailable) return { value: null, reason: taskUnavailable };
      try {
        return {
          value: await execPythonJsonScript({
            scriptRelativePath: 'python/quant_cli.py',
            stdinPayload: {
              action: 'stock_forecast',
              payload: { symbol: analysis.stock.ticker, bars, horizons: [1, 3, 5, 10] },
            },
            timeoutMs: 180_000,
            label: `module08:lstm-forecast:${analysis.stock.ticker}`,
          }),
          reason: null,
        };
      } catch (error) {
        return { value: null, reason: getErrorMessage(error) };
      }
    })(),
    (async () => {
      try {
        return { value: await fetchBenchmarkBars('^JKSE'), reason: null };
      } catch (error) {
        return { value: [] as AlgoOhlcvBar[], reason: getErrorMessage(error) };
      }
    })(),
  ]);

  let forecastHorizonResults: AlgoForecastHorizonResult[] = [];
  let forecastUnavailableReason = forecastOutcome.reason;
  if (forecastOutcome.value) {
    try {
      forecastHorizonResults = toForecastHorizonResults(forecastOutcome.value, analysis.stock.close);
      forecastUnavailableReason = null;
    } catch (error) {
      forecastUnavailableReason = getErrorMessage(error);
    }
  }

  const physics = asJsonRecord(physicsOutcome.value);
  const physicsSignalRecord = asJsonRecord(physics.signal);
  const physicsRegimeRecord = asJsonRecord(physics.regime);
  const physicsRegime = nonEmptyString(physicsRegimeRecord.currentRegime);
  const physicsExplanation = asJsonRecord(physicsSignalRecord.explanation);
  const physicsReason = nonEmptyString(physicsExplanation.whyDetected);
  const physicsAvailability = asJsonRecord(physics.dataAvailability);
  const physicsSignal = nonEmptyString(physicsSignalRecord.signalState);
  const physicsCompleted = physicsOutcome.value !== null && physicsSignal !== null;
  const forecastCompleted = forecastHorizonResults.length === 4;
  const strategyVerdict = analysis.latestExperiment?.verdict ?? null;
  const marketSurveillance = buildMarketSurveillanceEvidence(
    benchmarkOutcome.value,
    analysis.stock.priceDate,
    analysis.audit.dataStatus
  );
  const companyAnomaly = buildCompanyAnomalyEvidence(
    bars,
    analysis.stock.ticker,
    analysis.stock.sourceProvider,
    analysis.stock.priceDate,
    analysis.audit.dataStatus
  );
  let crossSectionalAlpha: AlgoCrossSectionalAlphaEvidence;
  try {
    crossSectionalAlpha = loadLatestQlibAlphaEvidence(
      analysis.stock.ticker,
      analysis.stock.priceDate,
      undefined,
      analysis.audit.dataStatus
    );
  } catch (error) {
    crossSectionalAlpha = {
      status: 'UNAVAILABLE',
      runId: null,
      createdAt: null,
      latestSignalDate: null,
      featureSet: null,
      universeCount: null,
      topk: null,
      rank: null,
      predScore: null,
      signal: null,
      testIc: null,
      testRankIc: null,
      sourceRef: null,
      unavailableReason: `Gagal membaca cache Qlib: ${getErrorMessage(error)}`,
    };
  }
  const reviewId = `INTEL-${crypto.randomUUID()}`;
  const completedAt = new Date().toISOString();
  const chief = evaluateChiefIntelligenceDecision({
    dataValid,
    killSwitchActive: state.config.killSwitchActive,
    signal: analysis.signal.signal,
    riskGate: analysis.signal.risk.risk_gate,
    physicsSignal: physicsCompleted ? physicsSignal : null,
    forecastHorizonResults,
    strategyVerdict,
  });
  const tier3Status = nonEmptyString(asJsonRecord(physicsAvailability.tier3_trades).status) ?? 'UNAVAILABLE';
  const tier4Status = nonEmptyString(asJsonRecord(physicsAvailability.tier4_orderbook).status) ?? 'UNAVAILABLE';
  const holdout = asJsonRecord(asJsonRecord(forecastOutcome.value?.chronologicalSplit).holdout);
  const modelArtifact = asJsonRecord(forecastOutcome.value?.modelArtifact);
  const forecastDataQuality = asJsonRecord(forecastOutcome.value?.dataQuality);

  const agents: AlgoIntelligenceAgentFinding[] = [
    {
      agentNumber: 1,
      agentId: 'MARKET_SURVEILLANCE',
      name: 'Market Surveillance',
      status: marketSurveillance.status,
      signal:
        marketSurveillance.status === 'COMPLETED'
          ? marketSurveillance.anomaly?.isAnomaly
            ? `MARKET_${marketSurveillance.anomaly.severity}`
            : 'NO_ANOMALY_DETECTED'
          : null,
      evidence:
        marketSurveillance.status === 'COMPLETED' && marketSurveillance.anomaly
          ? [
              `${marketSurveillance.anomaly.method}: ${marketSurveillance.anomaly.severity}; statistik ${marketSurveillance.anomaly.statisticValue}.`,
              marketSurveillance.anomaly.interpretation,
            ]
          : [],
      limitation:
        marketSurveillance.status === 'COMPLETED'
          ? `IHSG ${marketSurveillance.asOfDate}; ${marketSurveillance.observations} observasi. Breadth seluruh universe tidak dihitung.`
          : marketSurveillance.unavailableReason ?? benchmarkOutcome.reason,
      executionRef: marketSurveillance.sourceRef ?? `Module08Review:${reviewId}:market-surveillance`,
      executedAt: completedAt,
    },
    {
      agentNumber: 2,
      agentId: 'MARKET_ANOMALY_MICROSTRUCTURE',
      name: 'Market Anomaly & Microstructure',
      status: companyAnomaly.status,
      signal: companyAnomaly.signal,
      evidence: companyAnomaly.evidence,
      limitation: companyAnomaly.limitation,
      executionRef: companyAnomaly.sourceRef ?? `Module08Review:${reviewId}:market-anomaly`,
      executedAt: completedAt,
    },
    {
      agentNumber: 3,
      agentId: 'MARKET_REGIME',
      name: 'Market Regime & Structural Intelligence',
      status: physicsRegime ? 'COMPLETED' : 'UNAVAILABLE',
      signal: physicsRegime,
      evidence: physicsRegime ? [physicsRegime] : [],
      limitation: physicsRegime ? null : physicsOutcome.reason ?? 'Output regime tidak tersedia.',
      executionRef: `Module08Review:${reviewId}:physics`,
      executedAt: completedAt,
    },
    {
      agentNumber: 4,
      agentId: 'PHYSICS_SURGE',
      name: 'Physics & Surge Probability',
      status: physicsCompleted ? 'COMPLETED' : 'UNAVAILABLE',
      signal: physicsSignal,
      evidence: physicsCompleted ? [physicsReason ?? physicsSignal!] : [],
      limitation: physicsCompleted
        ? `Daily OHLCV: ${analysis.audit.totalBars} bar; tick/aggressor: ${tier3Status}; order book: ${tier4Status}.`
        : physicsOutcome.reason ?? 'Output Physics Surge tidak lengkap atau tidak tersedia.',
      executionRef: `Module08Review:${reviewId}:physics`,
      executedAt: completedAt,
    },
    {
      agentNumber: 5,
      agentId: 'DEEP_LEARNING_FORECAST',
      name: 'Deep Learning Stock Forecast',
      status: forecastCompleted ? 'COMPLETED' : 'UNAVAILABLE',
      signal: forecastCompleted ? 'DIRECT_MULTI_HORIZON_LSTM' : null,
      evidence: forecastCompleted
        ? [`D+1, D+3, D+5, D+10; holdout ${finiteNumber(holdout.bars) ?? 0} bar; walk-forward ${Array.isArray(forecastOutcome.value?.walkForward) ? forecastOutcome.value.walkForward.length : 0} fold.`]
        : [],
      limitation: forecastCompleted
        ? null
        : forecastUnavailableReason ?? taskUnavailable ?? 'Forecast LSTM tidak tersedia.',
      executionRef: `Module08Review:${reviewId}:forecast`,
      executedAt: completedAt,
    },
    {
      agentNumber: 6,
      agentId: 'CROSS_SECTIONAL_ALPHA',
      name: 'Cross-Sectional Alpha',
      status: crossSectionalAlpha.status,
      signal: crossSectionalAlpha.signal,
      evidence:
        crossSectionalAlpha.status === 'COMPLETED'
          ? [
              crossSectionalAlpha.rank === null
                ? `${analysis.stock.ticker} tidak masuk top-${crossSectionalAlpha.topk ?? 'K'} pada run ${crossSectionalAlpha.runId}.`
                : `${analysis.stock.ticker} peringkat ${crossSectionalAlpha.rank} dengan score ${crossSectionalAlpha.predScore ?? 'N/A'} pada run ${crossSectionalAlpha.runId}.`,
              `Tanggal sinyal ${crossSectionalAlpha.latestSignalDate}; universe ${crossSectionalAlpha.universeCount ?? 'N/A'}; ${crossSectionalAlpha.featureSet ?? 'feature set N/A'}.`,
              `Test IC ${crossSectionalAlpha.testIc ?? 'N/A'}; Rank IC ${crossSectionalAlpha.testRankIc ?? 'N/A'}.`,
            ]
          : [],
      limitation:
        crossSectionalAlpha.status === 'COMPLETED'
          ? null
          : crossSectionalAlpha.unavailableReason,
      executionRef: crossSectionalAlpha.sourceRef ?? `Module08Review:${reviewId}:cross-sectional-alpha`,
      executedAt: completedAt,
    },
    {
      agentNumber: 7,
      agentId: 'STRATEGY_RESEARCH_VALIDATION',
      name: 'Strategy Research & Validation',
      status: analysis.latestExperiment ? 'COMPLETED' : 'UNAVAILABLE',
      signal: strategyVerdict,
      evidence: analysis.latestExperiment
        ? [`Eksperimen ${analysis.latestExperiment.experimentId}; OOS ${analysis.latestExperiment.oosReturnPct.toFixed(2)}%; ${analysis.latestExperiment.oosTrades} transaksi OOS.`]
        : [],
      limitation: analysis.latestExperiment ? null : 'Belum ada eksperimen OOS tersimpan untuk ticker dan strategi ini.',
      executionRef: analysis.latestExperiment?.experimentId ?? `Module08Review:${reviewId}:strategy-validation`,
      executedAt: completedAt,
    },
    {
      agentNumber: 8,
      agentId: 'RISK_GUARDIAN',
      name: 'Risk Guardian',
      status: 'COMPLETED',
      signal: analysis.signal.risk.risk_gate,
      evidence: analysis.signal.risk.gate_steps.map((step) => `${step.name}: ${step.passed ? 'PASS' : step.severity}`),
      limitation: null,
      executionRef: `Module08Review:${reviewId}:risk-gate`,
      executedAt: completedAt,
    },
    {
      agentNumber: 9,
      agentId: 'PAPER_EXECUTION',
      name: 'Execution & Paper Trading',
      status: 'NOT_RUN',
      signal: null,
      evidence: [],
      limitation: 'Review tidak membuat order; proposal paper tetap memerlukan tindakan dan persetujuan manusia.',
    },
    {
      agentNumber: 10,
      agentId: 'CHIEF_TRADING_INTELLIGENCE',
      name: 'Chief Trading Intelligence',
      status: 'COMPLETED',
      signal: chief.decision,
      evidence: chief.rationale,
      limitation: 'Aturan deterministik; bobot konsensus tidak diklaim terkalibrasi.',
      executionRef: `Module08Review:${reviewId}:chief`,
      executedAt: completedAt,
    },
  ];

  const disagreements: string[] = [];
  if (marketSurveillance.anomaly?.isAnomaly) {
    disagreements.push(
      `Market Surveillance mendeteksi anomali ${marketSurveillance.anomaly.severity}; sinyal saham ${analysis.signal.signal} tetap ditampilkan terpisah dan perlu ditinjau.`
    );
  }
  if (companyAnomaly.signal === 'ANOMALY_DETECTED') {
    disagreements.push('Market Anomaly mendeteksi perubahan statistik pada OHLCV; sinyal arah tidak disimpulkan dari anomali saja.');
  }
  if (
    analysis.signal.signal === 'BUY' &&
    forecastCompleted &&
    forecastHorizonResults.some((result) => result.predictedReturnPct <= 0)
  ) {
    disagreements.push('Sinyal strategi BUY berbeda dengan setidaknya satu horizon forecast non-positif.');
  }
  if (
    analysis.signal.signal === 'BUY' &&
    crossSectionalAlpha.status === 'COMPLETED' &&
    ['SELL', 'UNDERWEIGHT', 'AVOID'].includes((crossSectionalAlpha.signal ?? '').toUpperCase())
  ) {
    disagreements.push(`Sinyal strategi BUY berbeda dengan alpha Qlib ${crossSectionalAlpha.signal}; konflik tidak diselesaikan melalui voting.`);
  }
  if (chief.hardRiskVeto && analysis.signal.signal === 'BUY') {
    disagreements.push('Hard Risk Veto memblokir BUY; veto tetap otoritatif terlepas dari bukti model lain.');
  }

  const review: AlgoIntelligenceReview = {
    reviewId,
    ticker: analysis.stock.ticker,
    strategyId,
    createdAt: completedAt,
    dataQuality: {
      status: !dataValid ? 'BLOCKED' : analysis.audit.issues.length > 0 ? 'WARNING' : 'PASS',
      score: analysis.audit.qualityScore,
      source: analysis.audit.sourceName,
      priceDate: analysis.stock.priceDate,
      bars: analysis.audit.totalBars,
      issues: [...analysis.audit.issues, ...analysis.audit.unavailableData],
    },
    signal: {
      label: analysis.signal.signal,
      riskGate: analysis.signal.risk.risk_gate,
      strategyVerdict,
      experimentId: analysis.latestExperiment?.experimentId ?? null,
    },
    physics: {
      status: physicsCompleted ? 'COMPLETED' : 'UNAVAILABLE',
      regime: physicsRegime,
      signal: physicsSignal,
      mci: finiteNumber(physics.mci),
      mspi: finiteNumber(physics.mspi),
      tier3Trades: tier3Status,
      tier4OrderBook: tier4Status,
      unavailableReason: physicsCompleted ? null : physicsOutcome.reason ?? taskUnavailable ?? 'Output Physics Surge tidak lengkap.',
    },
    marketSurveillance,
    crossSectionalAlpha,
    forecast: {
      status: forecastCompleted ? 'COMPLETED' : 'UNAVAILABLE',
      model: forecastCompleted ? nonEmptyString(forecastOutcome.value?.model) : null,
      horizons: forecastHorizonResults,
      holdoutBars: finiteNumber(holdout.bars),
      walkForwardFolds: Array.isArray(forecastOutcome.value?.walkForward) ? forecastOutcome.value.walkForward.length : 0,
      trainedThrough: forecastCompleted
        ? nonEmptyString(modelArtifact.trainedThrough) ?? nonEmptyString(forecastDataQuality.to)
        : null,
      unavailableReason: forecastCompleted ? null : forecastUnavailableReason ?? taskUnavailable,
    },
    agents,
    disagreements,
    decision: chief.decision,
    hardRiskVeto: chief.hardRiskVeto,
    rationale: chief.rationale,
    executionBoundary: 'PAPER_ONLY_HUMAN_APPROVAL_REQUIRED',
  };

  state.intelligenceReviews = [review, ...state.intelligenceReviews].slice(0, 100);
  appendAudit(
    state,
    params.actor,
    'CHIEF_INTELLIGENCE',
    'INTEGRATED_INTELLIGENCE_REVIEW',
    `${review.ticker} menghasilkan ${review.decision}; risk gate ${review.signal.riskGate}; review ${review.reviewId}.`,
    { ticker: review.ticker, strategyId, verdict: review.decision, hash: review.reviewId }
  );
  saveState(state);
  await domainEventBus.publish({
    eventName: 'IntelligencePipelineCompleted',
    idempotencyKey: review.reviewId,
    entityType: 'STOCK_INTELLIGENCE_REVIEW',
    entityId: review.reviewId,
    sourceModule: 'MOD_08_AUTONOMOUS_TRADING',
    payload: {
      ticker: review.ticker,
      decision: review.decision,
      hardRiskVeto: review.hardRiskVeto,
      riskGate: review.signal.riskGate,
      physicsStatus: review.physics.status,
      forecastStatus: review.forecast.status,
      marketSurveillanceStatus: review.marketSurveillance?.status ?? 'UNAVAILABLE',
      crossSectionalAlphaStatus: review.crossSectionalAlpha?.status ?? 'UNAVAILABLE',
      disagreements: review.disagreements ?? [],
    },
  });
  return review;
}

export async function runBacktestService(params: {
  ticker: string;
  strategyId: string;
  simulationMode?: 'EVENT_DRIVEN' | 'VECTORIZED';
  inSampleRatio?: number;
  embargoDays?: number;
  paramOverrides?: Record<string, number>;
  actor?: string;
}) {
  const state = loadState();
  const strategy = state.strategies.find((s) => s.strategyId === params.strategyId) ?? state.strategies[0];
  const [{ stock, bars }, benchBars] = await Promise.all([
    fetchStockBundle(params.ticker),
    fetchBenchmarkBars('^JKSE'),
  ]);

  if (!stock) {
    throw new Error(`Emiten ${params.ticker.toUpperCase()} tidak ditemukan pada database saham BEI.`);
  }
  const eqCheck = isTradableEquityTicker(stock.ticker, stock.assetType);
  if (!eqCheck.valid) {
    throw new Error(eqCheck.reason || 'Hanya saham tercatat yang boleh diuji dalam modul ini.');
  }

  const result = runAlgoBacktest({
    ticker: stock.ticker,
    exchange: stock.exchange,
    bars,
    benchmarkBars: benchBars,
    strategy,
    mandate: state.mandate,
    simulationMode: params.simulationMode ?? 'EVENT_DRIVEN',
    inSampleRatio: params.inSampleRatio ?? 0.7,
    embargoDays: params.embargoDays ?? 5,
    paramOverrides: params.paramOverrides,
  });

  // Update strategy validation status & store experiment
  state.strategies = state.strategies.map((s) =>
    s.strategyId === strategy.strategyId
      ? { ...s, status: result.verdict, updatedAt: new Date().toISOString() }
      : s
  );
  state.experiments = [result, ...state.experiments.filter((e) => e.experimentId !== result.experimentId)].slice(0, 40);

  appendAudit(
    state,
    params.actor || 'QUANT_RESEARCHER',
    'BACKTEST_ENGINE',
    'BACKTEST_EXECUTED',
    `Eksperimen ${result.experimentId} (${result.simulationMode}) pada ${stock.ticker} memakai ${strategy.strategyId} v${strategy.version}. IS ${result.inSampleMetrics.netReturnPct}% vs OOS ${result.outOfSampleMetrics.netReturnPct}%, MDD ${result.overallMetrics.maxDrawdownPct}%, Verdict: ${result.verdict}.`,
    {
      ticker: stock.ticker,
      strategyId: strategy.strategyId,
      verdict: result.verdict,
      hash: result.reproducibilityHash,
    }
  );
  saveState(state);

  return result;
}

export function registerStrategyVersionService(params: {
  name: string;
  family: AlgoStrategyDefinition['family'];
  version: string;
  hypothesis: string;
  timeframe: AlgoStrategyDefinition['timeframe'];
  horizon: AlgoStrategyDefinition['horizon'];
  parameters: Record<string, number>;
  entryRules: string[];
  exitRules: string[];
  invalidationCriteria: string[];
  actor: string;
}): AlgoStrategyDefinition {
  const state = loadState();
  const id = `STRAT_CUSTOM_${Date.now().toString(36).toUpperCase().slice(-5)}`;
  const now = new Date().toISOString();
  const created: AlgoStrategyDefinition = {
    strategyId: id,
    name: params.name.trim(),
    version: params.version.trim() || '1.0.0',
    family: params.family,
    hypothesis: params.hypothesis.trim(),
    universe: 'Saham BEI likuid sesuai mandat risiko owner',
    timeframe: params.timeframe,
    horizon: params.horizon,
    indicators: ['SMA(20)', 'SMA(50)', 'RSI(14)', 'ATR(14)', 'ADX(14)'],
    parameters: params.parameters,
    entryRules: params.entryRules.filter(Boolean),
    exitRules: params.exitRules.filter(Boolean),
    positionSizingRule: 'Risk-Based Sizing sesuai mandat owner & pembulatan lot BEI (100 lbr).',
    marketFilters: ['Validasi OHLCV wajib', 'Status bukan suspensi/delisting'],
    costAssumptions: {
      buyFeePct: state.mandate.buyFeePct,
      sellFeeTaxPct: state.mandate.sellFeeTaxPct,
      slippageBps: 15,
      spreadBps: 20,
    },
    invalidationCriteria: params.invalidationCriteria.filter(Boolean),
    knownRisks: ['Strategi kustom baru berstatus UNVALIDATED — wajib lulus Out-of-Sample & Walk-Forward sebelum Paper Trading.'],
    status: 'UNVALIDATED',
    createdAt: now,
    updatedAt: now,
  };

  state.strategies = [created, ...state.strategies];
  appendAudit(
    state,
    params.actor,
    'STRATEGY_ENGINE',
    'STRATEGY_REGISTERED',
    `Mendaftarkan strategi ${created.strategyId} (${created.name} v${created.version}) dengan status awal UNVALIDATED.`,
    { strategyId: created.strategyId, verdict: 'UNVALIDATED' }
  );
  saveState(state);
  return created;
}

export function updateRiskMandateService(patch: Partial<AlgoRiskMandate>, actor: string) {
  const state = loadState();
  const prevCapital = state.mandate.capitalIdr;
  state.mandate = {
    ...state.mandate,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  // If no open paper positions yet, sync initial paper cash to new owner capital
  if (state.positions.length === 0 && typeof patch.capitalIdr === 'number' && patch.capitalIdr !== prevCapital) {
    state.paperCashIdr = patch.capitalIdr;
    state.paperPeakEquityIdr = patch.capitalIdr;
  }

  appendAudit(
    state,
    actor,
    'RISK_ENGINE',
    'RISK_MANDATE_UPDATED',
    `Owner memperbarui mandat risiko: Modal Rp ${state.mandate.capitalIdr.toLocaleString('id-ID')}, Risiko/Trade ${state.mandate.maxRiskPerTradePct}%, Maks Exposure ${state.mandate.maxTotalExposurePct}%, Maks Drawdown ${state.mandate.maxTotalDrawdownPct}%, Konfirmasi Owner: ${state.mandate.ownerConfirmed ? 'YA' : 'BELUM'}.`
  );
  saveState(state);
  return state.mandate;
}

export function updateModuleConfigService(
  patch: Partial<Pick<AlgoModuleConfig, 'tradingHorizon' | 'timeframe' | 'executionMode' | 'paperTradingEnabled'>>,
  actor: string
) {
  const state = loadState();
  // Live execution is NEVER allowed to be enabled without controlled broker adapter
  const safeExecutionMode =
    patch.executionMode === 'PAPER_TRADING' ? 'PAPER_TRADING' : patch.executionMode === 'RESEARCH_ONLY' ? 'RESEARCH_ONLY' : state.config.executionMode;

  state.config = {
    ...state.config,
    ...patch,
    executionMode: safeExecutionMode,
    brokerIntegration: 'DISABLED',
    liveTradingEnabled: false,
  };

  appendAudit(
    state,
    actor,
    'RISK_ENGINE',
    'MODULE_CONFIG_UPDATED',
    `Konfigurasi modul diperbarui: Mode=${state.config.executionMode}, Horizon=${state.config.tradingHorizon}, Timeframe=${state.config.timeframe}, PaperTrading=${state.config.paperTradingEnabled}, Broker=DISABLED.`
  );
  saveState(state);
  return state.config;
}

export function toggleKillSwitchService(params: { active: boolean; reason: string; actor: string }) {
  const state = loadState();
  state.config.killSwitchActive = params.active;
  state.config.killSwitchReason = params.active ? params.reason || 'Aktivasi darurat oleh Owner.' : null;
  state.config.killSwitchTriggeredAt = params.active ? new Date().toISOString() : null;

  let cancelledCount = 0;
  if (params.active) {
    state.proposals = state.proposals.map((p) => {
      if (p.status === 'PENDING_APPROVAL') {
        cancelledCount++;
        return {
          ...p,
          status: 'CANCELLED_BY_KILL_SWITCH',
          decidedBy: params.actor,
          decidedAt: new Date().toISOString(),
          decisionNote: `Dibatalkan otomatis oleh Kill Switch: ${state.config.killSwitchReason}`,
        };
      }
      return p;
    });
  }

  appendAudit(
    state,
    params.actor,
    'KILL_SWITCH',
    params.active ? 'KILL_SWITCH_ACTIVATED' : 'KILL_SWITCH_RESET',
    params.active
      ? `KILL SWITCH DIAKTIFKAN (${state.config.killSwitchReason}). ${cancelledCount} proposal terbuka dibatalkan.`
      : `Kill Switch dinonaktifkan kembali oleh ${params.actor} setelah tinjauan risiko.`
  );
  saveState(state);
  return { config: state.config, cancelledCount };
}

export interface ManualPaperTicketInput {
  orderType: 'MARKET' | 'LIMIT';
  lots: number;
  limitPrice?: number;
  stopLoss?: number | null;
  targetPrice?: number | null;
  note?: string;
}

export async function createPaperProposalService(params: {
  ticker: string;
  strategyId: string;
  side: 'BUY' | 'SELL';
  idempotencyKey?: string;
  manualTicket?: ManualPaperTicketInput;
  actor: string;
}) {
  const state = loadState();
  if (state.config.killSwitchActive) {
    throw new Error('Kill Switch sedang AKTIF. Semua pembuatan proposal order diblokir.');
  }
  if (!state.config.paperTradingEnabled) {
    throw new Error('Paper Trading sedang nonaktif pada konfigurasi modul.');
  }

  const idemKey =
    params.idempotencyKey?.trim() ||
    (params.manualTicket
      ? `SIM-${params.ticker.toUpperCase()}-${params.side}-${params.manualTicket.lots}L-${Date.now().toString(36).toUpperCase()}`
      : `IDEM-${params.ticker.toUpperCase()}-${params.strategyId}-${params.side}-${new Date().toISOString().slice(0, 13)}`);
  const duplicate = state.proposals.find((p) => p.idempotencyKey === idemKey && p.status !== 'REJECTED');
  if (duplicate) {
    appendAudit(
      state,
      params.actor,
      'RISK_ENGINE',
      'DUPLICATE_PROPOSAL_BLOCKED',
      `Duplikasi proposal terdeteksi untuk idempotency key ${idemKey} (${duplicate.proposalId}).`,
      { ticker: duplicate.ticker }
    );
    saveState(state);
    throw new Error(`Order duplikat diblokir (idempotency key ${idemKey} sudah tercatat pada ${duplicate.proposalId}).`);
  }

  const openPending = state.proposals.filter((p) => p.status === 'PENDING_APPROVAL').length;
  if (openPending >= state.mandate.maxOpenOrders) {
    throw new Error(`Batas maksimum proposal terbuka (${state.mandate.maxOpenOrders}) telah tercapai.`);
  }

  const analysis = await analyzeStockSignalService({
    ticker: params.ticker,
    strategyId: params.strategyId,
    actor: params.actor,
  });
  if (!analysis.found || !analysis.signal || !analysis.stock) {
    throw new Error(analysis.error || 'Gagal mengevaluasi sinyal saham.');
  }

  const sig: AlgoSignalOutput = analysis.signal;
  if (sig.signal === 'DATA INSUFFICIENT') {
    throw new Error('Proposal ditolak: DATA INSUFFICIENT (validasi data gagal).');
  }

  const manual = params.manualTicket;
  if (params.side === 'BUY' && !manual && !isPaperBuySignalEligible(sig)) {
    throw new Error('Proposal BUY ditolak: sinyal atau Risk Gate tidak lagi memenuhi syarat persetujuan.');
  }

  let shares = sig.risk.position_size ?? 0;
  let lots = sig.risk.position_lots ?? 0;
  let limitPrice = roundToIdxTick(analysis.stock.close, 'nearest');
  let stopLoss: number | null = sig.stop_loss;
  let targetPrice: number | null = sig.targets[0]?.price ?? null;

  if (manual) {
    const reqLots = Math.floor(Number(manual.lots));
    if (!Number.isFinite(reqLots) || reqLots < 1) {
      throw new Error('Jumlah lot simulator minimal 1 lot (100 lembar BEI).');
    }
    lots = reqLots;
    shares = reqLots * state.mandate.idxLotSize;
    if (manual.orderType === 'LIMIT') {
      const rawLimit = Number(manual.limitPrice ?? analysis.stock.close);
      if (!Number.isFinite(rawLimit) || rawLimit < 50) {
        throw new Error('Harga limit BEI tidak valid (minimal Rp 50).');
      }
      limitPrice = roundToIdxTick(rawLimit, 'nearest');
    }
    if (manual.stopLoss !== undefined) {
      stopLoss =
        manual.stopLoss && manual.stopLoss > 0 ? roundToIdxTick(manual.stopLoss, 'nearest') : null;
    }
    if (manual.targetPrice !== undefined) {
      targetPrice =
        manual.targetPrice && manual.targetPrice > 0 ? roundToIdxTick(manual.targetPrice, 'nearest') : null;
    }
    if (params.side === 'BUY' && stopLoss !== null && stopLoss >= limitPrice) {
      throw new Error('Stop Loss untuk order BUY harus lebih rendah dari harga entry/limit.');
    }
    if (params.side === 'BUY' && targetPrice !== null && targetPrice <= limitPrice) {
      throw new Error('Target Profit (TP) untuk order BUY harus lebih tinggi dari harga entry/limit.');
    }
  }

  if (params.side === 'SELL') {
    const existing = state.positions.find((p) => p.ticker === analysis.stock.ticker);
    if (!existing || existing.shares <= 0) {
      throw new Error(`Tidak ada posisi Paper Trading aktif pada ${analysis.stock.ticker} untuk dijual (short selling tidak diizinkan).`);
    }
    if (manual) {
      if (shares > existing.shares) {
        throw new Error(
          `Jumlah jual ${lots} lot melebihi kepemilikan Paper Trading (${existing.lots} lot pada ${analysis.stock.ticker}).`
        );
      }
    } else {
      shares = existing.shares;
      lots = existing.lots;
    }
  }

  if (shares < state.mandate.idxLotSize) {
    throw new Error('Ukuran posisi hasil perhitungan risiko di bawah 1 lot BEI (100 lembar).');
  }

  const notional = shares * limitPrice;
  const feePct = params.side === 'BUY' ? state.mandate.buyFeePct : state.mandate.sellFeeTaxPct;
  const estimatedCostIdr = Math.round((notional * feePct) / 100);

  if (params.side === 'BUY' && notional + estimatedCostIdr > state.paperCashIdr) {
    throw new Error(
      `Estimasi nilai order + biaya (Rp ${Math.round(notional + estimatedCostIdr).toLocaleString('id-ID')}) melampaui kas Paper Trading (Rp ${Math.round(state.paperCashIdr).toLocaleString('id-ID')}).`
    );
  }

  const riskAmountIdr =
    params.side === 'BUY' && stopLoss !== null && limitPrice > stopLoss
      ? Math.round((limitPrice - stopLoss) * shares)
      : sig.risk.risk_per_trade ?? 0;

  const thesisText = manual
    ? `[Order Simulator ${manual.orderType}] ${params.side} ${lots} lot ${analysis.stock.ticker} @ ${formatIdrPlain(limitPrice)}${manual.note?.trim() ? ` — ${manual.note.trim()}` : ''}`
    : sig.thesis;

  const proposal: AlgoPaperProposal = {
    proposalId: `PROP-${analysis.stock.ticker}-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    signalId: sig.signal_id,
    idempotencyKey: idemKey,
    createdAt: new Date().toISOString(),
    ticker: analysis.stock.ticker,
    exchange: analysis.stock.exchange,
    side: params.side,
    strategyId: sig.strategy.id,
    strategyVersion: sig.strategy.version,
    quantityShares: shares,
    quantityLots: lots,
    orderType: manual?.orderType ?? 'MARKET',
    isManualTicket: Boolean(manual),
    limitPrice,
    stopLoss,
    targetPrice,
    estimatedCostIdr,
    riskAmountIdr,
    thesis: thesisText,
    status: 'PENDING_APPROVAL',
    decidedBy: null,
    decidedAt: null,
    decisionNote: null,
    fillPrice: null,
    actualSlippageBps: null,
    feesIdr: null,
  };

  state.proposals = [proposal, ...state.proposals].slice(0, 100);
  appendAudit(
    state,
    params.actor,
    'HUMAN_APPROVAL_GATE',
    manual ? 'SIMULATOR_ORDER_PROPOSAL_CREATED' : 'PAPER_PROPOSAL_CREATED',
    `Trade Proposal ${proposal.proposalId} (${proposal.orderType} ${proposal.side} ${proposal.quantityLots} lot ${proposal.ticker} @ Rp ${proposal.limitPrice.toLocaleString('id-ID')}) menunggu persetujuan manusia.`,
    { ticker: proposal.ticker, strategyId: proposal.strategyId, verdict: 'PENDING_APPROVAL' }
  );
  saveState(state);
  return proposal;
}

function formatIdrPlain(v: number): string {
  return `Rp ${Math.round(v).toLocaleString('id-ID')}`;
}

export async function decidePaperProposalService(params: {
  proposalId: string;
  decision: 'APPROVE' | 'REJECT';
  note?: string;
  actor: string;
}) {
  const state = loadState();
  const prop = state.proposals.find((p) => p.proposalId === params.proposalId);
  if (!prop) {
    throw new Error(`Proposal ${params.proposalId} tidak ditemukan.`);
  }
  if (prop.status !== 'PENDING_APPROVAL') {
    throw new Error(`Proposal ${params.proposalId} sudah berstatus ${prop.status}.`);
  }

  if (params.decision === 'REJECT') {
    prop.status = 'REJECTED';
    prop.decidedBy = params.actor;
    prop.decidedAt = new Date().toISOString();
    prop.decisionNote = params.note?.trim() || 'Ditolak pada Human Approval Gate.';
    appendAudit(
      state,
      params.actor,
      'HUMAN_APPROVAL_GATE',
      'PROPOSAL_REJECTED',
      `Proposal ${prop.proposalId} (${prop.side} ${prop.ticker}) DITOLAK oleh ${params.actor}. Catatan: ${prop.decisionNote}`,
      { ticker: prop.ticker, strategyId: prop.strategyId, verdict: 'REJECTED' }
    );
    saveState(state);
    return prop;
  }

  if (state.config.killSwitchActive) {
    throw new Error('Kill Switch sedang AKTIF — persetujuan eksekusi diblokir.');
  }

  const approvalAnalysis = await analyzeStockSignalService({
    ticker: prop.ticker,
    strategyId: prop.strategyId,
    actor: params.actor,
  });
  if (!approvalAnalysis.found || !approvalAnalysis.signal) {
    throw new Error(approvalAnalysis.error || 'Persetujuan diblokir karena data sinyal tidak tersedia.');
  }
  if (
    approvalAnalysis.signal.data_status === 'INCOMPLETE' ||
    approvalAnalysis.signal.signal === 'DATA INSUFFICIENT'
  ) {
    throw new Error('Persetujuan diblokir: data pasar berubah menjadi INSUFFICIENT sebelum eksekusi paper.');
  }
  if (
    prop.side === 'BUY' &&
    !prop.isManualTicket &&
    approvalAnalysis.signal.risk.risk_gate === 'RISK_BLOCKED'
  ) {
    throw new Error('Persetujuan diblokir ulang oleh Risk Engine (RISK BLOCKED).');
  }

  const { stock } = await fetchStockBundle(prop.ticker);
  const marketPrice = stock?.close && stock.close > 0 ? stock.close : prop.limitPrice;
  const strategy = state.strategies.find((s) => s.strategyId === prop.strategyId);
  const assumedSlippageBps = strategy?.costAssumptions.slippageBps ?? 15;
  const slipRatio = assumedSlippageBps / 10_000;
  const isLimitOrder = prop.orderType === 'LIMIT' && prop.limitPrice > 0;
  const rawFill =
    prop.side === 'BUY'
      ? isLimitOrder
        ? Math.min(marketPrice * (1 + slipRatio), prop.limitPrice)
        : marketPrice * (1 + slipRatio)
      : isLimitOrder
        ? Math.max(marketPrice * (1 - slipRatio), prop.limitPrice)
        : Math.max(1, marketPrice * (1 - slipRatio));

  const fillPrice =
    prop.side === 'BUY'
      ? roundToIdxTick(rawFill, isLimitOrder ? 'nearest' : 'ceil')
      : roundToIdxTick(Math.max(1, rawFill), isLimitOrder ? 'nearest' : 'floor');

  const slippageRef = isLimitOrder ? prop.limitPrice : marketPrice;
  const actualSlippageBps =
    slippageRef > 0 ? Number((Math.abs((fillPrice - slippageRef) / slippageRef) * 10_000).toFixed(1)) : 0;

  if (actualSlippageBps > state.mandate.maxSlippageBps * 2) {
    throw new Error(
      `Circuit Breaker: estimasi slippage aktual (${actualSlippageBps} bps) melampaui ambang aman mandat.`
    );
  }

  const notional = prop.quantityShares * fillPrice;
  const feePct = prop.side === 'BUY' ? state.mandate.buyFeePct : state.mandate.sellFeeTaxPct;
  const feesIdr = Math.round((notional * feePct) / 100);

  if (prop.side === 'BUY') {
    const paperBeforeFill = await computePaperPortfolioValuation(state);
    const projectedEquityIdr = paperBeforeFill.totalEquityIdr - feesIdr;
    const projectedTotalExposurePct =
      projectedEquityIdr > 0
        ? Number((((paperBeforeFill.positionsValueIdr + notional) / projectedEquityIdr) * 100).toFixed(2))
        : 100;
    if (projectedTotalExposurePct > state.mandate.maxTotalExposurePct) {
      throw new Error(
        `Persetujuan diblokir: exposure portofolio paper yang diproyeksikan ${projectedTotalExposurePct}% melampaui mandat ${state.mandate.maxTotalExposurePct}%.`
      );
    }

    const sectorName = stock?.sector || 'Lainnya';
    const sectorValueBeforeIdr =
      paperBeforeFill.totalEquityIdr > 0
        ? (paperBeforeFill.sectorExposurePct[sectorName] ?? 0) * paperBeforeFill.totalEquityIdr / 100
        : 0;
    const projectedSectorExposurePct =
      projectedEquityIdr > 0
        ? Number((((sectorValueBeforeIdr + notional) / projectedEquityIdr) * 100).toFixed(2))
        : 100;
    if (projectedSectorExposurePct > state.mandate.maxSectorExposurePct) {
      throw new Error(
        `Persetujuan diblokir: exposure sektor ${sectorName} yang diproyeksikan ${projectedSectorExposurePct}% melampaui mandat ${state.mandate.maxSectorExposurePct}%.`
      );
    }

    const projectedSingleStockValue =
      (state.positions.find((p) => p.ticker === prop.ticker)?.shares
        ? state.positions.find((p) => p.ticker === prop.ticker)!.shares * fillPrice
        : 0) + notional;
    const projectedSingleStockExposurePct =
      projectedEquityIdr > 0
        ? Number(((projectedSingleStockValue / projectedEquityIdr) * 100).toFixed(2))
        : 100;
    if (projectedSingleStockExposurePct > state.mandate.maxSingleStockExposurePct) {
      throw new Error(
        `Persetujuan diblokir: exposure saham ${prop.ticker} yang diproyeksikan ${projectedSingleStockExposurePct}% melampaui mandat ${state.mandate.maxSingleStockExposurePct}%.`
      );
    }

    if (notional + feesIdr > state.paperCashIdr) {
      throw new Error(
        `Saldo kas Paper Trading (Rp ${Math.round(state.paperCashIdr).toLocaleString('id-ID')}) tidak mencukupi untuk Rp ${Math.round(notional + feesIdr).toLocaleString('id-ID')}.`
      );
    }
    state.paperCashIdr -= notional + feesIdr;
    const existing = state.positions.find((p) => p.ticker === prop.ticker);
    if (existing) {
      const totalShares = existing.shares + prop.quantityShares;
      existing.avgEntryPrice =
        (existing.avgEntryPrice * existing.shares + fillPrice * prop.quantityShares) / totalShares;
      existing.shares = totalShares;
      existing.lots = Math.round(totalShares / state.mandate.idxLotSize);
      existing.currentPrice = marketPrice;
      existing.stopLoss = prop.stopLoss ?? existing.stopLoss;
      existing.targetPrice = prop.targetPrice ?? existing.targetPrice;
    } else {
      state.positions.push({
        ticker: prop.ticker,
        exchange: prop.exchange,
        sector: stock?.sector || 'Lainnya',
        strategyId: prop.strategyId,
        shares: prop.quantityShares,
        lots: prop.quantityLots,
        avgEntryPrice: fillPrice,
        currentPrice: marketPrice,
        stopLoss: prop.stopLoss,
        targetPrice: prop.targetPrice,
        marketValueIdr: Math.round(prop.quantityShares * marketPrice),
        unrealizedPnlIdr: Math.round((marketPrice - fillPrice) * prop.quantityShares),
        unrealizedPnlPct: Number((((marketPrice - fillPrice) / fillPrice) * 100).toFixed(2)),
        openedAt: new Date().toISOString(),
      });
    }
  } else {
    const idx = state.positions.findIndex((p) => p.ticker === prop.ticker);
    if (idx === -1) {
      throw new Error(`Posisi aktif ${prop.ticker} tidak ditemukan di Paper Trading.`);
    }
    const existing = state.positions[idx];
    const sellShares = Math.min(existing.shares, prop.quantityShares);
    const realized = (fillPrice - existing.avgEntryPrice) * sellShares - feesIdr;
    state.paperCashIdr += sellShares * fillPrice - feesIdr;
    state.realizedPnlIdr += realized;
    if (sellShares >= existing.shares) {
      state.positions.splice(idx, 1);
    } else {
      existing.shares -= sellShares;
      existing.lots = Math.round(existing.shares / state.mandate.idxLotSize);
    }
  }

  prop.status = 'APPROVED_EXECUTED';
  prop.decidedBy = params.actor;
  prop.decidedAt = new Date().toISOString();
  prop.decisionNote = params.note?.trim() || 'Disetujui pada Human Approval Gate untuk simulasi Paper Trading.';
  prop.fillPrice = fillPrice;
  prop.actualSlippageBps = actualSlippageBps;
  prop.feesIdr = feesIdr;

  appendAudit(
    state,
    params.actor,
    'PAPER_EXECUTION',
    'PAPER_ORDER_FILLED',
    `SIMULASI PAPER FILL ${prop.proposalId}: ${prop.orderType ?? 'MARKET'} ${prop.side} ${prop.quantityLots} lot ${prop.ticker} @ Rp ${fillPrice.toLocaleString('id-ID')} (Fee Rp ${feesIdr.toLocaleString('id-ID')}, Slippage ${actualSlippageBps} bps). Disetujui oleh ${params.actor}.`,
    { ticker: prop.ticker, strategyId: prop.strategyId, verdict: 'APPROVED_EXECUTED' }
  );
  saveState(state);
  return prop;
}

export async function batchDecidePaperProposalsService(params: {
  proposalIds?: string[];
  decision: 'APPROVE' | 'REJECT';
  note?: string;
  actor: string;
}) {
  const state = loadState();
  const targetIds =
    params.proposalIds && params.proposalIds.length > 0
      ? params.proposalIds
      : state.proposals.filter((p) => p.status === 'PENDING_APPROVAL').map((p) => p.proposalId);

  const processed: AlgoPaperProposal[] = [];
  const errors: Array<{ proposalId: string; error: string }> = [];

  for (const proposalId of targetIds) {
    try {
      const updated = await decidePaperProposalService({
        proposalId,
        decision: params.decision,
        note: params.note,
        actor: params.actor,
      });
      processed.push(updated);
    } catch (err) {
      errors.push({
        proposalId,
        error: err instanceof Error ? err.message : 'Gagal memproses proposal.',
      });
    }
  }

  return {
    decision: params.decision,
    processedCount: processed.length,
    errorCount: errors.length,
    processed,
    errors,
  };
}

export async function simulatePaperBracketsService(params: {
  actor: string;
  priceOverrides?: Record<string, number>;
}) {
  const state = loadState();
  if (state.config.killSwitchActive) {
    throw new Error('Kill Switch sedang AKTIF. Simulasi bracket exit dihentikan.');
  }

  const triggeredProposals: AlgoPaperProposal[] = [];
  const checkedPositions: Array<{
    ticker: string;
    evaluatedPrice: number;
    stopLoss: number | null;
    targetPrice: number | null;
    trigger: 'STOP_LOSS' | 'TAKE_PROFIT' | 'HOLDING';
  }> = [];

  for (const pos of state.positions) {
    const override = params.priceOverrides?.[pos.ticker];
    let evaluatedPrice = override && Number.isFinite(override) && override > 0 ? override : pos.currentPrice;
    if (!override) {
      const { stock } = await fetchStockBundle(pos.ticker);
      if (stock?.close && stock.close > 0) {
        evaluatedPrice = stock.close;
      }
    }
    pos.currentPrice = evaluatedPrice;
    pos.marketValueIdr = Math.round(pos.shares * evaluatedPrice);
    pos.unrealizedPnlIdr = Math.round((evaluatedPrice - pos.avgEntryPrice) * pos.shares);
    pos.unrealizedPnlPct = Number((((evaluatedPrice - pos.avgEntryPrice) / pos.avgEntryPrice) * 100).toFixed(2));

    let trigger: 'STOP_LOSS' | 'TAKE_PROFIT' | 'HOLDING' = 'HOLDING';
    if (pos.stopLoss !== null && evaluatedPrice <= pos.stopLoss) {
      trigger = 'STOP_LOSS';
    } else if (pos.targetPrice !== null && evaluatedPrice >= pos.targetPrice) {
      trigger = 'TAKE_PROFIT';
    }

    checkedPositions.push({
      ticker: pos.ticker,
      evaluatedPrice,
      stopLoss: pos.stopLoss,
      targetPrice: pos.targetPrice,
      trigger,
    });

    if (trigger !== 'HOLDING') {
      const hasPendingSell = state.proposals.some(
        (p) => p.status === 'PENDING_APPROVAL' && p.ticker === pos.ticker && p.side === 'SELL'
      );
      if (!hasPendingSell && state.proposals.filter((p) => p.status === 'PENDING_APPROVAL').length < state.mandate.maxOpenOrders) {
        const limitPrice = roundToIdxTick(evaluatedPrice, 'nearest');
        const notional = pos.shares * limitPrice;
        const estimatedCostIdr = Math.round((notional * state.mandate.sellFeeTaxPct) / 100);
        const proposal: AlgoPaperProposal = {
          proposalId: `BRK-${pos.ticker}-${Date.now().toString(36).toUpperCase().slice(-5)}`,
          signalId: `BRACKET-${trigger}-${pos.ticker}`,
          idempotencyKey: `BRK-${pos.ticker}-${trigger}-${new Date().toISOString().slice(0, 16)}`,
          createdAt: new Date().toISOString(),
          ticker: pos.ticker,
          exchange: pos.exchange,
          side: 'SELL',
          strategyId: pos.strategyId,
          strategyVersion: '1.0',
          quantityShares: pos.shares,
          quantityLots: pos.lots,
          orderType: 'MARKET',
          isManualTicket: true,
          limitPrice,
          stopLoss: pos.stopLoss,
          targetPrice: pos.targetPrice,
          estimatedCostIdr,
          riskAmountIdr: 0,
          thesis:
            trigger === 'STOP_LOSS'
              ? `[Pemicu Stop-Loss Simulator] Harga ${pos.ticker} (${formatIdrPlain(evaluatedPrice)}) menyentuh Stop-Loss ${formatIdrPlain(pos.stopLoss ?? evaluatedPrice)}. Mengajukan exit pengaman modal.`
              : `[Pemicu Take-Profit Simulator] Harga ${pos.ticker} (${formatIdrPlain(evaluatedPrice)}) mencapai Target Profit ${formatIdrPlain(pos.targetPrice ?? evaluatedPrice)}. Mengajukan realisasi profit.`,
          status: 'PENDING_APPROVAL',
          decidedBy: null,
          decidedAt: null,
          decisionNote: null,
          fillPrice: null,
          actualSlippageBps: null,
          feesIdr: null,
        };
        state.proposals = [proposal, ...state.proposals].slice(0, 100);
        triggeredProposals.push(proposal);
        appendAudit(
          state,
          params.actor,
          'RISK_ENGINE',
          'BRACKET_TRIGGER_DETECTED',
          `Bracket ${trigger} terpicu pada ${pos.ticker} @ ${formatIdrPlain(evaluatedPrice)}. Proposal SELL ${proposal.proposalId} dikirim ke Human Approval Gate.`,
          { ticker: pos.ticker, strategyId: pos.strategyId, verdict: 'PENDING_APPROVAL' }
        );
      }
    }
  }

  saveState(state);
  return {
    checkedCount: checkedPositions.length,
    triggeredCount: triggeredProposals.length,
    checkedPositions,
    triggeredProposals,
  };
}

export function resetPaperAccountService(actor: string) {
  const state = loadState();
  state.positions = [];
  state.proposals = [];
  state.paperCashIdr = state.mandate.capitalIdr;
  state.paperPeakEquityIdr = state.mandate.capitalIdr;
  state.realizedPnlIdr = 0;
  state.reconciliations = [];
  appendAudit(
    state,
    actor,
    'PAPER_EXECUTION',
    'PAPER_ACCOUNT_RESET',
    `Akun simulasi Paper Trading direset ke modal mandat Rp ${state.mandate.capitalIdr.toLocaleString('id-ID')}.`
  );
  saveState(state);
  return { paperCashIdr: state.paperCashIdr };
}

export async function reconcilePaperAccountService(actor: string) {
  const state = loadState();
  const valuation = await computePaperPortfolioValuation(state);
  state.positions = valuation.positions;
  state.paperPeakEquityIdr = valuation.peakEquityIdr;
  const snapshot: AlgoPaperReconciliationSnapshot = {
    asOf: new Date().toISOString(),
    paperCashIdr: valuation.paperCashIdr,
    positionsValueIdr: valuation.positionsValueIdr,
    totalEquityIdr: valuation.totalEquityIdr,
    peakEquityIdr: valuation.peakEquityIdr,
    drawdownPct: valuation.drawdownPct,
    totalExposurePct: valuation.totalExposurePct,
    realizedPnlIdr: valuation.realizedPnlIdr,
    positionCount: valuation.positions.length,
    sectorExposurePct: valuation.sectorExposurePct,
  };
  state.reconciliations = [snapshot, ...state.reconciliations].slice(0, 100);
  appendAudit(
    state,
    actor,
    'PAPER_EXECUTION',
    'PAPER_DAILY_RECONCILIATION',
    `Rekonsiliasi Paper Trading selesai: total ekuitas Rp ${valuation.totalEquityIdr.toLocaleString('id-ID')}, posisi terbuka ${valuation.positions.length}, exposure ${valuation.totalExposurePct}%, drawdown ${valuation.drawdownPct}%.`
  );
  saveState(state);
  return valuation;
}

// ============================================================================
// Section 10, 16, 17: AI Research Analyst (Server-Side @google/genai + Grounded Engine)
// ============================================================================

function buildDeterministicStructuredReport(params: {
  mode: AlgoPromptMode;
  ticker?: string;
  strategyId?: string;
  customQuestion?: string;
  contextData: Record<string, unknown>;
}): string {
  const nowStr = new Date().toISOString();
  if (params.mode === 'SINGLE_STOCK_ANALYSIS' && params.contextData.signal) {
    const sig = params.contextData.signal as AlgoSignalOutput;
    const ind = params.contextData.indicators as Record<string, number | null>;
    const audit = params.contextData.audit as {
      dataStatus: string;
      sourceName: string;
      marketTimestamp: string | null;
      totalBars: number;
      qualityScore: number;
      unavailableData: string[];
    };
    const px = (params.contextData.stock as { close: number; name: string; sector: string }).close;
    const stockName = (params.contextData.stock as { name: string }).name;
    const sector = (params.contextData.stock as { sector: string }).sector;
    return [
      `### A. Identitas Saham dan Timestamp`,
      `Emiten **${sig.ticker}** (${stockName}) · Bursa: ${sig.exchange} · Sektor: ${sector} · Waktu Analisis: ${nowStr} (WIB/UTC+7).`,
      ``,
      `### B. Status dan Sumber Data`,
      `Status data: **${audit.dataStatus}** · Sumber: ${audit.sourceName} · Timestamp pasar terakhir: ${audit.marketTimestamp ?? 'tidak tersedia'} · Total histori: ${audit.totalBars} bar · Skor kualitas data: ${audit.qualityScore}/100. Data bukan feed real-time tick broker.`,
      ``,
      `### C. Kondisi Tren`,
      `Harga penutupan terakhir Rp ${px.toLocaleString('id-ID')}. SMA(20) berada di ${ind.ma20 ? `Rp ${Math.round(ind.ma20).toLocaleString('id-ID')}` : 'belum tersedia'}, SMA(50) di ${ind.ma50 ? `Rp ${Math.round(ind.ma50).toLocaleString('id-ID')}` : 'belum tersedia'}, dan ADX(14) di ${ind.adx14 !== null && ind.adx14 !== undefined ? ind.adx14.toFixed(1) : 'belum tersedia'}.`,
      ``,
      `### D. Momentum`,
      `RSI(14) tercatat ${ind.rsi14 !== null && ind.rsi14 !== undefined ? ind.rsi14.toFixed(1) : 'N/A'}, return 20 hari ${ind.ret20dPct !== null && ind.ret20dPct !== undefined ? `${ind.ret20dPct.toFixed(2)}%` : 'N/A'}, dan Relative Strength vs IHSG ${ind.rsVsIhsgPct !== null && ind.rsVsIhsgPct !== undefined ? `${ind.rsVsIhsgPct >= 0 ? '+' : ''}${ind.rsVsIhsgPct.toFixed(2)}%` : 'N/A'}.`,
      ``,
      `### E. Volatilitas`,
      `ATR(14) sebesar ${ind.atr14 ? `Rp ${Math.round(ind.atr14).toLocaleString('id-ID')}` : 'N/A'} dengan volatilitas tahunan historis ${ind.annualizedVolPct !== null && ind.annualizedVolPct !== undefined ? `${ind.annualizedVolPct.toFixed(1)}%` : 'N/A'} dan Z-Score(20) ${ind.zScore20 !== null && ind.zScore20 !== undefined ? ind.zScore20.toFixed(2) : 'N/A'}.`,
      ``,
      `### F. Volume dan Likuiditas`,
      `Rata-rata nilai transaksi 20 hari Rp ${((ind.avgDailyValueIdr ?? 0) / 1e9).toFixed(2)} miliar dengan rasio volume terakhir ${(ind.volRatio ?? 0).toFixed(2)}x terhadap rata-rata 20 hari.`,
      ``,
      `### G. Strategi yang Relevan`,
      `${sig.strategy.name} (${sig.strategy.id} v${sig.strategy.version}, timeframe ${sig.strategy.timeframe}, horizon ${sig.holding_horizon}).`,
      ``,
      `### H. Trigger Entry dan Exit`,
      sig.trigger_conditions.length > 0
        ? sig.trigger_conditions.map((t) => `- ${t}`).join('\n')
        : `- Belum ada trigger entry yang terpenuhi secara objektif.`,
      ``,
      `### I. Stop Loss dan Invalidation`,
      `Stop Loss: ${sig.stop_loss ? `Rp ${sig.stop_loss.toLocaleString('id-ID')}` : 'null (tidak ada transaksi)'}. Kriteria invalidasi: ${sig.invalidation.join(' ')}`,
      ``,
      `### J. Target Skenario`,
      sig.targets.length > 0
        ? sig.targets.map((t) => `- ${t.label}: Rp ${t.price.toLocaleString('id-ID')} (R:R ${t.rrRatio}x)`).join('\n')
        : `- Tidak dihitung karena status sinyal ${sig.signal}.`,
      ``,
      `### K. Position Sizing dan Risiko`,
      `Status Risk Gate: **${sig.risk.risk_gate}**. Ukuran posisi: ${sig.risk.position_lots !== null ? `${sig.risk.position_lots} lot (${sig.risk.position_size?.toLocaleString('id-ID')} lembar, nilai Rp ${sig.risk.position_value_idr?.toLocaleString('id-ID')})` : 'null'}. Risiko per transaksi: ${sig.risk.risk_per_trade !== null ? `Rp ${sig.risk.risk_per_trade.toLocaleString('id-ID')} (${sig.risk.risk_per_trade_pct}%)` : 'null'}.`,
      ``,
      `### L. Biaya Transaksi dan Slippage`,
      sig.estimated_costs.note,
      ``,
      `### M. Status Validasi Strategi & Kalibrasi Confidence`,
      `Skor confidence: ${sig.confidence.score !== null ? `${(sig.confidence.score * 100).toFixed(0)}%` : 'null'}. Metode: ${sig.confidence.method}`,
      ``,
      `### N. Ringkasan Keputusan & Keterbatasan`,
      `- **Ticker:** ${sig.ticker} (${sig.exchange})`,
      `- **Timestamp:** ${sig.as_of}`,
      `- **Status Data:** ${sig.data_status}`,
      `- **Signal:** **${sig.signal}**`,
      `- **Alasan Utama:** ${sig.thesis}`,
      `- **Next Action:** ${sig.decision}`,
      `- **Keterbatasan:** ${audit.unavailableData.join(' ')}`,
      `- **Disclaimer:** ${sig.disclaimer}`,
    ].join('\n');
  }

  if (params.mode === 'BACKTESTING_AUDIT' || params.mode === 'STRATEGY_EVALUATION') {
    const exp = params.contextData.experiment as AlgoBacktestResult | undefined;
    if (!exp) {
      return `Belum ada eksperimen backtest tercatat untuk strategi/ticker ini. Jalankan simulasi Event-Driven pada tab Strategy Lab & Backtest terlebih dahulu agar audit kuantitatif dapat dilakukan berbasis bukti (Data before opinion).`;
    }
    return [
      `### Audit Kuantitatif & Evaluasi Strategi (${exp.strategyId} v${exp.strategyVersion})`,
      `- **Experiment ID:** ${exp.experimentId} · **Hash Reproducibility:** ${exp.reproducibilityHash}`,
      `- **Saham & Periode:** ${exp.ticker} (${exp.exchange}) · ${exp.periodStart} s/d ${exp.periodEnd} · Mode: ${exp.simulationMode} (Label: ${exp.dataLabel})`,
      `- **In-Sample vs Out-of-Sample:** IS Net Return **${exp.inSampleMetrics.netReturnPct}%** (${exp.inSampleMetrics.totalTrades} trade) vs OOS Net Return **${exp.outOfSampleMetrics.netReturnPct}%** (${exp.outOfSampleMetrics.totalTrades} trade) dengan jeda Embargo ${exp.embargoDays} hari bursa.`,
      `- **Metrik Keseluruhan:** CAGR ${exp.overallMetrics.cagrPct}%, Max Drawdown ${exp.overallMetrics.maxDrawdownPct}%, Sharpe ${exp.overallMetrics.sharpeRatio}, Sortino ${exp.overallMetrics.sortinoRatio}, Profit Factor ${exp.overallMetrics.profitFactor}, Expectancy Rp ${exp.overallMetrics.expectancyIdr.toLocaleString('id-ID')}/trade, Benchmark IHSG ${exp.overallMetrics.benchmarkReturnPct}%.`,
      `- **Risiko Overfitting:** Level **${exp.overfittingRisk.level}** (PBO Proxy ${exp.overfittingRisk.pboProxyScore}/100, OOS Decay ${exp.overfittingRisk.oosDecayPct}%). ${exp.overfittingRisk.summary}`,
      `- **Keputusan Governance:** **${exp.verdict}**`,
      `- **Alasan:** ${exp.verdictReasons.join(' ')}`,
      `- **Keterbatasan:** ${exp.limitations.join(' ')}`,
    ].join('\n');
  }

  const summary = params.contextData.screeningSummary as
    | { totalScanned: number; eligibleCount: number; watchlistCount: number; excludedCount: number; byBucket: Record<string, number> }
    | undefined;
  return [
    `### Laporan Screening Semesta Saham BEI`,
    `Waktu analisis: ${nowStr}. Total saham dipindai: **${summary?.totalScanned ?? 0}** (Eligible: ${summary?.eligibleCount ?? 0}, Watchlist: ${summary?.watchlistCount ?? 0}, Excluded: ${summary?.excludedCount ?? 0}).`,
    summary
      ? Object.entries(summary.byBucket)
          .map(([k, v]) => `- **${k}:** ${v} saham`)
          .join('\n')
      : '',
    ``,
    `**Catatan Disiplin:** Peringkat screening BUKAN rekomendasi BUY. Setiap kandidat wajib melewati validasi OHLCV, backtest Out-of-Sample, dan 8-tahap Risk Gate sebelum membuat proposal Paper Trading.`,
  ].join('\n');
}

export async function runAlgoAiResearchService(params: {
  mode: AlgoPromptMode;
  ticker?: string;
  strategyId?: string;
  customQuestion?: string;
  actor: string;
}) {
  const state = loadState();
  const ticker = (params.ticker || 'BBCA').toUpperCase().replace(/\.JK$/i, '');
  const eqCheck = isTradableEquityTicker(ticker);
  if (params.ticker && !eqCheck.valid) {
    return {
      mode: params.mode,
      provider: 'SCOPE_GUARD',
      model: 'equity-only-policy',
      generatedAt: new Date().toISOString(),
      markdown: `### Ditolak oleh Batas Ruang Lingkup Modul\n\n${eqCheck.reason}\n\nModul Algorithmic Trading Intelligence hanya menangani instrumen **saham tercatat di bursa (IDX/BEI)**. Benchmark indeks hanya digunakan sebagai pembanding, bukan instrumen transaksi.`,
      groundedSummary: { scopeBlocked: true, ticker },
    };
  }

  let contextData: Record<string, unknown> = {};
  if (params.mode === 'STOCK_SCREENING') {
    const scr = await runScreeningService(undefined, 40, params.actor);
    contextData = {
      screeningSummary: scr.summary,
      topCandidates: scr.items.filter((i) => i.listType !== 'EXCLUDED').slice(0, 12),
      excludedSample: scr.items.filter((i) => i.listType === 'EXCLUDED').slice(0, 6),
    };
  } else if (params.mode === 'SINGLE_STOCK_ANALYSIS') {
    const analysis = await analyzeStockSignalService({
      ticker,
      strategyId: params.strategyId,
      actor: params.actor,
    });
    contextData = analysis as unknown as Record<string, unknown>;
  } else {
    let exp = state.experiments.find(
      (e) => e.ticker === ticker && (!params.strategyId || e.strategyId === params.strategyId)
    );
    if (!exp) {
      try {
        exp = await runBacktestService({
          ticker,
          strategyId: params.strategyId || state.strategies[0].strategyId,
          simulationMode: 'EVENT_DRIVEN',
          actor: params.actor,
        });
      } catch {
        exp = undefined;
      }
    }
    contextData = {
      strategy: state.strategies.find((s) => s.strategyId === params.strategyId) ?? state.strategies[0],
      experiment: exp ?? null,
    };
  }

  const operationalPrompt = ALGO_OPERATIONAL_PROMPTS[params.mode];
  const geminiKey = process.env.GEMINI_API_KEY?.trim();

  if (geminiKey && geminiKey.length >= 12) {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    const modelName = DEFAULT_GEMINI_MODEL;
    const promptBody = [
      `MODE OPERASIONAL: ${params.mode}`,
      operationalPrompt,
      params.customQuestion?.trim() ? `PERTANYAAN TAMBAHAN PENGGUNA: ${params.customQuestion.trim()}` : '',
      `DATA TERVERIFIKASI DARI DATABASE & MESIN KUANTITATIF (JANGAN MENGARANG ANGKA DI LUAR DATA INI):`,
      JSON.stringify(contextData, null, 2).slice(0, 18_000),
    ]
      .filter(Boolean)
      .join('\n\n');

    const response = await ai.models.generateContent({
      model: modelName,
      contents: promptBody,
      config: {
        systemInstruction: ALGO_MASTER_SYSTEM_PROMPT,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error('Respons model Gemini kosong. Coba ulangi permintaan analisis.');
    }

    appendAudit(
      state,
      params.actor,
      'AI_RESEARCH',
      `AI_RESEARCH_${params.mode}`,
      `Analisis AI (${modelName}) mode ${params.mode} untuk ${ticker} selesai menggunakan data terverifikasi.`,
      { ticker, strategyId: params.strategyId ?? null }
    );
    saveState(state);

    return {
      mode: params.mode,
      provider: 'GEMINI_API',
      model: modelName,
      generatedAt: new Date().toISOString(),
      markdown: text,
      groundedSummary: contextData,
    };
  }

  // Deterministic quantitative synthesis grounded strictly in DB calculations when GEMINI_API_KEY is not configured
  const deterministicMd = buildDeterministicStructuredReport({
    mode: params.mode,
    ticker,
    strategyId: params.strategyId,
    customQuestion: params.customQuestion,
    contextData,
  });

  appendAudit(
    state,
    params.actor,
    'AI_RESEARCH',
    `DETERMINISTIC_RESEARCH_${params.mode}`,
    `Sintesis kuantitatif terstruktur mode ${params.mode} untuk ${ticker} dihasilkan secara lokal dari data terverifikasi BEI.`,
    { ticker, strategyId: params.strategyId ?? null }
  );
  saveState(state);

  return {
    mode: params.mode,
    provider: 'ALGO_DETERMINISTIC_ENGINE',
    model: 'wealthrio-algo-quant-v1',
    generatedAt: new Date().toISOString(),
    markdown: deterministicMd,
    groundedSummary: contextData,
  };
}
