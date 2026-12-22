import type { DcfModelInputs } from './dcfModelMath.ts';

export type DcfDistributionType = 'normal' | 'triangular' | 'uniform';

export interface DcfMonteCarloConfig {
  baseInputs: DcfModelInputs;
  iterations: number; // e.g., 500..5000
  distribution: DcfDistributionType;
  waccStdPct: number; // std dev (normal) or half-range (triangular/uniform)
  fcfGrowthStdPct: number; // std dev or half-range for 5Y FCF growth
  terminalGrowthStdPct: number; // std dev or half-range for terminal growth g
  correlationRho: number; // correlation between WACC and FCF growth [-0.75, 0.75]
  seed: number;
}

export interface DcfMcHistogramBin {
  index: number;
  x0: number;
  x1: number;
  mid: number;
  count: number;
  freqPct: number;
  cdfPct: number;
  isAboveMarket: boolean;
  isAboveMoS20: boolean;
}

export interface DcfMcScatterPoint {
  waccPct: number;
  fcfGrowthPct: number;
  terminalGrowthPct: number;
  intrinsicPrice: number;
  isUndervalued: boolean;
}

export interface DcfMonteCarloOutput {
  validCount: number;
  discardedCount: number;
  requestedIterations: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  p5: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  probAboveMarketPct: number;
  probMoS20Pct: number;
  probBelowMarketPct: number;
  histMin: number;
  histMax: number;
  bins: DcfMcHistogramBin[];
  scatterPoints: DcfMcScatterPoint[];
}

