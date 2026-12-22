export interface DcfModelInputs {
  baseFcfB: number; // FCF Tahun 0 (Rp Miliar)
  fcfGrowthPct: number; // Pertumbuhan FCF eksplisit 5 tahun (%)
  waccPct: number; // Weighted Average Cost of Capital (%)
  terminalGrowthPct: number; // Terminal growth rate g (%)
  netDebtB: number; // Utang bersih (Rp Miliar)
  sharesB: number; // Jumlah saham beredar (Miliar lembar)
  marketPrice: number; // Harga pasar acuan per lembar (Rp)
}

export interface DcfYearRow {
  year: number;
  fcfNominalB: number;
  discountFactor: number;
  pvFcfB: number;
}

export interface DcfSensitivityCell {
  waccPct: number;
  terminalGrowthPct: number;
  intrinsicPrice: number | null;
  upsidePct: number | null;
}

export interface DcfModelOutput {
  valid: boolean;
  reason?: string;
  spreadPct: number; // wacc - g
  rows: DcfYearRow[];
  sumPvFcfB: number;
  terminalFcfB: number;
  terminalValueNominalB: number;
  pvTerminalValueB: number;
  enterpriseValueB: number;
  equityValueB: number;
  intrinsicPrice: number | null;
  upsidePct: number | null;
  tvSharePct: number;
  sensitivityWaccs: number[];
  sensitivityGrowths: number[];
  sensitivityMatrix: DcfSensitivityCell[][];
}

export interface DcfPreset {
  id: string;
  label: string;
  subtitle: string;
  inputs: DcfModelInputs;
}

export const DCF_PRESETS: DcfPreset[] = [
  {
    id: 'banking-bluechip',
    label: 'Perbankan (Blue-Chip)',
    subtitle: 'ROE tinggi, NPL rendah, likuiditas kuat',
    inputs: {
      baseFcfB: 38_000,
      fcfGrowthPct: 8.5,
      waccPct: 9.50,
      terminalGrowthPct: 3.25,
      netDebtB: -15_000,
      sharesB: 123.45,
      marketPrice: 9_500,
    },
  },
  {
    id: 'consumer-fmcg',
    label: 'Konsumer Primer (FMCG)',
    subtitle: 'Permintaan defensif, margin stabil',
    inputs: {
      baseFcfB: 9_800,
      fcfGrowthPct: 9.0,
      waccPct: 10.00,
      terminalGrowthPct: 3.50,
      netDebtB: 8_000,
      sharesB: 11.66,
      marketPrice: 11_200,
    },
  },
  {
    id: 'mining-commodity',
    label: 'Pertambangan & Komoditas',
    subtitle: 'Siklikal tinggi, WACC & dividen tinggi',
    inputs: {
      baseFcfB: 16_500,
      fcfGrowthPct: 4.5,
      waccPct: 12.50,
      terminalGrowthPct: 1.75,
      netDebtB: -12_000,
      sharesB: 31.98,
      marketPrice: 2_600,
    },
  },
  {
    id: 'telecom-defensive',
    label: 'Telekomunikasi & Digital',
    subtitle: 'Arus kas berulang, utang moderat',
    inputs: {
      baseFcfB: 26_000,
      fcfGrowthPct: 6.5,
      waccPct: 9.75,
      terminalGrowthPct: 3.00,
      netDebtB: 45_000,
      sharesB: 99.06,
      marketPrice: 2_850,
    },
  },
  {
    id: 'infrastructure-toll',
    label: 'Infrastruktur & Utilitas',
    subtitle: 'Konsesi jangka panjang, cash flow stabil',
    inputs: {
      baseFcfB: 7_500,
      fcfGrowthPct: 7.0,
      waccPct: 10.50,
      terminalGrowthPct: 3.25,
      netDebtB: 22_000,
      sharesB: 7.25,
      marketPrice: 4_900,
    },
  },
  {
    id: 'tech-growth',
    label: 'Teknologi & Growth',
    subtitle: 'Ekspansi agresif, diskonto kas masa depan',
    inputs: {
      baseFcfB: 3_200,
      fcfGrowthPct: 15.0,
      waccPct: 13.00,
      terminalGrowthPct: 4.00,
      netDebtB: -5_000,
      sharesB: 118.00,
      marketPrice: 120,
    },
  },
];

