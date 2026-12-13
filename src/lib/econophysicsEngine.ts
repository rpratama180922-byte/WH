import type {
  EconoAbmParams,
  EconoAbmResult,
  EconoAcfPoint,
  EconoAuditLogEntry,
  EconoChangePointCandidate,
  EconoCorrMethod,
  EconoCorrelationRmtNetworkResult,
  EconoDataAudit,
  EconoDataStatus,
  EconoDistributionBin,
  EconoDistributionProfile,
  EconoFrequency,
  EconoHerdingCrossSection,
  EconoHorizonGaussianity,
  EconoMarchenkoPasturPoint,
  EconoMicrostructureProfile,
  EconoMultifractalPoint,
  EconoNetworkEdge,
  EconoNetworkNode,
  EconoOhlcvBar,
  EconoQqPoint,
  EconoRegimeAndAnomalyProfile,
  EconoRegimeLabel,
  EconoRegimePoint,
  EconoReturnType,
  EconoRmtEigenSpectrumPoint,
  EconoScalingComplexityProfile,
  EconoScalingPoint,
  EconoSingleStockReport,
  EconoStockSeriesInput,
} from './econophysicsTypes.ts';

// ============================================================================
// Equity-Only Scope Guard (Section 1.1)
// ============================================================================

const NON_EQUITY_PATTERNS = [
  /^(BTC|ETH|SOL|USDT|USDC|BNB|XRP|DOGE|ADA|AVAX|DOT|MATIC)(USD|USDT|IDR)?$/i,
  /^(EUR|USD|GBP|JPY|AUD|CAD|CHF|NZD|SGD)\/?(USD|IDR|JPY|EUR|GBP|CHF)$/i,
  /^(XAU|XAG|WTI|BRENT)(USD|IDR|EUR)?$|^(CL=F|GC=F|SI=F|NG=F)$/i,
  /^(SBN|ORI|SBR|FR\d+|PBS\d+|US10Y|ID10Y)$/i,
  /(FUT|OPT|CALL|PUT|PERP|SWAP|WARRANT|-W\d*)$/i,
];

export function isEconophysicsEquityTicker(
  ticker: string,
  assetType?: string,
  allowBenchmarkIndex = false
): { valid: boolean; isBenchmarkIndex: boolean; reason?: string } {
  const clean = String(ticker || '').trim().toUpperCase().replace(/\.JK$/i, '');
  if (!clean) {
    return { valid: false, isBenchmarkIndex: false, reason: 'Ticker saham kosong.' };
  }
  if (clean.startsWith('^')) {
    if (allowBenchmarkIndex) {
      return { valid: true, isBenchmarkIndex: true };
    }
    return {
      valid: false,
      isBenchmarkIndex: true,
      reason: `${clean} adalah indeks benchmark pasar; hanya digunakan sebagai faktor pasar/pembanding, bukan instrumen saham individual.`,
    };
  }
  if (assetType && !['STOCK', 'EQUITY', 'SAHAM'].includes(assetType.toUpperCase())) {
    return {
      valid: false,
      isBenchmarkIndex: false,
      reason: `Kelas aset ${assetType} di luar cakupan Econophysics Intelligence (hanya saham tercatat di bursa).`,
    };
  }
  for (const pat of NON_EQUITY_PATTERNS) {
    if (pat.test(clean)) {
      return {
        valid: false,
        isBenchmarkIndex: false,
        reason: `${clean} terdeteksi di luar cakupan saham (crypto, forex, komoditas, obligasi, atau derivatif dilarang pada modul ini).`,
      };
    }
  }
  if (!/^[A-Z]{4}$/.test(clean) && !/^[A-Z0-9.]{1,10}$/.test(clean)) {
    return { valid: false, isBenchmarkIndex: false, reason: `Format ticker saham ${clean} tidak valid.` };
  }
  return { valid: true, isBenchmarkIndex: false };
}

// ============================================================================
// Deterministic Math & Statistical Helpers
// ============================================================================

function deterministicHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0').toUpperCase();
}

function createMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGaussianRng(seed: number): () => number {
  const rand = createMulberry32(seed);
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u = 0;
    let v = 0;
    while (u <= 1e-12) u = rand();
    while (v <= 1e-12) v = rand();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spare = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  };
}

function roundNum(val: number, digits = 4): number {
  if (!Number.isFinite(val)) return 0;
  const f = Math.pow(10, digits);
  return Math.round(val * f) / f;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < arr.length; i++) sum += arr[i];
  return sum / arr.length;
}

function varianceSample(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    sum += d * d;
  }
  return sum / (arr.length - 1);
}