export const DEFAULT_MC_SETTINGS = {
  iterations: 2000,
  distribution: 'normal' as DcfDistributionType,
  waccStdPct: 1.0,
  fcfGrowthStdPct: 3.0,
  terminalGrowthStdPct: 0.5,
  correlationRho: -0.25,
  seed: 42,
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sampleStandardNormal(rand: () => number): number {
  let u1 = rand();
  let u2 = rand();
  if (u1 < 1e-7) u1 = 1e-7;
  if (u2 < 1e-7) u2 = 1e-7;
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function sampleFromDistribution(
  rand: () => number,
  mean: number,
  spread: number,
  dist: DcfDistributionType,
  normalZ?: number
): number {
  if (spread <= 0) return mean;
  if (dist === 'normal') {
    const z = normalZ !== undefined ? normalZ : sampleStandardNormal(rand);
    return mean + z * spread;
  }
  if (dist === 'triangular') {
    // Symmetric triangular with half-range = spread * sqrt(6)/1.3 ≈ spread * 1.9 so variance feels intuitive
    const halfRange = spread * 1.85;
    const u = rand();
    if (u < 0.5) return mean - halfRange + Math.sqrt(2 * u) * halfRange;
    return mean + halfRange - Math.sqrt(2 * (1 - u)) * halfRange;
  }
  // Uniform with half-range = spread * sqrt(3)
  const halfRange = spread * 1.732;
  return mean + (rand() * 2 - 1) * halfRange;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

function evaluateDcfPrice(
  baseFcfB: number,
  fcfGrowthPct: number,
  waccPct: number,
  terminalGrowthPct: number,
  netDebtB: number,
  sharesB: number
): number | null {
  const spread = (waccPct - terminalGrowthPct) / 100;
  if (!Number.isFinite(spread) || spread <= 0.0045 || sharesB <= 0 || baseFcfB <= 0) {
    return null;
  }

  const g = fcfGrowthPct / 100;
  const w = waccPct / 100;
  const gt = terminalGrowthPct / 100;

  let sumPvFcf = 0;
  let lastFcf = baseFcfB;
  for (let yr = 1; yr <= 5; yr++) {
    lastFcf *= 1 + g;
    sumPvFcf += lastFcf / Math.pow(1 + w, yr);
  }
  const tv = (lastFcf * (1 + gt)) / spread;
  const pvTv = tv / Math.pow(1 + w, 5);
  const equityVal = sumPvFcf + pvTv - netDebtB;
  const price = equityVal / sharesB;
  if (!Number.isFinite(price)) return null;
  return Math.max(0, price);
}

export function runDcfMonteCarlo(
  config: DcfMonteCarloConfig,
  binCount = 26,
  maxScatter = 220
): DcfMonteCarloOutput {
  const iterations = Math.max(100, Math.min(10_000, Math.round(config.iterations)));
  const rho = Math.max(-0.85, Math.min(0.85, config.correlationRho));
  const rhoOrth = Math.sqrt(Math.max(0, 1 - rho * rho));
  const rand = mulberry32(config.seed);

  const { baseInputs, distribution, waccStdPct, fcfGrowthStdPct, terminalGrowthStdPct } = config;
  const prices: number[] = [];
  const rawScatter: DcfMcScatterPoint[] = [];
  let discardedCount = 0;

  const market = Math.max(1, baseInputs.marketPrice);
  const mos20Target = market * 1.2;

  for (let i = 0; i < iterations; i++) {
    let wSample: number;
    let fcfSample: number;

    if (distribution === 'normal') {
      const z1 = sampleStandardNormal(rand);
      const z2 = sampleStandardNormal(rand);
      const zFcf = rho * z1 + rhoOrth * z2;
      wSample = sampleFromDistribution(rand, baseInputs.waccPct, waccStdPct, 'normal', z1);
      fcfSample = sampleFromDistribution(rand, baseInputs.fcfGrowthPct, fcfGrowthStdPct, 'normal', zFcf);
    } else {
      const u1 = sampleFromDistribution(rand, baseInputs.waccPct, waccStdPct, distribution);
      const u2 = sampleFromDistribution(rand, baseInputs.fcfGrowthPct, fcfGrowthStdPct, distribution);
      // Mix mildly to honor correlation direction on non-normal distributions
      const fcfCentered = u2 - baseInputs.fcfGrowthPct;
      const wCenteredNorm = waccStdPct > 0 ? (u1 - baseInputs.waccPct) / waccStdPct : 0;
      wSample = u1;
      fcfSample =
        baseInputs.fcfGrowthPct +
        rhoOrth * fcfCentered +
        rho * wCenteredNorm * fcfGrowthStdPct;
    }

    const gTermSample = sampleFromDistribution(
      rand,
      baseInputs.terminalGrowthPct,
      terminalGrowthStdPct,
      distribution
    );

    const wClamped = Math.max(3.5, Math.min(25, wSample));
    const fcfClamped = Math.max(-20, Math.min(45, fcfSample));
    const gTermClamped = Math.max(-1, Math.min(8, gTermSample));

    const price = evaluateDcfPrice(
      baseInputs.baseFcfB,
      fcfClamped,
      wClamped,
      gTermClamped,
      baseInputs.netDebtB,
      baseInputs.sharesB
    );

    if (price === null || !Number.isFinite(price)) {
      discardedCount++;
      continue;
    }

    prices.push(price);
    if (rawScatter.length < maxScatter) {
      rawScatter.push({
        waccPct: Number(wClamped.toFixed(2)),
        fcfGrowthPct: Number(fcfClamped.toFixed(2)),
        terminalGrowthPct: Number(gTermClamped.toFixed(2)),
        intrinsicPrice: Math.round(price),
        isUndervalued: price >= market,
      });
    }
  }

  if (prices.length === 0) {
    return {
      validCount: 0,
      discardedCount,
      requestedIterations: iterations,
      mean: 0,
      stdDev: 0,
      min: 0,
      max: 0,
      p5: 0,
      p10: 0,
      p25: 0,
      p50: 0,
      p75: 0,
      p90: 0,
      p95: 0,
      probAboveMarketPct: 0,
      probMoS20Pct: 0,
      probBelowMarketPct: 0,
      histMin: 0,
      histMax: market * 2,
      bins: [],
      scatterPoints: [],
    };
  }

  const sorted = [...prices].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((acc, v) => acc + v, 0) / n;
  const variance = sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
  const stdDev = Math.sqrt(Math.max(0, variance));

  let aboveMarket = 0;
  let aboveMoS20 = 0;
  for (const p of sorted) {
    if (p >= market) aboveMarket++;
    if (p >= mos20Target) aboveMoS20++;
  }

  const p5 = percentile(sorted, 5);
  const p10 = percentile(sorted, 10);
  const p25 = percentile(sorted, 25);
  const p50 = percentile(sorted, 50);
  const p75 = percentile(sorted, 75);
  const p90 = percentile(sorted, 90);
  const p95 = percentile(sorted, 95);

  // Winsorize histogram visual window to [min(P1, market*0.75), max(P98, market*1.25)]
  // so extreme Gordon Growth tail draws do not crush the body of the distribution.
  const p1 = percentile(sorted, 1);
  const p98 = percentile(sorted, 98);
  const histMin = Math.max(0, Math.min(p1, market * 0.85));
  const rawHistMax = Math.max(p98, market * 1.15, histMin + 100);
  const histMax = Math.min(rawHistMax, Math.max(market * 5, p95 * 1.35));
  const span = Math.max(100, histMax - histMin);
  const step = span / binCount;

  const counts = new Array<number>(binCount).fill(0);
  for (const p of sorted) {
    const idx = Math.max(0, Math.min(binCount - 1, Math.floor((p - histMin) / step)));
    counts[idx]++;
  }

  let running = 0;
  const bins: DcfMcHistogramBin[] = counts.map((count, index) => {
    running += count;
    const x0 = histMin + index * step;
    const x1 = x0 + step;
    const mid = (x0 + x1) / 2;
    return {
      index,
      x0,
      x1,
      mid,
      count,
      freqPct: Number(((count / n) * 100).toFixed(2)),
      cdfPct: Number(((running / n) * 100).toFixed(1)),
      isAboveMarket: mid >= market,
      isAboveMoS20: mid >= mos20Target,
    };
  });

  // Also ensure scatter stays readable within P1..P98-ish bounds
  const scatterPoints = rawScatter.filter((pt) => pt.intrinsicPrice <= histMax * 1.5);

  return {
    validCount: n,
    discardedCount,
    requestedIterations: iterations,
    mean: Math.round(mean),
    stdDev: Math.round(stdDev),
    min: Math.round(sorted[0]),
    max: Math.round(sorted[n - 1]),
    p5: Math.round(p5),
    p10: Math.round(p10),
    p25: Math.round(p25),
    p50: Math.round(p50),
    p75: Math.round(p75),
    p90: Math.round(p90),
    p95: Math.round(p95),
    probAboveMarketPct: Number(((aboveMarket / n) * 100).toFixed(1)),
    probMoS20Pct: Number(((aboveMoS20 / n) * 100).toFixed(1)),
    probBelowMarketPct: Number((((n - aboveMarket) / n) * 100).toFixed(1)),
    histMin: Math.round(histMin),
    histMax: Math.round(histMax),
    bins,
    scatterPoints,
  };
}