export const DEFAULT_DCF_INPUTS: DcfModelInputs = DCF_PRESETS[0].inputs;

function computeSingleDcf(
  baseFcfB: number,
  fcfGrowthPct: number,
  waccPct: number,
  terminalGrowthPct: number,
  netDebtB: number,
  sharesB: number
): {
  rows: DcfYearRow[];
  sumPvFcfB: number;
  terminalFcfB: number;
  terminalValueNominalB: number;
  pvTerminalValueB: number;
  enterpriseValueB: number;
  equityValueB: number;
  intrinsicPrice: number | null;
} | null {
  const spread = (waccPct - terminalGrowthPct) / 100;
  if (!Number.isFinite(spread) || spread <= 0.004 || sharesB <= 0 || baseFcfB <= 0) {
    return null;
  }

  const g = fcfGrowthPct / 100;
  const w = waccPct / 100;
  const gt = terminalGrowthPct / 100;

  const rows: DcfYearRow[] = [];
  let sumPvFcfB = 0;
  let lastFcf = baseFcfB;

  for (let yr = 1; yr <= 5; yr++) {
    lastFcf = lastFcf * (1 + g);
    const df = Math.pow(1 + w, yr);
    const pv = lastFcf / df;
    sumPvFcfB += pv;
    rows.push({
      year: yr,
      fcfNominalB: Number(lastFcf.toFixed(1)),
      discountFactor: Number((1 / df).toFixed(4)),
      pvFcfB: Number(pv.toFixed(1)),
    });
  }

  const terminalFcfB = lastFcf * (1 + gt);
  const terminalValueNominalB = terminalFcfB / spread;
  const pvTerminalValueB = terminalValueNominalB / Math.pow(1 + w, 5);
  const enterpriseValueB = sumPvFcfB + pvTerminalValueB;
  const equityValueB = enterpriseValueB - netDebtB;
  // baseFcfB in Rp Miliar, sharesB in Miliar lembar => equityValueB / sharesB = Rp per lembar
  const intrinsicPrice = equityValueB / sharesB;

  if (!Number.isFinite(intrinsicPrice)) return null;

  return {
    rows,
    sumPvFcfB,
    terminalFcfB,
    terminalValueNominalB,
    pvTerminalValueB,
    enterpriseValueB,
    equityValueB,
    intrinsicPrice,
  };
}