function stdSample(arr: number[]): number {
  return Math.sqrt(Math.max(0, varianceSample(arr)));
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = Math.max(0, Math.min(1, p)) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function erfApprox(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function normalCdf(z: number): number {
  return 0.5 * (1 + erfApprox(z / Math.SQRT2));
}

function normalPdf(x: number, mu: number, sigma: number): number {
  if (sigma <= 1e-12) return 0;
  const z = (x - mu) / sigma;
  return (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
}

// Acklam's rational approximation for standard normal inverse CDF
function normalInvCdf(p: number): number {
  const clamped = Math.max(1e-6, Math.min(1 - 1e-6, p));
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pLow = 0.02425;
  const pHigh = 1 - pLow;
  if (clamped < pLow) {
    const q = Math.sqrt(-2 * Math.log(clamped));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (clamped <= pHigh) {
    const q = clamped - 0.5;
    const r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  const q = Math.sqrt(-2 * Math.log(1 - clamped));
  return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
}

// Lanczos gamma approximation for Student-t PDF overlay
function logGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  const zm = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (zm + i);
  const t = zm + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

function studentTPdf(x: number, mu: number, sigma: number, df = 4): number {
  if (sigma <= 1e-12) return 0;
  const scale = sigma * Math.sqrt((df - 2) / df);
  const z = (x - mu) / scale;
  const logCoeff = logGamma((df + 1) / 2) - logGamma(df / 2) - 0.5 * Math.log(df * Math.PI) - Math.log(scale);
  return Math.exp(logCoeff - ((df + 1) / 2) * Math.log(1 + (z * z) / df));
}

function linearRegressionSlope(xs: number[], ys: number[]): { slope: number; intercept: number; r2: number } {
  const n = Math.min(xs.length, ys.length);
  if (n < 2) return { slope: 0, intercept: 0, r2: 0 };
  const mx = mean(xs.slice(0, n));
  const my = mean(ys.slice(0, n));
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const slope = denX > 1e-12 ? num / denX : 0;
  const intercept = my - slope * mx;
  const r2 = denX > 1e-12 && denY > 1e-12 ? (num * num) / (denX * denY) : 0;
  return { slope, intercept, r2 };
}

function pearsonCorr(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  const ma = mean(a.slice(0, n));
  const mb = mean(b.slice(0, n));
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < n; i++) {
    const xa = a[i] - ma;
    const xb = b[i] - mb;
    num += xa * xb;
    da += xa * xa;
    db += xb * xb;
  }
  const den = Math.sqrt(da * db);
  return den > 1e-12 ? Math.max(-1, Math.min(1, num / den)) : 0;
}

function rankArray(arr: number[]): number[] {
  const indexed = arr.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(arr.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) j++;
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = avgRank;
    i = j + 1;
  }
  return ranks;
}

function spearmanCorr(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  return pearsonCorr(rankArray(a.slice(0, n)), rankArray(b.slice(0, n)));
}

function kendallTau(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  if (n < 3) return 0;
  // Cap at 180 observations for O(n^2) responsiveness while preserving recent tail behavior
  const start = Math.max(0, n - 180);
  let concordant = 0;
  let discordant = 0;
  for (let i = start; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const da = a[i] - a[j];
      const db = b[i] - b[j];
      const prod = da * db;
      if (prod > 0) concordant++;
      else if (prod < 0) discordant++;
    }
  }
  const total = concordant + discordant;
  return total > 0 ? Math.max(-1, Math.min(1, (concordant - discordant) / total)) : 0;
}

function computeCorr(a: number[], b: number[], method: EconoCorrMethod): number {
  if (method === 'SPEARMAN') return spearmanCorr(a, b);
  if (method === 'KENDALL') return kendallTau(a, b);
  return pearsonCorr(a, b);
}

function autocorrelation(arr: number[], lag: number): number {
  if (lag <= 0 || arr.length <= lag + 2) return 0;
  const m = mean(arr);
  let num = 0;
  let den = 0;
  for (let i = 0; i < arr.length; i++) {
    const d = arr[i] - m;
    den += d * d;
    if (i >= lag) num += d * (arr[i - lag] - m);
  }
  return den > 1e-12 ? Math.max(-1, Math.min(1, num / den)) : 0;
}

// ============================================================================
// Return Series Computation (Section 5.1)
// ============================================================================

export function computeReturnSeries(
  bars: EconoOhlcvBar[],
  returnType: EconoReturnType = 'LOG'
): { dates: string[]; returns: number[]; prices: number[]; volumes: number[] } {
  const sorted = [...bars]
    .filter((b) => Number.isFinite(b.close) && b.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  const dates: string[] = [];
  const returns: number[] = [];
  const prices: number[] = [];
  const volumes: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1].adjustedClose && sorted[i - 1].adjustedClose! > 0
      ? sorted[i - 1].adjustedClose!
      : sorted[i - 1].close;
    const curr = sorted[i].adjustedClose && sorted[i].adjustedClose! > 0
      ? sorted[i].adjustedClose!
      : sorted[i].close;
    if (prev <= 0 || curr <= 0) continue;
    const r = returnType === 'LOG' ? Math.log(curr / prev) : (curr - prev) / prev;
    if (!Number.isFinite(r)) continue;
    dates.push(sorted[i].date);
    returns.push(r);
    prices.push(curr);
    volumes.push(sorted[i].volume);
  }
  return { dates, returns, prices, volumes };
}

// ============================================================================
// Data Quality & Normalization Audit (Section 4.3)
// ============================================================================

export function auditEconophysicsData(params: {
  stock: EconoStockSeriesInput;
  frequency?: EconoFrequency;
  nowIso?: string;
}): EconoDataAudit {
  const now = params.nowIso ? new Date(params.nowIso) : new Date();
  const freq = params.frequency ?? '1D';
  const eq = isEconophysicsEquityTicker(params.stock.ticker, params.stock.assetType, false);
  const issues: string[] = [];

  if (!eq.valid && eq.reason) issues.push(eq.reason);
  if (params.stock.listingStatus === 'SUSPENDED') {
    issues.push('Saham berstatus SUSPENDED di bursa — perhatikan bias stale price.');
  }
  if (params.stock.listingStatus === 'DELISTED') {
    issues.push('Saham berstatus DELISTED.');
  }

  const sorted = [...params.stock.bars].sort((a, b) => a.date.localeCompare(b.date));
  const seen = new Set<string>();
  let duplicateDatesCount = 0;
  let invalidPriceBarsCount = 0;
  let zeroVolumeBarsCount = 0;
  let missingBarsCount = 0;
  let outlierBarsCount = 0;
  let prevMs: number | null = null;
  let prevClose: number | null = null;

  for (const b of sorted) {
    if (seen.has(b.date)) duplicateDatesCount++;
    seen.add(b.date);
    if (
      !Number.isFinite(b.open) ||
      !Number.isFinite(b.high) ||
      !Number.isFinite(b.low) ||
      !Number.isFinite(b.close) ||
      b.open <= 0 ||
      b.high <= 0 ||
      b.low <= 0 ||
      b.close <= 0 ||
      b.high < b.low
    ) {
      invalidPriceBarsCount++;
    }
    if (!Number.isFinite(b.volume) || b.volume <= 0) zeroVolumeBarsCount++;
    if (prevClose !== null && prevClose > 0 && b.close > 0) {
      const absRet = Math.abs((b.close - prevClose) / prevClose);
      if (absRet > 0.25) outlierBarsCount++;
    }
    prevClose = b.close > 0 ? b.close : prevClose;

    const ms = Date.parse(b.date);
    if (Number.isFinite(ms)) {
      if (prevMs !== null) {
        const diffDays = Math.round((ms - prevMs) / 86_400_000);
        if (diffDays > 5) missingBarsCount += Math.max(1, Math.floor((diffDays - 3) * (5 / 7)));
      }
      prevMs = ms;
    }
  }

  if (sorted.length < 40) {
    issues.push(`Jumlah observasi terlalu pendek (${sorted.length} bar; ideal >= 120 bar untuk DFA/MF-DFA dan tail estimation).`);
  }
  if (duplicateDatesCount > 0) issues.push(`Ditemukan ${duplicateDatesCount} timestamp duplikat.`);
  if (invalidPriceBarsCount > 0) issues.push(`Ditemukan ${invalidPriceBarsCount} bar OHLC tidak valid.`);
  if (zeroVolumeBarsCount > Math.max(5, sorted.length * 0.1)) {
    issues.push(`Tingkat bar volume nol tinggi (${zeroVolumeBarsCount} bar — risiko stale price / saham tidak likuid).`);
  }
  if (outlierBarsCount > 0) {
    issues.push(`Terdeteksi ${outlierBarsCount} lonjakan harian >25% (perlu verifikasi aksi korporasi / auto-rejection BEI).`);
  }

  const latest = sorted[sorted.length - 1] ?? null;
  const first = sorted[0] ?? null;
  const daysOld = latest ? Math.max(0, Math.floor((now.getTime() - Date.parse(latest.date)) / 86_400_000)) : 999;

  let dataStatus: EconoDataStatus = 'DELAYED';
  if (!latest || sorted.length < 30 || !eq.valid) {
    dataStatus = 'INCOMPLETE';
  } else if (daysOld > 7) {
    dataStatus = 'HISTORICAL';
  } else {
    dataStatus = 'DELAYED';
  }

  const datasetVersion = `IDX-ECONO-${params.stock.ticker.toUpperCase()}-${sorted.length}B-${deterministicHash(
    `${params.stock.ticker}:${first?.date ?? ''}:${latest?.date ?? ''}:${sorted.length}`
  ).slice(0, 6)}`;

  const sampleWarning =
    sorted.length < 120
      ? `Sampel ${sorted.length} hari bursa tergolong pendek untuk estimasi tail index, multifraktal, dan long memory; interpretasikan dengan ketidakpastian tinggi.`
      : null;

  return {
    ticker: params.stock.ticker.toUpperCase().replace(/\.JK$/i, ''),
    exchange: params.stock.exchange || 'IDX (BEI)',
    sector: params.stock.sector || 'Lainnya',
    sourceName: latest?.sourceProvider || 'IDX_HISTORICAL_REPOSITORY',
    retrievedAt: now.toISOString(),
    marketTimestamp: latest ? `${latest.date}T16:00:00+07:00` : null,
    periodStart: first?.date ?? null,
    periodEnd: latest?.date ?? null,
    frequency: freq,
    timezone: 'Asia/Jakarta (WIB / UTC+7)',
    datasetVersion,
    dataStatus,
    totalBars: sorted.length,
    returnCount: Math.max(0, sorted.length - 1),
    missingBarsCount,
    duplicateDatesCount,
    invalidPriceBarsCount,
    zeroVolumeBarsCount,
    outlierBarsCount,
    corporateActionsCount: params.stock.corporateActions?.length ?? 0,
    corporateActionAdjusted: sorted.some((b) => b.adjustedClose !== undefined && b.adjustedClose !== b.close),
    isTradableEquity: eq.valid,
    isFitForResearch: eq.valid && sorted.length >= 30 && dataStatus !== 'INCOMPLETE',
    sampleWarning,
    issues,
    unavailableDatasets: [
      'Order book Level-2 (bid/ask depth tick-by-tick) — membutuhkan feed resmi BEI/broker berlisensi',
      'Trade-by-trade tick tape (aggressor side buy/sell initiated) — tidak tersedia pada dataset EOD',
      'Konstituen historis lengkap termasuk seluruh saham delisted historis (potensi survivorship bias)',
    ],
  };
}

// ============================================================================
// Section 5 & 6.1: Stylized Facts & Distribution Analysis
// ============================================================================

export function analyzeDistributionAndStylizedFacts(
  bars: EconoOhlcvBar[],
  returnType: EconoReturnType = 'LOG'
): EconoDistributionProfile {
  const { dates, returns, prices, volumes } = computeReturnSeries(bars, returnType);
  const n = returns.length;

  if (n < 15) {
    return {
      returnType,
      sampleSize: n,
      meanPct: 0,
      medianPct: 0,
      variancePctSq: 0,
      stdPct: 0,
      annualizedVolPct: 0,
      skewness: 0,
      kurtosis: 0,
      excessKurtosis: 0,
      jarqueBeraStat: 0,
      ksDistanceNormal: 0,
      ksRejectsNormal5Pct: false,
      hillTailIndexAlpha: null,
      tailThresholdQuantile: 0.9,
      tailExceedance3SigmaPct: 0,
      gaussianExpected3SigmaPct: 0.27,
      tailClassification: 'DATA_INSUFFICIENT',
      quantilesPct: { q01: 0, q05: 0, q25: 0, q50: 0, q75: 0, q95: 0, q99: 0 },
      gainLossAsymmetry: {
        positiveDaysPct: 0,
        negativeDaysPct: 0,
        avgGainPct: 0,
        avgLossPct: 0,
        upsideVolPct: 0,
        downsideVolPct: 0,
        downsideUpsideVolRatio: 0,
        maxDrawdownPct: 0,
      },
      volatilityClustering: {
        lag1AbsReturnAcf: 0,
        lag5AbsReturnAcf: 0,
        lag10AbsReturnAcf: 0,
        lag1SqReturnAcf: 0,
        archLmProxyStat: 0,
        garchPersistenceProxy: 0,
        clusteringDetected: false,
        rollingVolSeries: [],
      },
      volumePriceRelation: {
        corrVolumeAbsReturn: 0,
        corrVolumeSignedReturn: 0,
        corrVolumeVolatility: 0,
        note: 'Observasi tidak mencukupi (< 15 return).',
      },
      histogram: [],
      qqPlot: [],
      acfSeries: [],
      aggregationalGaussianity: [],
      methodNotes: ['DATA INSUFFICIENT: Minimal 15 observasi return diperlukan untuk profil distribusi dasar.'],
    };
  }

  const pctReturns = returns.map((r) => r * 100);
  const m = mean(pctReturns);
  const v = varianceSample(pctReturns);
  const s = Math.sqrt(Math.max(1e-12, v));
  const sorted = [...pctReturns].sort((a, b) => a - b);

  // Higher moments
  let m3 = 0;
  let m4 = 0;
  for (let i = 0; i < n; i++) {
    const z = (pctReturns[i] - m) / s;
    m3 += z * z * z;
    m4 += z * z * z * z;
  }
  const skewness = m3 / n;
  const kurtosis = m4 / n;
  const excessKurtosis = kurtosis - 3;
  const jarqueBeraStat = (n / 6) * (skewness * skewness + (excessKurtosis * excessKurtosis) / 4);

  // Kolmogorov-Smirnov distance against Gaussian(m, s)
  let ksMax = 0;
  for (let i = 0; i < n; i++) {
    const z = (sorted[i] - m) / s;
    const theo = normalCdf(z);
    const empHi = (i + 1) / n;
    const empLo = i / n;
    ksMax = Math.max(ksMax, Math.abs(empHi - theo), Math.abs(theo - empLo));
  }
  const ksCritical5Pct = 1.36 / Math.sqrt(n);
  const ksRejectsNormal5Pct = ksMax > ksCritical5Pct;

  // Hill tail index estimator on top 10% absolute standardized returns (when k >= 8)
  const absZ = pctReturns.map((x) => Math.abs((x - m) / s)).sort((a, b) => b - a);
  const kTail = Math.max(8, Math.floor(n * 0.1));
  let hillTailIndexAlpha: number | null = null;
  if (n >= 50 && kTail < absZ.length && absZ[kTail] > 1e-6) {
    let sumLog = 0;
    for (let i = 0; i < kTail; i++) {
      if (absZ[i] > 0) sumLog += Math.log(absZ[i] / absZ[kTail]);
    }
    if (sumLog > 1e-9) {
      hillTailIndexAlpha = roundNum(kTail / sumLog, 3);
    }
  }

  const exceed3Count = absZ.filter((z) => z >= 3).length;
  const tailExceedance3SigmaPct = (exceed3Count / n) * 100;

  let tailClassification: EconoDistributionProfile['tailClassification'] = 'NEAR_GAUSSIAN';
  if (excessKurtosis > 2.5 || tailExceedance3SigmaPct > 1.2 || (hillTailIndexAlpha !== null && hillTailIndexAlpha < 4.0)) {
    tailClassification = 'HEAVY_TAIL';
  } else if (excessKurtosis > 0.8 || ksRejectsNormal5Pct) {
    tailClassification = 'MODERATE_TAIL';
  }

  // Histogram with Gaussian & Student-t(df=4) overlay
  const binCount = 24;
  const minBin = Math.max(sorted[0], m - 4.5 * s);
  const maxBin = Math.min(sorted[n - 1], m + 4.5 * s);
  const binWidth = Math.max(0.1, (maxBin - minBin) / binCount);
  const counts = new Array<number>(binCount).fill(0);
  for (let i = 0; i < n; i++) {
    const idx = Math.max(0, Math.min(binCount - 1, Math.floor((pctReturns[i] - minBin) / binWidth)));
    counts[idx]++;
  }
  const histogram: EconoDistributionBin[] = [];
  for (let i = 0; i < binCount; i++) {
    const center = minBin + (i + 0.5) * binWidth;
    histogram.push({
      binCenterPct: roundNum(center, 2),
      binLabel: `${center >= 0 ? '+' : ''}${center.toFixed(1)}%`,
      empiricalDensity: roundNum(counts[i] / (n * binWidth), 4),
      empiricalCount: counts[i],
      gaussianDensity: roundNum(normalPdf(center, m, s), 4),
      studentTDensity: roundNum(studentTPdf(center, m, s, 4), 4),
    });
  }

  // QQ Plot (up to 60 quantile points)
  const qqSteps = Math.min(60, n);
  const qqPlot: EconoQqPoint[] = [];
  for (let i = 0; i < qqSteps; i++) {
    const p = (i + 0.5) / qqSteps;
    const theoZ = normalInvCdf(p);
    const empVal = quantile(sorted, p);
    const empZ = (empVal - m) / s;
    qqPlot.push({ theoreticalZ: roundNum(theoZ, 3), empiricalZ: roundNum(empZ, 3) });
  }

  // Gain-Loss Asymmetry
  const gains = pctReturns.filter((r) => r > 0);
  const losses = pctReturns.filter((r) => r < 0);
  const upsideVolPct = stdSample(gains);
  const downsideVolPct = stdSample(losses);
  let peak = prices[0] || 1;
  let maxDd = 0;
  for (const p of prices) {
    if (p > peak) peak = p;
    const dd = peak > 0 ? ((p - peak) / peak) * 100 : 0;
    if (dd < maxDd) maxDd = dd;
  }

  // Volatility Clustering & ACF/PACF
  const absReturns = pctReturns.map((r) => Math.abs(r));
  const sqReturns = pctReturns.map((r) => r * r);
  const confBound = 1.96 / Math.sqrt(n);
  const maxLag = Math.min(15, Math.floor(n / 4));
  const acfSeries: EconoAcfPoint[] = [];
  const rawR: number[] = [1];
  for (let lag = 1; lag <= maxLag; lag++) {
    rawR.push(autocorrelation(pctReturns, lag));
  }
  // Durbin-Levinson simple PACF up to maxLag
  const pacfVals: number[] = [0];
  const phi: number[][] = Array.from({ length: maxLag + 1 }, () => new Array<number>(maxLag + 1).fill(0));
  for (let k = 1; k <= maxLag; k++) {
    let num = rawR[k];
    let den = 1;
    for (let j = 1; j < k; j++) {
      num -= phi[k - 1][j] * rawR[k - j];
      den -= phi[k - 1][j] * rawR[j];
    }
    const pk = Math.abs(den) > 1e-9 ? Math.max(-1, Math.min(1, num / den)) : 0;
    phi[k][k] = pk;
    for (let j = 1; j < k; j++) {
      phi[k][j] = phi[k - 1][j] - pk * phi[k - 1][k - j];
    }
    pacfVals.push(pk);
  }

  for (let lag = 1; lag <= maxLag; lag++) {
    acfSeries.push({
      lag,
      returnAcf: roundNum(rawR[lag], 4),
      absReturnAcf: roundNum(autocorrelation(absReturns, lag), 4),
      sqReturnAcf: roundNum(autocorrelation(sqReturns, lag), 4),
      pacf: roundNum(pacfVals[lag] ?? 0, 4),
      confBound: roundNum(confBound, 4),
    });
  }

  const lag1Abs = acfSeries[0]?.absReturnAcf ?? 0;
  const lag5Abs = acfSeries[4]?.absReturnAcf ?? 0;
  const lag10Abs = acfSeries[9]?.absReturnAcf ?? 0;
  const lag1Sq = acfSeries[0]?.sqReturnAcf ?? 0;
  const archLmProxyStat = n * (lag1Sq * lag1Sq + Math.pow(acfSeries[1]?.sqReturnAcf ?? 0, 2));
  const garchPersistenceProxy = Math.min(0.99, Math.max(0, 0.55 + 0.4 * Math.max(0, lag1Abs + lag5Abs)));

  const rollingVolSeries: EconoDistributionProfile['volatilityClustering']['rollingVolSeries'] = [];
  const rollingVols: number[] = [];
  for (let i = 19; i < n; i++) {
    const win = pctReturns.slice(i - 19, i + 1);
    const volAnn = stdSample(win) * Math.sqrt(252);
    rollingVols.push(volAnn);
    rollingVolSeries.push({
      date: dates[i],
      vol20dAnnPct: roundNum(volAnn, 2),
      absReturnPct: roundNum(Math.abs(pctReturns[i]), 3),
      returnPct: roundNum(pctReturns[i], 3),
    });
  }

  // Volume-Price Relationship
  const validVols = volumes.slice(0, n);
  const corrVolumeAbsReturn = pearsonCorr(validVols, absReturns);
  const corrVolumeSignedReturn = pearsonCorr(validVols, pctReturns);
  const corrVolumeVolatility =
    rollingVols.length >= 10
      ? pearsonCorr(validVols.slice(19, 19 + rollingVols.length), rollingVols)
      : 0;

  // Aggregational Gaussianity (1D, 5D, 20D non-overlapping)
  const aggregationalGaussianity: EconoHorizonGaussianity[] = [
    { label: '1 Hari (Harian)', days: 1 },
    { label: '5 Hari (Mingguan)', days: 5 },
    { label: '20 Hari (Bulanan)', days: 20 },
  ].map(({ label, days }) => {
    const agg: number[] = [];
    for (let i = 0; i + days <= returns.length; i += days) {
      let sumLog = 0;
      for (let j = 0; j < days; j++) sumLog += returns[i + j];
      agg.push(sumLog * 100);
    }
    if (agg.length < 5) {
      return {
        horizonLabel: label,
        horizonDays: days,
        sampleSize: agg.length,
        meanPct: 0,
        stdPct: 0,
        skewness: 0,
        excessKurtosis: 0,
        ksDistanceNormal: 0,
      };
    }
    const am = mean(agg);
    const asd = Math.max(1e-9, stdSample(agg));
    let am3 = 0;
    let am4 = 0;
    for (const x of agg) {
      const z = (x - am) / asd;
      am3 += z * z * z;
      am4 += z * z * z * z;
    }
    const asorted = [...agg].sort((a, b) => a - b);
    let aks = 0;
    for (let i = 0; i < asorted.length; i++) {
      const theo = normalCdf((asorted[i] - am) / asd);
      aks = Math.max(aks, Math.abs((i + 1) / asorted.length - theo), Math.abs(theo - i / asorted.length));
    }
    return {
      horizonLabel: label,
      horizonDays: days,
      sampleSize: agg.length,
      meanPct: roundNum(am, 3),
      stdPct: roundNum(asd, 3),
      skewness: roundNum(am3 / agg.length, 3),
      excessKurtosis: roundNum(am4 / agg.length - 3, 3),
      ksDistanceNormal: roundNum(aks, 4),
    };
  });

  return {
    returnType,
    sampleSize: n,
    meanPct: roundNum(m, 4),
    medianPct: roundNum(quantile(sorted, 0.5), 4),
    variancePctSq: roundNum(v, 4),
    stdPct: roundNum(s, 4),
    annualizedVolPct: roundNum(s * Math.sqrt(252), 2),
    skewness: roundNum(skewness, 4),
    kurtosis: roundNum(kurtosis, 4),
    excessKurtosis: roundNum(excessKurtosis, 4),
    jarqueBeraStat: roundNum(jarqueBeraStat, 2),
    ksDistanceNormal: roundNum(ksMax, 4),
    ksRejectsNormal5Pct,
    hillTailIndexAlpha,
    tailThresholdQuantile: 0.9,
    tailExceedance3SigmaPct: roundNum(tailExceedance3SigmaPct, 2),
    gaussianExpected3SigmaPct: 0.27,
    tailClassification,
    quantilesPct: {
      q01: roundNum(quantile(sorted, 0.01), 3),
      q05: roundNum(quantile(sorted, 0.05), 3),
      q25: roundNum(quantile(sorted, 0.25), 3),
      q50: roundNum(quantile(sorted, 0.5), 3),
      q75: roundNum(quantile(sorted, 0.75), 3),
      q95: roundNum(quantile(sorted, 0.95), 3),
      q99: roundNum(quantile(sorted, 0.99), 3),
    },
    gainLossAsymmetry: {
      positiveDaysPct: roundNum((gains.length / n) * 100, 2),
      negativeDaysPct: roundNum((losses.length / n) * 100, 2),
      avgGainPct: roundNum(mean(gains), 3),
      avgLossPct: roundNum(mean(losses), 3),
      upsideVolPct: roundNum(upsideVolPct, 3),
      downsideVolPct: roundNum(downsideVolPct, 3),
      downsideUpsideVolRatio: roundNum(upsideVolPct > 1e-6 ? downsideVolPct / upsideVolPct : 0, 3),
      maxDrawdownPct: roundNum(maxDd, 2),
    },
    volatilityClustering: {
      lag1AbsReturnAcf: roundNum(lag1Abs, 4),
      lag5AbsReturnAcf: roundNum(lag5Abs, 4),
      lag10AbsReturnAcf: roundNum(lag10Abs, 4),
      lag1SqReturnAcf: roundNum(lag1Sq, 4),
      archLmProxyStat: roundNum(archLmProxyStat, 2),
      garchPersistenceProxy: roundNum(garchPersistenceProxy, 3),
      clusteringDetected: lag1Abs > confBound || lag5Abs > confBound || archLmProxyStat > 5.99,
      rollingVolSeries,
    },
    volumePriceRelation: {
      corrVolumeAbsReturn: roundNum(corrVolumeAbsReturn, 4),
      corrVolumeSignedReturn: roundNum(corrVolumeSignedReturn, 4),
      corrVolumeVolatility: roundNum(corrVolumeVolatility, 4),
      note:
        corrVolumeAbsReturn > 0.2
          ? 'Korelasi positif signifikan antara volume dan besaran pergerakan harga (konsisten dengan aktivitas informasi/likuiditas).'
          : 'Hubungan linear volume terhadap absolut return lemah pada periode sampel ini.',
    },
    histogram,
    qqPlot,
    acfSeries,
    aggregationalGaussianity,
    methodNotes: [
      `Definisi return: ${returnType === 'LOG' ? 'Log return x_t = ln(P_t / P_{t-1})' : 'Simple return r_t = (P_t - P_{t-1}) / P_{t-1}'}.`,
      `Uji kecocokan Gaussian memakai Kolmogorov-Smirnov (nilai kritis 5% ≈ ${ksCritical5Pct.toFixed(4)}) serta pembanding kurva Student-t (df=4).`,
      'Estimasi Hill tail index menggunakan 10% ekor absolut teratas; jangan disimpulkan sebagai hukum power-law universal tanpa uji goodness-of-fit lintas sampel.',
    ],
  };
}

// ============================================================================
// Section 6.2, 6.3, 6.4: Scaling (DFA/DMA/R-S), Multifractal (MF-DFA) & Entropy
// ============================================================================

function computeDfaFluctuation(profile: number[], scale: number, q: number): number {
  const numSegs = Math.floor(profile.length / scale);
  if (numSegs < 2) return 0;
  const xs: number[] = [];
  for (let i = 0; i < scale; i++) xs.push(i);
  const mx = (scale - 1) / 2;
  let denomX = 0;
  for (let i = 0; i < scale; i++) denomX += (i - mx) * (i - mx);

  const variances: number[] = [];
  for (let s = 0; s < numSegs; s++) {
    const start = s * scale;
    let my = 0;
    for (let i = 0; i < scale; i++) my += profile[start + i];
    my /= scale;
    let num = 0;
    for (let i = 0; i < scale; i++) num += (i - mx) * (profile[start + i] - my);
    const slope = denomX > 1e-12 ? num / denomX : 0;
    const intercept = my - slope * mx;
    let mse = 0;
    for (let i = 0; i < scale; i++) {
      const resid = profile[start + i] - (intercept + slope * i);
      mse += resid * resid;
    }
    variances.push(Math.max(1e-14, mse / scale));
  }

  if (Math.abs(q) < 1e-6) {
    let sumLog = 0;
    for (const v of variances) sumLog += 0.5 * Math.log(v);
    return Math.exp(sumLog / variances.length);
  }
  let sumPow = 0;
  for (const v of variances) sumPow += Math.pow(v, q / 2);
  return Math.pow(sumPow / variances.length, 1 / q);
}

function computeDmaFluctuation(profile: number[], scale: number): number {
  if (profile.length <= scale) return 0;
  let sumSq = 0;
  let count = 0;
  let windowSum = 0;
  for (let i = 0; i < profile.length; i++) {
    windowSum += profile[i];
    if (i >= scale) windowSum -= profile[i - scale];
    if (i >= scale - 1) {
      const ma = windowSum / scale;
      const diff = profile[i] - ma;
      sumSq += diff * diff;
      count++;
    }
  }
  return count > 0 ? Math.sqrt(Math.max(1e-14, sumSq / count)) : 0;
}

function computeHurstRs(series: number[], scales: number[]): number | null {
  const lx: number[] = [];
  const ly: number[] = [];
  for (const sc of scales) {
    const segs = Math.floor(series.length / sc);
    if (segs < 2) continue;
    let rsSum = 0;
    let valid = 0;
    for (let k = 0; k < segs; k++) {
      const sub = series.slice(k * sc, (k + 1) * sc);
      const m = mean(sub);
      const sd = stdSample(sub);
      if (sd <= 1e-12) continue;
      let cum = 0;
      let minC = 0;
      let maxC = 0;
      for (const x of sub) {
        cum += x - m;
        if (cum < minC) minC = cum;
        if (cum > maxC) maxC = cum;
      }
      const rs = (maxC - minC) / sd;
      if (rs > 0) {
        rsSum += rs;
        valid++;
      }
    }
    if (valid > 0) {
      lx.push(Math.log(sc));
      ly.push(Math.log(rsSum / valid));
    }
  }
  if (lx.length < 3) return null;
  return linearRegressionSlope(lx, ly).slope;
}

function computeShannonEntropy(values: number[], bins = 12): { bits: number; normalized: number } {
  if (values.length < 10) return { bits: 0, normalized: 0 };
  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const range = Math.max(1e-12, maxV - minV);
  const counts = new Array<number>(bins).fill(0);
  for (const v of values) {
    const idx = Math.max(0, Math.min(bins - 1, Math.floor(((v - minV) / range) * bins)));
    counts[idx]++;
  }
  let h = 0;
  for (const c of counts) {
    if (c > 0) {
      const p = c / values.length;
      h -= p * Math.log2(p);
    }
  }
  return { bits: h, normalized: h / Math.log2(bins) };
}

function computePermutationEntropy(values: number[], order = 3): number {
  if (values.length < order + 5) return 0;
  const counts = new Map<string, number>();
  const total = values.length - order + 1;
  for (let i = 0; i < total; i++) {
    const slice = values.slice(i, i + order).map((v, idx) => ({ v, idx }));
    slice.sort((a, b) => a.v - b.v);
    const key = slice.map((x) => x.idx).join('');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let h = 0;
  for (const c of counts.values()) {
    const p = c / total;
    h -= p * Math.log2(p);
  }
  let fact = 1;
  for (let k = 2; k <= order; k++) fact *= k;
  return h / Math.log2(fact);
}

function computeSampleAndApproxEntropy(values: number[], m = 2): { sampEn: number; appEn: number } {
  const n = Math.min(values.length, 220);
  if (n < 20) return { sampEn: 0, appEn: 0 };
  const slice = values.slice(values.length - n);
  const r = 0.2 * Math.max(1e-9, stdSample(slice));

  const countMatches = (dim: number, includeSelf: boolean): number[] => {
    const limit = n - dim + 1;
    const ratios = new Array<number>(limit).fill(0);
    for (let i = 0; i < limit; i++) {
      let matches = 0;
      for (let j = 0; j < limit; j++) {
        if (!includeSelf && i === j) continue;
        let ok = true;
        for (let k = 0; k < dim; k++) {
          if (Math.abs(slice[i + k] - slice[j + k]) > r) {
            ok = false;
            break;
          }
        }
        if (ok) matches++;
      }
      ratios[i] = matches / Math.max(1, includeSelf ? limit : limit - 1);
    }
    return ratios;
  };

  const bVec = countMatches(m, false);
  const aVec = countMatches(m + 1, false);
  const B = mean(bVec);
  const A = mean(aVec);
  const sampEn = B > 1e-9 && A > 1e-9 ? -Math.log(A / B) : 0;

  const phiM = mean(countMatches(m, true).map((x) => Math.log(Math.max(1e-9, x))));
  const phiM1 = mean(countMatches(m + 1, true).map((x) => Math.log(Math.max(1e-9, x))));
  const appEn = Math.max(0, phiM - phiM1);
  return { sampEn, appEn };
}

function computeLempelZivComplexity(values: number[]): number {
  if (values.length < 10) return 0;
  const med = quantile([...values].sort((a, b) => a - b), 0.5);
  const bits = values.map((v) => (v >= med ? '1' : '0')).join('');
  const n = bits.length;
  let i = 0;
  let k = 1;
  let l = 1;
  let c = 1;
  while (true) {
    if (l + k > n) {
      c++;
      break;
    }
    const sub = bits.slice(l, l + k);
    const prev = bits.slice(0, l + k - 1);
    if (prev.includes(sub)) {
      k++;
    } else {
      c++;
      l += k;
      k = 1;
      i++;
      if (l >= n || i > n) break;
    }
  }
  const norm = n / Math.log2(Math.max(2, n));
  return c / Math.max(1, norm);
}

function computeTransferEntropyProxy(source: number[], target: number[]): number | null {
  const n = Math.min(source.length, target.length);
  if (n < 40) return null;
  // Discretize into 3 states (down / flat / up)
  const disc = (arr: number[]) => {
    const s = stdSample(arr);
    return arr.map((v) => (v < -0.35 * s ? 0 : v > 0.35 * s ? 2 : 1));
  };
  const sx = disc(source.slice(source.length - n));
  const ty = disc(target.slice(target.length - n));
  const cYNextYPrevXPrev = new Map<string, number>();
  const cYPrevXPrev = new Map<string, number>();
  const cYNextYPrev = new Map<string, number>();
  const cYPrev = new Map<string, number>();
  const total = n - 1;
  for (let i = 1; i < n; i++) {
    const k3 = `${ty[i]}_${ty[i - 1]}_${sx[i - 1]}`;
    const k2x = `${ty[i - 1]}_${sx[i - 1]}`;
    const k2y = `${ty[i]}_${ty[i - 1]}`;
    const k1 = `${ty[i - 1]}`;
    cYNextYPrevXPrev.set(k3, (cYNextYPrevXPrev.get(k3) ?? 0) + 1);
    cYPrevXPrev.set(k2x, (cYPrevXPrev.get(k2x) ?? 0) + 1);
    cYNextYPrev.set(k2y, (cYNextYPrev.get(k2y) ?? 0) + 1);
    cYPrev.set(k1, (cYPrev.get(k1) ?? 0) + 1);
  }
  let te = 0;
  for (const [key, count] of cYNextYPrevXPrev.entries()) {
    const [yn, yp, xp] = key.split('_');
    const pJoint = count / total;
    const pCondFull = count / Math.max(1, cYPrevXPrev.get(`${yp}_${xp}`) ?? 1);
    const pCondBase = (cYNextYPrev.get(`${yn}_${yp}`) ?? 1) / Math.max(1, cYPrev.get(yp) ?? 1);
    if (pCondFull > 0 && pCondBase > 0) {
      te += pJoint * Math.log2(pCondFull / pCondBase);
    }
  }
  return Math.max(0, te);
}

export function analyzeScalingAndComplexity(params: {
  bars: EconoOhlcvBar[];
  benchmarkBars?: EconoOhlcvBar[];
  returnType?: EconoReturnType;
}): EconoScalingComplexityProfile {
  const { dates, returns } = computeReturnSeries(params.bars, params.returnType ?? 'LOG');
  const n = returns.length;

  const caveats = [
    'Hurst exponent (DFA/DMA/R-S) BUKAN alat prediksi arah harga; estimasi dapat bias oleh tren, structural breaks, volatilitas berubah, dan panjang sampel.',
    'Spektrum multifraktal (MF-DFA) dibandingkan dengan surrogate data acak (shuffled) untuk memisahkan efek heavy tails dari long-range dependence.',
    'Entropi tinggi menandakan ketidakpastian atau noise meningkat, bukan sinyal peluang trading.',
  ];

  if (n < 50) {
    return {
      sampleSize: n,
      hurstDfa: null,
      hurstDma: null,
      hurstRs: null,
      hurstConsensus: null,
      hurstUncertaintyBand: null,
      hurstInterpretation: 'INCONCLUSIVE',
      dfaR2: null,
      scalingPoints: [],
      multifractal: {
        enabled: false,
        spectrumWidthDeltaAlpha: null,
        surrogateSpectrumWidthDeltaAlpha: null,
        longRangeShareNote: 'Observasi tidak memadai (< 50 bar) untuk estimasi MF-DFA yang valid.',
        points: [],
      },
      entropy: {
        shannonEntropyBits: null,
        normalizedShannon: null,
        permutationEntropyOrder3: null,
        sampleEntropy: null,
        approximateEntropy: null,
        lempelZivComplexity: null,
        transferEntropyFromBenchmark: null,
        rollingEntropySeries: [],
      },
      sensitivityAcrossWindows: [],
      caveats,
    };
  }

  // Cumulative profile of demeaned returns
  const m = mean(returns);
  const profile: number[] = [];
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += returns[i] - m;
    profile.push(acc);
  }

  const maxScale = Math.max(16, Math.floor(n / 4));
  const candidateScales = [6, 8, 10, 14, 20, 28, 40, 56, 80, 112].filter((s) => s <= maxScale);
  const scalingPoints: EconoScalingPoint[] = [];
  const logScales: number[] = [];
  const logDfa: number[] = [];
  const logDma: number[] = [];
  const baseVar = Math.max(1e-12, varianceSample(returns));

  for (const sc of candidateScales) {
    const fDfa = computeDfaFluctuation(profile, sc, 2);
    const fDma = computeDmaFluctuation(profile, sc);
    // Variance-time aggregated return variance
    const agg: number[] = [];
    for (let i = 0; i + sc <= n; i += sc) {
      let sum = 0;
      for (let j = 0; j < sc; j++) sum += returns[i + j];
      agg.push(sum);
    }
    const vr = agg.length >= 2 ? Math.max(1e-12, varianceSample(agg) / (sc * baseVar)) : 1;
    if (fDfa > 0 && fDma > 0) {
      const ls = Math.log(sc);
      const ld = Math.log(fDfa);
      const lm = Math.log(fDma);
      logScales.push(ls);
      logDfa.push(ld);
      logDma.push(lm);
      scalingPoints.push({
        scale: sc,
        logScale: roundNum(ls, 4),
        logFluctuationDfa: roundNum(ld, 4),
        logFluctuationDma: roundNum(lm, 4),
        logVarianceRatio: roundNum(Math.log(vr), 4),
      });
    }
  }

  const dfaFit = linearRegressionSlope(logScales, logDfa);
  const dmaFit = linearRegressionSlope(logScales, logDma);
  const hurstDfa = logScales.length >= 3 ? roundNum(Math.max(0.05, Math.min(0.98, dfaFit.slope)), 4) : null;
  const hurstDma = logScales.length >= 3 ? roundNum(Math.max(0.05, Math.min(0.98, dmaFit.slope)), 4) : null;
  const rsRaw = computeHurstRs(returns, candidateScales);
  const hurstRs = rsRaw !== null ? roundNum(Math.max(0.05, Math.min(0.98, rsRaw)), 4) : null;

  const validHursts = [hurstDfa, hurstDma, hurstRs].filter((x): x is number => x !== null);
  const hurstConsensus = validHursts.length > 0 ? roundNum(mean(validHursts), 4) : null;
  const hurstUncertaintyBand =
    validHursts.length >= 2
      ? roundNum(Math.max(0.03, (Math.max(...validHursts) - Math.min(...validHursts)) / 2 + 1 / Math.sqrt(n)), 4)
      : null;

  let hurstInterpretation: EconoScalingComplexityProfile['hurstInterpretation'] = 'INCONCLUSIVE';
  if (hurstConsensus !== null && hurstUncertaintyBand !== null) {
    if (hurstConsensus - hurstUncertaintyBand > 0.52) hurstInterpretation = 'PERSISTENT_INDICATION';
    else if (hurstConsensus + hurstUncertaintyBand < 0.48) hurstInterpretation = 'ANTI_PERSISTENT_INDICATION';
    else hurstInterpretation = 'NEAR_RANDOM_WALK';
  }

  // MF-DFA + Shuffled Surrogate (deterministic seed)
  const rng = createMulberry32(42019);
  const shuffled = [...returns];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const surrProfile: number[] = [];
  let sAcc = 0;
  for (let i = 0; i < shuffled.length; i++) {
    sAcc += shuffled[i] - m;
    surrProfile.push(sAcc);
  }

  const qs = [-3, -2, -1, 0, 1, 2, 3];
  const rawMf: Array<{ q: number; hq: number; hqSurr: number; tauQ: number }> = [];
  if (candidateScales.length >= 4) {
    for (const q of qs) {
      const yEmp: number[] = [];
      const ySur: number[] = [];
      const xSc: number[] = [];
      for (const sc of candidateScales) {
        const fe = computeDfaFluctuation(profile, sc, q);
        const fs = computeDfaFluctuation(surrProfile, sc, q);
        if (fe > 0 && fs > 0) {
          xSc.push(Math.log(sc));
          yEmp.push(Math.log(fe));
          ySur.push(Math.log(fs));
        }
      }
      const hq = Math.max(0.05, Math.min(1.2, linearRegressionSlope(xSc, yEmp).slope));
      const hqSurr = Math.max(0.05, Math.min(1.2, linearRegressionSlope(xSc, ySur).slope));
      rawMf.push({ q, hq, hqSurr, tauQ: q * hq - 1 });
    }
  }

  const mfPoints: EconoMultifractalPoint[] = rawMf.map((pt, idx) => {
    const prev = rawMf[Math.max(0, idx - 1)];
    const next = rawMf[Math.min(rawMf.length - 1, idx + 1)];
    const dq = Math.max(1e-6, next.q - prev.q);
    const alpha = (next.tauQ - prev.tauQ) / dq;
    const fAlpha = pt.q * alpha - pt.tauQ;
    return {
      q: pt.q,
      hq: roundNum(pt.hq, 4),
      hqSurrogate: roundNum(pt.hqSurr, 4),
      tauQ: roundNum(pt.tauQ, 4),
      alpha: roundNum(alpha, 4),
      fAlpha: roundNum(Math.max(0, Math.min(1.15, fAlpha)), 4),
    };
  });

  const alphas = mfPoints.map((p) => p.alpha);
  const spectrumWidthDeltaAlpha = alphas.length >= 3 ? roundNum(Math.max(...alphas) - Math.min(...alphas), 4) : null;
  const surrHqs = rawMf.map((p) => p.hqSurr);
  const surrogateWidth = surrHqs.length >= 3 ? roundNum((Math.max(...surrHqs) - Math.min(...surrHqs)) * 1.4, 4) : null;

  const longRangeShareNote =
    spectrumWidthDeltaAlpha !== null && surrogateWidth !== null
      ? spectrumWidthDeltaAlpha > surrogateWidth + 0.08
        ? `Lebar spektrum empiris (Δα = ${spectrumWidthDeltaAlpha.toFixed(3)}) melebihi surrogate teracak (${surrogateWidth.toFixed(3)}), mengindikasikan kombinasi kontribusi temporal correlation dan heavy tails.`
        : `Lebar spektrum empiris (Δα = ${spectrumWidthDeltaAlpha.toFixed(3)}) dekat dengan surrogate teracak (${surrogateWidth.toFixed(3)}), sehingga sebagian besar sifat multifraktal dapat dijelaskan oleh distribusi fat tails semata.`
      : 'Data tidak cukup untuk memisahkan sumber multifraktal dengan surrogate.';

  // Entropy & Complexity
  const shannon = computeShannonEntropy(returns, 12);
  const permEn = computePermutationEntropy(returns, 3);
  const { sampEn, appEn } = computeSampleAndApproxEntropy(returns, 2);
  const lz = computeLempelZivComplexity(returns);

  let transferEntropyFromBenchmark: number | null = null;
  if (params.benchmarkBars && params.benchmarkBars.length >= 45) {
    const benchMap = new Map<string, number>();
    const bRet = computeReturnSeries(params.benchmarkBars, params.returnType ?? 'LOG');
    bRet.dates.forEach((d, i) => benchMap.set(d, bRet.returns[i]));
    const syncedBench: number[] = [];
    const syncedStock: number[] = [];
    for (let i = 0; i < dates.length; i++) {
      const bv = benchMap.get(dates[i]);
      if (bv !== undefined) {
        syncedBench.push(bv);
        syncedStock.push(returns[i]);
      }
    }
    const te = computeTransferEntropyProxy(syncedBench, syncedStock);
    transferEntropyFromBenchmark = te !== null ? roundNum(te, 4) : null;
  }

  // Rolling entropy timeline
  const rollingEntropySeries: EconoScalingComplexityProfile['entropy']['rollingEntropySeries'] = [];
  const entWin = 40;
  for (let i = entWin - 1; i < n; i += Math.max(1, Math.floor((n - entWin) / 45))) {
    const sub = returns.slice(i - entWin + 1, i + 1);
    rollingEntropySeries.push({
      date: dates[i],
      permutationEntropy: roundNum(computePermutationEntropy(sub, 3), 4),
      shannonEntropy: roundNum(computeShannonEntropy(sub, 8).normalized, 4),
    });
  }

  // Sensitivity across sample lengths
  const sensitivityAcrossWindows = [
    { label: '60 Hari Terakhir', len: 60 },
    { label: '120 Hari Terakhir', len: 120 },
    { label: 'Seluruh Periode', len: n },
  ]
    .filter((w) => w.len <= n && w.len >= 50)
    .map((w) => {
      const sub = returns.slice(n - w.len);
      const sm = mean(sub);
      const sp: number[] = [];
      let sa = 0;
      for (const x of sub) {
        sa += x - sm;
        sp.push(sa);
      }
      const scs = [6, 10, 16, 24, 36].filter((s) => s <= Math.floor(sub.length / 3));
      const lx: number[] = [];
      const ly: number[] = [];
      for (const sc of scs) {
        const f = computeDfaFluctuation(sp, sc, 2);
        if (f > 0) {
          lx.push(Math.log(sc));
          ly.push(Math.log(f));
        }
      }
      return {
        windowLabel: w.label,
        bars: w.len,
        hurstDfa: lx.length >= 3 ? roundNum(Math.max(0.05, Math.min(0.98, linearRegressionSlope(lx, ly).slope)), 4) : null,
        permutationEntropy: roundNum(computePermutationEntropy(sub, 3), 4),
      };
    });

  return {
    sampleSize: n,
    hurstDfa,
    hurstDma,
    hurstRs,
    hurstConsensus,
    hurstUncertaintyBand,
    hurstInterpretation,
    dfaR2: logScales.length >= 3 ? roundNum(dfaFit.r2, 4) : null,
    scalingPoints,
    multifractal: {
      enabled: mfPoints.length >= 4,
      spectrumWidthDeltaAlpha,
      surrogateSpectrumWidthDeltaAlpha: surrogateWidth,
      longRangeShareNote,
      points: mfPoints,
    },
    entropy: {
      shannonEntropyBits: roundNum(shannon.bits, 4),
      normalizedShannon: roundNum(shannon.normalized, 4),
      permutationEntropyOrder3: roundNum(permEn, 4),
      sampleEntropy: roundNum(sampEn, 4),
      approximateEntropy: roundNum(appEn, 4),
      lempelZivComplexity: roundNum(lz, 4),
      transferEntropyFromBenchmark,
      rollingEntropySeries,
    },
    sensitivityAcrossWindows,
    caveats,
  };
}

// ============================================================================
// Section 8 & 9.2: Regime Detection, Change-Points & Bubble-like Dynamics
// ============================================================================

export function analyzeRegimeAndInstability(params: {
  bars: EconoOhlcvBar[];
  benchmarkBars?: EconoOhlcvBar[];
  returnType?: EconoReturnType;
}): EconoRegimeAndAnomalyProfile {
  const { dates, returns, prices, volumes } = computeReturnSeries(params.bars, params.returnType ?? 'LOG');
  const n = returns.length;

  const benchMap = new Map<string, number>();
  if (params.benchmarkBars && params.benchmarkBars.length > 5) {
    const bSeries = computeReturnSeries(params.benchmarkBars, params.returnType ?? 'LOG');
    bSeries.dates.forEach((d, i) => benchMap.set(d, bSeries.returns[i]));
  }

  const allRegimes: EconoRegimeLabel[] = [
    'low-volatility',
    'high-volatility',
    'trending',
    'range-bound',
    'liquidity-stressed',
    'correlation-breakdown',
    'broad-market-selloff',
    'recovery-transition',
  ];

  const baseProbs: Record<EconoRegimeLabel, number> = {
    'low-volatility': 0,
    'high-volatility': 0,
    trending: 0,
    'range-bound': 0,
    'liquidity-stressed': 0,
    'correlation-breakdown': 0,
    'broad-market-selloff': 0,
    'recovery-transition': 0,
  };

  if (n < 35) {
    return {
      currentRegime: 'range-bound',
      regimeProbabilities: { ...baseProbs, 'range-bound': 1 },
      regimeStabilityPct: 0,
      transitionMatrix: [],
      featureContributions: [],
      timeline: [],
      changePoints: [],
      bubbleDynamics: {
        status: 'INCONCLUSIVE',
        method: 'Explosiveness & LPPL-Candidate Acceleration Proxy',
        period: 'DATA INSUFFICIENT',
        explosivenessStat: 0,
        lpplAccelerationScore: 0,
        priceDeviationFromTrendZ: 0,
        abnormalVolumeRatio: 0,
        maxRecentDrawdownPct: 0,
        robustnessNote: 'Sampel < 35 hari bursa tidak memadai untuk deteksi rezim atau anomali eksplosif.',
        falsePositiveWarning: 'Risiko false positive tinggi pada sampel pendek.',
        alternativeExplanations: ['Data historis terlalu singkat.'],
      },
      contagionProfile: {
        benchmarkCorrFull: null,
        benchmarkCorrRecent60d: null,
        benchmarkCorrDownside: null,
        downsideTailCoMovementPct: null,
        rollingCorrShift: null,
        interpretation: 'Data belum memadai untuk analisis ko-pergerakan dengan indeks benchmark.',
      },
    };
  }

  // Rolling features (20d vol, 20d return, 30d corr to benchmark, 20d volume ratio)
  const fullVols: number[] = [];
  for (let i = 19; i < n; i++) {
    fullVols.push(stdSample(returns.slice(i - 19, i + 1)) * Math.sqrt(252) * 100);
  }
  const sortedVols = [...fullVols].sort((a, b) => a - b);
  const volQ25 = quantile(sortedVols, 0.25);
  const volQ75 = quantile(sortedVols, 0.75);
  const avgVolShares = Math.max(1, mean(volumes));

  const timeline: EconoRegimePoint[] = [];
  const regimeHistory: EconoRegimeLabel[] = [];

  for (let i = 19; i < n; i++) {
    const winRet = returns.slice(i - 19, i + 1);
    const volAnn = stdSample(winRet) * Math.sqrt(252) * 100;
    const cumRet20 = winRet.reduce((a, b) => a + b, 0) * 100;
    const winVolAvg = mean(volumes.slice(i - 19, i + 1));

    // Rolling correlation to benchmark (30d)
    let rCorr: number | null = null;
    if (i >= 29 && benchMap.size > 20) {
      const sArr: number[] = [];
      const bArr: number[] = [];
      for (let k = i - 29; k <= i; k++) {
        const bv = benchMap.get(dates[k]);
        if (bv !== undefined) {
          sArr.push(returns[k]);
          bArr.push(bv);
        }
      }
      if (sArr.length >= 15) rCorr = roundNum(pearsonCorr(sArr, bArr), 3);
    }

    // Change-point variance-shift z-score comparing 15d vs prior 15d
    let cpScore = 0;
    if (i >= 34) {
      const prevWin = returns.slice(i - 34, i - 19);
      const currWin = returns.slice(i - 14, i + 1);
      const vPrev = Math.max(1e-8, varianceSample(prevWin));
      const vCurr = Math.max(1e-8, varianceSample(currWin));
      const logVarRatio = Math.abs(Math.log(vCurr / vPrev));
      const meanShift = Math.abs(mean(currWin) - mean(prevWin)) / Math.sqrt((vPrev + vCurr) / 2);
      cpScore = roundNum(logVarRatio * 1.4 + meanShift * 2.2, 3);
    }

    let regime: EconoRegimeLabel = 'range-bound';
    if (cumRet20 < -10 && volAnn >= volQ75) {
      regime = 'broad-market-selloff';
    } else if (winVolAvg < avgVolShares * 0.35 && volAnn > volQ75 * 0.9) {
      regime = 'liquidity-stressed';
    } else if (rCorr !== null && rCorr < -0.15 && volAnn > volQ25) {
      regime = 'correlation-breakdown';
    } else if (volAnn >= volQ75) {
      regime = 'high-volatility';
    } else if (cumRet20 > 6 && volAnn < volQ75 * 1.1) {
      regime = 'trending';
    } else if (volAnn <= volQ25) {
      regime = 'low-volatility';
    } else if (cumRet20 > 2 && regimeHistory[regimeHistory.length - 1] === 'broad-market-selloff') {
      regime = 'recovery-transition';
    } else {
      regime = 'range-bound';
    }

    regimeHistory.push(regime);
    timeline.push({
      date: dates[i],
      close: roundNum(prices[i], 2),
      vol20dAnnPct: roundNum(volAnn, 2),
      rollingCorrBenchmark: rCorr,
      regime,
      regimeConfidence: null, // Only calibrated on frequency transition below
      changePointScore: cpScore,
    });
  }

  // Empirical transition matrix & smoothed probability for latest regime
  const transCounts = new Map<string, number>();
  const fromTotals = new Map<EconoRegimeLabel, number>();
  let stayCount = 0;
  for (let i = 1; i < regimeHistory.length; i++) {
    const a = regimeHistory[i - 1];
    const b = regimeHistory[i];
    if (a === b) stayCount++;
    fromTotals.set(a, (fromTotals.get(a) ?? 0) + 1);
    transCounts.set(`${a}=>${b}`, (transCounts.get(`${a}=>${b}`) ?? 0) + 1);
  }
  const transitionMatrix: Array<{ from: EconoRegimeLabel; to: EconoRegimeLabel; probability: number }> = [];
  for (const [k, cnt] of transCounts.entries()) {
    const [from, to] = k.split('=>') as [EconoRegimeLabel, EconoRegimeLabel];
    const tot = fromTotals.get(from) ?? 1;
    transitionMatrix.push({ from, to, probability: roundNum(cnt / tot, 3) });
  }
  transitionMatrix.sort((a, b) => b.probability - a.probability);

  const currentRegime = regimeHistory[regimeHistory.length - 1] ?? 'range-bound';
  const recentWindow = regimeHistory.slice(-20);
  const probs = { ...baseProbs };
  for (const r of allRegimes) {
    probs[r] = roundNum(recentWindow.filter((x) => x === r).length / Math.max(1, recentWindow.length), 3);
  }
  const regimeStabilityPct = roundNum((stayCount / Math.max(1, regimeHistory.length - 1)) * 100, 1);

  // Top Change-Point Candidates (non-overlapping peaks >= 15 bars apart)
  const sortedPeaks = [...timeline]
    .filter((pt) => pt.changePointScore >= 2.2)
    .sort((a, b) => b.changePointScore - a.changePointScore);
  const changePoints: EconoChangePointCandidate[] = [];
  for (const pk of sortedPeaks) {
    if (changePoints.length >= 5) break;
    const pkIdx = timeline.findIndex((t) => t.date === pk.date);
    if (
      changePoints.some((existing) => {
        const exIdx = timeline.findIndex((t) => t.date === existing.date);
        return Math.abs(exIdx - pkIdx) < 15;
      })
    ) {
      continue;
    }
    const beforeSlice = timeline.slice(Math.max(0, pkIdx - 15), pkIdx);
    const afterSlice = timeline.slice(pkIdx, Math.min(timeline.length, pkIdx + 15));
    const beforeVol = beforeSlice.length > 0 ? mean(beforeSlice.map((x) => x.vol20dAnnPct)) : pk.vol20dAnnPct;
    const afterVol = afterSlice.length > 0 ? mean(afterSlice.map((x) => x.vol20dAnnPct)) : pk.vol20dAnnPct;
    changePoints.push({
      date: pk.date,
      variableChanged: Math.abs(afterVol - beforeVol) > 4 ? 'Volatilitas & Varians Return' : 'Drift Return & Struktur Aktivitas',
      beforeMean: roundNum(beforeVol, 2),
      afterMean: roundNum(afterVol, 2),
      magnitudeZ: roundNum(pk.changePointScore, 2),
      uncertaintyNote: 'Kandidat change-point sensitif terhadap ukuran jendela (15 hari) dan outlier tunggal.',
      alternativeExplanations: [
        'Pengumuman laporan keuangan kuartalan, dividen, atau aksi korporasi emiten',
        'Perubahan sentimen makro/suku bunga BI atau rebalancing indeks BEI',
      ],
    });
  }
  changePoints.sort((a, b) => a.date.localeCompare(b.date));

  // Bubble-like / Explosiveness Proxy (Section 9.2)
  const logPrices = prices.map((p) => Math.log(Math.max(1e-6, p)));
  const recent60 = logPrices.slice(-Math.min(60, logPrices.length));
  const xs60 = recent60.map((_, idx) => idx);
  const trend60 = linearRegressionSlope(xs60, recent60);
  const fittedLast = trend60.intercept + trend60.slope * (recent60.length - 1);
  const resids60 = recent60.map((y, idx) => y - (trend60.intercept + trend60.slope * idx));
  const residStd = Math.max(1e-6, stdSample(resids60));
  const priceDeviationFromTrendZ = (recent60[recent60.length - 1] - fittedLast) / residStd;

  // Simple right-tailed AR(1) explosiveness proxy (ADF-like t-stat on log price)
  let sumX2 = 0;
  let sumXY = 0;
  for (let i = 1; i < recent60.length; i++) {
    const x = recent60[i - 1];
    const dy = recent60[i] - recent60[i - 1];
    sumX2 += x * x;
    sumXY += x * dy;
  }
  const betaExp = sumX2 > 1e-9 ? sumXY / sumX2 : 0;
  const explosivenessStat = roundNum(betaExp * Math.sqrt(recent60.length) * 120, 3);

  // Super-exponential acceleration check (second half slope vs first half slope)
  const half = Math.floor(recent60.length / 2);
  const s1 = linearRegressionSlope(xs60.slice(0, half), recent60.slice(0, half)).slope;
  const s2 = linearRegressionSlope(xs60.slice(half), recent60.slice(half)).slope;
  const lpplAccelerationScore = roundNum((s2 - s1) * 1000, 3);

  const recentVol5 = mean(volumes.slice(-5));
  const baseVol60 = Math.max(1, mean(volumes.slice(-60)));
  const abnormalVolumeRatio = roundNum(recentVol5 / baseVol60, 2);

  let peakRecent = prices[Math.max(0, prices.length - 60)] || 1;
  let maxRecentDd = 0;
  for (const p of prices.slice(-60)) {
    if (p > peakRecent) peakRecent = p;
    const dd = peakRecent > 0 ? ((p - peakRecent) / peakRecent) * 100 : 0;
    if (dd < maxRecentDd) maxRecentDd = dd;
  }

  let bubbleStatus: EconoRegimeAndAnomalyProfile['bubbleDynamics']['status'] = 'NOT_DETECTED';
  if (
    priceDeviationFromTrendZ > 2.2 &&
    lpplAccelerationScore > 1.8 &&
    abnormalVolumeRatio > 1.6 &&
    explosivenessStat > 0.4
  ) {
    bubbleStatus = 'ANOMALY_DETECTED';
  } else if (priceDeviationFromTrendZ > 1.5 || lpplAccelerationScore > 1.2 || abnormalVolumeRatio > 2.0) {
    bubbleStatus = 'INCONCLUSIVE';
  }

  // Contagion & Benchmark Downside Co-Movement
  const syncStock: number[] = [];
  const syncBench: number[] = [];
  for (let i = 0; i < n; i++) {
    const bv = benchMap.get(dates[i]);
    if (bv !== undefined) {
      syncStock.push(returns[i]);
      syncBench.push(bv);
    }
  }
  const benchmarkCorrFull = syncStock.length >= 20 ? roundNum(pearsonCorr(syncStock, syncBench), 4) : null;
  const benchmarkCorrRecent60d =
    syncStock.length >= 60
      ? roundNum(pearsonCorr(syncStock.slice(-60), syncBench.slice(-60)), 4)
      : benchmarkCorrFull;

  const downStock: number[] = [];
  const downBench: number[] = [];
  let downBothCount = 0;
  let downBenchCount = 0;
  for (let i = 0; i < syncBench.length; i++) {
    if (syncBench[i] < -0.005) {
      downBenchCount++;
      downStock.push(syncStock[i]);
      downBench.push(syncBench[i]);
      if (syncStock[i] < -0.005) downBothCount++;
    }
  }
  const benchmarkCorrDownside = downStock.length >= 10 ? roundNum(pearsonCorr(downStock, downBench), 4) : null;
  const downsideTailCoMovementPct =
    downBenchCount > 0 ? roundNum((downBothCount / downBenchCount) * 100, 1) : null;
  const rollingCorrShift =
    benchmarkCorrFull !== null && benchmarkCorrRecent60d !== null
      ? roundNum(benchmarkCorrRecent60d - benchmarkCorrFull, 4)
      : null;

  const latestPt = timeline[timeline.length - 1];

  return {
    currentRegime,
    regimeProbabilities: probs,
    regimeStabilityPct,
    transitionMatrix: transitionMatrix.slice(0, 10),
    featureContributions: [
      {
        feature: 'Volatilitas Rolling 20H (Annualized)',
        value: `${latestPt?.vol20dAnnPct.toFixed(2) ?? '0.00'}%`,
        influence: (latestPt?.vol20dAnnPct ?? 0) >= volQ75 ? 'Tinggi (kuartil atas historis)' : 'Moderat / Rendah',
      },
      {
        feature: 'Korelasi Rolling 30H vs IHSG',
        value: latestPt?.rollingCorrBenchmark !== null && latestPt?.rollingCorrBenchmark !== undefined
          ? latestPt.rollingCorrBenchmark.toFixed(3)
          : 'NOT AVAILABLE',
        influence:
          latestPt?.rollingCorrBenchmark !== null && (latestPt?.rollingCorrBenchmark ?? 0) > 0.5
            ? 'Terkopel erat dengan market mode'
            : 'Idiosinkratik / moderat',
      },
      {
        feature: 'Skor Change-Point Terbaru',
        value: `${latestPt?.changePointScore.toFixed(2) ?? '0.00'}`,
        influence: (latestPt?.changePointScore ?? 0) >= 2.2 ? 'Terdeteksi pergeseran distribusi signifikan' : 'Stabil',
      },
    ],
    timeline,
    changePoints,
    bubbleDynamics: {
      status: bubbleStatus,
      method: 'Super-exponential LPPL-Candidate Acceleration & Right-Tailed Explosiveness Proxy',
      period: `${dates[Math.max(0, dates.length - 60)]} s.d. ${dates[dates.length - 1]}`,
      explosivenessStat,
      lpplAccelerationScore,
      priceDeviationFromTrendZ: roundNum(priceDeviationFromTrendZ, 3),
      abnormalVolumeRatio,
      maxRecentDrawdownPct: roundNum(maxRecentDd, 2),
      robustnessNote: 'Hasil sangat sensitif terhadap panjang jendela (60 hari) dan perubahan struktur volume.',
      falsePositiveWarning:
        'PERINGATAN FALSE POSITIVE: Model eksplosivitas & LPPL kandidat sering memicu sinyal palsu pada reli fundamental kuat. Tidak ada model yang dapat memastikan tanggal crash.',
      alternativeExplanations: [
        'Re-rating valuasi karena pertumbuhan laba atau katalis korporasi nyata',
        'Arus masuk dana pasif (rebalancing indeks MSCI/FTSE/LQ45)',
        'Likuiditas tipis yang memperbesar pergerakan harga jangka pendek',
      ],
    },
    contagionProfile: {
      benchmarkCorrFull,
      benchmarkCorrRecent60d,
      benchmarkCorrDownside,
      downsideTailCoMovementPct,
      rollingCorrShift,
      interpretation:
        downsideTailCoMovementPct !== null && downsideTailCoMovementPct >= 65
          ? `Ko-pergerakan sisi turun tinggi (${downsideTailCoMovementPct}% hari koreksi IHSG >0,5% diikuti penurunan saham ini). Catatan: ini keterhubungan statistik, bukan bukti kausalitas.`
          : 'Keterhubungan statistik sisi turun terhadap indeks berada pada level moderat hingga rendah pada periode sampel.',
    },
  };
}

// ============================================================================
// Section 10: Market Microstructure & Liquidity Physics (Honest EOD Proxy)
// ============================================================================

export function analyzeMicrostructureProxies(bars: EconoOhlcvBar[]): EconoMicrostructureProfile {
  const sorted = [...bars]
    .filter((b) => Number.isFinite(b.close) && b.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const illiqSeries: Array<{ date: string; illiqPerBillionIdr: number; tradingValueBillionIdr: number }> = [];
  const illiqVals: number[] = [];
  let zeroVolCount = 0;
  let stressCount = 0;

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1].close;
    const curr = sorted[i].close;
    const vol = sorted[i].volume;
    if (vol <= 0) {
      zeroVolCount++;
      continue;
    }
    const tvIdr = curr * vol;
    const tvBillion = tvIdr / 1e9;
    const absRet = Math.abs((curr - prev) / prev);
    if (tvBillion > 1e-6) {
      // Amihud ILLIQ scaled to |Daily Return (%)| per Rp 1 Billion trading value
      const illiq = (absRet * 100) / tvBillion;
      illiqVals.push(illiq);
      illiqSeries.push({
        date: sorted[i].date,
        illiqPerBillionIdr: roundNum(illiq, 4),
        tradingValueBillionIdr: roundNum(tvBillion, 3),
      });
    }
  }

  const sortedIlliq = [...illiqVals].sort((a, b) => a - b);
  const meanIlliq = illiqVals.length > 0 ? roundNum(mean(illiqVals), 4) : null;
  const medianIlliq = sortedIlliq.length > 0 ? roundNum(quantile(sortedIlliq, 0.5), 4) : null;
  const latestIlliq = illiqVals.length > 0 ? roundNum(illiqVals[illiqVals.length - 1], 4) : null;
  const q90Illiq = sortedIlliq.length > 0 ? quantile(sortedIlliq, 0.9) : 0;
  for (const v of illiqVals) {
    if (v > Math.max(q90Illiq, (medianIlliq ?? 0) * 3)) stressCount++;
  }

  // Roll (1984) effective spread proxy: 2 * sqrt(-Cov(r_t, r_{t-1})) when autocovariance < 0
  const { returns } = computeReturnSeries(sorted, 'SIMPLE');
  let rollSpreadProxyBps: number | null = null;
  if (returns.length >= 20) {
    const m = mean(returns);
    let cov = 0;
    for (let i = 1; i < returns.length; i++) {
      cov += (returns[i] - m) * (returns[i - 1] - m);
    }
    cov /= returns.length - 1;
    rollSpreadProxyBps = cov < 0 ? roundNum(2 * Math.sqrt(-cov) * 10000, 1) : 0;
  }

  // Corwin-Schultz (2012) high-low spread proxy (clipped >= 0)
  const csSpreads: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const h1 = sorted[i - 1].high;
    const l1 = sorted[i - 1].low;
    const h2 = sorted[i].high;
    const l2 = sorted[i].low;
    if (h1 > l1 && l1 > 0 && h2 > l2 && l2 > 0) {
      const beta = Math.pow(Math.log(h1 / l1), 2) + Math.pow(Math.log(h2 / l2), 2);
      const gamma = Math.pow(Math.log(Math.max(h1, h2) / Math.min(l1, l2)), 2);
      const denom = 3 - 2 * Math.SQRT2;
      const alpha = (Math.sqrt(2 * beta) - Math.sqrt(beta)) / denom - Math.sqrt(gamma / denom);
      const s = alpha > 0 ? (2 * (Math.exp(alpha) - 1)) / (1 + Math.exp(alpha)) : 0;
      csSpreads.push(Math.max(0, Math.min(0.1, s)) * 10000);
    }
  }
  const corwinSchultzSpreadBps = csSpreads.length >= 10 ? roundNum(mean(csSpreads), 1) : null;

  let liquidityRegime: EconoMicrostructureProfile['amihudIlliquidity']['liquidityRegime'] = 'DATA_INSUFFICIENT';
  if (medianIlliq !== null) {
    if (medianIlliq < 0.05) liquidityRegime = 'LIQUID';
    else if (medianIlliq < 0.5) liquidityRegime = 'MODERATE';
    else liquidityRegime = 'STRESSED';
  }

  return {
    orderBookAvailable: false,
    orderBookStatus: 'NOT_AVAILABLE',
    orderBookDisclosure:
      'Data Order Book Level-2 (bid/ask depth, order arrival rate, cancellation rate, order flow imbalance intraday) TIDAK TERSEDIA pada dataset EOD ini. Bagian ini hanya menampilkan proxy likuiditas harian (Amihud ILLIQ, Roll & Corwin-Schultz) dan kalkulator OBI untuk input manual data L2 berlisensi.',
    amihudIlliquidity: {
      meanIlliqPerBillionIdr: meanIlliq,
      medianIlliqPerBillionIdr: medianIlliq,
      latestIlliqPerBillionIdr: latestIlliq,
      liquidityRegime,
      unitNote: 'Satuan: |Return Harian (%)| per Rp 1 Miliar nilai transaksi harian. Nilai lebih kecil = likuiditas lebih dalam.',
      series: illiqSeries.slice(-120),
    },
    rollSpreadProxyBps,
    corwinSchultzSpreadBps,
    zeroVolumeSharePct: roundNum((zeroVolCount / Math.max(1, sorted.length)) * 100, 2),
    turnoverStressEvents: stressCount,
    caveats: [
      'Proxy harian (Amihud, Roll, Corwin-Schultz) BUKAN pengganti pengukuran bid-ask spread atau market impact order book intraday.',
      'Jangan mengklaim membaca niat pelaku tertentu dari data order book karena antrean order dapat berubah atau dibatalkan seketika.',
    ],
  };
}

