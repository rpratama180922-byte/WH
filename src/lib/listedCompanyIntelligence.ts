import type { StockSummary } from '../context/TerminalContext.tsx';

export type ValuationMetric = 'PER' | 'PBV' | 'EV_EBITDA';
export type QualityXAxis = 'ROE' | 'ROIC';
export type QualityYAxis = 'REVENUE_GROWTH' | 'EPS_GROWTH';

export interface BeeswarmPoint {
  symbol: string;
  name: string;
  sectorName: string;
  value: number;
  percentile: number; // 0-100 within sector sample
  isOutlier: boolean;
  isNegativeEarnings: boolean;
  missingReason: string | null;
}

export interface BeeswarmDistribution {
  metric: ValuationMetric;
  sector: string;
  sampleSize: number;
  missingCount: number;
  negativeExcludedCount: number;
  median: number | null;
  q1: number | null;
  q3: number | null;
  min: number | null;
  max: number | null;
  points: BeeswarmPoint[];
  methodology: string;
}

export interface QualityPoint {
  symbol: string;
  name: string;
  sectorName: string;
  x: number | null;
  y: number | null;
  marketCap: number | null;
  leverageClass: 'LOW' | 'MODERATE' | 'HIGH' | 'NO_DATA';
  qualityClass: 'HIGH_QUALITY' | 'PROFITABLE' | 'WEAK' | 'LOSS_MAKING' | 'NO_DATA';
  colorKey: string;
  missingReason: string | null;
}

export interface FingerprintMetric {
  key: string;
  label: string;
  raw: number | null;
  unit: string;
  sectorMedian: number | null;
  percentile: number | null; // 0-100, higher = better for "good-high" metrics, inverted for "good-low"
  direction: 'HIGH_BETTER' | 'LOW_BETTER';
  status: 'OK' | 'MISSING' | 'NOT_MEANINGFUL';
  note?: string;
}

export interface CompanyFingerprint {
  symbol: string;
  sectorName: string;
  period: string | null;
  currency: 'IDR';
  source: string;
  metrics: FingerprintMetric[];
  completenessPct: number;
}

export interface OwnershipNode {
  name: string;
  value: number;
  nodeType: 'ROOT' | 'HOLDER' | 'PUBLIC_FLOAT' | 'UNACCOUNTED';
  holderType?: string;
  verified: boolean;
  note?: string;
  children?: OwnershipNode[];
}

export interface OwnershipSunburst {
  symbol: string;
  totalPctAccounted: number;
  publicFloatPct: number | null;
  concentrationTop1Pct: number | null;
  concentrationTop3Pct: number | null;
  nodes: OwnershipNode[];
  caveats: string[];
  status: 'OK' | 'INSUFFICIENT_DATA';
}