export function computeDcfModel(inputs: DcfModelInputs): DcfModelOutput {
  const spreadPct = Number((inputs.waccPct - inputs.terminalGrowthPct).toFixed(2));
  const wSteps = [-2, -1, 0, 1, 2].map((d) =>
    Number(Math.max(4.5, Math.min(20, inputs.waccPct + d)).toFixed(2))
  );
  const gSteps = [-1, -0.5, 0, 0.5, 1].map((d) =>
    Number(Math.max(0, Math.min(7, inputs.terminalGrowthPct + d)).toFixed(2))
  );

  const sensitivityMatrix: DcfSensitivityCell[][] = wSteps.map((wVal) =>
    gSteps.map((gVal) => {
      const res = computeSingleDcf(
        inputs.baseFcfB,
        inputs.fcfGrowthPct,
        wVal,
        gVal,
        inputs.netDebtB,
        inputs.sharesB
      );
      if (!res || res.intrinsicPrice === null) {
        return { waccPct: wVal, terminalGrowthPct: gVal, intrinsicPrice: null, upsidePct: null };
      }
      const up =
        inputs.marketPrice > 0
          ? ((res.intrinsicPrice - inputs.marketPrice) / inputs.marketPrice) * 100
          : null;
      return {
        waccPct: wVal,
        terminalGrowthPct: gVal,
        intrinsicPrice: Math.round(res.intrinsicPrice),
        upsidePct: up !== null ? Number(up.toFixed(1)) : null,
      };
    })
  );

  const base = computeSingleDcf(
    inputs.baseFcfB,
    inputs.fcfGrowthPct,
    inputs.waccPct,
    inputs.terminalGrowthPct,
    inputs.netDebtB,
    inputs.sharesB
  );

  if (!base) {
    return {
      valid: false,
      reason: 'WACC harus lebih besar dari Terminal Growth Rate (minimal selisih +0,5%).',
      spreadPct,
      rows: [],
      sumPvFcfB: 0,
      terminalFcfB: 0,
      terminalValueNominalB: 0,
      pvTerminalValueB: 0,
      enterpriseValueB: 0,
      equityValueB: 0,
      intrinsicPrice: null,
      upsidePct: null,
      tvSharePct: 0,
      sensitivityWaccs: wSteps,
      sensitivityGrowths: gSteps,
      sensitivityMatrix,
    };
  }

  const tvSharePct =
    base.enterpriseValueB > 0
      ? Number(((base.pvTerminalValueB / base.enterpriseValueB) * 100).toFixed(1))
      : 0;
  const upsidePct =
    inputs.marketPrice > 0 && base.intrinsicPrice !== null
      ? Number((((base.intrinsicPrice - inputs.marketPrice) / inputs.marketPrice) * 100).toFixed(1))
      : null;

  return {
    valid: true,
    spreadPct,
    rows: base.rows,
    sumPvFcfB: Number(base.sumPvFcfB.toFixed(1)),
    terminalFcfB: Number(base.terminalFcfB.toFixed(1)),
    terminalValueNominalB: Number(base.terminalValueNominalB.toFixed(1)),
    pvTerminalValueB: Number(base.pvTerminalValueB.toFixed(1)),
    enterpriseValueB: Number(base.enterpriseValueB.toFixed(1)),
    equityValueB: Number(base.equityValueB.toFixed(1)),
    intrinsicPrice: Math.round(base.intrinsicPrice ?? 0),
    upsidePct,
    tvSharePct,
    sensitivityWaccs: wSteps,
    sensitivityGrowths: gSteps,
    sensitivityMatrix,
  };
}

export function buildWaccCurvePoints(
  inputs: DcfModelInputs,
  minWacc = 5.5,
  maxWacc = 18.0,
  steps = 25,
  includeExactWacc?: number
): Array<{ waccPct: number; intrinsicPrice: number }> {
  const wValues: number[] = [];
  for (let i = 0; i <= steps; i++) {
    wValues.push(minWacc + ((maxWacc - minWacc) * i) / steps);
  }
  if (
    includeExactWacc !== undefined &&
    Number.isFinite(includeExactWacc) &&
    includeExactWacc >= minWacc &&
    includeExactWacc <= maxWacc
  ) {
    wValues.push(includeExactWacc);
  }
  wValues.sort((a, b) => a - b);

  const pts: Array<{ waccPct: number; intrinsicPrice: number }> = [];
  let prevW = -Infinity;
  for (const w of wValues) {
    if (w - prevW < 0.015) continue;
    prevW = w;
    if (w <= inputs.terminalGrowthPct + 0.52) continue;
    const res = computeSingleDcf(
      inputs.baseFcfB,
      inputs.fcfGrowthPct,
      w,
      inputs.terminalGrowthPct,
      inputs.netDebtB,
      inputs.sharesB
    );
    if (res && res.intrinsicPrice !== null && Number.isFinite(res.intrinsicPrice)) {
      pts.push({
        waccPct: Number(w.toFixed(3)),
        intrinsicPrice: Math.max(0, res.intrinsicPrice),
      });
    }
  }
  return pts;
}

