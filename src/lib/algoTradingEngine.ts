import type {
  AlgoAuditLogEntry,
  AlgoBacktestResult,
  AlgoBacktestTrade,
  AlgoBiasAuditItem,
  AlgoCorporateAction,
  AlgoDataAuditReport,
  AlgoDataStatus,
  AlgoModuleConfig,
  AlgoOhlcvBar,
  AlgoPaperCycleCandidate,
  AlgoScreeningItem,
  AlgoPerformanceMetrics,
  AlgoRiskGateStep,
  AlgoRiskMandate,
  AlgoScreeningConfig,
  AlgoSensitivityPoint,
  AlgoSignalCategory,
  AlgoSignalOutput,
  AlgoStockInput,
  AlgoStrategyDefinition,
  AlgoStressScenario,
  AlgoTimeframe,
  AlgoValidationVerdict,
  AlgoWalkForwardWindow,
  ScreeningBucket,
} from './algoTradingTypes.ts';

export function selectPaperCycleCandidates(params: {
  items: AlgoScreeningItem[];
  validatedExperiments: Array<{
    ticker: string;
    strategyId: string;
    verdict: AlgoValidationVerdict;
    oosTrades: number;
  }>;
  limit: number;
}): {
  candidates: AlgoPaperCycleCandidate[];
  skipped: Array<{ ticker: string; strategyId: string | null; reason: string }>;
} {
  const maxCandidates = Math.max(1, Math.min(30, Math.floor(params.limit)));
  const candidates: AlgoPaperCycleCandidate[] = [];
  const skipped: Array<{ ticker: string; strategyId: string | null; reason: string }> = [];
  const eligibleItems = params.items.filter((item) => item.listType === 'ELIGIBLE');

  for (const item of eligibleItems) {
    const strategyId = item.recommendedStrategyId;
    if (!strategyId) {
      skipped.push({ ticker: item.ticker, strategyId: null, reason: 'Screening tidak memilih strategi yang didukung.' });
      continue;
    }

    const validated = params.validatedExperiments.some(
      (experiment) =>
        experiment.ticker === item.ticker &&
        experiment.strategyId === strategyId &&
        experiment.verdict === 'PASS FOR PAPER TRADING' &&
        experiment.oosTrades >= 5
    );
    if (!validated) {
      skipped.push({
        ticker: item.ticker,
        strategyId,
        reason: 'Belum ada eksperimen Out-of-Sample berstatus PASS FOR PAPER TRADING dengan minimal 5 trade.',
      });
      continue;
    }

    if (candidates.length >= maxCandidates) {
      skipped.push({ ticker: item.ticker, strategyId, reason: `Batas siklus ${maxCandidates} kandidat tercapai.` });
      continue;
    }

    candidates.push({ ticker: item.ticker, strategyId });
  }

  return { candidates, skipped };
}

export function isPaperBuySignalEligible(signal: {
  signal: AlgoSignalOutput['signal'];
  risk: Pick<AlgoSignalOutput['risk'], 'risk_gate'>;
  data_status: AlgoSignalOutput['data_status'];
}): boolean {
  return (
    signal.signal === 'BUY' &&
    signal.risk.risk_gate === 'APPROVED_FOR_PROPOSAL' &&
    signal.data_status !== 'INCOMPLETE'
  );
}

const NON_EQUITY_PATTERNS = [
  /^(BTC|ETH|SOL|USDT|USDC|BNB|XRP|DOGE|ADA|AVAX|DOT|MATIC)(USD|USDT|IDR)?$/i,
  /^(EUR|USD|GBP|JPY|AUD|CAD|CHF|NZD|SGD)\/?(USD|IDR|JPY|EUR|GBP|CHF)$/i,
  /^(XAU|XAG|WTI|BRENT)(USD|IDR|EUR)?$|^(CL=F|GC=F|SI=F|NG=F)$/i,
  /^(SBN|ORI|SBR|FR\d+|PBS\d+|US10Y|ID10Y)$/i,
  /(FUT|OPT|CALL|PUT|PERP|SWAP|WARRANT|-W\d*)$/i,
];

export function isTradableEquityTicker(ticker: string, assetType?: string): { valid: boolean; reason?: string } {
  const clean = String(ticker || '').trim().toUpperCase().replace(/\.JK$/i, '');
  if (!clean) {
    return { valid: false, reason: 'Ticker saham kosong.' };
  }
  if (clean.startsWith('^')) {
    return {
      valid: false,
      reason: `${clean} adalah indeks benchmark, bukan instrumen transaksi saham individual.`,
    };
  }
  if (assetType && !['STOCK', 'EQUITY', 'SAHAM'].includes(assetType.toUpperCase())) {
    return {
      valid: false,
      reason: `Tipe aset ${assetType} di luar cakupan modul (hanya saham tercatat di bursa).`,
    };
  }
  for (const pat of NON_EQUITY_PATTERNS) {
    if (pat.test(clean)) {
      return {
        valid: false,
        reason: `${clean} terdeteksi di luar cakupan saham (crypto, forex, komoditas, obligasi, atau derivatif tidak diizinkan).`,
      };
    }
  }
  if (!/^[A-Z]{4}$/.test(clean) && !/^[A-Z0-9.]{1,10}$/.test(clean)) {
    return { valid: false, reason: `Format ticker saham ${clean} tidak valid.` };
  }
  return { valid: true };
}

/**
 * Aturan fraksi harga (tick size) resmi Bursa Efek Indonesia (BEI/IDX).
 */