export function calculateOrderBookImbalance(bidDepth: number, askDepth: number): {
  valid: boolean;
  obi: number | null;
  interpretation: string;
} {
  if (!Number.isFinite(bidDepth) || !Number.isFinite(askDepth) || bidDepth < 0 || askDepth < 0 || bidDepth + askDepth <= 0) {
    return {
      valid: false,
      obi: null,
      interpretation: 'Input Bid Depth dan Ask Depth harus non-negatif dengan total > 0.',
    };
  }
  const obi = (bidDepth - askDepth) / (bidDepth + askDepth);
  return {
    valid: true,
    obi: roundNum(obi, 4),
    interpretation:
      obi > 0.25
        ? 'Antrean bid terlihat lebih tebal dibanding ask (bukan jaminan arah harga; order dapat dibatalkan).'
        : obi < -0.25
          ? 'Antrean ask terlihat lebih tebal dibanding bid (bukan jaminan arah harga; order dapat dibatalkan).'
          : 'Kedalaman bid dan ask relatif seimbang pada level yang diukur.',
  };
}

// ============================================================================
// Section 7 & 9.1: Correlation Matrix, RMT (Jacobi Eigensolver), Network & Herding
// ============================================================================

function jacobiSymmetricEigen(matrix: number[][], maxIter = 200): {
  eigenvalues: number[];
  eigenvectors: number[][];
} {
  const n = matrix.length;
  const A = matrix.map((row) => [...row]);
  const V: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))
  );

  for (let iter = 0; iter < maxIter * Math.max(1, n); iter++) {
    let p = 0;
    let q = 1;
    let maxOff = 0;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const val = Math.abs(A[i][j]);
        if (val > maxOff) {
          maxOff = val;
          p = i;
          q = j;
        }
      }
    }
    if (maxOff < 1e-8) break;

    const app = A[p][p];
    const aqq = A[q][q];
    const apq = A[p][q];
    const tau = (aqq - app) / (2 * apq);
    const t = tau >= 0 ? 1 / (tau + Math.sqrt(1 + tau * tau)) : -1 / (-tau + Math.sqrt(1 + tau * tau));
    const c = 1 / Math.sqrt(1 + t * t);
    const s = t * c;

    A[p][p] = app - t * apq;
    A[q][q] = aqq + t * apq;
    A[p][q] = 0;
    A[q][p] = 0;

    for (let r = 0; r < n; r++) {
      if (r !== p && r !== q) {
        const arp = A[r][p];
        const arq = A[r][q];
        A[r][p] = c * arp - s * arq;
        A[p][r] = A[r][p];
        A[r][q] = s * arp + c * arq;
        A[q][r] = A[r][q];
      }
    }
    for (let r = 0; r < n; r++) {
      const vrp = V[r][p];
      const vrq = V[r][q];
      V[r][p] = c * vrp - s * vrq;
      V[r][q] = s * vrp + c * vrq;
    }
  }

  const pairs = Array.from({ length: n }, (_, i) => ({
    val: Math.max(0, A[i][i]),
    vec: V.map((row) => row[i]),
  })).sort((a, b) => b.val - a.val);

  return {
    eigenvalues: pairs.map((p) => p.val),
    eigenvectors: pairs.map((p) => p.vec),
  };
}

