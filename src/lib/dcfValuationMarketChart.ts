export interface DcfPricePoint {
  date: string;
  close: number;
  volume?: number;
}

export type DcfPriceRangeKey = '1M' | '3M' | '6M' | '1Y';

export interface DcfValuationBand {
  bearPrice: number | null;
  basePrice: number | null;
  bullPrice: number | null;
  marketPrice: number;
  low52w?: number | null;
  high52w?: number | null;
}

export type DcfValuationVerdict = 'UNDERVALUED' | 'FAIR_VALUE' | 'OVERVALUED' | 'INVALID';

export type DcfMarginOfSafetyTier = 'WIDE' | 'SAFE' | 'THIN' | 'OVERVALUED' | 'INVALID';

export interface DcfMarginOfSafetySummary {
  pct: number | null;
  tier: DcfMarginOfSafetyTier;
  label: string;
}

export function computeMarginOfSafetySummary(
  fairValue: number | null,
  marketPrice: number
): DcfMarginOfSafetySummary {
  if (
    fairValue === null ||
    !Number.isFinite(fairValue) ||
    fairValue <= 0 ||
    !Number.isFinite(marketPrice) ||
    marketPrice <= 0
  ) {
    return { pct: null, tier: 'INVALID', label: 'Belum valid' };
  }

  const pct = ((fairValue - marketPrice) / fairValue) * 100;
  if (pct >= 25) {
    return { pct, tier: 'WIDE', label: 'Diskon Lebar' };
  }
  if (pct >= 10) {
    return { pct, tier: 'SAFE', label: 'Aman' };
  }
  if (pct >= 0) {
    return { pct, tier: 'THIN', label: 'Tipis' };
  }
  return { pct, tier: 'OVERVALUED', label: 'Premium' };
}

export interface DcfValuationGaugeMetrics {
  minScale: number;
  maxScale: number;
  bearPct: number | null;
  basePct: number | null;
  bullPct: number | null;
  marketPct: number;
  low52wPct: number | null;
  high52wPct: number | null;
  upsideToBasePct: number | null;
  upsideToBullPct: number | null;
  downsideToBearPct: number | null;
  marginOfSafetyPct: number | null;
  verdict: DcfValuationVerdict;
  verdictLabel: string;
}

export interface DcfValuationSeriesPoint {
  date: string;
  label: string;
  close: number;
  bearPrice: number | null;
  basePrice: number | null;
  bullPrice: number | null;
  gapToBasePct: number | null;
}

const RANGE_LIMITS: Record<DcfPriceRangeKey, number> = {
  '1M': 22,
  '3M': 65,
  '6M': 130,
  '1Y': 260,
};

function pctDiff(target: number | null, base: number): number | null {
  if (target === null || !Number.isFinite(target) || !Number.isFinite(base) || base <= 0) {
    return null;
  }
  return ((target - base) / base) * 100;
}

function posPct(value: number | null, min: number, max: number): number | null {
  if (value === null || !Number.isFinite(value) || max <= min) return null;
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}