export function getIdxTickSize(price: number): number {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

export function roundToIdxTick(price: number, mode: 'nearest' | 'floor' | 'ceil' = 'nearest'): number {
  if (!Number.isFinite(price) || price <= 0) return 0;
  const tick = getIdxTickSize(price);
  if (mode === 'floor') return Math.max(tick, Math.floor(price / tick) * tick);
  if (mode === 'ceil') return Math.max(tick, Math.ceil(price / tick) * tick);
  return Math.max(tick, Math.round(price / tick) * tick);
}

export const DEFAULT_ALGO_CONFIG: AlgoModuleConfig = {
  market: 'SAHAM',
  exchange: 'IDX (BEI)',
  tradingHorizon: 'swing',
  timeframe: '1D',
  strategyMode: 'MULTI_STRATEGY',
  dataMode: 'DELAYED',
  executionMode: 'RESEARCH_ONLY',
  brokerIntegration: 'DISABLED',
  paperTradingEnabled: true,
  liveTradingEnabled: false,
  benchmarkSymbol: '^JKSE',
  killSwitchActive: false,
  killSwitchReason: null,
  killSwitchTriggeredAt: null,
};

export const DEFAULT_RISK_MANDATE: AlgoRiskMandate = {
  ownerConfirmed: false,
  capitalIdr: 100_000_000,
  maxRiskPerTradePct: 1.0,
  maxTotalExposurePct: 60.0,
  maxSingleStockExposurePct: 15.0,
  maxSectorExposurePct: 30.0,
  maxDailyDrawdownPct: 2.0,
  maxWeeklyDrawdownPct: 5.0,
  maxTotalDrawdownPct: 12.0,
  minDailyLiquidityIdr: 5_000_000_000,
  maxSpreadBps: 50,
  maxSlippageBps: 25,
  maxTurnoverPctMonthly: 120,
  maxOpenOrders: 5,
  idxLotSize: 100,
  buyFeePct: 0.15,
  sellFeeTaxPct: 0.25,
  updatedAt: '2026-12-12T00:00:00.000Z',
};

export const DEFAULT_SCREENING_CONFIG: AlgoScreeningConfig = {
  minAvgDailyValueIdr: 3_000_000_000,
  minAvgVolumeShares: 1_000_000,
  maxAnnualizedVolatilityPct: 65,
  minPriceIdr: 100,
  minBarsRequired: 60,
  timeframe: '1D',
  horizon: 'swing',
};

export const DEFAULT_ALGO_STRATEGIES: AlgoStrategyDefinition[] = [
  {
    strategyId: 'STRAT_TREND_01',
    name: 'Trend Following MA20/MA50 + ADX',
    version: '1.2.0',
    family: 'TREND_FOLLOWING',
    hypothesis:
      'Saham berlikuiditas tinggi di BEI yang menembus dan bertahan di atas MA20 > MA50 dengan ADX >= 20 serta dukungan volume memiliki kecenderungan melanjutkan tren menengah (swing).',
    universe: 'Saham BEI likuid (nilai transaksi harian memenuhi mandat owner, tidak tersuspensi)',
    timeframe: '1D',
    horizon: 'swing',
    indicators: ['SMA(20)', 'SMA(50)', 'ADX(14)', 'ATR(14)', 'Volume SMA(20)', 'Relative Strength vs IHSG'],
    parameters: { fastMa: 20, slowMa: 50, adxMin: 18, atrStopMult: 2.0, atrTargetMult: 3.5 },
    entryRules: [
      'Close berada di atas SMA(20) dan SMA(20) > SMA(50).',
      'ADX(14) >= parameter adxMin (konfirmasi kekuatan tren).',
      'Nilai transaksi rata-rata 20 hari memenuhi ambang likuiditas mandat.',
      'Order dieksekusi pada harga pembukaan bar berikutnya (anti look-ahead).',
    ],
    exitRules: [
      'Exit tren: Close menembus di bawah SMA(20) atau SMA(20) < SMA(50).',
      'Stop loss dinamis berbasis ATR (Entry - atrStopMult * ATR14).',
      'Take profit parsial/penuh saat rasio risiko-imbalan tercapai atau trailing stop tersentuh.',
    ],
    positionSizingRule: 'Risk-Based Sizing: floor((Modal * MaxRiskPerTrade) / (Entry - StopLoss) / 100) * 100 lembar.',
    marketFilters: ['Status data VALID/DELAYED yang terverifikasi', 'Tidak dalam status suspensi/delisting'],
    costAssumptions: { buyFeePct: 0.15, sellFeeTaxPct: 0.25, slippageBps: 15, spreadBps: 20 },
    invalidationCriteria: [
      'Close harian di bawah stop loss berbasis ATR.',
      'Reversal struktur tren (MA20 turun di bawah MA50 disertai lonjakan volume jual).',
      'Terjadi suspensi bursa atau corporate action material yang mengubah struktur harga belum disesuaikan.',
    ],
    knownRisks: [
      'Whipsaw pada pasar sideways dengan ADX rendah.',
      'Entry terlambat setelah reli cepat.',
      'Overnight gap pada pembukaan sesi BEI.',
      'Perubahan rezim makro/suku bunga.',
    ],
    status: 'NEEDS MORE VALIDATION',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
  },
  {
    strategyId: 'STRAT_MOM_02',
    name: 'Volatility-Adjusted Momentum + RS IHSG',
    version: '1.1.0',
    family: 'MOMENTUM',
    hypothesis:
      'Saham dengan imbal hasil 20 hari positif yang mengungguli IHSG (Relative Strength > 0) setelah disesuaikan volatilitasnya cenderung mempertahankan momentum jangka pendek hingga menengah.',
    universe: 'Saham BEI likuid dengan histori >= 60 hari bursa',
    timeframe: '1D',
    horizon: 'swing',
    indicators: ['Return(20D)', 'Return(60D)', 'RS vs IHSG(20D)', 'RSI(14)', 'ATR(14)', 'Volume Ratio'],
    parameters: { lookbackDays: 20, minReturnPct: 4.0, rsiMax: 74, atrStopMult: 1.8, atrTargetMult: 3.2 },
    entryRules: [
      'Return lookbackDays >= minReturnPct dan mengungguli benchmark IHSG.',
      'RSI(14) di rentang sehat 52–rsiMax (momentum aktif namun belum ekstrem overbought).',
      'Close di atas SMA(20) dengan tren volume tidak menyusut drastis.',
    ],
    exitRules: [
      'Return momentum berbalik negatif atau Close < SMA(20).',
      'Stop loss berbasis ATR tersentuh.',
      'RSI(14) mengalami divergensi bearish / melemah di bawah 45.',
    ],
    positionSizingRule: 'Risk-Based Sizing dibatasi maksimum exposure per saham & sektor.',
    marketFilters: ['Volatilitas tahunan <= batas screener', 'Likuiditas memenuhi mandat'],
    costAssumptions: { buyFeePct: 0.15, sellFeeTaxPct: 0.25, slippageBps: 18, spreadBps: 25 },
    invalidationCriteria: [
      'Relative strength terhadap IHSG berbalik negatif tajam.',
      'Harga menembus stop loss di bawah support dinamis.',
    ],
    knownRisks: ['Momentum crash saat rotasi sektor mendadak', 'Crowded trade', 'Overnight gap dan slippage'],
    status: 'NEEDS MORE VALIDATION',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
  },
  {
    strategyId: 'STRAT_MEANREV_03',
    name: 'Mean Reversion Z-Score + Bollinger RSI',
    version: '1.0.0',
    family: 'MEAN_REVERSION',
    hypothesis:
      'Deviasi harga negatif ekstrem jangka pendek (Z-Score <= -1.6 dan RSI <= 35) pada saham berlikuiditas baik dalam tren besar yang tidak rusak cenderung mengalami normalisasi menuju SMA(20).',
    universe: 'Saham BEI berkapitalisasi menengah-besar dengan likuiditas tinggi',
    timeframe: '1D',
    horizon: 'swing',
    indicators: ['Z-Score(20)', 'Bollinger Bands(20, 2)', 'RSI(14)', 'SMA(20)', 'ATR(14)'],
    parameters: { zEntry: -1.5, rsiEntry: 36, zExit: 0.1, atrStopMult: 1.6, maxHoldDays: 12 },
    entryRules: [
      'Z-Score(20) <= zEntry atau Close mendekati/di bawah Lower Bollinger Band.',
      'RSI(14) <= rsiEntry menandakan tekanan jual jangka pendek ekstrem.',
      'Filter volatilitas: bukan saham suspensi atau bervolatilitas ekstrem tidak terkendali.',
    ],
    exitRules: [
      'Harga kembali ke rata-rata SMA(20) (Z-Score >= zExit).',
      'Time-stop setelah maxHoldDays jika normalisasi tidak terjadi.',
      'Hard stop loss berbasis ATR untuk mencegah menangkap pisau jatuh.',
    ],
    positionSizingRule: 'Risk-Based Sizing ketat dengan stop loss wajib sebelum entry.',
    marketFilters: ['Wajib periksa berita/fundamental agar tidak membeli penurunan struktural'],
    costAssumptions: { buyFeePct: 0.15, sellFeeTaxPct: 0.25, slippageBps: 15, spreadBps: 20 },
    invalidationCriteria: [
      'Penurunan dipicu kerusakan fundamental atau gagal bayar.',
      'Harga menembus stop loss di bawah low lokal.',
    ],
    knownRisks: [
      'Menangkap saham jatuh berkepanjangan (falling knife).',
      'Perubahan rezim fundamental/berita material.',
      'Biaya transaksi bila terlalu sering keluar-masuk.',
    ],
    status: 'NEEDS MORE VALIDATION',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
  },
  {
    strategyId: 'STRAT_BREAKOUT_04',
    name: 'Volatility Contraction Breakout (Donchian + ATR)',
    version: '1.3.0',
    family: 'BREAKOUT',
    hypothesis:
      'Penembusan harga tertinggi N-hari setelah fase kontraksi volatilitas yang disertai ekspansi volume menandakan potensi dimulainya fase ekspansi tren baru.',
    universe: 'Saham BEI likuid yang memenuhi filter nilai transaksi & spread',
    timeframe: '1D',
    horizon: 'swing',
    indicators: ['Rolling High(20)', 'Rolling Low(10)', 'Volume Ratio(20)', 'ATR(14)', 'BB Width'],
    parameters: { breakoutLookback: 20, exitLookback: 10, volMult: 1.25, atrStopMult: 1.8, atrTargetMult: 3.5 },
    entryRules: [
      'Close menembus di atas Rolling High(breakoutLookback) bar sebelumnya.',
      'Volume bar breakout >= volMult * rata-rata volume 20 hari.',
      'Likuiditas transaksi harian memenuhi batas minimum mandat.',
    ],
    exitRules: [
      'Close menembus di bawah Rolling Low(exitLookback).',
      'Stop loss di bawah level breakout gagal (Entry - atrStopMult * ATR14).',
    ],
    positionSizingRule: 'Risk-Based Sizing sesuai jarak breakout ke level invalidasi.',
    marketFilters: ['Tolak breakout dengan volume tipis atau spread terlalu lebar'],
    costAssumptions: { buyFeePct: 0.15, sellFeeTaxPct: 0.25, slippageBps: 20, spreadBps: 25 },
    invalidationCriteria: [
      'False breakout (harga kembali masuk ke bawah resistance dalam 2–3 sesi dengan volume tinggi).',
      'Stop loss tersentuh.',
    ],
    knownRisks: ['False breakout / bull trap', 'Spread melebar saat lonjakan order', 'Likuiditas tidak cukup untuk ukuran posisi'],
    status: 'NEEDS MORE VALIDATION',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
  },
  {
    strategyId: 'STRAT_ROTATION_05',
    name: 'Relative Strength & Sector Rotation (IDX)',
    version: '1.0.0',
    family: 'RELATIVE_STRENGTH_ROTATION',
    hypothesis:
      'Saham pemimpin di sektor yang menunjukkan kekuatan relatif positif terhadap IHSG berpotensi menawarkan rasio imbal hasil terhadap risiko lebih baik selama siklus rotasi sektoral.',
    universe: 'Emiten BEI terverifikasi dikelompokkan menurut sektor BEI (IDX-IC)',
    timeframe: '1D',
    horizon: 'position',
    indicators: ['RS vs IHSG(60D)', 'SMA(50)', 'Return(60D)', 'Annualized Volatility', 'ATR(14)'],
    parameters: { rsLookback: 60, maFilter: 50, atrStopMult: 2.2, atrTargetMult: 4.0 },
    entryRules: [
      'Relative Strength 60 hari terhadap IHSG positif dan membaik.',
      'Close berada di atas SMA(50).',
      'Konsentrasi sektor portofolio tidak melebihi batas maksimum mandat.',
    ],
    exitRules: [
      'Close turun di bawah SMA(50) atau RS 60 hari berbalik negatif.',
      'Stop loss trailing berbasis ATR.',
    ],
    positionSizingRule: 'Risk-Based Sizing dengan pembatasan ketat exposure per sektor.',
    marketFilters: ['Hindari penggunaan komposisi indeks saat ini untuk seluruh histori jika data konstituen historis tidak tersedia'],
    costAssumptions: { buyFeePct: 0.15, sellFeeTaxPct: 0.25, slippageBps: 15, spreadBps: 20 },
    invalidationCriteria: [
      'Rotasi keluar dari sektor yang menyebabkan RS negatif berkelanjutan.',
      'Penembusan stop loss.',
    ],
    knownRisks: ['Pergeseran siklus sektor cepat', 'Survivorship bias jika histori delisting tidak lengkap'],
    status: 'NEEDS MORE VALIDATION',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-12T00:00:00.000Z',
  },
];

// ============================================================================
// Pure Technical Indicator Calculations (Zero Look-Ahead)
// ============================================================================

export function calcSmaSeries(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (period <= 0) return out;
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

export function calcStdSeries(values: number[], period: number): Array<number | null> {
  const sma = calcSmaSeries(values, period);
  const out: Array<number | null> = new Array(values.length).fill(null);
  for (let i = period - 1; i < values.length; i++) {
    const mean = sma[i]!;
    let sumSq = 0;
    for (let j = i - period + 1; j <= i; j++) {
      const diff = values[j] - mean;
      sumSq += diff * diff;
    }
    out[i] = Math.sqrt(sumSq / period);
  }
  return out;
}

export function calcRsiSeries(closes: number[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(closes.length).fill(null);
  if (closes.length <= period) return out;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const delta = closes[i] - closes[i - 1];
    if (delta >= 0) gainSum += delta;
    else lossSum += Math.abs(delta);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

  for (let i = period + 1; i < closes.length; i++) {
    const delta = closes[i] - closes[i - 1];
    const gain = delta > 0 ? delta : 0;
    const loss = delta < 0 ? Math.abs(delta) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export function calcAtrSeries(bars: AlgoOhlcvBar[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(bars.length).fill(null);
  if (bars.length <= period) return out;
  const trs: number[] = new Array(bars.length).fill(0);
  for (let i = 0; i < bars.length; i++) {
    const h = bars[i].high;
    const l = bars[i].low;
    const pc = i > 0 ? bars[i - 1].close : bars[i].open;
    trs[i] = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
  }
  let sum = 0;
  for (let i = 1; i <= period; i++) sum += trs[i];
  let atr = sum / period;
  out[period] = atr;
  for (let i = period + 1; i < bars.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
    out[i] = atr;
  }
  return out;
}

export function calcAdxSeries(bars: AlgoOhlcvBar[], period = 14): Array<number | null> {
  const out: Array<number | null> = new Array(bars.length).fill(null);
  if (bars.length <= period * 2) return out;
  const tr: number[] = new Array(bars.length).fill(0);
  const plusDm: number[] = new Array(bars.length).fill(0);
  const minusDm: number[] = new Array(bars.length).fill(0);

  for (let i = 1; i < bars.length; i++) {
    const upMove = bars[i].high - bars[i - 1].high;
    const downMove = bars[i - 1].low - bars[i].low;
    plusDm[i] = upMove > downMove && upMove > 0 ? upMove : 0;
    minusDm[i] = downMove > upMove && downMove > 0 ? downMove : 0;
    tr[i] = Math.max(
      bars[i].high - bars[i].low,
      Math.abs(bars[i].high - bars[i - 1].close),
      Math.abs(bars[i].low - bars[i - 1].close)
    );
  }

  let smoothTr = 0;
  let smoothPlus = 0;
  let smoothMinus = 0;
  for (let i = 1; i <= period; i++) {
    smoothTr += tr[i];
    smoothPlus += plusDm[i];
    smoothMinus += minusDm[i];
  }

  const dx: Array<number | null> = new Array(bars.length).fill(null);
  for (let i = period; i < bars.length; i++) {
    if (i > period) {
      smoothTr = smoothTr - smoothTr / period + tr[i];
      smoothPlus = smoothPlus - smoothPlus / period + plusDm[i];
      smoothMinus = smoothMinus - smoothMinus / period + minusDm[i];
    }
    const pdi = smoothTr > 0 ? (100 * smoothPlus) / smoothTr : 0;
    const mdi = smoothTr > 0 ? (100 * smoothMinus) / smoothTr : 0;
    const denom = pdi + mdi;
    dx[i] = denom > 0 ? (100 * Math.abs(pdi - mdi)) / denom : 0;
  }

  let adxSum = 0;
  for (let i = period; i < period * 2; i++) {
    adxSum += dx[i] ?? 0;
  }
  let adx = adxSum / period;
  out[period * 2 - 1] = adx;
  for (let i = period * 2; i < bars.length; i++) {
    adx = (adx * (period - 1) + (dx[i] ?? 0)) / period;
    out[i] = adx;
  }
  return out;
}

export function calcAnnualizedVolatilityPct(closes: number[], window = 60): number | null {
  if (closes.length < 15) return null;
  const slice = closes.slice(-Math.min(closes.length, window + 1));
  const rets: number[] = [];
  for (let i = 1; i < slice.length; i++) {
    if (slice[i - 1] > 0 && slice[i] > 0) {
      rets.push(Math.log(slice[i] / slice[i - 1]));
    }
  }
  if (rets.length < 10) return null;
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((acc, r) => acc + (r - mean) ** 2, 0) / Math.max(1, rets.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252) * 100;
}

// ============================================================================
// Section 3.1.A & 4: Market Data Audit & Validation
// ============================================================================

export function auditMarketData(params: {
  ticker: string;
  exchange?: string;
  assetType?: string;
  listingStatus?: 'ACTIVE' | 'SUSPENDED' | 'DELISTED' | 'SPECIAL_MONITORING';
  bars: AlgoOhlcvBar[];
  corporateActions?: AlgoCorporateAction[];
  sourceName?: string;
  timeframe?: AlgoTimeframe;
  nowIso?: string;
}): AlgoDataAuditReport {
  const now = params.nowIso ? new Date(params.nowIso) : new Date();
  const exchange = params.exchange || 'IDX (BEI)';
  const timeframe = params.timeframe || '1D';
  const eqCheck = isTradableEquityTicker(params.ticker, params.assetType);
  const issues: string[] = [];
  const unavailableData: string[] = [
    'Order book / Level-2 market depth real-time (membutuhkan feed resmi broker/bursa berlisensi)',
    'Bid-ask spread tick-by-tick intraday (menggunakan estimasi konservatif spread basis poin)',
    'Komposisi konstituen historis indeks secara penuh termasuk seluruh saham delisted historis (perhatikan potensi survivorship bias)',
  ];

  if (!eqCheck.valid && eqCheck.reason) {
    issues.push(eqCheck.reason);
  }
  if (params.listingStatus === 'SUSPENDED') {
    issues.push('Status perdagangan saham SUSPENDED di bursa — transaksi diblokir.');
  }
  if (params.listingStatus === 'DELISTED') {
    issues.push('Saham berstatus DELISTED — tidak dapat diperdagangkan.');
  }

  const sorted = [...params.bars].sort((a, b) => a.date.localeCompare(b.date));
  const seenDates = new Set<string>();
  let duplicateDatesCount = 0;
  let invalidPriceBarsCount = 0;
  let zeroVolumeBarsCount = 0;
  let missingBarsCount = 0;

  let prevMs: number | null = null;
  for (const bar of sorted) {
    if (seenDates.has(bar.date)) duplicateDatesCount++;
    seenDates.add(bar.date);

    if (
      !Number.isFinite(bar.open) ||
      !Number.isFinite(bar.high) ||
      !Number.isFinite(bar.low) ||
      !Number.isFinite(bar.close) ||
      bar.open <= 0 ||
      bar.high <= 0 ||
      bar.low <= 0 ||
      bar.close <= 0 ||
      bar.high < bar.low ||
      bar.high < Math.max(bar.open, bar.close) * 0.999 ||
      bar.low > Math.min(bar.open, bar.close) * 1.001
    ) {
      invalidPriceBarsCount++;
    }
    if (!Number.isFinite(bar.volume) || bar.volume <= 0) {
      zeroVolumeBarsCount++;
    }
    const ms = Date.parse(bar.date);
    if (Number.isFinite(ms)) {
      if (prevMs !== null) {
        const diffDays = Math.round((ms - prevMs) / 86_400_000);
        if (diffDays > 5) {
          missingBarsCount += Math.max(1, Math.floor((diffDays - 3) * (5 / 7)));
        }
      }
      prevMs = ms;
    }
  }

  if (sorted.length < 30) {
    issues.push(`Histori OHLCV terlalu pendek (${sorted.length} bar, minimum 30 bar untuk indikator dan validasi).`);
  }
  if (duplicateDatesCount > 0) {
    issues.push(`Ditemukan ${duplicateDatesCount} duplikasi timestamp pada seri OHLCV.`);
  }
  if (invalidPriceBarsCount > 0) {
    issues.push(`Ditemukan ${invalidPriceBarsCount} bar dengan harga OHLC nol, negatif, atau high < low.`);
  }
  if (zeroVolumeBarsCount > sorted.length * 0.15 && sorted.length > 0) {
    issues.push(`Tingkat bar volume nol tinggi (${zeroVolumeBarsCount}/${sorted.length} bar — risiko likuiditas/suspensi).`);
  }
  if (missingBarsCount > 10) {
    issues.push(`Terdeteksi celah kalender perdagangan sekitar ${missingBarsCount} hari bursa yang hilang.`);
  }

  const latestBar = sorted[sorted.length - 1] ?? null;
  const sourceName = params.sourceName || latestBar?.sourceProvider || 'IDX_HISTORICAL_REPOSITORY';
  const isReferenceOnlySource =
    /(?:^|[_\s-])(BASELINE|SEED|SIMULATED|MOCK)(?:$|[_\s-])/i.test(sourceName);
  if (isReferenceOnlySource) {
    issues.push(`Sumber ${sourceName} adalah data referensi, bukan observasi pasar aktual; sinkronkan data sebelum membuat sinyal.`);
  }
  const marketTimestamp = latestBar ? `${latestBar.date}T16:00:00+07:00` : null;
  const daysOld = latestBar ? Math.max(0, Math.floor((now.getTime() - Date.parse(latestBar.date)) / 86_400_000)) : 999;

  let dataStatus: AlgoDataStatus = 'DELAYED';
  if (
    !latestBar ||
    sorted.length < 30 ||
    invalidPriceBarsCount > Math.max(2, sorted.length * 0.05) ||
    isReferenceOnlySource
  ) {
    dataStatus = 'INCOMPLETE';
  } else if (daysOld > 7) {
    dataStatus = 'HISTORICAL';
  } else {
    // EOD / Yahoo / IDX feed without licensed real-time tick feed must NEVER be labeled LIVE
    dataStatus = 'DELAYED';
  }

  let qualityScore = 100;
  if (sorted.length < 60) qualityScore -= 25;
  if (sorted.length < 30) qualityScore -= 35;
  qualityScore -= Math.min(25, duplicateDatesCount * 5);
  qualityScore -= Math.min(35, invalidPriceBarsCount * 10);
  qualityScore -= Math.min(15, Math.round((zeroVolumeBarsCount / Math.max(1, sorted.length)) * 30));
  if (daysOld > 7) qualityScore -= 10;
  if (!eqCheck.valid || params.listingStatus === 'SUSPENDED' || params.listingStatus === 'DELISTED') {
    qualityScore = 0;
  }
  if (isReferenceOnlySource) {
    qualityScore = Math.min(qualityScore, 40);
  }
  qualityScore = Math.max(0, Math.min(100, qualityScore));

  const isValidForAnalysis =
    eqCheck.valid &&
    params.listingStatus !== 'SUSPENDED' &&
    params.listingStatus !== 'DELISTED' &&
    !isReferenceOnlySource &&
    dataStatus !== 'INCOMPLETE' &&
    sorted.length >= 30;

  return {
    ticker: params.ticker.toUpperCase().replace(/\.JK$/i, ''),
    exchange,
    sourceName,
    retrievedAt: now.toISOString(),
    marketTimestamp,
    timezone: 'Asia/Jakarta (WIB / UTC+7)',
    dataFrequency: timeframe,
    adjustmentMethod: (params.corporateActions?.length ?? 0) > 0 ? 'Corporate-Action Tracked Close' : 'Unadjusted / Split-Adjusted Provider Close',
    licenseStatus: 'Internal Research & Secondary Market Feed (Non-Redistribution)',
    dataStatus,
    qualityScore,
    totalBars: sorted.length,
    missingBarsCount,
    duplicateDatesCount,
    invalidPriceBarsCount,
    zeroVolumeBarsCount,
    corporateActionsCount: params.corporateActions?.length ?? 0,
    isTradableEquity: eqCheck.valid,
    isValidForAnalysis,
    issues,
    unavailableData,
  };
}

// ============================================================================
// Section 3.1.B & 17.1: Stock Universe Screening (6 Required Buckets)
// ============================================================================

export function screenStockUniverse(params: {
  stocks: AlgoStockInput[];
  benchmarkBars?: AlgoOhlcvBar[];
  config?: Partial<AlgoScreeningConfig>;
}): {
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
} {
  const cfg: AlgoScreeningConfig = { ...DEFAULT_SCREENING_CONFIG, ...(params.config ?? {}) };
  const benchCloses = (params.benchmarkBars ?? []).map((b) => b.close);
  const benchRet20 =
    benchCloses.length >= 21 && benchCloses[benchCloses.length - 21] > 0
      ? ((benchCloses[benchCloses.length - 1] - benchCloses[benchCloses.length - 21]) /
          benchCloses[benchCloses.length - 21]) *
        100
      : 0;

  const items: AlgoScreeningItem[] = [];
  const byBucket: Record<ScreeningBucket, number> = {
    'Strong Trend': 0,
    'Momentum Candidate': 0,
    'Breakout Watchlist': 0,
    'Mean Reversion Candidate': 0,
    'High Risk / Low Liquidity': 0,
    Excluded: 0,
  };

  for (const s of params.stocks) {
    if (cfg.sectorFilter && cfg.sectorFilter !== 'ALL' && s.sector !== cfg.sectorFilter) {
      continue;
    }

    const eqCheck = isTradableEquityTicker(s.ticker, s.assetType);
    const bars = [...(s.bars ?? [])].sort((a, b) => a.date.localeCompare(b.date));
    const closes = bars.map((b) => b.close);
    const volumes = bars.map((b) => b.volume);

    const recent20 = bars.slice(-20);
    const avgDailyValueIdr =
      recent20.length > 0
        ? recent20.reduce((acc, b) => acc + b.close * b.volume, 0) / recent20.length
        : s.tradingValue;
    const avgVolume =
      recent20.length > 0
        ? recent20.reduce((acc, b) => acc + b.volume, 0) / recent20.length
        : s.volume;

    const sma20Arr = calcSmaSeries(closes, 20);
    const sma50Arr = calcSmaSeries(closes, 50);
    const std20Arr = calcStdSeries(closes, 20);
    const rsiArr = calcRsiSeries(closes, 14);
    const atrArr = calcAtrSeries(bars, 14);
    const adxArr = calcAdxSeries(bars, 14);

    const lastIdx = closes.length - 1;
    const close = lastIdx >= 0 ? closes[lastIdx] : s.close;
    const ma20 = lastIdx >= 0 ? sma20Arr[lastIdx] : null;
    const ma50 = lastIdx >= 0 ? sma50Arr[lastIdx] : null;
    const std20 = lastIdx >= 0 ? std20Arr[lastIdx] : null;
    const rsi14 = lastIdx >= 0 ? rsiArr[lastIdx] : null;
    const atr14 = lastIdx >= 0 ? atrArr[lastIdx] : null;
    const adx14 = lastIdx >= 0 ? adxArr[lastIdx] : null;
    const atrPct = atr14 !== null && close > 0 ? (atr14 / close) * 100 : null;
    const zScore20 = ma20 !== null && std20 !== null && std20 > 0 ? (close - ma20) / std20 : null;
    const annualizedVolPct = calcAnnualizedVolatilityPct(closes, 60);

    const ret20dPct =
      closes.length >= 21 && closes[closes.length - 21] > 0
        ? ((close - closes[closes.length - 21]) / closes[closes.length - 21]) * 100
        : null;
    const relativeStrengthPct = ret20dPct !== null ? ret20dPct - benchRet20 : null;

    const prior20High =
      bars.length >= 22 ? Math.max(...bars.slice(-21, -1).map((b) => b.high)) : null;
    const lastVol = volumes.length > 0 ? volumes[volumes.length - 1] : s.volume;
    const volRatio = avgVolume > 0 ? lastVol / avgVolume : 0;

    const dataStatus: AlgoDataStatus =
      bars.length < 30 || close <= 0
        ? 'INCOMPLETE'
        : s.priceDate && Date.now() - Date.parse(s.priceDate) > 7 * 86_400_000
          ? 'HISTORICAL'
          : 'DELAYED';

    const exclusionReasons: string[] = [];
    const riskNotes: string[] = [];
    const passedReasons: string[] = [];

    if (!eqCheck.valid) exclusionReasons.push(eqCheck.reason || 'Bukan instrumen saham.');
    if (s.listingStatus === 'SUSPENDED' || s.listingStatus === 'DELISTED') {
      exclusionReasons.push(`Status emiten ${s.listingStatus}.`);
    }
    if (!Number.isFinite(close) || close <= 0) {
      exclusionReasons.push('Harga penutupan tidak tersedia atau tidak valid.');
    } else if (close < cfg.minPriceIdr) {
      exclusionReasons.push(`Harga Rp ${close.toLocaleString('id-ID')} di bawah batas minimum Rp ${cfg.minPriceIdr.toLocaleString('id-ID')}.`);
    }
    if (bars.length < Math.min(30, cfg.minBarsRequired)) {
      exclusionReasons.push(`Histori bar (${bars.length}) belum cukup untuk kalkulasi indikator stabil.`);
    }

    let bucket: ScreeningBucket = 'Excluded';
    let listType: 'ELIGIBLE' | 'WATCHLIST' | 'EXCLUDED' = 'EXCLUDED';
    let recommendedStrategyId: string | null = null;

    if (exclusionReasons.length > 0) {
      bucket = 'Excluded';
      listType = 'EXCLUDED';
    } else {
      const lowLiquidity =
        avgDailyValueIdr < cfg.minAvgDailyValueIdr || avgVolume < cfg.minAvgVolumeShares;
      const highVol = annualizedVolPct !== null && annualizedVolPct > cfg.maxAnnualizedVolatilityPct;

      if (lowLiquidity || highVol) {
        bucket = 'High Risk / Low Liquidity';
        listType = 'EXCLUDED';
        if (lowLiquidity) {
          riskNotes.push(
            `Likuiditas harian rata-rata (Rp ${(avgDailyValueIdr / 1e9).toFixed(2)} M) di bawah ambang Rp ${(cfg.minAvgDailyValueIdr / 1e9).toFixed(2)} M.`
          );
          exclusionReasons.push('Likuiditas di bawah ambang mandat.');
        }
        if (highVol && annualizedVolPct !== null) {
          riskNotes.push(
            `Volatilitas tahunan ${annualizedVolPct.toFixed(1)}% melampaui batas ${cfg.maxAnnualizedVolatilityPct}%.`
          );
          exclusionReasons.push('Volatilitas melampaui ambang risiko.');
        }
      } else {
        passedReasons.push(`Likuiditas memadai (Rp ${(avgDailyValueIdr / 1e9).toFixed(2)} M/hari).`);

        const isBreakoutNear =
          prior20High !== null && close >= prior20High * 0.98 && volRatio >= 1.1;
        const isStrongTrend =
          ma20 !== null && ma50 !== null && close > ma20 && ma20 > ma50 && (adx14 === null || adx14 >= 18);
        const isMomentum =
          ret20dPct !== null && ret20dPct >= 3.0 && (relativeStrengthPct ?? 0) > 0 && (rsi14 === null || (rsi14 >= 50 && rsi14 <= 76));
        const isMeanRev =
          (zScore20 !== null && zScore20 <= -1.2) || (rsi14 !== null && rsi14 <= 38);

        if (isBreakoutNear) {
          bucket = 'Breakout Watchlist';
          listType = 'WATCHLIST';
          recommendedStrategyId = 'STRAT_BREAKOUT_04';
          passedReasons.push(`Harga mendekati/menembus 20D High (Rp ${Math.round(prior20High!).toLocaleString('id-ID')}) dengan rasio volume ${volRatio.toFixed(2)}x.`);
          riskNotes.push('Waspadai false breakout jika penutupan kembali di bawah resistance.');
        } else if (isStrongTrend) {
          bucket = 'Strong Trend';
          listType = 'ELIGIBLE';
          recommendedStrategyId = 'STRAT_TREND_01';
          passedReasons.push(`Struktur tren naik valid (Close > MA20 > MA50${adx14 !== null ? `, ADX ${adx14.toFixed(1)}` : ''}).`);
          if (rsi14 !== null && rsi14 > 70) {
            riskNotes.push(`RSI(14) berada di ${rsi14.toFixed(1)} — hindari mengejar harga tanpa pullback.`);
          }
        } else if (isMomentum) {
          bucket = 'Momentum Candidate';
          listType = 'ELIGIBLE';
          recommendedStrategyId = 'STRAT_MOM_02';
          passedReasons.push(`Return 20H ${ret20dPct!.toFixed(2)}% mengungguli IHSG (RS ${relativeStrengthPct!.toFixed(2)}%).`);
          riskNotes.push('Pantau risiko rotasi sektor mendadak dan gap pembukaan.');
        } else if (isMeanRev) {
          bucket = 'Mean Reversion Candidate';
          listType = 'WATCHLIST';
          recommendedStrategyId = 'STRAT_MEANREV_03';
          passedReasons.push(
            `Tekanan jangka pendek ekstrem (${zScore20 !== null ? `Z-Score ${zScore20.toFixed(2)}` : ''}${rsi14 !== null ? `, RSI ${rsi14.toFixed(1)}` : ''}).`
          );
          riskNotes.push('Verifikasi tidak ada berita negatif fundamental sebelum mempertimbangkan normalisasi.');
        } else {
          // Liquid stock without clear setup right now — keep visible in watchlist/excluded transparently
          bucket = 'Breakout Watchlist';
          listType = 'WATCHLIST';
          recommendedStrategyId = 'STRAT_ROTATION_05';
          passedReasons.push('Likuid dan tervalidasi, namun belum memicu setup tren/momentum/mean-reversion spesifik.');
          riskNotes.push('Status NO TRADE sampai pemicu strategi terpenuhi.');
        }
      }
    }

    byBucket[bucket]++;
    items.push({
      ticker: s.ticker,
      name: s.name,
      exchange: s.exchange || 'IDX (BEI)',
      sector: s.sector,
      bucket,
      listType,
      timeframe: cfg.timeframe,
      close,
      changePct: s.changePct,
      avgDailyValueIdr,
      avgVolume,
      annualizedVolPct,
      rsi14,
      adx14,
      ma20,
      ma50,
      ret20dPct,
      relativeStrengthPct,
      zScore20,
      atrPct,
      dataStatus,
      priceDate: s.priceDate,
      sourceProvider: s.sourceProvider,
      passedReasons,
      riskNotes,
      exclusionReasons,
      recommendedStrategyId,
    });
  }

  return {
    asOf: new Date().toISOString(),
    config: cfg,
    summary: {
      totalScanned: items.length,
      eligibleCount: items.filter((i) => i.listType === 'ELIGIBLE').length,
      watchlistCount: items.filter((i) => i.listType === 'WATCHLIST').length,
      excludedCount: items.filter((i) => i.listType === 'EXCLUDED').length,
      byBucket,
    },
    items,
  };
}

// ============================================================================
// Section 7.4: Risk-Based Position Sizing Formula
// ============================================================================

export function calculatePositionSizing(params: {
  capitalIdr: number;
  maxRiskPerTradePct: number;
  entryPrice: number;
  stopLossPrice: number;
  maxSingleStockExposurePct: number;
  idxLotSize?: number;
}): {
  valid: boolean;
  reason?: string;
  riskBudgetIdr: number;
  riskPerShareIdr: number;
  rawShares: number;
  cappedShares: number;
  lots: number;
  positionValueIdr: number;
  actualRiskIdr: number;
  actualRiskPct: number;
  positionExposurePct: number;
} {
  const lotSize = params.idxLotSize ?? 100;
  if (
    !Number.isFinite(params.capitalIdr) ||
    params.capitalIdr <= 0 ||
    !Number.isFinite(params.entryPrice) ||
    params.entryPrice <= 0 ||
    !Number.isFinite(params.stopLossPrice) ||
    params.stopLossPrice <= 0
  ) {
    return {
      valid: false,
      reason: 'Modal, harga entry, atau stop loss tidak valid.',
      riskBudgetIdr: 0,
      riskPerShareIdr: 0,
      rawShares: 0,
      cappedShares: 0,
      lots: 0,
      positionValueIdr: 0,
      actualRiskIdr: 0,
      actualRiskPct: 0,
      positionExposurePct: 0,
    };
  }

  const riskPerShareIdr = params.entryPrice - params.stopLossPrice;
  if (riskPerShareIdr <= 0) {
    return {
      valid: false,
      reason: 'Jarak Entry - Stop Loss tidak positif (Stop Loss harus di bawah Harga Entry untuk posisi long).',
      riskBudgetIdr: 0,
      riskPerShareIdr,
      rawShares: 0,
      cappedShares: 0,
      lots: 0,
      positionValueIdr: 0,
      actualRiskIdr: 0,
      actualRiskPct: 0,
      positionExposurePct: 0,
    };
  }

  const riskBudgetIdr = params.capitalIdr * (params.maxRiskPerTradePct / 100);
  const rawShares = Math.floor(riskBudgetIdr / riskPerShareIdr);
  const maxAllowedValue = params.capitalIdr * (params.maxSingleStockExposurePct / 100);
  const maxExposureShares = Math.floor(maxAllowedValue / params.entryPrice);
  const preLotShares = Math.min(rawShares, maxExposureShares);
  const lots = Math.floor(preLotShares / lotSize);
  const cappedShares = lots * lotSize;
  const positionValueIdr = cappedShares * params.entryPrice;
  const actualRiskIdr = cappedShares * riskPerShareIdr;
  const actualRiskPct = (actualRiskIdr / params.capitalIdr) * 100;
  const positionExposurePct = (positionValueIdr / params.capitalIdr) * 100;

  if (lots <= 0) {
    return {
      valid: false,
      reason: `Ukuran posisi < 1 lot (${lotSize} lembar) dengan anggaran risiko Rp ${Math.round(riskBudgetIdr).toLocaleString('id-ID')}.`,
      riskBudgetIdr,
      riskPerShareIdr,
      rawShares,
      cappedShares: 0,
      lots: 0,
      positionValueIdr: 0,
      actualRiskIdr: 0,
      actualRiskPct: 0,
      positionExposurePct: 0,
    };
  }

  return {
    valid: true,
    riskBudgetIdr,
    riskPerShareIdr,
    rawShares,
    cappedShares,
    lots,
    positionValueIdr,
    actualRiskIdr,
    actualRiskPct,
    positionExposurePct,
  };
}

// ============================================================================
// Section 8 & 9: Risk Gate & Mandatory Signal JSON Generator
// ============================================================================

export function evaluateStockSignal(params: {
  stock: AlgoStockInput;
  bars: AlgoOhlcvBar[];
  benchmarkBars?: AlgoOhlcvBar[];
  strategy: AlgoStrategyDefinition;
  mandate: AlgoRiskMandate;
  moduleConfig: AlgoModuleConfig;
  currentPortfolioExposurePct?: number;
  currentSectorExposurePct?: number;
  currentDrawdownPct?: number;
  hasExistingPosition?: boolean;
  oosCalibration?: { winRatePct: number; sampleSize: number; verdict: AlgoValidationVerdict } | null;
}): {
  audit: AlgoDataAuditReport;
  signal: AlgoSignalOutput;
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
} {
  const audit = auditMarketData({
    ticker: params.stock.ticker,
    exchange: params.stock.exchange || 'IDX (BEI)',
    assetType: params.stock.assetType,
    listingStatus: params.stock.listingStatus,
    bars: params.bars,
    corporateActions: params.stock.corporateActions,
    sourceName: params.stock.sourceProvider,
    timeframe: params.strategy.timeframe,
  });

  const sorted = [...params.bars].sort((a, b) => a.date.localeCompare(b.date));
  const closes = sorted.map((b) => b.close);
  const lastIdx = closes.length - 1;
  const lastBar = sorted[lastIdx] ?? null;
  const close = lastBar?.close ?? params.stock.close;

  const sma20Arr = calcSmaSeries(closes, 20);
  const sma50Arr = calcSmaSeries(closes, 50);
  const std20Arr = calcStdSeries(closes, 20);
  const rsiArr = calcRsiSeries(closes, 14);
  const atrArr = calcAtrSeries(sorted, 14);
  const adxArr = calcAdxSeries(sorted, 14);

  const ma20 = lastIdx >= 0 ? sma20Arr[lastIdx] : null;
  const ma50 = lastIdx >= 0 ? sma50Arr[lastIdx] : null;
  const std20 = lastIdx >= 0 ? std20Arr[lastIdx] : null;
  const rsi14 = lastIdx >= 0 ? rsiArr[lastIdx] : null;
  const atr14 = lastIdx >= 0 ? atrArr[lastIdx] : null;
  const adx14 = lastIdx >= 0 ? adxArr[lastIdx] : null;
  const bbUpper = ma20 !== null && std20 !== null ? ma20 + 2 * std20 : null;
  const bbLower = ma20 !== null && std20 !== null ? ma20 - 2 * std20 : null;
  const zScore20 = ma20 !== null && std20 !== null && std20 > 0 ? (close - ma20) / std20 : null;
  const annualizedVolPct = calcAnnualizedVolatilityPct(closes, 60);

  const recent20 = sorted.slice(-20);
  const avgDailyValueIdr =
    recent20.length > 0
      ? recent20.reduce((acc, b) => acc + b.close * b.volume, 0) / recent20.length
      : params.stock.tradingValue;
  const avgVol20 =
    recent20.length > 0 ? recent20.reduce((acc, b) => acc + b.volume, 0) / recent20.length : params.stock.volume;
  const volRatio = avgVol20 > 0 && lastBar ? lastBar.volume / avgVol20 : 0;
  const ret20dPct =
    closes.length >= 21 && closes[closes.length - 21] > 0
      ? ((close - closes[closes.length - 21]) / closes[closes.length - 21]) * 100
      : null;

  const benchCloses = (params.benchmarkBars ?? []).map((b) => b.close);
  const benchRet20 =
    benchCloses.length >= 21 && benchCloses[benchCloses.length - 21] > 0
      ? ((benchCloses[benchCloses.length - 1] - benchCloses[benchCloses.length - 21]) /
          benchCloses[benchCloses.length - 21]) *
        100
      : null;
  const rsVsIhsgPct = ret20dPct !== null && benchRet20 !== null ? ret20dPct - benchRet20 : null;

  const signalId = `SIG-${audit.ticker}-${params.strategy.strategyId}-${Date.now().toString(36).toUpperCase()}`;
  const mappedDataStatus: 'VALID' | 'DELAYED' | 'INCOMPLETE' =
    audit.dataStatus === 'INCOMPLETE' ? 'INCOMPLETE' : audit.dataStatus === 'LIVE' ? 'VALID' : 'DELAYED';

  const indicators = {
    ma20,
    ma50,
    rsi14,
    adx14,
    atr14,
    zScore20,
    bbUpper,
    bbLower,
    avgDailyValueIdr,
    volRatio,
    ret20dPct,
    rsVsIhsgPct,
    annualizedVolPct,
  };

  // Step 1 of Risk Gate: Data & Equity Validity
  const isStale = audit.dataStatus === 'HISTORICAL';
  if (!audit.isValidForAnalysis || !lastBar || atr14 === null || isStale) {
    const dataBlockReason = isStale
      ? `Data terakhir ${audit.marketTimestamp ?? 'tidak diketahui'} berusia lebih dari 7 hari; sinkronkan data secara manual sebelum membuat sinyal.`
      : audit.issues.join(' ') || 'Data OHLCV/indikator tidak cukup untuk evaluasi objektif.';
    const gateSteps: AlgoRiskGateStep[] = [
      {
        step: 1,
        name: 'Kesegaran Data & Cakupan Saham',
        passed: false,
        severity: 'BLOCK',
        detail: `${dataBlockReason} Kualitas data: ${audit.qualityScore}%.`,
      },
    ];
    return {
      audit,
      indicators,
      signal: {
        signal_id: signalId,
        ticker: audit.ticker,
        exchange: audit.exchange,
        as_of: audit.retrievedAt,
        data_status: isStale ? 'DELAYED' : 'INCOMPLETE',
        data_source: audit.sourceName,
        strategy: {
          id: params.strategy.strategyId,
          name: params.strategy.name,
          version: params.strategy.version,
          timeframe: params.strategy.timeframe,
        },
        signal: 'DATA INSUFFICIENT',
        thesis: isStale
          ? 'Sinyal ditahan karena data historis terlalu lama. Perbarui data secara manual untuk melanjutkan evaluasi.'
          : 'Analisis diblokir karena data pasar tidak memenuhi syarat kelengkapan, validitas harga, atau instrumen di luar cakupan saham.',
        trigger_conditions: [],
        entry_zone: null,
        stop_loss: null,
        targets: [],
        invalidation: [
          isStale
            ? 'Jalankan sinkronisasi manual dan evaluasi ulang setelah data terbaru tersedia.'
            : 'Lengkapi data historis OHLCV minimal 30 bar valid sebelum menguji sinyal.',
        ],
        holding_horizon: params.strategy.horizon,
        estimated_costs: {
          fees: null,
          feesPct: null,
          spread: null,
          slippage: null,
          note: 'Biaya tidak dihitung karena sinyal diblokir pada tahap validasi data.',
        },
        risk: {
          risk_per_trade: null,
          risk_per_trade_pct: null,
          position_size: null,
          position_lots: null,
          position_value_idr: null,
          portfolio_exposure_after_trade: null,
          sector_exposure_after_trade: null,
          risk_gate: 'DATA_BLOCKED',
          gate_steps: gateSteps,
        },
        confidence: {
          score: null,
          method: 'Tidak dihitung — data tidak memadai (prinsip No Fabricated Confidence).',
          sample_size: 0,
          limitations: [dataBlockReason, ...audit.unavailableData],
        },
        scenarios: {
          bullish: 'Tidak dapat disusun sebelum data historis valid tersedia.',
          neutral: 'Tunggu perbaikan feed data pasar.',
          bearish: 'Risiko salah keputusan tinggi jika memaksakan analisis tanpa data valid.',
        },
        decision: 'FIX_DATA_FIRST',
        disclaimer: 'Analisis probabilistik berbasis data, bukan rekomendasi transaksi atau jaminan hasil.',
      },
    };
  }

  // Evaluate raw strategy candidate signal
  let candidate: AlgoSignalCategory = 'NO TRADE';
  const triggerConditions: string[] = [];
  let thesis = '';

  const p = params.strategy.parameters;
  const atrStopMult = p.atrStopMult ?? 2.0;
  const atrTargetMult = p.atrTargetMult ?? 3.5;

  if (params.strategy.family === 'TREND_FOLLOWING') {
    const adxMin = p.adxMin ?? 18;
    const trendUp = ma20 !== null && ma50 !== null && close > ma20 && ma20 > ma50;
    const strongAdx = adx14 !== null && adx14 >= adxMin;
    if (trendUp && strongAdx) {
      candidate = params.hasExistingPosition ? 'HOLD' : 'BUY';
      triggerConditions.push(`Close (${close.toLocaleString('id-ID')}) > MA20 (${Math.round(ma20!).toLocaleString('id-ID')}) > MA50 (${Math.round(ma50!).toLocaleString('id-ID')})`);
      triggerConditions.push(`ADX(14) = ${adx14!.toFixed(1)} >= ambang ${adxMin}`);
      thesis = `Tren naik terkonfirmasi pada ${audit.ticker} dengan struktur MA20 di atas MA50 dan ADX ${adx14!.toFixed(1)}.`;
    } else if (params.hasExistingPosition && ma20 !== null && close < ma20) {
      candidate = 'SELL';
      triggerConditions.push(`Close (${close.toLocaleString('id-ID')}) menembus di bawah MA20 (${Math.round(ma20).toLocaleString('id-ID')})`);
      thesis = `Aturan exit tren terpenuhi karena harga penutupan berada di bawah SMA(20).`;
    } else if (ma20 !== null && ma50 !== null && close > ma20) {
      candidate = 'WATCHLIST';
      triggerConditions.push('Harga berada di atas MA20, menunggu konfirmasi silang MA20 > MA50 atau penguatan ADX.');
      thesis = `Struktur awal perbaikan tren terlihat, namun belum seluruh aturan Trend Following terpenuhi.`;
    } else {
      candidate = 'NO TRADE';
      thesis = `Tidak ada struktur tren naik yang valid pada ${audit.ticker} saat ini. NO TRADE adalah keputusan disiplin.`;
    }
  } else if (params.strategy.family === 'MOMENTUM') {
    const minRet = p.minReturnPct ?? 4.0;
    const rsiMax = p.rsiMax ?? 74;
    if (
      ret20dPct !== null &&
      ret20dPct >= minRet &&
      (rsVsIhsgPct === null || rsVsIhsgPct > 0) &&
      rsi14 !== null &&
      rsi14 >= 50 &&
      rsi14 <= rsiMax &&
      ma20 !== null &&
      close > ma20
    ) {
      candidate = params.hasExistingPosition ? 'HOLD' : 'BUY';
      triggerConditions.push(`Return 20H ${ret20dPct.toFixed(2)}% >= ${minRet}%`);
      if (rsVsIhsgPct !== null) triggerConditions.push(`RS vs IHSG ${rsVsIhsgPct >= 0 ? '+' : ''}${rsVsIhsgPct.toFixed(2)}%`);
      triggerConditions.push(`RSI(14) ${rsi14.toFixed(1)} di zona momentum sehat (50–${rsiMax})`);
      thesis = `${audit.ticker} menunjukkan momentum positif relatif lebih kuat terhadap IHSG dengan ruang gerak RSI sehat.`;
    } else if (params.hasExistingPosition && ret20dPct !== null && ret20dPct < 0) {
      candidate = 'SELL';
      triggerConditions.push(`Momentum 20H melemah ke ${ret20dPct.toFixed(2)}%`);
      thesis = `Aturan keluar momentum aktif karena kinerja 20 hari berbalik negatif.`;
    } else if (ret20dPct !== null && ret20dPct > 0) {
      candidate = 'WATCHLIST';
      triggerConditions.push('Momentum positif mulai terbentuk, menunggu konfirmasi ambang return & RS vs IHSG.');
      thesis = `Kandidat pantauan momentum — belum memenuhi seluruh filter entry.`;
    } else {
      candidate = 'NO TRADE';
      thesis = `Momentum ${audit.ticker} lemah (${ret20dPct !== null ? `${ret20dPct.toFixed(2)}%` : 'N/A'}), tidak layak masuk.`;
    }
  } else if (params.strategy.family === 'MEAN_REVERSION') {
    const zEntry = p.zEntry ?? -1.5;
    const rsiEntry = p.rsiEntry ?? 36;
    if ((zScore20 !== null && zScore20 <= zEntry) || (rsi14 !== null && rsi14 <= rsiEntry)) {
      candidate = params.hasExistingPosition ? 'HOLD' : 'BUY';
      if (zScore20 !== null) triggerConditions.push(`Z-Score(20) = ${zScore20.toFixed(2)} <= ${zEntry}`);
      if (rsi14 !== null) triggerConditions.push(`RSI(14) = ${rsi14.toFixed(1)} <= ${rsiEntry}`);
      thesis = `Deviasi jangka pendek ${audit.ticker} masuk area oversold statistik; pantau konfirmasi kestabilan fundamental sebelum eksekusi.`;
    } else if (params.hasExistingPosition && zScore20 !== null && zScore20 >= (p.zExit ?? 0.1)) {
      candidate = 'SELL';
      triggerConditions.push(`Harga kembali ke mean SMA(20) (Z-Score ${zScore20.toFixed(2)})`);
      thesis = `Target normalisasi mean reversion tercapai.`;
    } else if (zScore20 !== null && zScore20 <= -0.9) {
      candidate = 'WATCHLIST';
      triggerConditions.push(`Z-Score mendekati area ekstrim (${zScore20.toFixed(2)})`);
      thesis = `Harga mulai terdiskon dari rata-rata 20 hari, belum menyentuh ambang entry.`;
    } else {
      candidate = 'NO TRADE';
      thesis = `Harga berada di area keseimbangan normal — tidak ada setup mean reversion.`;
    }
  } else if (params.strategy.family === 'BREAKOUT') {
    const lb = Math.max(5, Math.round(p.breakoutLookback ?? 20));
    const priorHigh =
      sorted.length > lb + 1 ? Math.max(...sorted.slice(-(lb + 1), -1).map((b) => b.high)) : null;
    const volMult = p.volMult ?? 1.25;
    if (priorHigh !== null && close > priorHigh && volRatio >= volMult) {
      candidate = params.hasExistingPosition ? 'HOLD' : 'BUY';
      triggerConditions.push(`Close (${close.toLocaleString('id-ID')}) menembus ${lb}D High (${Math.round(priorHigh).toLocaleString('id-ID')})`);
      triggerConditions.push(`Volume ekspansi ${volRatio.toFixed(2)}x >= ${volMult}x rata-rata 20H`);
      thesis = `Breakout harga di atas resistance ${lb} hari terkonfirmasi lonjakan volume pada ${audit.ticker}.`;
    } else if (priorHigh !== null && close >= priorHigh * 0.97) {
      candidate = 'WATCHLIST';
      triggerConditions.push(`Harga berjarak <= 3% dari resistance ${lb}D (Rp ${Math.round(priorHigh).toLocaleString('id-ID')})`);
      thesis = `Konsolidasi dekat area resistance — tunggu penembusan valid dengan konfirmasi volume.`;
    } else {
      candidate = 'NO TRADE';
      thesis = `Belum ada penembusan level resistance dengan dukungan volume yang memadai.`;
    }
  } else {
    // RELATIVE_STRENGTH_ROTATION
    const ret60 =
      closes.length >= 61 && closes[closes.length - 61] > 0
        ? ((close - closes[closes.length - 61]) / closes[closes.length - 61]) * 100
        : ret20dPct;
    const benchRet60 =
      benchCloses.length >= 61 && benchCloses[benchCloses.length - 61] > 0
        ? ((benchCloses[benchCloses.length - 1] - benchCloses[benchCloses.length - 61]) /
            benchCloses[benchCloses.length - 61]) *
          100
        : benchRet20;
    const rs60 = ret60 !== null && benchRet60 !== null ? ret60 - benchRet60 : rsVsIhsgPct;
    if (rs60 !== null && rs60 > 3 && ma50 !== null && close > ma50) {
      candidate = params.hasExistingPosition ? 'HOLD' : 'BUY';
      triggerConditions.push(`Relative Strength 60H vs IHSG = +${rs60.toFixed(2)}%`);
      triggerConditions.push(`Close > SMA(50) (${Math.round(ma50).toLocaleString('id-ID')})`);
      thesis = `${audit.ticker} menunjukkan kepemimpinan relatif terhadap IHSG pada struktur tren menengah.`;
    } else if (params.hasExistingPosition && ma50 !== null && close < ma50) {
      candidate = 'SELL';
      triggerConditions.push(`Close turun di bawah SMA(50)`);
      thesis = `Kepemimpinan tren melemah di bawah MA50.`;
    } else {
      candidate = 'NO TRADE';
      thesis = `Kekuatan relatif terhadap IHSG belum cukup kuat untuk rotasi posisi.`;
    }
  }

  // Price levels (IDX tick rounded)
  const entryLow = roundToIdxTick(Math.max(close - 0.25 * atr14, close * 0.99), 'floor');
  const entryHigh = roundToIdxTick(close + 0.2 * atr14, 'ceil');
  const stopLoss = roundToIdxTick(Math.max(getIdxTickSize(close), close - atrStopMult * atr14), 'floor');
  const riskDist = Math.max(getIdxTickSize(close), close - stopLoss);
  const t1 = roundToIdxTick(close + riskDist * 1.5, 'ceil');
  const t2 = roundToIdxTick(close + Math.max(riskDist * 2.5, atrTargetMult * atr14), 'ceil');

  const sizing = calculatePositionSizing({
    capitalIdr: params.mandate.capitalIdr,
    maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
    entryPrice: close,
    stopLossPrice: stopLoss,
    maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
    idxLotSize: params.mandate.idxLotSize,
  });

  // 8-step Sequential Risk Gate (Section 8.2)
  const currentTotalExp = params.currentPortfolioExposurePct ?? 0;
  const currentSecExp = params.currentSectorExposurePct ?? 0;
  const currentDd = Math.abs(params.currentDrawdownPct ?? 0);
  const projectedTotalExp = currentTotalExp + sizing.positionExposurePct;
  const projectedSectorExp = currentSecExp + sizing.positionExposurePct;

  const estSpreadBps = params.strategy.costAssumptions.spreadBps;
  const estSlippageBps = params.strategy.costAssumptions.slippageBps;
  const totalFeePct = params.mandate.buyFeePct + params.mandate.sellFeeTaxPct;
  const estFeesIdr = sizing.valid ? Math.round((sizing.positionValueIdr * totalFeePct) / 100) : null;
  const estSpreadIdr = sizing.valid ? Math.round((sizing.positionValueIdr * estSpreadBps) / 10_000) : null;
  const estSlippageIdr = sizing.valid ? Math.round((sizing.positionValueIdr * estSlippageBps) / 10_000) : null;

  const gateSteps: AlgoRiskGateStep[] = [
    {
      step: 1,
      name: 'Data Freshness & Validitas OHLCV',
      passed: audit.isValidForAnalysis,
      severity: audit.isValidForAnalysis ? 'PASS' : 'BLOCK',
      detail: `Status ${audit.dataStatus} · ${audit.totalBars} bar · Skor kualitas ${audit.qualityScore}/100 (${audit.sourceName}).`,
    },
    {
      step: 2,
      name: 'Circuit Breaker & Kill Switch',
      passed: !params.moduleConfig.killSwitchActive,
      severity: params.moduleConfig.killSwitchActive ? 'BLOCK' : 'PASS',
      detail: params.moduleConfig.killSwitchActive
        ? `Kill Switch AKTIF: ${params.moduleConfig.killSwitchReason || 'Penghentian manual oleh owner.'}`
        : 'Circuit breaker normal — tidak ada pemblokiran darurat.',
    },
    {
      step: 3,
      name: 'Likuiditas Harian & Estimasi Spread',
      passed:
        avgDailyValueIdr >= params.mandate.minDailyLiquidityIdr &&
        estSpreadBps <= params.mandate.maxSpreadBps &&
        estSlippageBps <= params.mandate.maxSlippageBps,
      severity:
        avgDailyValueIdr < params.mandate.minDailyLiquidityIdr || estSpreadBps > params.mandate.maxSpreadBps
          ? 'BLOCK'
          : 'PASS',
      detail: `Avg nilai transaksi 20H Rp ${(avgDailyValueIdr / 1e9).toFixed(2)} M (min Rp ${(params.mandate.minDailyLiquidityIdr / 1e9).toFixed(2)} M) · Est. spread ${estSpreadBps} bps.`,
    },
    {
      step: 4,
      name: 'Position Sizing & Jarak Stop Loss',
      passed: sizing.valid,
      severity: sizing.valid ? 'PASS' : 'BLOCK',
      detail: sizing.valid
        ? `${sizing.lots} lot (${sizing.cappedShares.toLocaleString('id-ID')} lbr) · Nilai Rp ${Math.round(sizing.positionValueIdr).toLocaleString('id-ID')} · Risiko Rp ${Math.round(sizing.actualRiskIdr).toLocaleString('id-ID')} (${sizing.actualRiskPct.toFixed(2)}%).`
        : sizing.reason || 'Ukuran posisi gagal dihitung.',
    },
    {
      step: 5,
      name: 'Batas Exposure per Saham',
      passed: sizing.positionExposurePct <= params.mandate.maxSingleStockExposurePct + 0.01,
      severity: sizing.positionExposurePct > params.mandate.maxSingleStockExposurePct + 0.01 ? 'BLOCK' : 'PASS',
      detail: `Proyeksi bobot saham ${sizing.positionExposurePct.toFixed(2)}% vs batas ${params.mandate.maxSingleStockExposurePct.toFixed(1)}%.`,
    },
    {
      step: 6,
      name: 'Batas Konsentrasi Sektor',
      passed: projectedSectorExp <= params.mandate.maxSectorExposurePct + 0.01,
      severity: projectedSectorExp > params.mandate.maxSectorExposurePct + 0.01 ? 'BLOCK' : 'PASS',
      detail: `Proyeksi sektor ${params.stock.sector} ${projectedSectorExp.toFixed(2)}% vs batas ${params.mandate.maxSectorExposurePct.toFixed(1)}%.`,
    },
    {
      step: 7,
      name: 'Batas Total Exposure & Drawdown',
      passed:
        projectedTotalExp <= params.mandate.maxTotalExposurePct + 0.01 &&
        currentDd < params.mandate.maxTotalDrawdownPct,
      severity:
        projectedTotalExp > params.mandate.maxTotalExposurePct + 0.01 || currentDd >= params.mandate.maxTotalDrawdownPct
          ? 'BLOCK'
          : 'PASS',
      detail: `Total exposure ${projectedTotalExp.toFixed(2)}% (maks ${params.mandate.maxTotalExposurePct.toFixed(1)}%) · Drawdown berjalan ${currentDd.toFixed(2)}% (maks ${params.mandate.maxTotalDrawdownPct.toFixed(1)}%).`,
    },
    {
      step: 8,
      name: 'Mandat Owner & Human Approval Gate',
      passed: true,
      severity: params.mandate.ownerConfirmed ? 'PASS' : 'WARN',
      detail: params.mandate.ownerConfirmed
        ? 'Mandat risiko terkonfirmasi owner. Setiap order paper/live tetap wajib persetujuan manusia eksplisit.'
        : 'Mandat risiko masih memakai nilai awal — harap konfirmasi mandat risiko Anda sebelum paper trading.',
    },
  ];

  const hasRiskBlock = gateSteps.some((g) => g.severity === 'BLOCK');
  let finalSignal: AlgoSignalCategory = candidate;
  let riskGateStatus: AlgoSignalOutput['risk']['risk_gate'] = 'NOT_APPROVED';
  let decision: AlgoSignalOutput['decision'] = 'DO_NOT_TRADE';

  if (params.moduleConfig.killSwitchActive) {
    finalSignal = 'RISK BLOCKED';
    riskGateStatus = 'RISK_BLOCKED';
    decision = 'REVIEW_RISK_LIMITS';
    thesis = `Emergency Kill Switch AKTIF (${params.moduleConfig.killSwitchReason || 'Penghentian darurat'}). Seluruh sinyal dan proposal order diblokir otomatis hingga direset oleh owner.`;
  } else if (candidate === 'BUY' && hasRiskBlock) {
    finalSignal = 'RISK BLOCKED';
    riskGateStatus = 'RISK_BLOCKED';
    decision = 'REVIEW_RISK_LIMITS';
    const blockers = gateSteps.filter((g) => g.severity === 'BLOCK').map((g) => g.name).join(', ');
    thesis = `${thesis} Namun sinyal DITOLAK oleh Risk Engine pada kontrol: ${blockers}.`;
  } else if (candidate === 'BUY') {
    riskGateStatus = 'APPROVED_FOR_PROPOSAL';
    decision = 'CREATE_PAPER_PROPOSAL';
  } else if (candidate === 'SELL') {
    riskGateStatus = 'APPROVED_FOR_PROPOSAL';
    decision = 'CREATE_PAPER_PROPOSAL';
  } else if (candidate === 'HOLD') {
    riskGateStatus = 'NOT_APPROVED';
    decision = 'HOLD_EXISTING';
  } else if (candidate === 'WATCHLIST') {
    riskGateStatus = 'NOT_APPROVED';
    decision = 'WAIT_FOR_CONFIRMATION';
  } else {
    riskGateStatus = 'NOT_APPROVED';
    decision = 'DO_NOT_TRADE';
  }

  // Calibrated confidence — NEVER fabricate a random score!
  const oos = params.oosCalibration;
  const hasCalibration = Boolean(oos && oos.sampleSize >= 5);
  const calibratedScore = hasCalibration
    ? Math.max(0.05, Math.min(0.85, Number(((oos!.winRatePct / 100) * (oos!.verdict === 'PASS FOR PAPER TRADING' ? 0.95 : 0.78)).toFixed(2))))
    : null;

  const limitations: string[] = [
    ...audit.unavailableData,
    ...(hasCalibration
      ? []
      : ['Skor confidence bernilai null karena strategi belum memiliki sampel validasi Out-of-Sample memadai pada ticker ini. Jalankan Backtest & Validasi terlebih dahulu.']),
    ...(audit.dataStatus === 'DELAYED' || audit.dataStatus === 'HISTORICAL'
      ? [`Data berstatus ${audit.dataStatus} (${audit.marketTimestamp ?? 'tanpa timestamp'}), bukan feed tick real-time.`]
      : []),
  ];

  const signalOutput: AlgoSignalOutput = {
    signal_id: signalId,
    ticker: audit.ticker,
    exchange: audit.exchange,
    as_of: audit.retrievedAt,
    data_status: mappedDataStatus,
    data_source: audit.sourceName,
    strategy: {
      id: params.strategy.strategyId,
      name: params.strategy.name,
      version: params.strategy.version,
      timeframe: params.strategy.timeframe,
    },
    signal: finalSignal,
    thesis,
    trigger_conditions: triggerConditions,
    entry_zone: finalSignal === 'BUY' || finalSignal === 'WATCHLIST' || finalSignal === 'RISK BLOCKED'
      ? { low: entryLow, high: entryHigh }
      : null,
    stop_loss: finalSignal === 'NO TRADE' ? null : stopLoss,
    targets:
      finalSignal === 'NO TRADE'
        ? []
        : [
            { label: 'Target Skenario 1 (1.5R)', price: t1, rrRatio: 1.5 },
            { label: 'Target Skenario 2 (ATR)', price: t2, rrRatio: Number(((t2 - close) / riskDist).toFixed(2)) },
          ],
    invalidation: [
      `Penutupan harian di bawah Rp ${stopLoss.toLocaleString('id-ID')} (Stop Loss berbasis ${atrStopMult}x ATR14).`,
      ...params.strategy.invalidationCriteria.slice(0, 2),
    ],
    holding_horizon: params.strategy.horizon,
    estimated_costs: {
      fees: estFeesIdr,
      feesPct: Number(totalFeePct.toFixed(2)),
      spread: estSpreadIdr,
      slippage: estSlippageIdr,
      note: `Asumsi fee beli ${params.mandate.buyFeePct}% + jual & pajak ${params.mandate.sellFeeTaxPct}%, estimasi spread ${estSpreadBps} bps, slippage ${estSlippageBps} bps (bukan order book live).`,
    },
    risk: {
      risk_per_trade: sizing.valid ? Math.round(sizing.actualRiskIdr) : null,
      risk_per_trade_pct: sizing.valid ? Number(sizing.actualRiskPct.toFixed(2)) : null,
      position_size: sizing.valid ? sizing.cappedShares : null,
      position_lots: sizing.valid ? sizing.lots : null,
      position_value_idr: sizing.valid ? Math.round(sizing.positionValueIdr) : null,
      portfolio_exposure_after_trade: sizing.valid ? Number(projectedTotalExp.toFixed(2)) : null,
      sector_exposure_after_trade: sizing.valid ? Number(projectedSectorExp.toFixed(2)) : null,
      risk_gate: riskGateStatus,
      gate_steps: gateSteps,
    },
    confidence: {
      score: calibratedScore,
      method: hasCalibration
        ? `Kalibrasi empiris berbasis win-rate Out-of-Sample (${oos!.winRatePct.toFixed(1)}% dari ${oos!.sampleSize} transaksi OOS, status ${oos!.verdict}).`
        : 'Belum terkalibrasi (butuh hasil validasi Out-of-Sample >= 5 transaksi).',
      sample_size: oos?.sampleSize ?? 0,
      limitations,
    },
    scenarios: {
      bullish: `Jika harga bertahan di atas Rp ${entryLow.toLocaleString('id-ID')} dengan dukungan volume di atas rata-rata, skenario konstruktif menguji Rp ${t1.toLocaleString('id-ID')} hingga Rp ${t2.toLocaleString('id-ID')}.`,
      neutral: `Konsolidasi di sekitar MA20 (Rp ${ma20 ? Math.round(ma20).toLocaleString('id-ID') : 'N/A'}) tanpa ekspansi volume; pertahankan disiplin menunggu konfirmasi.`,
      bearish: `Penembusan di bawah Rp ${stopLoss.toLocaleString('id-ID')} membatalkan tesis; batas risiko disiplin melindungi modal di maksimal ${params.mandate.maxRiskPerTradePct.toFixed(2)}% per transaksi.`,
    },
    decision,
    disclaimer:
      'Analisis probabilistik berbasis data historis dan aturan kuantitatif, bukan rekomendasi investasi personal maupun jaminan profit. Semua eksekusi wajib melalui kontrol risiko dan persetujuan manusia.',
  };

  return { audit, signal: signalOutput, indicators };
}

// ============================================================================
// Section 6 & 7: Dual-Mode Backtesting & Full Validation Engine
// ============================================================================

function deterministicHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')).toUpperCase();
}

interface CoreSimOutput {
  metrics: AlgoPerformanceMetrics;
  trades: AlgoBacktestTrade[];
  equityCurve: Array<{ date: string; equity: number; benchmarkEquity: number; drawdownPct: number }>;
  rejectedOrdersCount: number;
}

function simulateSegment(params: {
  bars: AlgoOhlcvBar[];
  benchmarkCloseByDate: Map<string, number>;
  strategy: AlgoStrategyDefinition;
  paramOverrides?: Record<string, number>;
  initialCapitalIdr: number;
  buyFeePct: number;
  sellFeeTaxPct: number;
  slippageBps: number;
  spreadBps: number;
  idxLotSize: number;
  maxRiskPerTradePct: number;
  maxSingleStockExposurePct: number;
  simulationMode: 'EVENT_DRIVEN' | 'VECTORIZED';
  segmentLabel: 'IN_SAMPLE' | 'OUT_OF_SAMPLE';
  startIndex: number;
  endIndex: number;
}): CoreSimOutput {
  const { bars, strategy, initialCapitalIdr } = params;
  const p = { ...strategy.parameters, ...(params.paramOverrides ?? {}) };
  const closes = bars.map((b) => b.close);
  const volumes = bars.map((b) => b.volume);

  const fastMa = Math.max(5, Math.round(p.fastMa ?? 20));
  const slowMa = Math.max(fastMa + 5, Math.round(p.slowMa ?? 50));
  const smaFast = calcSmaSeries(closes, fastMa);
  const smaSlow = calcSmaSeries(closes, slowMa);
  const sma20 = calcSmaSeries(closes, 20);
  const std20 = calcStdSeries(closes, 20);
  const volSma20 = calcSmaSeries(volumes, 20);
  const rsi14 = calcRsiSeries(closes, 14);
  const atr14 = calcAtrSeries(bars, 14);
  const adx14 = calcAdxSeries(bars, 14);

  const atrStopMult = p.atrStopMult ?? 2.0;
  const atrTargetMult = p.atrTargetMult ?? 3.5;
  const maxParticipation = 0.05; // max 5% of bar volume for liquidity realism

  let cash = initialCapitalIdr;
  let shares = 0;
  let entryPrice = 0;
  let entryDate = '';
  let entryIndex = -1;
  let entryFees = 0;
  let entrySlippage = 0;
  let stopPrice = 0;
  let targetPrice = 0;
  let pendingOrder: 'BUY' | 'SELL' | null = null;
  let pendingExitReason = '';
  let rejectedOrdersCount = 0;
  let totalTradedNotional = 0;
  let daysExposed = 0;
  let totalFees = 0;
  let totalSlippage = 0;
  let grossPnlAccum = 0;

  const trades: AlgoBacktestTrade[] = [];
  const equityCurve: Array<{ date: string; equity: number; benchmarkEquity: number; drawdownPct: number }> = [];
  const dailyReturns: number[] = [];

  const startIdx = Math.max(1, params.startIndex);
  const endIdx = Math.min(bars.length - 1, params.endIndex);
  let peakEquity = initialCapitalIdr;
  let prevEquity = initialCapitalIdr;

  const firstBenchClose =
    params.benchmarkCloseByDate.get(bars[startIdx]?.date) ?? bars[startIdx]?.close ?? 1;

  for (let i = startIdx; i <= endIdx; i++) {
    const bar = bars[i];
    const barAtr = atr14[i - 1] ?? atr14[i] ?? bar.close * 0.02;

    // 1) Execute pending order at NEXT bar open (zero look-ahead bias!)
    if (pendingOrder === 'BUY' && shares === 0) {
      const refPrice = params.simulationMode === 'EVENT_DRIVEN' ? bar.open : bar.close;
      const slipFactor = (params.slippageBps + params.spreadBps / 2) / 10_000;
      const fillPrice = roundToIdxTick(refPrice * (1 + slipFactor), 'ceil');
      const estStop = roundToIdxTick(Math.max(getIdxTickSize(fillPrice), fillPrice - atrStopMult * barAtr), 'floor');

      const sizing = calculatePositionSizing({
        capitalIdr: cash,
        maxRiskPerTradePct: params.maxRiskPerTradePct,
        entryPrice: fillPrice,
        stopLossPrice: estStop,
        maxSingleStockExposurePct: params.maxSingleStockExposurePct,
        idxLotSize: params.idxLotSize,
      });

      const maxLiquidityShares =
        bar.volume > 0 ? Math.floor((bar.volume * maxParticipation) / params.idxLotSize) * params.idxLotSize : 0;
      const execShares =
        params.simulationMode === 'EVENT_DRIVEN'
          ? Math.min(sizing.cappedShares, maxLiquidityShares)
          : sizing.cappedShares;

      if (!sizing.valid || execShares < params.idxLotSize || bar.volume <= 0) {
        rejectedOrdersCount++;
      } else {
        const notional = execShares * fillPrice;
        const fee = notional * (params.buyFeePct / 100);
        if (notional + fee <= cash) {
          cash -= notional + fee;
          shares = execShares;
          entryPrice = fillPrice;
          entryDate = bar.date;
          entryIndex = i;
          entryFees = fee;
          entrySlippage = Math.max(0, (fillPrice - refPrice) * execShares);
          stopPrice = estStop;
          targetPrice = roundToIdxTick(fillPrice + atrTargetMult * barAtr, 'ceil');
          totalTradedNotional += notional;
          totalFees += fee;
          totalSlippage += entrySlippage;
        } else {
          rejectedOrdersCount++;
        }
      }
      pendingOrder = null;
    } else if (pendingOrder === 'SELL' && shares > 0) {
      const refPrice = params.simulationMode === 'EVENT_DRIVEN' ? bar.open : bar.close;
      const slipFactor = (params.slippageBps + params.spreadBps / 2) / 10_000;
      const fillPrice = roundToIdxTick(Math.max(getIdxTickSize(refPrice), refPrice * (1 - slipFactor)), 'floor');
      const notional = shares * fillPrice;
      const fee = notional * (params.sellFeeTaxPct / 100);
      const exitSlip = Math.max(0, (refPrice - fillPrice) * shares);
      const grossPnl = (fillPrice - entryPrice) * shares;
      const netPnl = grossPnl - entryFees - fee - entrySlippage - exitSlip;

      cash += notional - fee;
      totalTradedNotional += notional;
      totalFees += fee;
      totalSlippage += exitSlip;
      grossPnlAccum += grossPnl;

      trades.push({
        tradeId: trades.length + 1,
        segment: params.segmentLabel,
        entryDate,
        exitDate: bar.date,
        entryPrice,
        exitPrice: fillPrice,
        shares,
        lots: Math.round(shares / params.idxLotSize),
        grossPnlIdr: Math.round(grossPnl),
        feesIdr: Math.round(entryFees + fee),
        slippageIdr: Math.round(entrySlippage + exitSlip),
        netPnlIdr: Math.round(netPnl),
        returnPct: entryPrice > 0 ? ((fillPrice - entryPrice) / entryPrice) * 100 - params.buyFeePct - params.sellFeeTaxPct : 0,
        holdingDays: Math.max(1, i - entryIndex),
        exitReason: pendingExitReason || 'Aturan Exit Strategi',
      });
      shares = 0;
      pendingOrder = null;
      pendingExitReason = '';
    }

    // 2) Intrabar stop-loss / target check (Event-Driven realism)
    if (shares > 0 && params.simulationMode === 'EVENT_DRIVEN') {
      const hitStop = bar.low <= stopPrice;
      const hitTarget = bar.high >= targetPrice;
      if (hitStop || hitTarget) {
        // Conservative: if both hit in same bar, assume stop hit first
        const refExit = hitStop ? Math.min(bar.open, stopPrice) : Math.max(bar.open, targetPrice);
        const slipFactor = (params.slippageBps + params.spreadBps / 2) / 10_000;
        const fillPrice = roundToIdxTick(Math.max(getIdxTickSize(refExit), refExit * (1 - slipFactor)), 'floor');
        const notional = shares * fillPrice;
        const fee = notional * (params.sellFeeTaxPct / 100);
        const exitSlip = Math.max(0, (refExit - fillPrice) * shares);
        const grossPnl = (fillPrice - entryPrice) * shares;
        const netPnl = grossPnl - entryFees - fee - entrySlippage - exitSlip;

        cash += notional - fee;
        totalTradedNotional += notional;
        totalFees += fee;
        totalSlippage += exitSlip;
        grossPnlAccum += grossPnl;

        trades.push({
          tradeId: trades.length + 1,
          segment: params.segmentLabel,
          entryDate,
          exitDate: bar.date,
          entryPrice,
          exitPrice: fillPrice,
          shares,
          lots: Math.round(shares / params.idxLotSize),
          grossPnlIdr: Math.round(grossPnl),
          feesIdr: Math.round(entryFees + fee),
          slippageIdr: Math.round(entrySlippage + exitSlip),
          netPnlIdr: Math.round(netPnl),
          returnPct: entryPrice > 0 ? ((fillPrice - entryPrice) / entryPrice) * 100 - params.buyFeePct - params.sellFeeTaxPct : 0,
          holdingDays: Math.max(1, i - entryIndex),
          exitReason: hitStop ? 'Stop Loss Tersentuh' : 'Target Skenario Tercapai',
        });
        shares = 0;
      }
    }

    // 3) Evaluate signal at end of bar i (to be filled at bar i+1)
    if (i < endIdx) {
      let wantBuy = false;
      let wantSell = false;
      let exitReason = '';

      if (strategy.family === 'TREND_FOLLOWING') {
        const f = smaFast[i];
        const s = smaSlow[i];
        const adx = adx14[i];
        if (f !== null && s !== null) {
          wantBuy = bar.close > f && f > s && (adx === null || adx >= (p.adxMin ?? 18));
          wantSell = bar.close < f || f < s;
          exitReason = 'Close < MA Cepat / Tren Melemah';
        }
      } else if (strategy.family === 'MOMENTUM') {
        const lb = Math.max(5, Math.round(p.lookbackDays ?? 20));
        const prevC = i >= lb ? closes[i - lb] : 0;
        const ret = prevC > 0 ? ((bar.close - prevC) / prevC) * 100 : 0;
        const rsi = rsi14[i];
        const m20 = sma20[i];
        wantBuy =
          ret >= (p.minReturnPct ?? 4.0) &&
          rsi !== null &&
          rsi >= 50 &&
          rsi <= (p.rsiMax ?? 74) &&
          m20 !== null &&
          bar.close > m20;
        wantSell = ret < 0 || (m20 !== null && bar.close < m20);
        exitReason = 'Momentum Berbalik Negatif';
      } else if (strategy.family === 'MEAN_REVERSION') {
        const m20 = sma20[i];
        const sd = std20[i];
        const z = m20 !== null && sd !== null && sd > 0 ? (bar.close - m20) / sd : null;
        const rsi = rsi14[i];
        wantBuy = (z !== null && z <= (p.zEntry ?? -1.5)) || (rsi !== null && rsi <= (p.rsiEntry ?? 36));
        const holdDays = shares > 0 ? i - entryIndex : 0;
        wantSell =
          (z !== null && z >= (p.zExit ?? 0.1)) || holdDays >= Math.round(p.maxHoldDays ?? 12);
        exitReason = holdDays >= Math.round(p.maxHoldDays ?? 12) ? 'Time-Stop Mean Reversion' : 'Normalisasi ke Mean SMA20';
      } else if (strategy.family === 'BREAKOUT') {
        const lb = Math.max(5, Math.round(p.breakoutLookback ?? 20));
        const exitLb = Math.max(3, Math.round(p.exitLookback ?? 10));
        const vAvg = volSma20[i] ?? 0;
        if (i > lb) {
          let priorHigh = -Infinity;
          for (let k = i - lb; k < i; k++) if (bars[k].high > priorHigh) priorHigh = bars[k].high;
          let priorLow = Infinity;
          for (let k = Math.max(0, i - exitLb); k < i; k++) if (bars[k].low < priorLow) priorLow = bars[k].low;
          wantBuy = bar.close > priorHigh && (vAvg <= 0 || bar.volume >= vAvg * (p.volMult ?? 1.25));
          wantSell = bar.close < priorLow;
          exitReason = `Close < Rolling Low(${exitLb})`;
        }
      } else {
        // RELATIVE_STRENGTH_ROTATION
        const lb = Math.max(15, Math.round(p.rsLookback ?? 60));
        const mFilter = smaSlow[i] ?? sma20[i];
        if (i >= lb) {
          const sRet = closes[i - lb] > 0 ? (bar.close - closes[i - lb]) / closes[i - lb] : 0;
          const bNow = params.benchmarkCloseByDate.get(bar.date);
          const bPrev = params.benchmarkCloseByDate.get(bars[i - lb].date);
          const bRet = bNow && bPrev && bPrev > 0 ? (bNow - bPrev) / bPrev : 0;
          wantBuy = sRet - bRet > 0.02 && mFilter !== null && bar.close > mFilter;
          wantSell = (mFilter !== null && bar.close < mFilter) || sRet - bRet < -0.02;
          exitReason = 'RS Sektor Melemah / Close < MA50';
        }
      }

      if (shares === 0 && wantBuy) {
        pendingOrder = 'BUY';
      } else if (shares > 0 && wantSell) {
        pendingOrder = 'SELL';
        pendingExitReason = exitReason;
      }
    }

    // Force close open position at end of segment for clean accounting
    if (i === endIdx && shares > 0) {
      const fillPrice = bar.close;
      const notional = shares * fillPrice;
      const fee = notional * (params.sellFeeTaxPct / 100);
      const grossPnl = (fillPrice - entryPrice) * shares;
      const netPnl = grossPnl - entryFees - fee - entrySlippage;
      cash += notional - fee;
      totalFees += fee;
      grossPnlAccum += grossPnl;
      trades.push({
        tradeId: trades.length + 1,
        segment: params.segmentLabel,
        entryDate,
        exitDate: bar.date,
        entryPrice,
        exitPrice: fillPrice,
        shares,
        lots: Math.round(shares / params.idxLotSize),
        grossPnlIdr: Math.round(grossPnl),
        feesIdr: Math.round(entryFees + fee),
        slippageIdr: Math.round(entrySlippage),
        netPnlIdr: Math.round(netPnl),
        returnPct: entryPrice > 0 ? ((fillPrice - entryPrice) / entryPrice) * 100 - params.buyFeePct - params.sellFeeTaxPct : 0,
        holdingDays: Math.max(1, i - entryIndex),
        exitReason: 'Penutupan Akhir Periode Uji',
      });
      shares = 0;
    }

    if (shares > 0) daysExposed++;
    const equity = cash + shares * bar.close;
    if (equity > peakEquity) peakEquity = equity;
    const ddPct = peakEquity > 0 ? ((equity - peakEquity) / peakEquity) * 100 : 0;
    const bClose = params.benchmarkCloseByDate.get(bar.date) ?? bar.close;
    const benchEq = firstBenchClose > 0 ? initialCapitalIdr * (bClose / firstBenchClose) : initialCapitalIdr;

    if (prevEquity > 0) {
      dailyReturns.push((equity - prevEquity) / prevEquity);
    }
    prevEquity = equity;

    equityCurve.push({
      date: bar.date,
      equity: Math.round(equity),
      benchmarkEquity: Math.round(benchEq),
      drawdownPct: Number(ddPct.toFixed(2)),
    });
  }

  const finalEquity = equityCurve[equityCurve.length - 1]?.equity ?? initialCapitalIdr;
  const finalBench = equityCurve[equityCurve.length - 1]?.benchmarkEquity ?? initialCapitalIdr;
  const netReturnPct = ((finalEquity - initialCapitalIdr) / initialCapitalIdr) * 100;
  const grossReturnPct = (grossPnlAccum / initialCapitalIdr) * 100;
  const benchmarkReturnPct = ((finalBench - initialCapitalIdr) / initialCapitalIdr) * 100;

  const tradingDays = Math.max(1, endIdx - startIdx + 1);
  const years = Math.max(1 / 252, tradingDays / 252);
  const cagrPct = finalEquity > 0 ? (Math.pow(finalEquity / initialCapitalIdr, 1 / years) - 1) * 100 : -100;
  const maxDrawdownPct = Math.min(0, ...equityCurve.map((e) => e.drawdownPct));

  const meanDaily = dailyReturns.length > 0 ? dailyReturns.reduce((a, b) => a + b, 0) / dailyReturns.length : 0;
  const stdDaily =
    dailyReturns.length > 1
      ? Math.sqrt(dailyReturns.reduce((acc, r) => acc + (r - meanDaily) ** 2, 0) / (dailyReturns.length - 1))
      : 0;
  const downReturns = dailyReturns.filter((r) => r < 0);
  const downDev =
    downReturns.length > 1
      ? Math.sqrt(downReturns.reduce((acc, r) => acc + r * r, 0) / downReturns.length)
      : 0;

  const rfDaily = 0.06 / 252; // ~6% BI rate annual reference
  const sharpeRatio = stdDaily > 1e-8 ? ((meanDaily - rfDaily) / stdDaily) * Math.sqrt(252) : 0;
  const sortinoRatio = downDev > 1e-8 ? ((meanDaily - rfDaily) / downDev) * Math.sqrt(252) : 0;
  const calmarRatio = maxDrawdownPct < -0.01 ? cagrPct / Math.abs(maxDrawdownPct) : 0;

  const wins = trades.filter((t) => t.netPnlIdr > 0);
  const losses = trades.filter((t) => t.netPnlIdr <= 0);
  const grossProfit = wins.reduce((acc, t) => acc + t.netPnlIdr, 0);
  const grossLoss = Math.abs(losses.reduce((acc, t) => acc + t.netPnlIdr, 0));
  const winRatePct = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;
  const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 5.0 : 0;
  const expectancyIdr = trades.length > 0 ? trades.reduce((acc, t) => acc + t.netPnlIdr, 0) / trades.length : 0;
  const expectancyPct = trades.length > 0 ? trades.reduce((acc, t) => acc + t.returnPct, 0) / trades.length : 0;
  const avgHoldingDays = trades.length > 0 ? trades.reduce((acc, t) => acc + t.holdingDays, 0) / trades.length : 0;

  const sortedRets = [...dailyReturns].sort((a, b) => a - b);
  const tailCount = Math.max(1, Math.floor(sortedRets.length * 0.05));
  const cvar95 =
    sortedRets.length > 0
      ? (sortedRets.slice(0, tailCount).reduce((a, b) => a + b, 0) / tailCount) * 100
      : 0;

  return {
    metrics: {
      netReturnPct: Number(netReturnPct.toFixed(2)),
      grossReturnPct: Number(grossReturnPct.toFixed(2)),
      cagrPct: Number(cagrPct.toFixed(2)),
      maxDrawdownPct: Number(maxDrawdownPct.toFixed(2)),
      sharpeRatio: Number(sharpeRatio.toFixed(2)),
      sortinoRatio: Number(sortinoRatio.toFixed(2)),
      calmarRatio: Number(calmarRatio.toFixed(2)),
      winRatePct: Number(winRatePct.toFixed(1)),
      profitFactor: Number(Math.min(99, profitFactor).toFixed(2)),
      expectancyIdr: Math.round(expectancyIdr),
      expectancyPct: Number(expectancyPct.toFixed(2)),
      turnoverPct: Number(((totalTradedNotional / initialCapitalIdr) * 100).toFixed(1)),
      exposurePct: Number(((daysExposed / tradingDays) * 100).toFixed(1)),
      avgHoldingDays: Number(avgHoldingDays.toFixed(1)),
      totalTrades: trades.length,
      totalFeesIdr: Math.round(totalFees),
      totalSlippageIdr: Math.round(totalSlippage),
      tailLossCvar95Pct: Number(cvar95.toFixed(2)),
      benchmarkReturnPct: Number(benchmarkReturnPct.toFixed(2)),
      excessReturnPct: Number((netReturnPct - benchmarkReturnPct).toFixed(2)),
    },
    trades,
    equityCurve,
    rejectedOrdersCount,
  };
}

export function runAlgoBacktest(params: {
  ticker: string;
  exchange?: string;
  bars: AlgoOhlcvBar[];
  benchmarkBars?: AlgoOhlcvBar[];
  strategy: AlgoStrategyDefinition;
  mandate: AlgoRiskMandate;
  simulationMode?: 'EVENT_DRIVEN' | 'VECTORIZED';
  inSampleRatio?: number;
  embargoDays?: number;
  paramOverrides?: Record<string, number>;
}): AlgoBacktestResult {
  const sortedBars = [...params.bars].sort((a, b) => a.date.localeCompare(b.date));
  const audit = auditMarketData({
    ticker: params.ticker,
    exchange: params.exchange || 'IDX (BEI)',
    bars: sortedBars,
    timeframe: params.strategy.timeframe,
  });

  const simMode = params.simulationMode ?? 'EVENT_DRIVEN';
  const embargoDays = Math.max(0, Math.min(20, params.embargoDays ?? 5));
  const inSampleRatio = Math.max(0.5, Math.min(0.8, params.inSampleRatio ?? 0.7));
  const mergedParams = { ...params.strategy.parameters, ...(params.paramOverrides ?? {}) };

  const benchMap = new Map<string, number>();
  for (const b of params.benchmarkBars ?? []) {
    benchMap.set(b.date, b.close);
  }

  const warmUp = 52;
  const usableCount = Math.max(0, sortedBars.length - warmUp);
  const isEndIdx = warmUp + Math.floor(usableCount * inSampleRatio);
  const oosStartIdx = Math.min(sortedBars.length - 1, isEndIdx + embargoDays);

  const experimentPayload = JSON.stringify({
    ticker: audit.ticker,
    strategyId: params.strategy.strategyId,
    version: params.strategy.version,
    simMode,
    mergedParams,
    barsCount: sortedBars.length,
    start: sortedBars[0]?.date,
    end: sortedBars[sortedBars.length - 1]?.date,
  });
  const reproducibilityHash = deterministicHash(experimentPayload);
  const experimentId = `EXP-${audit.ticker}-${reproducibilityHash.slice(0, 8)}`;

  const buyFeePct = params.mandate.buyFeePct;
  const sellFeeTaxPct = params.mandate.sellFeeTaxPct;
  const slippageBps = params.strategy.costAssumptions.slippageBps;
  const spreadBps = params.strategy.costAssumptions.spreadBps;

  if (!audit.isValidForAnalysis || sortedBars.length < 90) {
    const emptyMetrics: AlgoPerformanceMetrics = {
      netReturnPct: 0,
      grossReturnPct: 0,
      cagrPct: 0,
      maxDrawdownPct: 0,
      sharpeRatio: 0,
      sortinoRatio: 0,
      calmarRatio: 0,
      winRatePct: 0,
      profitFactor: 0,
      expectancyIdr: 0,
      expectancyPct: 0,
      turnoverPct: 0,
      exposurePct: 0,
      avgHoldingDays: 0,
      totalTrades: 0,
      totalFeesIdr: 0,
      totalSlippageIdr: 0,
      tailLossCvar95Pct: 0,
      benchmarkReturnPct: 0,
      excessReturnPct: 0,
    };
    return {
      experimentId,
      reproducibilityHash,
      createdAt: new Date().toISOString(),
      ticker: audit.ticker,
      exchange: audit.exchange,
      strategyId: params.strategy.strategyId,
      strategyName: params.strategy.name,
      strategyVersion: params.strategy.version,
      simulationMode: simMode,
      dataLabel: 'SIMULASI_BACKTEST',
      dataStatus: audit.dataStatus,
      sourceName: audit.sourceName,
      periodStart: sortedBars[0]?.date ?? 'N/A',
      periodEnd: sortedBars[sortedBars.length - 1]?.date ?? 'N/A',
      inSampleEnd: 'N/A',
      embargoDays,
      outOfSampleStart: 'N/A',
      initialCapitalIdr: params.mandate.capitalIdr,
      parameters: mergedParams,
      executionAssumptions: {
        fillTiming: simMode === 'EVENT_DRIVEN' ? 'Next-Bar Open + Intrabar Stop/Target' : 'Close-to-Close Vectorized (Research Baseline)',
        buyFeePct,
        sellFeeTaxPct,
        slippageBps,
        spreadBps,
        idxLotSize: params.mandate.idxLotSize,
        maxVolumeParticipationPct: 5,
        rejectedOrdersCount: 0,
      },
      overallMetrics: emptyMetrics,
      inSampleMetrics: emptyMetrics,
      outOfSampleMetrics: emptyMetrics,
      equityCurve: [],
      monthlyReturns: [],
      trades: [],
      walkForward: [],
      sensitivity: [],
      stressTests: [],
      biasAudit: [
        {
          check: 'Kelengkapan Sampel Historis',
          status: 'FAIL',
          detail: `Hanya tersedia ${sortedBars.length} bar (minimum 90 bar untuk pemisahan In-Sample, Embargo, dan Out-of-Sample).`,
        },
      ],
      overfittingRisk: {
        pboProxyScore: 100,
        oosDecayPct: 100,
        level: 'HIGH',
        summary: 'Data tidak memadai untuk validasi statistik.',
      },
      verdict: 'INVALID BACKTEST',
      verdictReasons: ['Jumlah bar historis terlalu pendek untuk pemisahan In-Sample dan Out-of-Sample yang sah.'],
      limitations: [...audit.issues, ...audit.unavailableData],
    };
  }

  // Run In-Sample & Out-of-Sample independently (zero leakage across embargo!)
  const isSim = simulateSegment({
    bars: sortedBars,
    benchmarkCloseByDate: benchMap,
    strategy: params.strategy,
    paramOverrides: mergedParams,
    initialCapitalIdr: params.mandate.capitalIdr,
    buyFeePct,
    sellFeeTaxPct,
    slippageBps,
    spreadBps,
    idxLotSize: params.mandate.idxLotSize,
    maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
    maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
    simulationMode: simMode,
    segmentLabel: 'IN_SAMPLE',
    startIndex: warmUp,
    endIndex: isEndIdx,
  });

  const oosSim = simulateSegment({
    bars: sortedBars,
    benchmarkCloseByDate: benchMap,
    strategy: params.strategy,
    paramOverrides: mergedParams,
    initialCapitalIdr: params.mandate.capitalIdr,
    buyFeePct,
    sellFeeTaxPct,
    slippageBps,
    spreadBps,
    idxLotSize: params.mandate.idxLotSize,
    maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
    maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
    simulationMode: simMode,
    segmentLabel: 'OUT_OF_SAMPLE',
    startIndex: oosStartIdx,
    endIndex: sortedBars.length - 1,
  });

  const fullSim = simulateSegment({
    bars: sortedBars,
    benchmarkCloseByDate: benchMap,
    strategy: params.strategy,
    paramOverrides: mergedParams,
    initialCapitalIdr: params.mandate.capitalIdr,
    buyFeePct,
    sellFeeTaxPct,
    slippageBps,
    spreadBps,
    idxLotSize: params.mandate.idxLotSize,
    maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
    maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
    simulationMode: simMode,
    segmentLabel: 'IN_SAMPLE',
    startIndex: warmUp,
    endIndex: sortedBars.length - 1,
  });

  const isEndDate = sortedBars[isEndIdx]?.date ?? '';
  const oosStartDate = sortedBars[oosStartIdx]?.date ?? '';

  const taggedEquity = fullSim.equityCurve.map((pt) => ({
    ...pt,
    segment:
      pt.date <= isEndDate
        ? ('IN_SAMPLE' as const)
        : pt.date < oosStartDate
          ? ('EMBARGO' as const)
          : ('OUT_OF_SAMPLE' as const),
  }));

  // Monthly returns
  const byMonth = new Map<string, { startEq: number; endEq: number; segment: 'IN_SAMPLE' | 'OUT_OF_SAMPLE' }>();
  for (const pt of taggedEquity) {
    const m = pt.date.slice(0, 7);
    const seg = pt.segment === 'OUT_OF_SAMPLE' ? 'OUT_OF_SAMPLE' : 'IN_SAMPLE';
    const cur = byMonth.get(m);
    if (!cur) {
      byMonth.set(m, { startEq: pt.equity, endEq: pt.equity, segment: seg });
    } else {
      cur.endEq = pt.equity;
      if (seg === 'OUT_OF_SAMPLE') cur.segment = 'OUT_OF_SAMPLE';
    }
  }
  const monthlyReturns = [...byMonth.entries()].map(([month, v]) => ({
    month,
    returnPct: v.startEq > 0 ? Number((((v.endEq - v.startEq) / v.startEq) * 100).toFixed(2)) : 0,
    segment: v.segment,
  }));

  // Walk-Forward Analysis (3 rolling windows)
  const walkForward: AlgoWalkForwardWindow[] = [];
  const wfWindows = 3;
  const span = Math.max(40, Math.floor((sortedBars.length - warmUp) / (wfWindows + 1)));
  for (let w = 0; w < wfWindows; w++) {
    const trainStart = warmUp + w * Math.floor(span * 0.65);
    const trainEnd = Math.min(sortedBars.length - 25, trainStart + span);
    const testStart = Math.min(sortedBars.length - 15, trainEnd + embargoDays);
    const testEnd = Math.min(sortedBars.length - 1, testStart + Math.floor(span * 0.6));
    if (testEnd - testStart < 15) continue;

    const wfTrain = simulateSegment({
      bars: sortedBars,
      benchmarkCloseByDate: benchMap,
      strategy: params.strategy,
      paramOverrides: mergedParams,
      initialCapitalIdr: params.mandate.capitalIdr,
      buyFeePct,
      sellFeeTaxPct,
      slippageBps,
      spreadBps,
      idxLotSize: params.mandate.idxLotSize,
      maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
      maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
      simulationMode: simMode,
      segmentLabel: 'IN_SAMPLE',
      startIndex: trainStart,
      endIndex: trainEnd,
    });

    const wfTest = simulateSegment({
      bars: sortedBars,
      benchmarkCloseByDate: benchMap,
      strategy: params.strategy,
      paramOverrides: mergedParams,
      initialCapitalIdr: params.mandate.capitalIdr,
      buyFeePct,
      sellFeeTaxPct,
      slippageBps,
      spreadBps,
      idxLotSize: params.mandate.idxLotSize,
      maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
      maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
      simulationMode: simMode,
      segmentLabel: 'OUT_OF_SAMPLE',
      startIndex: testStart,
      endIndex: testEnd,
    });

    walkForward.push({
      windowIndex: w + 1,
      trainStart: sortedBars[trainStart].date,
      trainEnd: sortedBars[trainEnd].date,
      testStart: sortedBars[testStart].date,
      testEnd: sortedBars[testEnd].date,
      bestParamLabel: `ATR Stop ${Number(mergedParams.atrStopMult ?? 2.0).toFixed(1)}x`,
      inSampleReturnPct: wfTrain.metrics.netReturnPct,
      outOfSampleReturnPct: wfTest.metrics.netReturnPct,
      oosSharpe: wfTest.metrics.sharpeRatio,
      oosMaxDrawdownPct: wfTest.metrics.maxDrawdownPct,
      oosTrades: wfTest.metrics.totalTrades,
    });
  }

  // Parameter Sensitivity Sweep (ATR Stop multiplier perturbation)
  const sensitivity: AlgoSensitivityPoint[] = [1.4, 1.8, 2.0, 2.4, 2.8].map((mult) => {
    const s = simulateSegment({
      bars: sortedBars,
      benchmarkCloseByDate: benchMap,
      strategy: params.strategy,
      paramOverrides: { ...mergedParams, atrStopMult: mult },
      initialCapitalIdr: params.mandate.capitalIdr,
      buyFeePct,
      sellFeeTaxPct,
      slippageBps,
      spreadBps,
      idxLotSize: params.mandate.idxLotSize,
      maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
      maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
      simulationMode: simMode,
      segmentLabel: 'OUT_OF_SAMPLE',
      startIndex: warmUp,
      endIndex: sortedBars.length - 1,
    });
    return {
      paramLabel: `ATR Stop ${mult.toFixed(1)}x`,
      paramValue: mult,
      netReturnPct: s.metrics.netReturnPct,
      sharpeRatio: s.metrics.sharpeRatio,
      maxDrawdownPct: s.metrics.maxDrawdownPct,
      totalTrades: s.metrics.totalTrades,
    };
  });

  // Stress Tests (2x execution costs & 3x slippage shock)
  const stress2x = simulateSegment({
    bars: sortedBars,
    benchmarkCloseByDate: benchMap,
    strategy: params.strategy,
    paramOverrides: mergedParams,
    initialCapitalIdr: params.mandate.capitalIdr,
    buyFeePct: buyFeePct * 1.5,
    sellFeeTaxPct: sellFeeTaxPct * 1.5,
    slippageBps: slippageBps * 2.5,
    spreadBps: spreadBps * 2,
    idxLotSize: params.mandate.idxLotSize,
    maxRiskPerTradePct: params.mandate.maxRiskPerTradePct,
    maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
    simulationMode: simMode,
    segmentLabel: 'OUT_OF_SAMPLE',
    startIndex: warmUp,
    endIndex: sortedBars.length - 1,
  });

  const stressTightRisk = simulateSegment({
    bars: sortedBars,
    benchmarkCloseByDate: benchMap,
    strategy: params.strategy,
    paramOverrides: mergedParams,
    initialCapitalIdr: params.mandate.capitalIdr,
    buyFeePct,
    sellFeeTaxPct,
    slippageBps: slippageBps * 3,
    spreadBps: spreadBps * 2,
    idxLotSize: params.mandate.idxLotSize,
    maxRiskPerTradePct: Math.max(0.5, params.mandate.maxRiskPerTradePct * 0.5),
    maxSingleStockExposurePct: params.mandate.maxSingleStockExposurePct,
    simulationMode: simMode,
    segmentLabel: 'OUT_OF_SAMPLE',
    startIndex: warmUp,
    endIndex: sortedBars.length - 1,
  });

  const stressTests: AlgoStressScenario[] = [
    {
      name: 'Shock Biaya & Slippage (2.5x)',
      description: `Fee 1.5x, Slippage ${slippageBps * 2.5} bps, Spread ${spreadBps * 2} bps untuk menguji ketahanan terhadap likuiditas tipis.`,
      netReturnPct: stress2x.metrics.netReturnPct,
      maxDrawdownPct: stress2x.metrics.maxDrawdownPct,
      sharpeRatio: stress2x.metrics.sharpeRatio,
      passed: stress2x.metrics.maxDrawdownPct > -params.mandate.maxTotalDrawdownPct && stress2x.metrics.netReturnPct > -5,
    },
    {
      name: 'Half-Risk + 3x Slippage Shock',
      description: `Ukuran risiko diturunkan 50% dengan shock slippage ${slippageBps * 3} bps.`,
      netReturnPct: stressTightRisk.metrics.netReturnPct,
      maxDrawdownPct: stressTightRisk.metrics.maxDrawdownPct,
      sharpeRatio: stressTightRisk.metrics.sharpeRatio,
      passed: stressTightRisk.metrics.maxDrawdownPct > -params.mandate.maxTotalDrawdownPct,
    },
  ];

  // Bias & Overfitting Audit (Section 6.2)
  const oosDecayPct =
    isSim.metrics.netReturnPct > 1
      ? Number((((isSim.metrics.netReturnPct - oosSim.metrics.netReturnPct) / Math.abs(isSim.metrics.netReturnPct)) * 100).toFixed(1))
      : 0;
  const negativeWfCount = walkForward.filter((w) => w.outOfSampleReturnPct < 0).length;
  const pboProxyScore = Math.max(
    5,
    Math.min(
      95,
      Math.round(
        (oosSim.metrics.netReturnPct < 0 ? 35 : 10) +
          (oosDecayPct > 50 ? 30 : oosDecayPct > 25 ? 15 : 5) +
          (walkForward.length > 0 ? (negativeWfCount / walkForward.length) * 30 : 15) +
          (oosSim.metrics.totalTrades < 3 ? 20 : 0)
      )
    )
  );
  const overfittingLevel: 'LOW' | 'MODERATE' | 'HIGH' =
    pboProxyScore >= 60 ? 'HIGH' : pboProxyScore >= 35 ? 'MODERATE' : 'LOW';

  const biasAudit: AlgoBiasAuditItem[] = [
    {
      check: 'Look-Ahead Bias Control',
      status: simMode === 'EVENT_DRIVEN' ? 'PASS' : 'WARNING',
      detail:
        simMode === 'EVENT_DRIVEN'
          ? 'Eksekusi dilakukan pada harga Open bar berikutnya setelah sinyal ditutup.'
          : 'Mode Vectorized mengeksekusi pada harga Close — hanya untuk riset awal, bukan bukti eksekusi realistis.',
    },
    {
      check: 'Purge & Embargo Leakage Guard',
      status: embargoDays >= 3 ? 'PASS' : 'WARNING',
      detail: `Jeda embargo ${embargoDays} hari bursa memisahkan akhir In-Sample (${isEndDate}) dan awal Out-of-Sample (${oosStartDate}).`,
    },
    {
      check: 'Biaya Transaksi, Pajak & Slippage',
      status: 'PASS',
      detail: `Memperhitungkan fee beli ${buyFeePct}%, fee+pajak jual ${sellFeeTaxPct}%, slippage ${slippageBps} bps, spread ${spreadBps} bps, dan lot BEI (${params.mandate.idxLotSize} lbr).`,
    },
    {
      check: 'Survivorship Bias Disclosure',
      status: 'WARNING',
      detail: 'Pengujian dilakukan pada saham tercatat aktif saat ini; konstituen delisted historis perlu diverifikasi untuk backtest multi-saham penuh.',
    },
    {
      check: 'Kecukupan Jumlah Transaksi Out-of-Sample',
      status: oosSim.metrics.totalTrades >= 4 ? 'PASS' : oosSim.metrics.totalTrades >= 2 ? 'WARNING' : 'FAIL',
      detail: `Tercatat ${oosSim.metrics.totalTrades} transaksi Out-of-Sample (${fullSim.metrics.totalTrades} total transaksi).`,
    },
  ];

  // Governance Verdict (Section 17.4)
  let verdict: AlgoValidationVerdict = 'NEEDS MORE VALIDATION';
  const verdictReasons: string[] = [];

  if (simMode === 'VECTORIZED') {
    verdict = 'NEEDS MORE VALIDATION';
    verdictReasons.push('Mode Vectorized tidak boleh langsung dinaikkan ke Paper Trading; wajib uji ulang dalam mode Event-Driven.');
  } else if (fullSim.metrics.totalTrades < 3) {
    verdict = 'INCONCLUSIVE';
    verdictReasons.push(`Jumlah transaksi total terlalu sedikit (${fullSim.metrics.totalTrades}) untuk menarik kesimpulan statistik.`);
  } else if (
    Math.abs(fullSim.metrics.maxDrawdownPct) > params.mandate.maxTotalDrawdownPct ||
    oosSim.metrics.netReturnPct < -8
  ) {
    verdict = 'REJECT';
    verdictReasons.push(
      `Drawdown (${fullSim.metrics.maxDrawdownPct.toFixed(2)}%) melampaui mandat (${params.mandate.maxTotalDrawdownPct}%) atau kinerja OOS negatif tajam.`
    );
  } else if (
    oosSim.metrics.netReturnPct > 0 &&
    oosSim.metrics.profitFactor >= 1.15 &&
    Math.abs(oosSim.metrics.maxDrawdownPct) <= params.mandate.maxTotalDrawdownPct &&
    overfittingLevel !== 'HIGH'
  ) {
    verdict = 'PASS FOR PAPER TRADING';
    verdictReasons.push(
      `Out-of-Sample positif (${oosSim.metrics.netReturnPct.toFixed(2)}%), Profit Factor ${oosSim.metrics.profitFactor.toFixed(2)}, Drawdown terkendali (${oosSim.metrics.maxDrawdownPct.toFixed(2)}%), risiko overfitting ${overfittingLevel}.`
    );
  } else if (oosSim.metrics.netReturnPct <= 0 && isSim.metrics.netReturnPct > 0) {
    verdict = 'REVISE';
    verdictReasons.push(
      `Degradasi kinerja dari In-Sample (${isSim.metrics.netReturnPct.toFixed(2)}%) ke Out-of-Sample (${oosSim.metrics.netReturnPct.toFixed(2)}%) mengindikasikan perlunya revisi aturan dengan Experiment ID baru.`
    );
  } else {
    verdict = 'NEEDS MORE VALIDATION';
    verdictReasons.push('Kinerja moderat namun membutuhkan sampel periode pasar lebih panjang atau uji tambahan lintas rezim.');
  }

  return {
    experimentId,
    reproducibilityHash,
    createdAt: new Date().toISOString(),
    ticker: audit.ticker,
    exchange: audit.exchange,
    strategyId: params.strategy.strategyId,
    strategyName: params.strategy.name,
    strategyVersion: params.strategy.version,
    simulationMode: simMode,
    dataLabel: 'SIMULASI_BACKTEST',
    dataStatus: audit.dataStatus,
    sourceName: audit.sourceName,
    periodStart: sortedBars[warmUp]?.date ?? sortedBars[0].date,
    periodEnd: sortedBars[sortedBars.length - 1].date,
    inSampleEnd: isEndDate,
    embargoDays,
    outOfSampleStart: oosStartDate,
    initialCapitalIdr: params.mandate.capitalIdr,
    parameters: mergedParams,
    executionAssumptions: {
      fillTiming:
        simMode === 'EVENT_DRIVEN'
          ? 'Next-Bar Open + Intrabar Stop/Target (Zero Look-Ahead)'
          : 'Close-to-Close Vectorized (Research Baseline Only)',
      buyFeePct,
      sellFeeTaxPct,
      slippageBps,
      spreadBps,
      idxLotSize: params.mandate.idxLotSize,
      maxVolumeParticipationPct: 5,
      rejectedOrdersCount: fullSim.rejectedOrdersCount,
    },
    overallMetrics: fullSim.metrics,
    inSampleMetrics: isSim.metrics,
    outOfSampleMetrics: oosSim.metrics,
    equityCurve: taggedEquity,
    monthlyReturns,
    trades: [...isSim.trades, ...oosSim.trades],
    walkForward,
    sensitivity,
    stressTests,
    biasAudit,
    overfittingRisk: {
      pboProxyScore,
      oosDecayPct,
      level: overfittingLevel,
      summary:
        overfittingLevel === 'LOW'
          ? 'Stabilitas In-Sample ke Out-of-Sample relatif konsisten; tetap wajib uji paper trading.'
          : overfittingLevel === 'MODERATE'
            ? 'Terdapat penyusutan kinerja antarjendela; hindari optimasi parameter berlebihan.'
            : 'Indikasi kuat overfitting atau sampel OOS terlalu lemah — dilarang lanjut ke eksekusi.',
    },
    verdict,
    verdictReasons,
    limitations: [
      'Hasil backtest adalah SIMULASI historis, bukan bukti maupun jaminan kinerja masa depan.',
      ...audit.unavailableData,
    ],
  };
}

export function createAuditEntry(
  actor: string,
  component: AlgoAuditLogEntry['component'],
  action: string,
  detail: string,
  meta?: { ticker?: string | null; strategyId?: string | null; verdict?: string | null; hash?: string | null }
): AlgoAuditLogEntry {
  const ts = new Date().toISOString();
  return {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    timestamp: ts,
    actor,
    component,
    action,
    ticker: meta?.ticker ?? null,
    strategyId: meta?.strategyId ?? null,
    verdict: meta?.verdict ?? null,
    hash: meta?.hash ?? deterministicHash(`${ts}:${actor}:${action}:${detail}`).slice(0, 12),
    detail,
  };
}