function buildNetworkFromMatrix(
  tickers: string[],
  names: string[],
  sectors: string[],
  vols: number[],
  marketLoadings: number[],
  corrMatrix: number[][],
  threshold: number
): {
  nodes: EconoNetworkNode[];
  edges: EconoNetworkEdge[];
  density: number;
  avgClustering: number;
  modularity: number;
  communityCount: number;
} {
  const n = tickers.length;
  const edges: EconoNetworkEdge[] = [];
  const adj: Array<Array<{ to: number; w: number }>> = Array.from({ length: n }, () => []);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const r = corrMatrix[i][j];
      if (r >= threshold) {
        const dist = Math.sqrt(Math.max(0, 2 * (1 - Math.min(1, r))));
        edges.push({
          source: tickers[i],
          target: tickers[j],
          weight: roundNum(r, 4),
          distance: roundNum(dist, 4),
        });
        adj[i].push({ to: j, w: r });
        adj[j].push({ to: i, w: r });
      }
    }
  }

  // Degree, weighted degree, clustering coefficient
  const degrees = adj.map((a) => a.length);
  const strength = adj.map((a) => a.reduce((acc, e) => acc + e.w, 0));
  const adjSets = adj.map((a) => new Set(a.map((e) => e.to)));
  const clustering = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    const k = degrees[i];
    if (k < 2) continue;
    let triangles = 0;
    const nbrs = adj[i].map((e) => e.to);
    for (let a = 0; a < nbrs.length; a++) {
      for (let b = a + 1; b < nbrs.length; b++) {
        if (adjSets[nbrs[a]].has(nbrs[b])) triangles++;
      }
    }
    clustering[i] = (2 * triangles) / (k * (k - 1));
  }

  // Brandes unweighted shortest-path betweenness centrality
  const betweenness = new Array<number>(n).fill(0);
  for (let s = 0; s < n; s++) {
    const stack: number[] = [];
    const pred: number[][] = Array.from({ length: n }, () => []);
    const sigma = new Array<number>(n).fill(0);
    const dist = new Array<number>(n).fill(-1);
    sigma[s] = 1;
    dist[s] = 0;
    const queue: number[] = [s];
    while (queue.length > 0) {
      const v = queue.shift()!;
      stack.push(v);
      for (const e of adj[v]) {
        const w = e.to;
        if (dist[w] < 0) {
          queue.push(w);
          dist[w] = dist[v] + 1;
        }
        if (dist[w] === dist[v] + 1) {
          sigma[w] += sigma[v];
          pred[w].push(v);
        }
      }
    }
    const delta = new Array<number>(n).fill(0);
    while (stack.length > 0) {
      const w = stack.pop()!;
      for (const v of pred[w]) {
        delta[v] += (sigma[v] / Math.max(1, sigma[w])) * (1 + delta[w]);
      }
      if (w !== s) betweenness[w] += delta[w];
    }
  }
  const normB = n > 2 ? (n - 1) * (n - 2) : 1;
  for (let i = 0; i < n; i++) betweenness[i] /= normB;

  // Power iteration eigenvector centrality on weighted adjacency
  let ev = new Array<number>(n).fill(1 / Math.sqrt(Math.max(1, n)));
  for (let it = 0; it < 40; it++) {
    const next = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      for (const e of adj[i]) next[i] += e.w * ev[e.to];
    }
    const norm = Math.sqrt(next.reduce((a, b) => a + b * b, 0));
    if (norm <= 1e-12) break;
    ev = next.map((x) => x / norm);
  }

  // Deterministic Label Propagation community detection
  const comm = Array.from({ length: n }, (_, i) => i);
  for (let iter = 0; iter < 15; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      if (adj[i].length === 0) continue;
      const scores = new Map<number, number>();
      for (const e of adj[i]) {
        const c = comm[e.to];
        scores.set(c, (scores.get(c) ?? 0) + e.w);
      }
      let bestC = comm[i];
      let bestW = -1;
      for (const [c, w] of scores.entries()) {
        if (w > bestW || (w === bestW && c < bestC)) {
          bestW = w;
          bestC = c;
        }
      }
      if (bestC !== comm[i]) {
        comm[i] = bestC;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const uniqueComms = Array.from(new Set(comm)).sort((a, b) => a - b);
  const commRemap = new Map(uniqueComms.map((c, idx) => [c, idx + 1]));
  const finalComm = comm.map((c) => commRemap.get(c) ?? 1);

  // Compute dominant sector label per community
  const commSecCounts = new Map<number, Map<string, number>>();
  for (let i = 0; i < n; i++) {
    const cid = finalComm[i];
    const m = commSecCounts.get(cid) ?? new Map<string, number>();
    m.set(sectors[i], (m.get(sectors[i]) ?? 0) + 1);
    commSecCounts.set(cid, m);
  }
  const commLabel = new Map<number, string>();
  for (const [cid, m] of commSecCounts.entries()) {
    const topSec = [...m.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'Campuran';
    commLabel.set(cid, `Klaster ${cid} (${topSec})`);
  }

  // Modularity Q
  const twoM = Math.max(1e-9, strength.reduce((a, b) => a + b, 0));
  let qSum = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (finalComm[i] !== finalComm[j]) continue;
      const aij = i !== j && corrMatrix[i][j] >= threshold ? corrMatrix[i][j] : 0;
      qSum += aij - (strength[i] * strength[j]) / twoM;
    }
  }
  const modularity = edges.length > 0 ? Math.max(-0.5, Math.min(1, qSum / twoM)) : 0;

  const nodes: EconoNetworkNode[] = tickers.map((t, i) => ({
    ticker: t,
    name: names[i],
    sector: sectors[i],
    degree: degrees[i],
    weightedDegree: roundNum(strength[i], 3),
    betweennessCentrality: roundNum(betweenness[i], 4),
    eigenvectorCentrality: roundNum(ev[i], 4),
    clusteringCoefficient: roundNum(clustering[i], 4),
    communityId: finalComm[i],
    communityLabel: commLabel.get(finalComm[i]) ?? `Klaster ${finalComm[i]}`,
    annualizedVolPct: roundNum(vols[i], 2),
    marketModeLoading: roundNum(marketLoadings[i] ?? 0, 4),
  }));

  const maxEdges = (n * (n - 1)) / 2;
  const density = maxEdges > 0 ? edges.length / maxEdges : 0;

  return {
    nodes,
    edges,
    density: roundNum(density, 4),
    avgClustering: roundNum(mean(clustering), 4),
    modularity: roundNum(modularity, 4),
    communityCount: uniqueComms.length,
  };
}