export function stepExpLerp(
  current: number,
  target: number,
  dtMs: number,
  halfLifeMs = 55,
  epsilon = 0.001
): { value: number; settled: boolean } {
  if (!Number.isFinite(current) || !Number.isFinite(target)) {
    return { value: Number.isFinite(target) ? target : 0, settled: true };
  }
  const diff = target - current;
  if (Math.abs(diff) <= epsilon) {
    return { value: target, settled: true };
  }
  const clampedDt = Math.max(0, Math.min(64, dtMs));
  const alpha = 1 - Math.exp((-Math.LN2 * clampedDt) / Math.max(1, halfLifeMs));
  const next = current + diff * alpha;
  if (Math.abs(target - next) <= epsilon) {
    return { value: target, settled: true };
  }
  return { value: next, settled: false };
}

export function stepDcfAnimationState(
  current: DcfModelInputs,
  target: DcfModelInputs,
  dtMs: number,
  options?: { waccHalfLifeMs?: number; paramHalfLifeMs?: number }
): { inputs: DcfModelInputs; settled: boolean } {
  const paramHl = options?.paramHalfLifeMs ?? 60;
  const waccHl = options?.waccHalfLifeMs ?? paramHl;

  const baseFcf = stepExpLerp(current.baseFcfB, target.baseFcfB, dtMs, paramHl, 5);
  const fcfG = stepExpLerp(current.fcfGrowthPct, target.fcfGrowthPct, dtMs, paramHl, 0.01);
  const wacc = stepExpLerp(current.waccPct, target.waccPct, dtMs, waccHl, 0.005);
  const netDebt = stepExpLerp(current.netDebtB, target.netDebtB, dtMs, paramHl, 5);
  const shares = stepExpLerp(current.sharesB, target.sharesB, dtMs, paramHl, 0.005);
  const price = stepExpLerp(current.marketPrice, target.marketPrice, dtMs, paramHl, 1);

  const currentSpread = current.waccPct - current.terminalGrowthPct;
  const targetSpread = target.waccPct - target.terminalGrowthPct;

  let nextTerminalG: number;
  let gSettled: boolean;

  // Interpolate spread directly when both states are valid so intermediate frames
  // never cross the Gordon Growth asymptote (WACC <= g).
  if (currentSpread > 0.45 && targetSpread > 0.45) {
    const spreadStep = stepExpLerp(currentSpread, targetSpread, dtMs, paramHl, 0.005);
    nextTerminalG = Math.max(0, Math.min(7, wacc.value - spreadStep.value));
    if (spreadStep.settled && wacc.settled) {
      nextTerminalG = target.terminalGrowthPct;
    }
    gSettled = spreadStep.settled && Math.abs(target.terminalGrowthPct - nextTerminalG) <= 0.005;
  } else {
    const gStep = stepExpLerp(current.terminalGrowthPct, target.terminalGrowthPct, dtMs, paramHl, 0.005);
    nextTerminalG = gStep.value;
    gSettled = gStep.settled;
  }

  const settled =
    baseFcf.settled &&
    fcfG.settled &&
    wacc.settled &&
    gSettled &&
    netDebt.settled &&
    shares.settled &&
    price.settled;

  return {
    inputs: settled
      ? target
      : {
          baseFcfB: baseFcf.value,
          fcfGrowthPct: fcfG.value,
          waccPct: wacc.value,
          terminalGrowthPct: nextTerminalG,
          netDebtB: netDebt.value,
          sharesB: shares.value,
          marketPrice: price.value,
        },
    settled,
  };
}

export type DcfHeatmapYAxisMode = 'terminal' | 'fcf';
export type DcfHeatmapMetric = 'price' | 'upside' | 'tvShare';

export interface DcfHeatmapCell {
  row: number;
  col: number;
  waccPct: number;
  yValuePct: number;
  terminalGrowthPct: number;
  fcfGrowthPct: number;
  valid: boolean;
  intrinsicPrice: number | null;
  upsidePct: number | null;
  enterpriseValueB: number | null;
  tvSharePct: number | null;
}

export interface DcfHeatmap2D {
  yMode: DcfHeatmapYAxisMode;
  waccAxis: number[]; // left -> right (ascending)
  yAxis: number[]; // top -> bottom (descending so higher growth is at top!)
  waccMin: number;
  waccMax: number;
  yMin: number;
  yMax: number;
  cells: DcfHeatmapCell[][]; // [row][col]
  minUpsidePct: number;
  maxUpsidePct: number;
  validCount: number;
}