export function formatShortDateId(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${months[monthIdx]}`;
}

export function computeValuationGaugeMetrics(band: DcfValuationBand): DcfValuationGaugeMetrics {
  const validValues = [
    band.marketPrice,
    band.bearPrice,
    band.basePrice,
    band.bullPrice,
    band.low52w ?? null,
    band.high52w ?? null,
  ].filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);

  if (validValues.length === 0 || !Number.isFinite(band.marketPrice) || band.marketPrice <= 0) {
    return {
      minScale: 0,
      maxScale: 100,
      bearPct: null,
      basePct: null,
      bullPct: null,
      marketPct: 50,
      low52wPct: null,
      high52wPct: null,
      upsideToBasePct: null,
      upsideToBullPct: null,
      downsideToBearPct: null,
      marginOfSafetyPct: null,
      verdict: 'INVALID',
      verdictLabel: 'Parameter belum valid',
    };
  }

  const rawMin = Math.min(...validValues);
  const rawMax = Math.max(...validValues);
  const pad = Math.max((rawMax - rawMin) * 0.14, rawMax * 0.06, 50);
  const minScale = Math.max(0, rawMin - pad);
  const maxScale = rawMax + pad;

  const upsideToBasePct = pctDiff(band.basePrice, band.marketPrice);
  const upsideToBullPct = pctDiff(band.bullPrice, band.marketPrice);
  const downsideToBearPct = pctDiff(band.bearPrice, band.marketPrice);
  const marginOfSafetyPct = computeMarginOfSafetySummary(band.basePrice, band.marketPrice).pct;

  let verdict: DcfValuationVerdict = 'INVALID';
  let verdictLabel = 'Menunggu nilai wajar';
  if (upsideToBasePct !== null) {
    if (upsideToBasePct >= 10) {
      verdict = 'UNDERVALUED';
      verdictLabel = 'Undervalued (Diskon)';
    } else if (upsideToBasePct <= -10) {
      verdict = 'OVERVALUED';
      verdictLabel = 'Overvalued (Premium)';
    } else {
      verdict = 'FAIR_VALUE';
      verdictLabel = 'Sekitar Nilai Wajar';
    }
  }

  return {
    minScale,
    maxScale,
    bearPct: posPct(band.bearPrice, minScale, maxScale),
    basePct: posPct(band.basePrice, minScale, maxScale),
    bullPct: posPct(band.bullPrice, minScale, maxScale),
    marketPct: posPct(band.marketPrice, minScale, maxScale) ?? 50,
    low52wPct: posPct(band.low52w ?? null, minScale, maxScale),
    high52wPct: posPct(band.high52w ?? null, minScale, maxScale),
    upsideToBasePct,
    upsideToBullPct,
    downsideToBearPct,
    marginOfSafetyPct,
    verdict,
    verdictLabel,
  };
}

export function buildValuationVsPriceSeries(
  prices: DcfPricePoint[],
  band: DcfValuationBand,
  range: DcfPriceRangeKey
): DcfValuationSeriesPoint[] {
  const valid = prices
    .filter((p) => p && typeof p.date === 'string' && Number.isFinite(p.close) && p.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));

  const slice = valid.slice(-RANGE_LIMITS[range]);
  return slice.map((p) => ({
    date: p.date,
    label: formatShortDateId(p.date),
    close: Math.round(p.close),
    bearPrice: band.bearPrice !== null && Number.isFinite(band.bearPrice) ? Math.round(band.bearPrice) : null,
    basePrice: band.basePrice !== null && Number.isFinite(band.basePrice) ? Math.round(band.basePrice) : null,
    bullPrice: band.bullPrice !== null && Number.isFinite(band.bullPrice) ? Math.round(band.bullPrice) : null,
    gapToBasePct:
      band.basePrice !== null && Number.isFinite(band.basePrice) && band.basePrice > 0
        ? ((band.basePrice - p.close) / p.close) * 100
        : null,
  }));
}

export function computePriceChangeSummary(prices: DcfPricePoint[]): {
  latestClose: number | null;
  latestDate: string | null;
  dailyDeltaPct: number | null;
  periodDeltaPct: number | null;
  periodLow: number | null;
  periodHigh: number | null;
} {
  const valid = prices
    .filter((p) => p && Number.isFinite(p.close) && p.close > 0)
    .sort((a, b) => a.date.localeCompare(b.date));
  if (valid.length === 0) {
    return {
      latestClose: null,
      latestDate: null,
      dailyDeltaPct: null,
      periodDeltaPct: null,
      periodLow: null,
      periodHigh: null,
    };
  }
  const last = valid[valid.length - 1];
  const prev = valid.length >= 2 ? valid[valid.length - 2] : null;
  const first = valid[0];
  const closes = valid.map((p) => p.close);

  return {
    latestClose: last.close,
    latestDate: last.date,
    dailyDeltaPct: prev && prev.close > 0 ? ((last.close - prev.close) / prev.close) * 100 : null,
    periodDeltaPct: first.close > 0 ? ((last.close - first.close) / first.close) * 100 : null,
    periodLow: Math.min(...closes),
    periodHigh: Math.max(...closes),
  };
}