export function analyzeCorrelationRmtAndNetwork(params: {
  stocks: EconoStockSeriesInput[];
  corrMethod?: EconoCorrMethod;
  edgeThreshold?: number;
  rollingWindow?: number;
  returnType?: EconoReturnType;
}): EconoCorrelationRmtNetworkResult {
  const corrMethod = params.corrMethod ?? 'PEARSON';
  const edgeThreshold = Math.max(0.1, Math.min(0.9, params.edgeThreshold ?? 0.35));
  const rollingWindow = Math.max(20, Math.min(120, params.rollingWindow ?? 45));
  const returnType = params.returnType ?? 'LOG';

  // Filter strictly tradable equities with sufficient bars
  const validStocks = params.stocks
    .filter((s) => isEconophysicsEquityTicker(s.ticker, s.assetType, false).valid && s.bars.length >= 45)
    .slice(0, 28);

  // Synchronize common return dates across selected stock universe
  const stockReturnMaps = validStocks.map((s) => {
    const rs = computeReturnSeries(s.bars, returnType);
    const map = new Map<string, number>();
    rs.dates.forEach((d, i) => map.set(d, rs.returns[i]));
    return { stock: s, map, dates: rs.dates };
  });

  // Collect dates where at least 80% of universe has observations, then intersect
  const dateCounts = new Map<string, number>();
  for (const item of stockReturnMaps) {
    for (const d of item.dates) {
      dateCounts.set(d, (dateCounts.get(d) ?? 0) + 1);
    }
  }
  const minRequired = Math.max(2, Math.ceil(stockReturnMaps.length * 0.85));
  const commonDates = [...dateCounts.entries()]
    .filter(([, cnt]) => cnt >= minRequired)
    .map(([d]) => d)
    .sort((a, b) => a.localeCompare(b));

  // Keep only stocks that cover >= 90% of commonDates
  const syncedStocks = stockReturnMaps.filter((item) => {
    let hit = 0;
    for (const d of commonDates) if (item.map.has(d)) hit++;
    return hit >= Math.max(25, Math.floor(commonDates.length * 0.9));
  });

  const N = syncedStocks.length;
  const T = commonDates.length;
  const tickers = syncedStocks.map((s) => s.stock.ticker.toUpperCase());
  const names = syncedStocks.map((s) => s.stock.name);
  const sectors = syncedStocks.map((s) => s.stock.sector || 'Lainnya');

  const returnMatrix: number[][] = syncedStocks.map((item) =>
    commonDates.map((d) => item.map.get(d) ?? 0)
  );
  const vols = returnMatrix.map((arr) => stdSample(arr) * Math.sqrt(252) * 100);

  // Full Correlation Matrix
  const corrMatrix: number[][] = Array.from({ length: N }, (_, i) =>
    Array.from({ length: N }, (_, j) => (i === j ? 1 : 0))
  );
  for (let i = 0; i < N; i++) {
    for (let j = i + 1; j < N; j++) {
      const r = roundNum(computeCorr(returnMatrix[i], returnMatrix[j], corrMethod), 4);
      corrMatrix[i][j] = r;
      corrMatrix[j][i] = r;
    }
  }

  // Random Matrix Theory (Marchenko-Pastur)
  const { eigenvalues, eigenvectors } = N >= 2 ? jacobiSymmetricEigen(corrMatrix) : { eigenvalues: [], eigenvectors: [] };
  const qRatio = T > 0 ? N / T : 0.5;
  const lambdaMaxRaw = Math.pow(1 + Math.sqrt(Math.max(1e-6, qRatio)), 2);
  const lambdaMinRaw = Math.pow(Math.max(0, 1 - Math.sqrt(Math.max(1e-6, qRatio))), 2);
  // Adjust sigma^2 for non-noise market mode (Laloux et al. 1999)
  const topEig = eigenvalues[0] ?? 1;
  const sigmaSq = N > 1 ? Math.max(0.25, 1 - topEig / N) : 1;
  const lambdaMaxMp = sigmaSq * lambdaMaxRaw;
  const lambdaMinMp = sigmaSq * lambdaMinRaw;

  const totalVar = Math.max(1e-9, eigenvalues.reduce((a, b) => a + b, 0));
  const eigenSpectrum: EconoRmtEigenSpectrumPoint[] = eigenvalues.map((ev, idx) => {
    let classification: EconoRmtEigenSpectrumPoint['classification'] = 'NOISE_BULK';
    if (idx === 0 && ev > lambdaMaxMp) classification = 'MARKET_MODE';
    else if (ev > lambdaMaxMp) classification = 'SECTOR_MODE';
    else if (ev < lambdaMinMp) classification = 'SUB_NOISE';
    return {
      index: idx + 1,
      eigenvalue: roundNum(ev, 4),
      varianceExplainedPct: roundNum((ev / totalVar) * 100, 2),
      classification,
    };
  });

  const marketModeVariancePct = eigenSpectrum[0]?.classification === 'MARKET_MODE' ? eigenSpectrum[0].varianceExplainedPct : 0;
  const sectorModesVariancePct = roundNum(
    eigenSpectrum.filter((e) => e.classification === 'SECTOR_MODE').reduce((a, b) => a + b.varianceExplainedPct, 0),
    2
  );
  const noiseBulkVariancePct = roundNum(Math.max(0, 100 - marketModeVariancePct - sectorModesVariancePct), 2);
  const eigenvaluesAboveMp = eigenSpectrum.filter((e) => e.classification === 'MARKET_MODE' || e.classification === 'SECTOR_MODE').length;

  // Marchenko-Pastur theoretical density vs empirical histogram
  const mpCurve: EconoMarchenkoPasturPoint[] = [];
  const maxLamPlot = Math.max(lambdaMaxMp * 1.4, (eigenvalues[1] ?? lambdaMaxMp) * 1.15);
  const steps = 28;
  const stepW = Math.max(0.05, maxLamPlot / steps);
  for (let i = 0; i < steps; i++) {
    const lam = (i + 0.5) * stepW;
    let theo = 0;
    if (lam > lambdaMinMp && lam < lambdaMaxMp && qRatio > 1e-6) {
      theo = Math.sqrt(Math.max(0, (lambdaMaxMp - lam) * (lam - lambdaMinMp))) / (2 * Math.PI * sigmaSq * qRatio * lam);
    }
    const empCount = eigenvalues.filter((ev) => ev >= i * stepW && ev < (i + 1) * stepW).length;
    mpCurve.push({
      lambda: roundNum(lam, 3),
      theoreticalDensity: roundNum(theo, 4),
      empiricalDensity: roundNum(empCount / Math.max(1, N * stepW), 4),
    });
  }

  const marketLoadings = eigenvectors[0] ?? new Array<number>(N).fill(0);

  // Build Stock Network
  const builtNet = buildNetworkFromMatrix(
    tickers,
    names,
    sectors,
    vols,
    marketLoadings,
    corrMatrix,
    edgeThreshold
  );

  // Threshold Sensitivity Audit
  const thresholdSensitivity = [0.25, 0.35, 0.45, 0.55].map((th) => {
    const testNet = buildNetworkFromMatrix(tickers, names, sectors, vols, marketLoadings, corrMatrix, th);
    const topNode = [...testNet.nodes].sort((a, b) => b.eigenvectorCentrality - a.eigenvectorCentrality)[0];
    return {
      threshold: th,
      edgeCount: testNet.edges.length,
      density: testNet.density,
      topCentralTicker: topNode?.ticker ?? 'N/A',
      communityCount: testNet.communityCount,
    };
  });

  // Dynamic Rolling Network Stability & Cross-Sectional Herding (CSAD / CSSD, Section 9.1)
  const dynamicStabilitySeries: EconoCorrelationRmtNetworkResult['network']['dynamicStabilitySeries'] = [];
  const herdingSeries: EconoHerdingCrossSection['series'] = [];
  const csadAll: number[] = [];
  const cssdAll: number[] = [];
  const mktRetAll: number[] = [];

  for (let t = 0; t < T; t++) {
    const crossRets = returnMatrix.map((row) => row[t] * 100);
    const rm = mean(crossRets);
    const csad = mean(crossRets.map((r) => Math.abs(r - rm)));
    const cssd = stdSample(crossRets);
    csadAll.push(csad);
    cssdAll.push(cssd);
    mktRetAll.push(rm);
  }

  // Rolling correlation & network density checkpoints
  const stepRoll = Math.max(1, Math.floor((T - rollingWindow) / 30));
  const rollingAvgCorrs: number[] = [];
  for (let end = rollingWindow; end <= T; end += stepRoll) {
    let sumR = 0;
    let pairsCnt = 0;
    let aboveTh = 0;
    const subMat: number[][] = Array.from({ length: N }, (_, i) =>
      Array.from({ length: N }, (_, j) => (i === j ? 1 : 0))
    );
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const r = pearsonCorr(
          returnMatrix[i].slice(end - rollingWindow, end),
          returnMatrix[j].slice(end - rollingWindow, end)
        );
        subMat[i][j] = r;
        subMat[j][i] = r;
        sumR += r;
        pairsCnt++;
        if (r >= edgeThreshold) aboveTh++;
      }
    }
    const avgCorr = pairsCnt > 0 ? sumR / pairsCnt : 0;
    rollingAvgCorrs.push(avgCorr);
    const dens = pairsCnt > 0 ? aboveTh / pairsCnt : 0;
    const maxEig = N >= 2 ? jacobiSymmetricEigen(subMat, 40).eigenvalues[0] ?? 1 : 1;
    dynamicStabilitySeries.push({
      date: commonDates[end - 1],
      avgCorr: roundNum(avgCorr, 4),
      density: roundNum(dens, 4),
      maxEigenvalue: roundNum(maxEig, 3),
    });
    herdingSeries.push({
      date: commonDates[end - 1],
      csadPct: roundNum(mean(csadAll.slice(Math.max(0, end - 10), end)), 3),
      marketReturnPct: roundNum(mktRetAll[end - 1] ?? 0, 3),
      avgPairwiseCorr: roundNum(avgCorr, 4),
    });
  }

  // Chang, Cheng & Khorana (2000) CSAD Herding Regression: CSAD_t = a + g1*|R_m,t| + g2*(R_m,t)^2
  // Negative and statistically significant g2 is consistent with cross-sectional herding
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  let s4 = 0;
  let sy = 0;
  let sxy = 0;
  let sx2y = 0;
  for (let i = 0; i < T; i++) {
    const x = Math.abs(mktRetAll[i]);
    const x2 = x * x;
    const y = csadAll[i];
    s1 += x;
    s2 += x2;
    s3 += x2 * x;
    s4 += x2 * x2;
    sy += y;
    sxy += x * y;
    sx2y += x2 * y;
  }
  // Solve 3x3 normal equations via Cramer's rule
  const det3 = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

  const M = [
    [T, s1, s2],
    [s1, s2, s3],
    [s2, s3, s4],
  ];
  const D = det3(M);
  let gamma2 = 0;
  let tStatG2 = 0;
  if (Math.abs(D) > 1e-9 && T > 25) {
    const a0 = det3([
      [sy, s1, s2],
      [sxy, s2, s3],
      [sx2y, s3, s4],
    ]) / D;
    const g1 = det3([
      [T, sy, s2],
      [s1, sxy, s3],
      [s2, sx2y, s4],
    ]) / D;
    gamma2 = det3([
      [T, s1, sy],
      [s1, s2, sxy],
      [s2, s3, sx2y],
    ]) / D;
    let rss = 0;
    for (let i = 0; i < T; i++) {
      const x = Math.abs(mktRetAll[i]);
      const pred = a0 + g1 * x + gamma2 * x * x;
      rss += Math.pow(csadAll[i] - pred, 2);
    }
    const se2 = rss / Math.max(1, T - 3);
    const cof22 = M[0][0] * M[1][1] - M[0][1] * M[1][0];
    const varG2 = Math.max(1e-12, se2 * (cof22 / D));
    tStatG2 = gamma2 / Math.sqrt(varG2);
  }

  let evidenceStatus: EconoHerdingCrossSection['evidenceStatus'] = 'NO_CLEAR_HERDING';
  if (gamma2 < -0.015 && tStatG2 < -1.96) evidenceStatus = 'HERDING_INDICATION';
  else if (gamma2 < 0 && tStatG2 < -1.0) evidenceStatus = 'INCONCLUSIVE';

  return {
    asOf: new Date().toISOString(),
    universeCount: N,
    syncedObservations: T,
    periodStart: commonDates[0] ?? '',
    periodEnd: commonDates[T - 1] ?? '',
    corrMethod,
    edgeThreshold,
    rollingWindow,
    tickers,
    sectors,
    correlationMatrix: corrMatrix,
    rmt: {
      qRatioNOverT: roundNum(qRatio, 4),
      sigmaSq: roundNum(sigmaSq, 4),
      lambdaMinMp: roundNum(lambdaMinMp, 4),
      lambdaMaxMp: roundNum(lambdaMaxMp, 4),
      eigenvaluesAboveMp,
      marketModeVariancePct,
      sectorModesVariancePct,
      noiseBulkVariancePct,
      eigenSpectrum,
      mpDensityCurve: mpCurve,
      assumptions: [
        `Marchenko-Pastur benchmark dihitung dengan rasio Q = N/T = ${N}/${T} (${qRatio.toFixed(3)}) dan penyesuaian varians noise σ² = ${sigmaSq.toFixed(3)}.`,
        'Asumsi RMT klasik mengasumsikan return i.i.d. bervarians hingga; fat tails dan volatilitas berubah dapat menggeser tepi spektrum.',
        'Eigenvalue di atas λ_+ mengindikasikan struktur kolektif (market/sector mode), bukan bukti kausalitas ekonomi absolut.',
      ],
    },
    network: {
      edgeDefinition: `Edge dibuat jika korelasi ${corrMethod} ≥ ${edgeThreshold.toFixed(2)} (sparse correlation network; jarak Mantegna d = √(2(1-ρ))).`,
      nodeCount: builtNet.nodes.length,
      edgeCount: builtNet.edges.length,
      networkDensity: builtNet.density,
      avgClusteringCoefficient: builtNet.avgClustering,
      modularity: builtNet.modularity,
      communityCount: builtNet.communityCount,
      nodes: builtNet.nodes,
      edges: builtNet.edges,
      dynamicStabilitySeries,
      thresholdSensitivity,
      causationWarning:
        'Keterhubungan jaringan dan centrality tinggi mencerminkan ko-pergerakan statistik, BUKAN bukti bahwa satu saham menyebabkan pergerakan saham lain.',
    },
    herding: {
      csadMean: roundNum(mean(csadAll), 3),
      csadRecent20d: roundNum(mean(csadAll.slice(-20)), 3),
      cssdMean: roundNum(mean(cssdAll), 3),
      herdingGamma2Coeff: roundNum(gamma2, 5),
      herdingTStat: roundNum(tStatG2, 3),
      evidenceStatus,
      correlationConvergenceRecent: roundNum(rollingAvgCorrs[rollingAvgCorrs.length - 1] ?? 0, 4),
      correlationBaseline: roundNum(mean(rollingAvgCorrs), 4),
      alternativeExplanations: [
        'Faktor pasar bersama (kebijakan suku bunga BI, nilai tukar Rupiah, atau aliran dana asing serentak)',
        'Berita makroekonomi atau regulasi sektoral yang secara rasional menggerakkan banyak saham sekaligus',
        'Sensitivitas uji CSAD terhadap komposisi universe dan saham berkapitalisasi besar',
      ],
      series: herdingSeries,
    },
  };
}