export function buildDcfHeatmap2D(
  inputs: DcfModelInputs,
  options?: {
    yMode?: DcfHeatmapYAxisMode;
    cols?: number;
    rows?: number;
    waccMin?: number;
    waccMax?: number;
    yMin?: number;
    yMax?: number;
  }
): DcfHeatmap2D {
  const yMode: DcfHeatmapYAxisMode = options?.yMode ?? 'terminal';
  const cols = Math.max(3, Math.min(13, options?.cols ?? 9));
  const rows = Math.max(3, Math.min(11, options?.rows ?? 7));

  const waccMin = options?.waccMin ?? 6.0;
  const waccMax = options?.waccMax ?? 16.0;
  const yMin = options?.yMin ?? (yMode === 'terminal' ? 0.0 : -2.0);
  const yMax = options?.yMax ?? (yMode === 'terminal' ? 6.0 : 22.0);

  const waccAxis: number[] = [];
  for (let c = 0; c < cols; c++) {
    const val = waccMin + ((waccMax - waccMin) * c) / (cols - 1);
    waccAxis.push(Number(val.toFixed(2)));
  }

  // Descending order so higher growth sits at the top row (standard chart orientation)
  const yAxis: number[] = [];
  for (let r = 0; r < rows; r++) {
    const val = yMax - ((yMax - yMin) * r) / (rows - 1);
    yAxis.push(Number(val.toFixed(2)));
  }

  let minUpsidePct = Infinity;
  let maxUpsidePct = -Infinity;
  let validCount = 0;

  const cells: DcfHeatmapCell[][] = yAxis.map((yVal, r) =>
    waccAxis.map((wVal, c) => {
      const termG = yMode === 'terminal' ? yVal : inputs.terminalGrowthPct;
      const fcfG = yMode === 'fcf' ? yVal : inputs.fcfGrowthPct;

      const res = computeSingleDcf(
        inputs.baseFcfB,
        fcfG,
        wVal,
        termG,
        inputs.netDebtB,
        inputs.sharesB
      );

      if (!res || res.intrinsicPrice === null) {
        return {
          row: r,
          col: c,
          waccPct: wVal,
          yValuePct: yVal,
          terminalGrowthPct: termG,
          fcfGrowthPct: fcfG,
          valid: false,
          intrinsicPrice: null,
          upsidePct: null,
          enterpriseValueB: null,
          tvSharePct: null,
        };
      }

      const upsidePct =
        inputs.marketPrice > 0
          ? Number((((res.intrinsicPrice - inputs.marketPrice) / inputs.marketPrice) * 100).toFixed(1))
          : null;
      const tvSharePct =
        res.enterpriseValueB > 0
          ? Number(((res.pvTerminalValueB / res.enterpriseValueB) * 100).toFixed(1))
          : 0;

      if (upsidePct !== null) {
        minUpsidePct = Math.min(minUpsidePct, upsidePct);
        maxUpsidePct = Math.max(maxUpsidePct, upsidePct);
      }
      validCount++;

      return {
        row: r,
        col: c,
        waccPct: wVal,
        yValuePct: yVal,
        terminalGrowthPct: termG,
        fcfGrowthPct: fcfG,
        valid: true,
        intrinsicPrice: Math.round(res.intrinsicPrice),
        upsidePct,
        enterpriseValueB: Number(res.enterpriseValueB.toFixed(1)),
        tvSharePct,
      };
    })
  );

  return {
    yMode,
    waccAxis,
    yAxis,
    waccMin,
    waccMax,
    yMin,
    yMax,
    cells,
    minUpsidePct: Number.isFinite(minUpsidePct) ? minUpsidePct : 0,
    maxUpsidePct: Number.isFinite(maxUpsidePct) ? maxUpsidePct : 0,
    validCount,
  };
}

/**
 * Returns smooth, theme-friendly HSLA fill and contrast text color for a DCF heatmap cell.
 */