function finite(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function quantile(sorted: number[], q: number): number | null {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const next = sorted[base + 1];
  return next == null ? sorted[base] : sorted[base] + rest * (next - sorted[base]);
}

function percentileRank(sorted: number[], value: number): number {
  if (sorted.length <= 1) return 50;
  // percent of values <= value
  let lo = 0;
  let hi = 0;
  for (const v of sorted) {
    if (v < value) lo++;
    if (v <= value) hi++;
  }
  const mid = (lo + hi) / 2;
  return Math.max(0, Math.min(100, (mid / sorted.length) * 100));
}

function median(sorted: number[]): number | null {
  return quantile(sorted, 0.5);
}

function round(v: number, d = 2): number {
  const p = 10 ** d;
  return Math.round(v * p) / p;
}

export function metricValue(stock: StockSummary, metric: ValuationMetric): number | null {
  const r = stock.ratios;
  if (!r) return null;
  if (metric === 'PER') return finite(r.per) ? r.per : null;
  if (metric === 'PBV') return finite(r.pbv) ? r.pbv : null;
  return finite(r.evEbitda) ? r.evEbitda : null;
}

export function buildValuationBeeswarm(args: {
  stocks: StockSummary[];
  metric: ValuationMetric;
  sector: string; // 'ALL' or sector name
}): BeeswarmDistribution {
  const { metric, sector } = args;
  const universe = sector === 'ALL' ? args.stocks : args.stocks.filter((s) => s.sectorName === sector);
  const points: BeeswarmPoint[] = [];
  const valid: number[] = [];
  let missingCount = 0;
  let negativeExcludedCount = 0;

  for (const s of universe) {
    const raw = metricValue(s, metric);
    const eps = s.ratios?.eps;
    const isNegativeEarnings = metric === 'PER' && ((finite(eps) && eps < 0) || (finite(raw) && raw < 0));

    if (raw == null) {
      missingCount++;
      points.push({
        symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: NaN,
        percentile: 0, isOutlier: false, isNegativeEarnings: false,
        missingReason: `${metric} tidak tersedia pada snapshot rasio terbaru.`,
      });
      continue;
    }
    if (isNegativeEarnings) {
      negativeExcludedCount++;
      points.push({
        symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: raw,
        percentile: 0, isOutlier: false, isNegativeEarnings: true,
        missingReason: 'Laba negatif — PER tidak bermakna untuk perbandingan valuasi; ditampilkan terpisah, bukan sebagai undervalued.',
      });
      continue;
    }
    if (!Number.isFinite(raw) || Math.abs(raw) > 5000) {
      missingCount++;
      points.push({
        symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: raw,
        percentile: 0, isOutlier: false, isNegativeEarnings: false,
        missingReason: `${metric} out-of-range/tidak wajar untuk visualisasi distribusi.`,
      });
      continue;
    }
    valid.push(raw);
  }

  const sorted = [...valid].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const med = median(sorted);
  const iqr = q1 != null && q3 != null ? q3 - q1 : null;
  const loFence = q1 != null && iqr != null ? q1 - 1.5 * iqr : -Infinity;
  const hiFence = q3 != null && iqr != null ? q3 + 1.5 * iqr : Infinity;

  // second pass fill percentiles for valid points
  const finalPoints: BeeswarmPoint[] = [];
  // keep missing/negative entries (already pushed) and rebuild valid ones
  for (const s of universe) {
    const raw = metricValue(s, metric);
    const eps = s.ratios?.eps;
    const isNegativeEarnings = metric === 'PER' && ((finite(eps) && eps < 0) || (finite(raw) && raw < 0));
    if (raw == null) {
      finalPoints.push({ symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: NaN, percentile: 0, isOutlier: false, isNegativeEarnings: false, missingReason: `${metric} tidak tersedia pada snapshot rasio terbaru.` });
      continue;
    }
    if (isNegativeEarnings) {
      finalPoints.push({ symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: raw, percentile: 0, isOutlier: false, isNegativeEarnings: true, missingReason: 'Laba negatif — PER tidak bermakna untuk perbandingan valuasi; ditampilkan terpisah, bukan sebagai undervalued.' });
      continue;
    }
    if (!Number.isFinite(raw) || Math.abs(raw) > 5000) {
      finalPoints.push({ symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: raw, percentile: 0, isOutlier: false, isNegativeEarnings: false, missingReason: `${metric} out-of-range/tidak wajar untuk visualisasi distribusi.` });
      continue;
    }
    const pct = percentileRank(sorted, raw);
    const isOutlier = raw < loFence || raw > hiFence;
    finalPoints.push({ symbol: s.symbol, name: s.name, sectorName: s.sectorName, value: raw, percentile: round(pct, 1), isOutlier, isNegativeEarnings: false, missingReason: null });
  }

  return {
    metric,
    sector: sector === 'ALL' ? 'ALL' : sector,
    sampleSize: sorted.length,
    missingCount,
    negativeExcludedCount,
    median: med == null ? null : round(med, 2),
    q1: q1 == null ? null : round(q1, 2),
    q3: q3 == null ? null : round(q3, 2),
    min: sorted.length ? round(sorted[0], 2) : null,
    max: sorted.length ? round(sorted[sorted.length - 1], 2) : null,
    points: finalPoints,
    methodology: `Distribusi ${metric} dihitung dari emiten ${sector === 'ALL' ? 'seluruh universe' : `sektor ${sector}`} yang memiliki nilai valid. Laba negatif (PER) dikecualikan dari distribusi/percentile dan diberi caveat; nilai rendah TIDAK otomatis berarti undervalued. Kuartil/median/outlier berbasis sampel snapshot saat ini (IQR fence 1.5×).`,
  };
}

// Beeswarm layout: stack points that fall into same x-bin into vertical offsets.
export function layoutBeeswarm(points: BeeswarmPoint[], bins = 60, ySpread = 0.8): Array<BeeswarmPoint & { x: number; y: number }> {
  const valid = points.filter((p) => !p.missingReason && Number.isFinite(p.value));
  if (valid.length === 0) return [];
  const values = valid.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const bucketSize = span / bins;
  const buckets = new Map<number, number>();
  return valid.map((p) => {
    const b = Math.min(bins - 1, Math.max(0, Math.floor((p.value - min) / bucketSize)));
    const n = buckets.get(b) ?? 0;
    buckets.set(b, n + 1);
    // place alternately above/below center
    const level = Math.ceil(n / 2);
    const sign = n % 2 === 0 ? 1 : -1;
    const y = n === 0 ? 0 : sign * level * (ySpread / Math.max(6, Math.sqrt(valid.length / 8)));
    return { ...p, x: p.value, y };
  });
}

function classifyLeverage(der: number | null): QualityPoint['leverageClass'] {
  if (!finite(der)) return 'NO_DATA';
  if (der < 0.5) return 'LOW';
  if (der <= 1.5) return 'MODERATE';
  return 'HIGH';
}

function classifyQuality(roe: number | null, margin: number | null): QualityPoint['qualityClass'] {
  if (!finite(roe) && !finite(margin)) return 'NO_DATA';
  if ((finite(roe) && roe < 0) || (finite(margin) && margin < 0)) return 'LOSS_MAKING';
  if (finite(roe) && roe >= 15 && finite(margin) && margin >= 10) return 'HIGH_QUALITY';
  if (finite(roe) && roe >= 8) return 'PROFITABLE';
  return 'WEAK';
}

export function leverageLabel(c: QualityPoint['leverageClass']): string {
  if (c === 'LOW') return 'Leverage Rendah';
  if (c === 'MODERATE') return 'Leverage Moderat';
  if (c === 'HIGH') return 'Leverage Tinggi';
  return 'Data Leverage Tidak Ada';
}
export function qualityLabel(c: QualityPoint['qualityClass']): string {
  if (c === 'HIGH_QUALITY') return 'Kualitas Tinggi';
  if (c === 'PROFITABLE') return 'Profitabel';
  if (c === 'WEAK') return 'Lemah';
  if (c === 'LOSS_MAKING') return 'Rugi / Margin Negatif';
  return 'Data Tidak Cukup';
}

export function buildQualityUniverse(args: {
  stocks: StockSummary[];
  xAxis: QualityXAxis;
  yAxis: QualityYAxis;
  sector?: string;
}): { points: QualityPoint[]; xLabel: string; yLabel: string; methodology: string } {
  const { xAxis, yAxis, sector } = args;
  const source = !sector || sector === 'ALL' ? args.stocks : args.stocks.filter((s) => s.sectorName === sector);
  const points: QualityPoint[] = source.map((s) => {
    const r = s.ratios;
    const x = xAxis === 'ROE' ? (finite(r?.roePct) ? r!.roePct! : null) : (finite(r?.roicPct) ? r!.roicPct! : null);
    const y = yAxis === 'REVENUE_GROWTH' ? (finite(r?.revenueGrowthPct) ? r!.revenueGrowthPct! : null) : (finite(r?.epsGrowthPct) ? r!.epsGrowthPct! : null);
    const lev = classifyLeverage(finite(r?.der) ? r!.der! : null);
    const qual = classifyQuality(finite(r?.roePct) ? r!.roePct! : finite(r?.roicPct) ? r!.roicPct! : null, finite(r?.netMarginPct) ? r!.netMarginPct! : null);
    const missing: string[] = [];
    if (x == null) missing.push(xAxis);
    if (y == null) missing.push(yAxis);
    if (!finite(s.marketCap)) missing.push('marketCap');
    return {
      symbol: s.symbol, name: s.name, sectorName: s.sectorName,
      x, y, marketCap: finite(s.marketCap) ? s.marketCap : null,
      leverageClass: lev, qualityClass: qual, colorKey: qual,
      missingReason: missing.length ? `Data tidak lengkap: ${missing.join(', ')}.` : null,
    };
  });
  const xLabel = xAxis === 'ROE' ? 'ROE (%)' : 'ROIC (%)';
  const yLabel = yAxis === 'REVENUE_GROWTH' ? 'Pertumbuhan Pendapatan (%)' : 'Pertumbuhan EPS (%)';
  return {
    points,
    xLabel,
    yLabel,
    methodology: `Posisi bubble memakai rasio snapshot terbaru per emiten (${xLabel} vs ${yLabel}). Ukuran bubble = kapitalisasi pasar; warna = klasifikasi kualitas berbasis ROE/ROIC + net margin, bukan rekomendasi. Emiten tanpa data sumbu tidak diplot.`,
  };
}

export function buildOwnershipSunburst(args: {
  symbol: string;
  shareholders: Array<{ holderName: string; holderType: string; ownershipPct: number; shares?: number; asOfDate?: string }>;
  marketCap?: number | null;
}): OwnershipSunburst {
  const rows = (args.shareholders || [])
    .filter((r) => r && typeof r.holderName === 'string' && finite(r.ownershipPct) && r.ownershipPct > 0)
    .map((r) => ({ ...r, ownershipPct: Number(r.ownershipPct) }))
    .sort((a, b) => b.ownershipPct - a.ownershipPct);

  if (rows.length === 0) {
    return {
      symbol: args.symbol,
      totalPctAccounted: 0,
      publicFloatPct: null,
      concentrationTop1Pct: null,
      concentrationTop3Pct: null,
      nodes: [],
      caveats: ['Data pemegang saham tidak tersedia pada snapshot saat ini. Beneficial ownership/ultimate controller TIDAK disimpulkan.'],
      status: 'INSUFFICIENT_DATA',
    };
  }

  const totalPctAccounted = round(rows.reduce((a, r) => a + r.ownershipPct, 0), 4);
  const publicRows = rows.filter((r) => /PUBLIC/i.test(r.holderType));
  const publicFloatPct = publicRows.length ? round(publicRows.reduce((a, r) => a + r.ownershipPct, 0), 4) : (totalPctAccounted < 100 ? round(Math.max(0, 100 - totalPctAccounted), 4) : null);
  const top1 = rows[0]?.ownershipPct ?? null;
  const top3 = rows.slice(0, 3).reduce((a, r) => a + r.ownershipPct, 0);

  const children: OwnershipNode[] = rows.map((r) => ({
    name: r.holderName,
    value: round(r.ownershipPct, 4),
    nodeType: 'HOLDER',
    holderType: r.holderType,
    verified: true, // present in shareholder record; not the same as beneficial-owner verification beyond record
    note: `Tipe rekaman: ${r.holderType}. Persentase sesuai record pemegang saham.`,
  }));

  const unaccounted = Math.max(0, 100 - totalPctAccounted);
  if (unaccounted > 0.05) {
    children.push({
      name: 'Belum Teridentifikasi / Free Float (residual)',
      value: round(unaccounted, 4),
      nodeType: 'UNACCOUNTED',
      verified: false,
      note: 'Residual 100% - total tercatat. Bukan bukti beneficial owner; bisa mencakup public float atau pemegang yang belum tercatat.',
    });
  }

  const caveats = [
    'Ultimate controller hanya boleh dinyatakan jika terbukti dari record yang tersedia; grafik ini tidak menyimpulkan beneficial ownership dari data yang tidak lengkap.',
    `Total kepemilikan tercatat: ${round(totalPctAccounted, 2)}%.`,
  ];
  if (publicFloatPct != null) caveats.push(`Public float (tercatat/residual): ${round(publicFloatPct, 2)}%.`);

  return {
    symbol: args.symbol,
    totalPctAccounted: round(totalPctAccounted, 2),
    publicFloatPct: publicFloatPct == null ? null : round(publicFloatPct, 2),
    concentrationTop1Pct: top1 == null ? null : round(top1, 2),
    concentrationTop3Pct: round(top3, 2),
    nodes: [{ name: args.symbol, value: 100, nodeType: 'ROOT', verified: true, children }],
    caveats,
    status: 'OK',
  };
}

function sectorMedian(stocks: StockSummary[], getter: (s: StockSummary) => number | null): number | null {
  const vals = stocks.map(getter).filter((v): v is number => finite(v)).sort((a, b) => a - b);
  return median(vals);
}

function metricPercentile(stocks: StockSummary[], getter: (s: StockSummary) => number | null, value: number | null, direction: 'HIGH_BETTER' | 'LOW_BETTER'): number | null {
  if (!finite(value)) return null;
  const vals = stocks.map(getter).filter((v): v is number => finite(v)).sort((a, b) => a - b);
  if (vals.length < 3) return null;
  const pct = percentileRank(vals, value);
  return round(direction === 'HIGH_BETTER' ? pct : 100 - pct, 1);
}

export function buildCompanyFingerprint(args: { stock: StockSummary; sectorPeers: StockSummary[] }): CompanyFingerprint {
  const { stock, sectorPeers } = args;
  const r = stock.ratios;
  const peers = sectorPeers.length >= 3 ? sectorPeers : [stock];

  const def = (
    key: string, label: string, raw: number | null, unit: string,
    getter: (s: StockSummary) => number | null, direction: 'HIGH_BETTER' | 'LOW_BETTER',
    note?: string,
  ): FingerprintMetric => {
    const notMeaningful = raw == null ? false : (key === 'per' && raw < 0);
    return {
      key, label, raw: raw == null ? null : round(raw, 2), unit,
      sectorMedian: (() => { const m = sectorMedian(peers, getter); return m == null ? null : round(m, 2); })(),
      percentile: notMeaningful ? null : metricPercentile(peers, getter, raw, direction),
      direction,
      status: raw == null ? 'MISSING' : notMeaningful ? 'NOT_MEANINGFUL' : 'OK',
      note: notMeaningful ? 'Nilai negatif/tidak bermakna untuk perbandingan.' : note,
    };
  };

  const metrics: FingerprintMetric[] = [
    def('roe', 'ROE', finite(r?.roePct) ? r!.roePct! : null, '%', (s) => s.ratios?.roePct ?? null, 'HIGH_BETTER'),
    def('roic', 'ROIC', finite(r?.roicPct) ? r!.roicPct! : null, '%', (s) => s.ratios?.roicPct ?? null, 'HIGH_BETTER'),
    def('netMargin', 'Net Margin', finite(r?.netMarginPct) ? r!.netMarginPct! : null, '%', (s) => s.ratios?.netMarginPct ?? null, 'HIGH_BETTER'),
    def('revGrowth', 'Revenue Growth', finite(r?.revenueGrowthPct) ? r!.revenueGrowthPct! : null, '%', (s) => s.ratios?.revenueGrowthPct ?? null, 'HIGH_BETTER'),
    def('epsGrowth', 'EPS Growth', finite(r?.epsGrowthPct) ? r!.epsGrowthPct! : null, '%', (s) => s.ratios?.epsGrowthPct ?? null, 'HIGH_BETTER'),
    def('currentRatio', 'Current Ratio', finite(r?.currentRatio) ? r!.currentRatio! : null, 'x', (s) => s.ratios?.currentRatio ?? null, 'HIGH_BETTER'),
    def('der', 'DER', finite(r?.der) ? r!.der! : null, 'x', (s) => s.ratios?.der ?? null, 'LOW_BETTER'),
    def('per', 'PER', finite(r?.per) ? r!.per! : null, 'x', (s) => s.ratios?.per ?? null, 'LOW_BETTER', 'PER rendah bukan sinyal undervalued otomatis.'),
    def('pbv', 'PBV', finite(r?.pbv) ? r!.pbv! : null, 'x', (s) => s.ratios?.pbv ?? null, 'LOW_BETTER'),
    def('evEbitda', 'EV/EBITDA', finite(r?.evEbitda) ? r!.evEbitda! : null, 'x', (s) => s.ratios?.evEbitda ?? null, 'LOW_BETTER'),
  ];

  const ok = metrics.filter((m) => m.status === 'OK').length;
  return {
    symbol: stock.symbol,
    sectorName: stock.sectorName,
    period: stock.ratios?.asOfDate ?? null,
    currency: 'IDR',
    source: stock.sourceProvider || 'market_snapshot',
    metrics,
    completenessPct: round((ok / metrics.length) * 100, 1),
  };
}

export function formatMetricValue(m: FingerprintMetric): string {
  if (m.raw == null) return 'MISSING';
  if (m.status === 'NOT_MEANINGFUL') return `${m.raw}${m.unit} (N/A)`;
  return `${m.raw}${m.unit}`;
}