// ============================================================================
// Section 11: Agent-Based Modeling (ABM) Market Simulator
// ============================================================================

export const DEFAULT_ABM_PARAMS: EconoAbmParams = {
  steps: 240,
  seed: 202612,
  initialPrice: 5000,
  fundamentalValue: 5000,
  fundamentalistWeight: 0.25,
  chartistWeight: 0.25,
  noiseTraderWeight: 0.2,
  liquidityProviderWeight: 0.12,
  institutionalWeight: 0.1,
  marketMakerWeight: 0.08,
  transactionCostBps: 20,
  liquidityDepth: 1.0,
  informationShockStd: 0.009,
  herdingIntensity: 0.35,
};

export function runAgentBasedSimulation(rawParams?: Partial<EconoAbmParams>): EconoAbmResult {
  const params: EconoAbmParams = {
    ...DEFAULT_ABM_PARAMS,
    ...(rawParams ?? {}),
    steps: Math.max(60, Math.min(600, Math.round(rawParams?.steps ?? DEFAULT_ABM_PARAMS.steps))),
    seed: Math.round(rawParams?.seed ?? DEFAULT_ABM_PARAMS.seed),
  };

  const wSum = Math.max(
    1e-6,
    params.fundamentalistWeight +
      params.chartistWeight +
      params.noiseTraderWeight +
      params.liquidityProviderWeight +
      params.institutionalWeight +
      params.marketMakerWeight
  );

  const wf = params.fundamentalistWeight / wSum;
  const wc = params.chartistWeight / wSum;
  const wn = params.noiseTraderWeight / wSum;
  const wlp = params.liquidityProviderWeight / wSum;
  const wi = params.institutionalWeight / wSum;
  const wmm = params.marketMakerWeight / wSum;

  const randNorm = createGaussianRng(params.seed);

  let price = params.initialPrice;
  let fundVal = params.fundamentalValue;
  const prices: number[] = [price];
  const returns: number[] = [];
  const series: EconoAbmResult['series'] = [];
  let herdingFraction = wc;
  let instMomentum = 0;

  let sumAbsFund = 0;
  let sumAbsChart = 0;
  let sumAbsNoise = 0;
  let sumAbsLp = 0;
  let sumAbsInst = 0;
  let sumAbsMm = 0;

  for (let step = 1; step <= params.steps; step++) {
    // Information arrival shifts latent fundamental value
    const infoShock = randNorm() * params.informationShockStd;
    fundVal = Math.max(50, fundVal * Math.exp(infoShock));

    const prevPrice = prices[prices.length - 1];
    const maShort = mean(prices.slice(-Math.min(5, prices.length)));
    const maLong = mean(prices.slice(-Math.min(20, prices.length)));
    const trendSignal = Math.log(Math.max(1e-6, maShort / Math.max(1e-6, maLong)));
    const mispricing = Math.log(Math.max(1e-6, fundVal / Math.max(1e-6, prevPrice)));

    // Adaptive herding feedback between chartists and sentiment
    const recentVol = returns.length >= 10 ? stdSample(returns.slice(-10)) : 0.01;
    herdingFraction = Math.max(
      0.05,
      Math.min(0.85, wc + params.herdingIntensity * Math.tanh(Math.abs(trendSignal) * 18 + recentVol * 22))
    );

    // 6 agent archetypes generating order flow
    const dFund = wf * (1.8 * mispricing);
    const dChart = herdingFraction * (2.6 * trendSignal);
    const dNoise = wn * (randNorm() * 0.018);
    // Institutional-like agent slices large multi-step risk-bounded orders
    instMomentum = 0.72 * instMomentum + 0.28 * (mispricing * 0.6 + randNorm() * 0.008);
    const dInst = wi * Math.max(-0.04, Math.min(0.04, instMomentum * 1.4));
    // Liquidity provider & market maker absorb order imbalance and widen spread under stress
    const rawDemand = dFund + dChart + dNoise + dInst;
    const dLp = -wlp * rawDemand * 0.55;
    const dMm = -wmm * rawDemand * 0.65;

    sumAbsFund += Math.abs(dFund);
    sumAbsChart += Math.abs(dChart);
    sumAbsNoise += Math.abs(dNoise);
    sumAbsLp += Math.abs(dLp);
    sumAbsInst += Math.abs(dInst);
    sumAbsMm += Math.abs(dMm);

    const netOrderFlow = rawDemand + dLp + dMm;
    const spreadBps = Math.max(
      5,
      params.transactionCostBps + (Math.abs(netOrderFlow) * 900 + recentVol * 1400) / Math.max(0.25, params.liquidityDepth)
    );
    const costDrag = Math.sign(netOrderFlow) * (spreadBps / 10000) * 0.15;
    const impact = (netOrderFlow - costDrag) / Math.max(0.25, params.liquidityDepth);
    // Volatility-modulated jump component (feedback loop)
    const logRet = Math.max(-0.18, Math.min(0.18, impact + randNorm() * (0.004 + recentVol * 0.32)));

    price = Math.max(50, prevPrice * Math.exp(logRet));
    prices.push(price);
    returns.push(logRet);

    const rollVolPct = returns.length >= 10 ? stdSample(returns.slice(-10)) * Math.sqrt(252) * 100 : Math.abs(logRet) * Math.sqrt(252) * 100;

    series.push({
      step,
      price: roundNum(price, 2),
      fundamentalValue: roundNum(fundVal, 2),
      logReturnPct: roundNum(logRet * 100, 3),
      rollingVolPct: roundNum(rollVolPct, 2),
      orderImbalance: roundNum(Math.max(-1, Math.min(1, netOrderFlow * 25)), 3),
      herdingFraction: roundNum(herdingFraction, 3),
      spreadBps: roundNum(spreadBps, 1),
    });
  }

  const pctRets = returns.map((r) => r * 100);
  const m = mean(pctRets);
  const s = Math.max(1e-9, stdSample(pctRets));
  let m3 = 0;
  let m4 = 0;
  for (const r of pctRets) {
    const z = (r - m) / s;
    m3 += z * z * z;
    m4 += z * z * z * z;
  }
  const skew = m3 / Math.max(1, pctRets.length);
  const exKurt = m4 / Math.max(1, pctRets.length) - 3;
  const lag1AbsAcf = autocorrelation(pctRets.map((x) => Math.abs(x)), 1);

  let pk = prices[0];
  let maxDd = 0;
  for (const p of prices) {
    if (p > pk) pk = p;
    const dd = pk > 0 ? ((p - pk) / pk) * 100 : 0;
    if (dd < maxDd) maxDd = dd;
  }

  const totalFlowAbs = Math.max(1e-9, sumAbsFund + sumAbsChart + sumAbsNoise + sumAbsLp + sumAbsInst + sumAbsMm);

  return {
    dataLabel: 'SIMULASI_ABM_BUKAN_DATA_AKTUAL',
    disclaimer:
      'OUTPUT SIMULASI AGENT-BASED MODELING (ABM): Bukan data pasar aktual dan bukan ramalan perilaku investor nyata. Hasil sepenuhnya bergantung pada aturan agen, parameter likuiditas, dan random seed simulasi.',
    params,
    series,
    stylizedFactComparison: {
      simulatedMeanReturnPct: roundNum(m, 4),
      simulatedStdPct: roundNum(s, 4),
      simulatedSkewness: roundNum(skew, 3),
      simulatedExcessKurtosis: roundNum(exKurt, 3),
      simulatedLag1AbsAcf: roundNum(lag1AbsAcf, 3),
      simulatedMaxDrawdownPct: roundNum(maxDd, 2),
      simulatedAvgSpreadBps: roundNum(mean(series.map((x) => x.spreadBps)), 1),
      fatTailsEmerged: exKurt > 1.0,
      volClusteringEmerged: lag1AbsAcf > 0.12,
    },
    agentSummary: [
      {
        agentType: 'Fundamentalist',
        weightPct: roundNum(wf * 100, 1),
        behavioralRule: 'Membandingkan harga pasar terhadap estimasi nilai fundamental laten.',
        avgOrderSharePct: roundNum((sumAbsFund / totalFlowAbs) * 100, 1),
      },
      {
        agentType: 'Chartist / Trend Follower',
        weightPct: roundNum(wc * 100, 1),
        behavioralRule: 'Mengikuti tren MA pendek vs panjang dengan umpan balik herding adaptif.',
        avgOrderSharePct: roundNum((sumAbsChart / totalFlowAbs) * 100, 1),
      },
      {
        agentType: 'Noise Trader',
        weightPct: roundNum(wn * 100, 1),
        behavioralRule: 'Menghasilkan aliran order stokastik independen dari nilai fundamental.',
        avgOrderSharePct: roundNum((sumAbsNoise / totalFlowAbs) * 100, 1),
      },
      {
        agentType: 'Liquidity Provider',
        weightPct: roundNum(wlp * 100, 1),
        behavioralRule: 'Menyerap sebagian ketidakseimbangan order dengan kapasitas kedalaman terbatas.',
        avgOrderSharePct: roundNum((sumAbsLp / totalFlowAbs) * 100, 1),
      },
      {
        agentType: 'Institutional-like Agent',
        weightPct: roundNum(wi * 100, 1),
        behavioralRule: 'Memecah eksekusi order besar lintas langkah dengan batas risiko terukur.',
        avgOrderSharePct: roundNum((sumAbsInst / totalFlowAbs) * 100, 1),
      },
      {
        agentType: 'Market Maker',
        weightPct: roundNum(wmm * 100, 1),
        behavioralRule: 'Menyediakan kuotasi dua arah dan memperlebar spread saat volatilitas melonjak.',
        avgOrderSharePct: roundNum((sumAbsMm / totalFlowAbs) * 100, 1),
      },
    ],
  };
}