export function getDcfHeatmapCellTone(
  metric: DcfHeatmapMetric,
  cell: DcfHeatmapCell
): { bg: string; isStrong: boolean } {
  if (!cell.valid) {
    return { bg: 'rgba(148, 163, 184, 0.12)', isStrong: false };
  }

  if (metric === 'tvShare') {
    const share = Math.max(30, Math.min(95, cell.tvSharePct ?? 60));
    // 30% -> calm teal/emerald, 65% -> amber, 95% -> intense rose-orange
    const t = (share - 30) / 65;
    if (t < 0.5) {
      const k = t / 0.5;
      const hue = 160 - k * 120; // 160 -> 40
      const alpha = 0.22 + k * 0.14;
      return { bg: `hsla(${hue.toFixed(0)}, 76%, 45%, ${alpha.toFixed(2)})`, isStrong: k > 0.7 };
    }
    const k = (t - 0.5) / 0.5;
    const hue = 40 - k * 34; // 40 -> 6
    const alpha = 0.36 + k * 0.24;
    return { bg: `hsla(${hue.toFixed(0)}, 82%, 50%, ${alpha.toFixed(2)})`, isStrong: true };
  }

  // Diverging scale for price & upside centered at fair value (0%)
  const up = Math.max(-50, Math.min(80, cell.upsidePct ?? 0));
  if (up >= 0) {
    const t = Math.min(1, up / 70);
    // Amber-neutral (48) near 0% -> rich Emerald (156) when strongly undervalued
    const hue = 135 + t * 24;
    const alpha = 0.14 + Math.pow(t, 0.85) * 0.44;
    return { bg: `hsla(${hue.toFixed(0)}, 72%, 44%, ${alpha.toFixed(2)})`, isStrong: t > 0.42 };
  }

  const t = Math.min(1, Math.abs(up) / 48);
  const hue = 22 - t * 20; // warm amber-red -> crimson
  const alpha = 0.14 + Math.pow(t, 0.85) * 0.42;
  return { bg: `hsla(${hue.toFixed(0)}, 80%, 52%, ${alpha.toFixed(2)})`, isStrong: t > 0.45 };
}

export type DcfScenarioType = 'bull' | 'base' | 'bear';

export interface DcfScenarioDefinition {
  id: DcfScenarioType;
  label: string;
  badgeTone: string;
  inputs: DcfModelInputs;
  output: DcfModelOutput;
}

export function buildDcfScenarios(baseInputs: DcfModelInputs): DcfScenarioDefinition[] {
  const bullInputs: DcfModelInputs = {
    ...baseInputs,
    fcfGrowthPct: Number((baseInputs.fcfGrowthPct + 3.5).toFixed(2)),
    waccPct: Number(Math.max(5.5, baseInputs.waccPct - 1.0).toFixed(2)),
    terminalGrowthPct: Number(Math.min(6.5, baseInputs.terminalGrowthPct + 0.5).toFixed(2)),
  };

  const baseDefInputs = { ...baseInputs };

  const bearInputs: DcfModelInputs = {
    ...baseInputs,
    fcfGrowthPct: Number((baseInputs.fcfGrowthPct - 3.5).toFixed(2)),
    waccPct: Number(Math.min(18, baseInputs.waccPct + 1.25).toFixed(2)),
    terminalGrowthPct: Number(Math.max(0, baseInputs.terminalGrowthPct - 0.5).toFixed(2)),
  };

  return [
    {
      id: 'bull',
      label: 'Bull Case (Optimis)',
      badgeTone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
      inputs: bullInputs,
      output: computeDcfModel(bullInputs),
    },
    {
      id: 'base',
      label: 'Base Case (Moderat)',
      badgeTone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
      inputs: baseDefInputs,
      output: computeDcfModel(baseDefInputs),
    },
    {
      id: 'bear',
      label: 'Bear Case (Pesimis)',
      badgeTone: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
      inputs: bearInputs,
      output: computeDcfModel(bearInputs),
    },
  ];
}