// ============================================================================
// Section 12: Complete Single-Stock Research Report Builder
// ============================================================================

export function buildSingleStockEconophysicsReport(params: {
  stock: EconoStockSeriesInput;
  benchmarkBars?: EconoOhlcvBar[];
  returnType?: EconoReturnType;
  networkPeerMeta?: {
    communityLabel?: string;
    eigenvectorCentrality?: number;
    peerCorrAvg?: number;
    herdingStatus?: string;
  };
}): EconoSingleStockReport {
  const returnType = params.returnType ?? 'LOG';
  const audit = auditEconophysicsData({ stock: params.stock, frequency: '1D' });
  const distribution = analyzeDistributionAndStylizedFacts(params.stock.bars, returnType);
  const scaling = analyzeScalingAndComplexity({
    bars: params.stock.bars,
    benchmarkBars: params.benchmarkBars,
    returnType,
  });
  const regime = analyzeRegimeAndInstability({
    bars: params.stock.bars,
    benchmarkBars: params.benchmarkBars,
    returnType,
  });
  const microstructure = analyzeMicrostructureProxies(params.stock.bars);

  const createdAt = new Date().toISOString();
  const experimentId = `ECONO-${audit.ticker}-${deterministicHash(`${audit.datasetVersion}:${returnType}:${createdAt.slice(0, 13)}`).slice(0, 8)}`;

  const peerCorrText =
    params.networkPeerMeta?.peerCorrAvg !== undefined
      ? params.networkPeerMeta.peerCorrAvg.toFixed(3)
      : 'NOT AVAILABLE (jalankan tab Correlation & Network untuk peer cross-section)';
  const communityText = params.networkPeerMeta?.communityLabel ?? 'NOT AVAILABLE';
  const centralityText =
    params.networkPeerMeta?.eigenvectorCentrality !== undefined
      ? params.networkPeerMeta.eigenvectorCentrality.toFixed(4)
      : 'NOT AVAILABLE';
  const herdingText = params.networkPeerMeta?.herdingStatus ?? 'NOT AVAILABLE (butuh cross-section universe)';

  const keyFindings = [
    `Distribusi return (${returnType}) memiliki skewness ${distribution.skewness.toFixed(3)}, excess kurtosis ${distribution.excessKurtosis.toFixed(2)}, dan klasifikasi ekor ${distribution.tailClassification} (${distribution.ksRejectsNormal5Pct ? 'menolak normalitas Gaussian pada α=5%' : 'tidak menolak Gaussian secara kuat pada α=5%'}).`,
    `Volatility clustering ${distribution.volatilityClustering.clusteringDetected ? 'TERDETEKSI' : 'LEMAAH/TIDAK DOMINAN'} (ACF |r| lag-1 = ${distribution.volatilityClustering.lag1AbsReturnAcf.toFixed(3)}, lag-5 = ${distribution.volatilityClustering.lag5AbsReturnAcf.toFixed(3)}).`,
    scaling.hurstConsensus !== null
      ? `Estimasi Hurst konsensus (DFA/DMA/R-S) = ${scaling.hurstConsensus.toFixed(3)} ± ${scaling.hurstUncertaintyBand?.toFixed(3) ?? '0.050'} (${scaling.hurstInterpretation}); Permutation Entropy = ${scaling.entropy.permutationEntropyOrder3?.toFixed(3) ?? 'NOT AVAILABLE'}.`
      : 'Estimasi Hurst/DFA: NOT AVAILABLE (sampel kurang dari 50 observasi).',
    `Rezim statistik terkini: ${regime.currentRegime} (stabilitas rezim ${regime.regimeStabilityPct.toFixed(1)}%), status anomali bubble-like: ${regime.bubbleDynamics.status}.`,
  ];

  const limitations = [
    ...audit.issues,
    ...(audit.sampleWarning ? [audit.sampleWarning] : []),
    'Data frekuensi harian (EOD) tidak memadai untuk analisis order book mikrostruktur atau dinamika tick-by-tick.',
    'Seluruh temuan statistik (Hurst, multifraktal, entropi, korelasi, rezim) bersifat riset deskriptif/struktural dan BUKAN sinyal BUY/SELL otomatis.',
  ];

  const researchConclusion = !audit.isFitForResearch
    ? 'DATA INSUFFICIENT — Data tidak memadai atau di luar cakupan instrumen saham untuk kesimpulan riset.'
    : `Profil ekonofisika ${audit.ticker} menunjukkan karakter ${distribution.tailClassification} dengan volatilitas tahunan ${distribution.annualizedVolPct.toFixed(1)}% pada rezim ${regime.currentRegime}. Gunakan hasil ini untuk kalibrasi pemahaman risiko ekor dan kestabilan struktur, bukan sebagai sinyal eksekusi otomatis.`;

  const structuredTextReport = [
    'IDENTITAS',
    `Ticker: ${audit.ticker}`,
    `Exchange: ${audit.exchange}`,
    `Periode: ${audit.periodStart ?? 'NOT AVAILABLE'} s.d. ${audit.periodEnd ?? 'NOT AVAILABLE'} (${audit.totalBars} bar)`,
    `Timeframe: ${audit.frequency}`,
    `Data timestamp: ${audit.marketTimestamp ?? 'NOT AVAILABLE'}`,
    `Data source: ${audit.sourceName}`,
    `Data quality status: ${audit.dataStatus} (${audit.datasetVersion})`,
    '',
    'STATISTICAL PROFILE',
    `Return distribution: ${returnType} mean ${distribution.meanPct.toFixed(3)}% · std ${distribution.stdPct.toFixed(3)}% · ann.vol ${distribution.annualizedVolPct.toFixed(2)}%`,
    `Skewness: ${distribution.skewness.toFixed(4)}`,
    `Kurtosis: ${distribution.kurtosis.toFixed(4)} (excess ${distribution.excessKurtosis.toFixed(4)})`,
    `Tail behavior: ${distribution.tailClassification} · Hill α = ${distribution.hillTailIndexAlpha ?? 'NOT AVAILABLE'} · |Z|>=3 = ${distribution.tailExceedance3SigmaPct.toFixed(2)}% (Gaussian 0.27%)`,
    `Volatility clustering: ${distribution.volatilityClustering.clusteringDetected ? 'TERDETEKSI' : 'LEMAH'} · ACF(|r|,1)=${distribution.volatilityClustering.lag1AbsReturnAcf.toFixed(3)} · ACF(|r|,5)=${distribution.volatilityClustering.lag5AbsReturnAcf.toFixed(3)}`,
    `Autocorrelation: ACF(r,1)=${distribution.acfSeries[0]?.returnAcf.toFixed(3) ?? 'NOT AVAILABLE'} · PACF(1)=${distribution.acfSeries[0]?.pacf.toFixed(3) ?? 'NOT AVAILABLE'}`,
    `Hurst / DFA result: DFA=${scaling.hurstDfa ?? 'NOT AVAILABLE'} · DMA=${scaling.hurstDma ?? 'NOT AVAILABLE'} · R/S=${scaling.hurstRs ?? 'NOT AVAILABLE'} (${scaling.hurstInterpretation})`,
    `Entropy / complexity: PermEn=${scaling.entropy.permutationEntropyOrder3 ?? 'NOT AVAILABLE'} · Shannon=${scaling.entropy.shannonEntropyBits ?? 'NOT AVAILABLE'} bits · LZ=${scaling.entropy.lempelZivComplexity ?? 'NOT AVAILABLE'}`,
    '',
    'DEPENDENCY PROFILE',
    `Correlation to benchmark: ${regime.contagionProfile.benchmarkCorrFull ?? 'NOT AVAILABLE'} (60H terakhir: ${regime.contagionProfile.benchmarkCorrRecent60d ?? 'NOT AVAILABLE'})`,
    `Peer correlation: ${peerCorrText}`,
    `Network community: ${communityText}`,
    `Centrality: ${centralityText}`,
    `Rolling correlation shift: ${regime.contagionProfile.rollingCorrShift ?? 'NOT AVAILABLE'}`,
    '',
    'MARKET REGIME',
    `Current regime: ${regime.currentRegime}`,
    `Regime probability: ${regime.regimeProbabilities[regime.currentRegime]?.toFixed(2) ?? 'NOT AVAILABLE'} (frekuensi 20H terakhir)`,
    `Regime stability: ${regime.regimeStabilityPct.toFixed(1)}%`,
    `Change-point status: ${regime.changePoints.length} kandidat terdeteksi (${regime.changePoints[regime.changePoints.length - 1]?.date ?? 'tidak ada'})`,
    '',
    'RISK & ANOMALY',
    `Extreme-return profile: Q01=${distribution.quantilesPct.q01.toFixed(2)}% · Q99=${distribution.quantilesPct.q99.toFixed(2)}% · MaxDD=${distribution.gainLossAsymmetry.maxDrawdownPct.toFixed(2)}%`,
    `Liquidity condition: ${microstructure.amihudIlliquidity.liquidityRegime} (Amihud median=${microstructure.amihudIlliquidity.medianIlliqPerBillionIdr ?? 'NOT AVAILABLE'} | Order Book L2: NOT AVAILABLE)`,
    `Bubble-like anomaly: ${regime.bubbleDynamics.status} (Z-trend=${regime.bubbleDynamics.priceDeviationFromTrendZ.toFixed(2)}, VolRatio=${regime.bubbleDynamics.abnormalVolumeRatio}x)`,
    `Herding evidence: ${herdingText}`,
    `Contagion exposure: Downside co-movement vs IHSG = ${regime.contagionProfile.downsideTailCoMovementPct ?? 'NOT AVAILABLE'}%`,
    '',
    'INTERPRETATION',
    `Key findings: ${keyFindings.join(' ')}`,
    `Alternative explanations: Faktor makroekonomi bersama, aksi korporasi, perubahan likuiditas, serta sensitivitas ukuran sampel.`,
    `Limitations: ${limitations.join(' | ')}`,
    `Research conclusion: ${researchConclusion}`,
  ].join('\n');

  return {
    experimentId,
    datasetVersion: audit.datasetVersion,
    createdAt,
    dataLabel: 'DATA_AKTUAL_RISET',
    audit,
    distribution,
    scaling,
    regime,
    microstructure,
    structuredTextReport,
    researchConclusion,
    limitations,
  };
}

export function createEconoAuditEntry(
  actor: string,
  service: EconoAuditLogEntry['service'],
  action: string,
  detail: string,
  meta?: { tickerOrUniverse?: string | null; experimentId?: string | null }
): EconoAuditLogEntry {
  const ts = new Date().toISOString();
  return {
    id: `EAUD-${deterministicHash(`${ts}:${service}:${action}:${detail}`).slice(0, 8)}`,
    timestamp: ts,
    actor,
    service,
    action,
    tickerOrUniverse: meta?.tickerOrUniverse ?? null,
    experimentId: meta?.experimentId ?? null,
    detail,
  };
}
