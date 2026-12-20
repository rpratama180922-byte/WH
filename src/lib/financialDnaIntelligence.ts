/**
 * Financial DNA & Economic Reality Intelligence — pure deterministic core.
 *
 * Engine A: Financial DNA vector + robust deviation (median/MAD expanding
 *   baseline, no look-ahead), change points, peer similarity.
 * Engine B: Economic-Accounting consistency from *available* mapped
 *   components only; insufficient components -> score null.
 * Engine C: Hidden capital consumption (growth capital intensity/efficiency,
 *   cash burden, maintenance-vs-expansion estimate ranges, classification).
 *
 * Methodology: FDNA-CORE-v1.0.0. Scores are evidence-strength measures, never
 * fraud probabilities and never proof of manipulation/absence of it.
 * Only features whose inputs actually exist are computed; everything else is
 * reported UNAVAILABLE with the missing input named.
 */

export const FDNA_METHODOLOGY_VERSION = 'FDNA-CORE-v1.0.0';
export const FDNA_UNAVAILABLE = 'UNAVAILABLE';

export type FdnaClassification = 'LIVE' | 'REPORTED' | 'DERIVED' | 'ESTIMATED' | 'SIMULATED' | 'UNAVAILABLE';

export interface StatementLike {
  statementType: string;
  fiscalYear: number;
  periodLabel?: string;
  periodEndDate?: string;
  publicationDate?: string;
  sourceProvider?: string;
  items?: Array<{ lineCode: string; lineName?: string; amount: number }>;
}

export interface YearFinancials {
  year: number;
  revenue: number | null;
  grossProfit: number | null;
  operatingProfit: number | null;
  netIncome: number | null;
  cfo: number | null;
  capex: number | null;
  fcf: number | null;
  cash: number | null;
  totalAssets: number | null;
  totalDebt: number | null;
  totalLiabilities: number | null;
  totalEquity: number | null;
  receivables: number | null;
  inventory: number | null;
  payables: number | null;
  depreciation: number | null;
  grossMarginPct: number | null;
  operatingMarginPct: number | null;
  netMarginPct: number | null;
  revenueGrowthPct: number | null;
  sourceProvider: string;
  periodEndDate: string | null;
  publicationDate: string | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (v: number | null): number | null => (v == null ? null : Math.round(v * 10) / 10);
const pctChange = (cur: number | null, prev: number | null): number | null =>
  cur != null && prev != null && prev !== 0 ? ((cur - prev) / Math.abs(prev)) * 100 : null;
const ratio = (a: number | null, b: number | null): number | null =>
  a != null && b != null && b !== 0 ? (a / b) * 100 : null;

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function quantile(xs: number[], q: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const idx = clamp(q * (s.length - 1), 0, s.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return lo === hi ? s[lo] : s[lo] + (s[hi] - s[lo]) * (idx - lo);
}

export function buildYearFinancials(
  statements: StatementLike[],
  ratios: Array<Record<string, any>> = []
): YearFinancials[] {
  const years = Array.from(new Set(statements.map((s) => s.fiscalYear).filter(Boolean))).sort((a, b) => a - b);
  const ratioByYear = new Map(ratios.map((r) => [Number(r.fiscalYear), r]));
  const get = (type: string, year: number, codes: string[]): number | null => {
    const s = statements.find((x) => x.statementType === type && x.fiscalYear === year);
    if (!s) return null;
    for (const code of codes) {
      const it = (s.items ?? []).find((i) => i.lineCode === code);
      if (it && Number.isFinite(Number(it.amount))) return Number(it.amount);
    }
    return null;
  };
  return years.map((year) => {
    const meta = statements.find((s) => s.fiscalYear === year);
    const r = ratioByYear.get(year) ?? {};
    const capexRaw = get('CASHFLOW', year, ['CAPEX', 'CAPITAL_EXPENDITURE']);
    const revenue = get('INCOME', year, ['REVENUE', 'TOTAL_REVENUE', 'NET_REVENUE']);
    const grossProfit = get('INCOME', year, ['GROSS_PROFIT']);
    const operatingProfit = get('INCOME', year, ['OPERATING_PROFIT', 'OPERATING_INCOME', 'EBIT']);
    const netIncome = get('INCOME', year, ['NET_INCOME', 'NET_PROFIT']);
    const cfo = get('CASHFLOW', year, ['CFO', 'OPERATING_CASH_FLOW']);
    return {
      year,
      revenue,
      grossProfit,
      operatingProfit,
      netIncome,
      cfo,
      capex: capexRaw != null ? Math.abs(capexRaw) : null,
      fcf: get('CASHFLOW', year, ['FCF']),
      cash: get('BALANCE', year, ['CASH', 'CASH_AND_EQUIVALENTS']),
      totalAssets: get('BALANCE', year, ['TOTAL_ASSETS', 'ASSETS']),
      totalDebt: get('BALANCE', year, ['TOTAL_DEBT']),
      totalLiabilities: get('BALANCE', year, ['TOTAL_LIABILITIES']),
      totalEquity: get('BALANCE', year, ['TOTAL_EQUITY']),
      receivables: get('BALANCE', year, ['RECEIVABLES', 'ACCOUNTS_RECEIVABLE', 'TRADE_RECEIVABLES']),
      inventory: get('BALANCE', year, ['INVENTORY']),
      payables: get('BALANCE', year, ['PAYABLES', 'ACCOUNTS_PAYABLE', 'TRADE_PAYABLES']),
      depreciation: (() => { const d = get('CASHFLOW', year, ['DEPRECIATION', 'DEPRECIATION_AMORTIZATION']) ?? get('INCOME', year, ['DEPRECIATION']); return d != null ? Math.abs(d) : null; })(),
      grossMarginPct: (grossProfit != null && revenue ? (grossProfit / revenue) * 100 : null) ?? num(r.grossMarginPct),
      operatingMarginPct: (operatingProfit != null && revenue ? (operatingProfit / revenue) * 100 : null) ?? num(r.operatingMarginPct),
      netMarginPct: (netIncome != null && revenue ? (netIncome / revenue) * 100 : null) ?? num(r.netMarginPct),
      revenueGrowthPct: num(r.revenueGrowthPct),
      sourceProvider: meta?.sourceProvider ?? 'Laporan keuangan',
      periodEndDate: meta?.periodEndDate ?? null,
      publicationDate: meta?.publicationDate ?? null,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Engine A — DNA features                                             */
/* ------------------------------------------------------------------ */

export interface DnaFeatureDef {
  key: string;
  label: string;
  category: string;
  formula: string;
  requires: string;
}

export const DNA_FEATURE_DEFS: DnaFeatureDef[] = [
  { key: 'revenueGrowth', label: 'Revenue Growth', category: 'Revenue Behavior', formula: 'ΔRevenue / Revenue(t-1) × 100', requires: 'Revenue 2 tahun' },
  { key: 'revenueCashConversion', label: 'Revenue→CFO Conversion', category: 'Revenue Behavior', formula: 'CFO / Revenue × 100', requires: 'CFO, Revenue' },
  { key: 'receivablesVsRevenueGap', label: 'Receivables − Revenue Growth', category: 'Revenue Recognition', formula: 'growth(Receivables) − growth(Revenue) (pp)', requires: 'Receivables 2 tahun' },
  { key: 'netIncomeCashConversion', label: 'Net Income→CFO Conversion', category: 'Earnings Quality', formula: 'CFO / NetIncome × 100', requires: 'CFO, NetIncome' },
  { key: 'accrualIntensity', label: 'Accrual Intensity', category: 'Earnings Quality', formula: '(NetIncome − CFO) / TotalAssets × 100', requires: 'NetIncome, CFO, TotalAssets' },
  { key: 'ebitdaCashConversion', label: 'EBITDA→CFO Conversion', category: 'Earnings Quality', formula: 'CFO / EBITDA × 100 (EBITDA = OperatingProfit + Depreciation)', requires: 'CFO, OperatingProfit, Depreciation' },
  { key: 'grossMargin', label: 'Gross Margin', category: 'Operating Cost', formula: 'GrossProfit / Revenue × 100 (fallback rasio)', requires: 'GrossProfit atau rasio' },
  { key: 'operatingMargin', label: 'Operating Margin', category: 'Operating Cost', formula: 'OperatingProfit / Revenue × 100 (fallback rasio)', requires: 'OperatingProfit atau rasio' },
  { key: 'netMargin', label: 'Net Margin', category: 'Operating Cost', formula: 'NetIncome / Revenue × 100 (fallback rasio)', requires: 'NetIncome atau rasio' },
  { key: 'operatingCostElasticity', label: 'Operating Cost Elasticity', category: 'Operating Cost', formula: 'growth(Revenue−OperatingProfit) / growth(Revenue)', requires: 'Revenue, OperatingProfit 2 tahun' },
  { key: 'assetIntensity', label: 'Asset Intensity', category: 'Asset Structure', formula: 'TotalAssets / Revenue × 100', requires: 'TotalAssets, Revenue' },
  { key: 'assetTurnover', label: 'Asset Turnover', category: 'Asset Structure', formula: 'Revenue / TotalAssets', requires: 'Revenue, TotalAssets' },
  { key: 'assetVsRevenueGrowthGap', label: 'Asset − Revenue Growth', category: 'Asset Structure', formula: 'growth(TotalAssets) − growth(Revenue) (pp)', requires: 'TotalAssets, Revenue 2 tahun' },
  { key: 'receivablesDays', label: 'Receivable Days', category: 'Working Capital', formula: 'Receivables / Revenue × 365', requires: 'Receivables, Revenue' },
  { key: 'inventoryDays', label: 'Inventory Days', category: 'Working Capital', formula: 'Inventory / COGS × 365', requires: 'Inventory, COGS' },
  { key: 'payablesDays', label: 'Payable Days', category: 'Working Capital', formula: 'Payables / COGS × 365', requires: 'Payables, COGS' },
  { key: 'cashConversionCycle', label: 'Cash Conversion Cycle', category: 'Working Capital', formula: 'ReceivableDays + InventoryDays − PayableDays', requires: 'Receivables, Inventory, Payables, COGS' },
  { key: 'wcIntensity', label: 'Working Capital Intensity', category: 'Working Capital', formula: '(Receivables + Inventory − Payables) / Revenue × 100', requires: 'Komponen WC lengkap' },
  { key: 'capexIntensity', label: 'Capex Intensity', category: 'Capital Behavior', formula: 'Capex / Revenue × 100', requires: 'Capex, Revenue' },
  { key: 'capexToCfo', label: 'Capex / CFO', category: 'Capital Behavior', formula: 'Capex / |CFO| × 100', requires: 'Capex, CFO' },
  { key: 'depreciationRate', label: 'Depreciation / Total Assets', category: 'Capital Behavior', formula: 'Depreciation / TotalAssets × 100', requires: 'Depreciation' },
  { key: 'revenueVolatility', label: 'Revenue Growth Volatility (rolling)', category: 'Revenue Behavior', formula: 'Stdev 3 tahun terakhir dari revenueGrowth', requires: 'Revenue 4 tahun' },
];

export function computeDnaFeatures(years: YearFinancials[]): Map<string, Array<number | null>> {
  const out = new Map<string, Array<number | null>>();
  const at = (i: number) => years[i];
  const series = (fn: (cur: YearFinancials, prev: YearFinancials | null, i: number) => number | null) =>
    years.map((y, i) => fn(y, i > 0 ? at(i - 1) : null, i));
  const cogs = (y: YearFinancials) => (y.revenue != null && y.grossProfit != null ? y.revenue - y.grossProfit : null);

  out.set('revenueGrowth', series((c, p) => pctChange(c.revenue, p?.revenue ?? null)));
  out.set('revenueCashConversion', series((c) => ratio(c.cfo, c.revenue)));
  out.set('receivablesVsRevenueGap', series((c, p) => {
    const rg = pctChange(c.receivables, p?.receivables ?? null);
    const vg = pctChange(c.revenue, p?.revenue ?? null);
    return rg != null && vg != null ? rg - vg : null;
  }));
  out.set('netIncomeCashConversion', series((c) => ratio(c.cfo, c.netIncome)));
  out.set('accrualIntensity', series((c) => (c.netIncome != null && c.cfo != null ? ratio(c.netIncome - c.cfo, c.totalAssets) : null)));
  out.set('ebitdaCashConversion', series((c) => {
    const ebitda = c.operatingProfit != null && c.depreciation != null ? c.operatingProfit + c.depreciation : null;
    return ratio(c.cfo, ebitda);
  }));
  out.set('grossMargin', series((c) => c.grossMarginPct));
  out.set('operatingMargin', series((c) => c.operatingMarginPct));
  out.set('netMargin', series((c) => c.netMarginPct));
  out.set('operatingCostElasticity', series((c, p) => {
    const cost = (y: YearFinancials) => (y.revenue != null && y.operatingProfit != null ? y.revenue - y.operatingProfit : null);
    const cg = pctChange(cost(c), p ? cost(p) : null);
    const vg = pctChange(c.revenue, p?.revenue ?? null);
    return cg != null && vg != null && Math.abs(vg) >= 1 ? cg / vg : null;
  }));
  out.set('assetIntensity', series((c) => ratio(c.totalAssets, c.revenue)));
  out.set('assetTurnover', series((c) => (c.revenue != null && c.totalAssets ? c.revenue / c.totalAssets : null)));
  out.set('assetVsRevenueGrowthGap', series((c, p) => {
    const ag = pctChange(c.totalAssets, p?.totalAssets ?? null);
    const vg = pctChange(c.revenue, p?.revenue ?? null);
    return ag != null && vg != null ? ag - vg : null;
  }));
  out.set('receivablesDays', series((c) => (c.receivables != null && c.revenue ? (c.receivables / c.revenue) * 365 : null)));
  out.set('inventoryDays', series((c) => { const cg = cogs(c); return c.inventory != null && cg ? (c.inventory / cg) * 365 : null; }));
  out.set('payablesDays', series((c) => { const cg = cogs(c); return c.payables != null && cg ? (c.payables / cg) * 365 : null; }));
  out.set('cashConversionCycle', series((c, p, i) => {
    const rd = out.get('receivablesDays')?.[i];
    const id = out.get('inventoryDays')?.[i];
    const pd = out.get('payablesDays')?.[i];
    return rd != null && id != null && pd != null ? rd + id - pd : null;
  }));
  out.set('wcIntensity', series((c) => (c.receivables != null && c.inventory != null && c.payables != null ? ratio(c.receivables + c.inventory - c.payables, c.revenue) : null)));
  out.set('capexIntensity', series((c) => ratio(c.capex, c.revenue)));
  out.set('capexToCfo', series((c) => (c.capex != null && c.cfo ? ratio(c.capex, Math.abs(c.cfo)) : null)));
  out.set('depreciationRate', series((c) => ratio(c.depreciation, c.totalAssets)));
  const growthSeries = out.get('revenueGrowth') ?? [];
  out.set('revenueVolatility', years.map((_, i) => {
    const window = growthSeries.slice(Math.max(0, i - 2), i + 1).filter((x): x is number => x != null);
    if (window.length < 3) return null;
    const m = mean(window) as number;
    return Math.sqrt(window.reduce((a, x) => a + (x - m) ** 2, 0) / window.length);
  }));
  return out;
}

export interface DnaFeatureResult {
  key: string;
  label: string;
  category: string;
  formula: string;
  status: 'AVAILABLE' | 'UNAVAILABLE';
  unavailableReason?: string;
  observations: number;
  latestValue: number | null;
  baselineMedian: number | null;
  baselineMad: number | null;
  robustZ: number | null;
  series: Array<number | null>;
}

export interface DnaDeviationResult {
  score: number | null;
  status: 'OK' | 'INSUFFICIENT DATA';
  computableFeatures: number;
  timeline: Array<{ year: number; score: number | null; maxAbsZ: number | null }>;
  changePoints: Array<{ year: number; feature: string; robustZ: number; detail: string }>;
  anomalies: Array<{
    feature: string;
    label: string;
    latestValue: number | null;
    baselineMedian: number | null;
    robustZ: number | null;
    direction: string;
    potentialExplanation: string;
    alternativeExplanation: string;
  }>;
}

const FEATURE_EXPLANATIONS: Record<string, { up: string; down: string; alt: string }> = {
  revenueCashConversion: { up: 'Koleksi kas menguat relatif terhadap pendapatan tercatat.', down: 'Pendapatan tumbuh lebih cepat daripada realisasi kas — pola piutang/accrual perlu diperiksa.', alt: 'Perubahan timing penagihan atau musim bisnis dapat menjelaskan.' },
  netIncomeCashConversion: { up: 'Laba semakin terkonversi menjadi kas operasi.', down: 'Laba bersih tidak diikuti CFO — accrual intensity / working capital perlu diperiksa.', alt: 'Investasi WC musiman atau item non-kas satu kali dapat menjadi penyebab.' },
  accrualIntensity: { up: 'Komponen akrual dalam laba meningkat relatif terhadap aset.', down: 'Akrual menurun; laba lebih didukung kas.', alt: 'Perubahan kebijakan estimasi atau transaksi non-rutin.' },
  receivablesVsRevenueGap: { up: 'Piutang tumbuh jauh melampaui pendapatan — revenue recognition & kolektibilitas piutang patut diaudit.', down: 'Piutang tumbuh lebih lambat dari pendapatan; penagihan relatif membaik.', alt: 'Perubahan syarat kredit pelanggan atau mix penjualan tunai vs kredit.' },
  assetVsRevenueGrowthGap: { up: 'Aset tumbuh lebih cepat dari pendapatan — intensitas aset meningkat.', down: 'Pendapatan tumbuh lebih cepat dari aset — utilisasi aset membaik.', alt: 'Siklus investasi kapasitas yang mendahului pendapatan dapat menjelaskan.' },
  ebitdaCashConversion: { up: 'Konversi EBITDA ke kas menguat.', down: 'EBITDA tidak terkonversi ke CFO — WC/capex pemeliharaan perlu diperiksa.', alt: 'Pembayaran dimuka atau perubahan syarat supplier.' },
};

export function robustZ(value: number, baseline: number[]): { z: number | null; median: number | null; mad: number | null } {
  if (baseline.length < 3) return { z: null, median: median(baseline), mad: null };
  const med = median(baseline) as number;
  const mad = median(baseline.map((x) => Math.abs(x - med))) as number;
  // Scale floor: 10% of |median| prevents z explosion when a feature is
  // near-constant historically (smooth trends would otherwise look anomalous).
  // Documented in FDNA-CORE-v1.0.0; true jumps (Scenario B) still breach.
  const scaled = Math.max(1.4826 * mad, Math.abs(med) * 0.1);
  if (scaled === 0) return { z: value === med ? 0 : null, median: med, mad };
  return { z: (value - med) / scaled, median: med, mad };
}

export function analyzeDna(years: YearFinancials[], featureSeries: Map<string, Array<number | null>>): {
  features: DnaFeatureResult[];
  deviation: DnaDeviationResult;
  vector: Array<{ key: string; label: string; latest: number; baseline: number; observations: number }>;
} {
  const n = years.length;
  const features: DnaFeatureResult[] = DNA_FEATURE_DEFS.map((def) => {
    const series = featureSeries.get(def.key) ?? years.map(() => null);
    const observed = series.map((v, i) => ({ v, i })).filter((x) => x.v != null) as Array<{ v: number; i: number }>;
    const latestIdx = n - 1;
    const latest = series[latestIdx] ?? null;
    const baseline = observed.filter((x) => x.i < latestIdx).map((x) => x.v);
    const rz = latest != null ? robustZ(latest, baseline) : { z: null, median: null, mad: null };
    const available = latest != null && observed.length >= 3;
    return {
      key: def.key,
      label: def.label,
      category: def.category,
      formula: def.formula,
      status: available ? 'AVAILABLE' : 'UNAVAILABLE',
      unavailableReason: available ? undefined : latest == null ? `Input tidak tersedia (${def.requires})` : `Observasi ${observed.length} < 3 untuk baseline robust`,
      observations: observed.length,
      latestValue: round1(latest),
      baselineMedian: round1(rz.median),
      baselineMad: round1(rz.mad),
      robustZ: rz.z != null ? round1(rz.z) : null,
      series: series.map((v) => round1(v)),
    };
  });

  // Deviation timeline: expanding baseline (prior years only — no look-ahead)
  const timeline: DnaDeviationResult['timeline'] = [];
  const changePoints: DnaDeviationResult['changePoints'] = [];
  for (let t = 0; t < n; t++) {
    const zs: number[] = [];
    let maxHit: { feature: string; z: number } | null = null;
    for (const def of DNA_FEATURE_DEFS) {
      const s = featureSeries.get(def.key) ?? [];
      const cur = s[t] ?? null;
      if (cur == null) continue;
      const baseline = s.slice(0, t).filter((x): x is number => x != null);
      const rz = robustZ(cur, baseline);
      if (rz.z != null) {
        zs.push(Math.abs(rz.z));
        if (Math.abs(rz.z) >= 3 && (!maxHit || Math.abs(rz.z) > Math.abs(maxHit.z))) maxHit = { feature: def.key, z: rz.z };
      }
    }
    const score = zs.length >= 3 ? clamp((mean(zs) as number) / 4.5 * 100, 0, 100) : null;
    const maxAbsZ = zs.length ? Math.max(...zs) : null;
    timeline.push({ year: years[t].year, score: round1(score), maxAbsZ: round1(maxAbsZ) });
    if (maxHit && (score == null || score >= 40)) {
      changePoints.push({
        year: years[t].year,
        feature: maxHit.feature,
        robustZ: round1(maxHit.z) as number,
        detail: `Fitur "${maxHit.feature}" menembus |robust-z| ≥ 3 pada FY${years[t].year} terhadap baseline tahun-tahun sebelumnya.`,
      });
    }
  }

  const computable = features.filter((f) => f.robustZ != null);
  const latestScore = timeline[timeline.length - 1]?.score ?? null;
  const anomalies = computable
    .filter((f) => f.robustZ != null && Math.abs(f.robustZ) >= 2.5)
    .sort((a, b) => Math.abs(b.robustZ as number) - Math.abs(a.robustZ as number))
    .map((f) => {
      const ex = FEATURE_EXPLANATIONS[f.key];
      const dir = (f.robustZ as number) > 0 ? 'di atas' : 'di bawah';
      return {
        feature: f.key,
        label: f.label,
        latestValue: f.latestValue,
        baselineMedian: f.baselineMedian,
        robustZ: f.robustZ,
        direction: `${f.label} berada ${dir} baseline historis (median ${f.baselineMedian}) pada FY${years[n - 1]?.year}.`,
        potentialExplanation: ex ? ((f.robustZ as number) > 0 ? ex.up : ex.down) : 'Perubahan pola perilaku fitur vs baseline historis perusahaan sendiri; penyebab spesifik memerlukan pemeriksaan disclosure.',
        alternativeExplanation: ex?.alt ?? 'Faktor musiman, transaksi satu kali, atau perubahan kebijakan akuntansi dapat menjadi penjelasan alternatif.',
      };
    });

  const deviation: DnaDeviationResult = {
    score: latestScore,
    status: latestScore != null ? 'OK' : 'INSUFFICIENT DATA',
    computableFeatures: computable.length,
    timeline,
    changePoints,
    anomalies,
  };

  // DNA vector: min-max normalized latest vs baseline median per feature
  const vector = features
    .filter((f) => f.latestValue != null && f.observations >= 3)
    .slice(0, 12)
    .map((f) => {
      const vals = f.series.filter((x): x is number => x != null);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const scale = (v: number | null) => (v == null ? 50 : max === min ? 50 : clamp(((v - min) / (max - min)) * 100, 0, 100));
      return {
        key: f.key,
        label: f.label,
        latest: Math.round(scale(f.latestValue)),
        baseline: Math.round(scale(f.baselineMedian)),
        observations: f.observations,
      };
    });

  return { features, deviation, vector };
}

/* ---------------- Peer similarity ---------------- */

export interface PeerInput {
  symbol: string;
  name: string;
  sector?: string;
  features: Record<string, number | null>;
}

export interface PeerSimilarityResult {
  status: 'OK' | 'INSUFFICIENT DATA';
  peerCount: number;
  comparedFeatures: string[];
  peers: Array<{ symbol: string; name: string; similarity: number | null; note: string }>;
  mostSimilar: string | null;
  note: string;
}

const PEER_SCALES: Record<string, number> = {
  revenueGrowth: 20, grossMargin: 15, operatingMargin: 12, netMargin: 10,
  revenueCashConversion: 40, accrualIntensity: 8, assetIntensity: 60, capexIntensity: 8,
};

export function computePeerSimilarity(
  targetFeatures: Record<string, number | null>,
  peers: PeerInput[]
): PeerSimilarityResult {
  const keys = Object.keys(PEER_SCALES).filter((k) => targetFeatures[k] != null);
  const scored = peers.map((p) => {
    const diffs: number[] = [];
    for (const k of keys) {
      const pv = p.features[k];
      const tv = targetFeatures[k];
      if (pv != null && tv != null) diffs.push(Math.abs(pv - tv) / (PEER_SCALES[k] ?? 10));
    }
    if (diffs.length < 3) return { symbol: p.symbol, name: p.name, similarity: null, note: `Fitur bersama < 3 (${diffs.length})` };
    const dist = mean(diffs) as number;
    return { symbol: p.symbol, name: p.name, similarity: Math.round((1 / (1 + dist)) * 1000) / 10, note: `${diffs.length} fitur bersama` };
  });
  const ranked = [...scored].sort((a, b) => (b.similarity ?? -1) - (a.similarity ?? -1));
  const ok = ranked.filter((r) => r.similarity != null).length >= 3 && keys.length >= 3;
  return {
    status: ok ? 'OK' : 'INSUFFICIENT DATA',
    peerCount: peers.length,
    comparedFeatures: keys,
    peers: ranked,
    mostSimilar: ok ? ranked[0].symbol : null,
    note: ok
      ? `Similarity = 100 × 1/(1+mean normalized distance) atas ${keys.length} fitur bersama. Peer dipilih dari grup yang sama; snapshot peer terbatas pada rasio tersedia.`
      : 'Butuh ≥3 peer dengan ≥3 fitur bersama yang terukur.',
  };
}

/* ------------------------------------------------------------------ */
/* Engine B — Economic reality                                         */
/* ------------------------------------------------------------------ */

export interface ExternalEvidenceInput {
  id: string;
  label: string;
  indicator: string;
  value: number | null;
  previousValue?: number | null;
  unit?: string | null;
  period?: string | null;
  source: string;
  classification: FdnaClassification;
  reliability?: number | null;
}

export const INDUSTRY_EVIDENCE_REQUIREMENTS: Record<string, string[]> = {
  mining: ['volume produksi', 'volume penjualan', 'harga komoditas', 'kapasitas produksi', 'persediaan komoditas'],
  manufacturing: ['kapasitas produksi', 'volume produksi', 'utilisasi pabrik', 'harga bahan baku', 'volume penjualan'],
  consumer: ['volume penjualan', 'harga jual', 'harga bahan baku', 'pertumbuhan outlet'],
  banking: ['kredit disalurkan', 'dana pihak ketiga', 'nim', 'npl'],
  telecom: ['jumlah pelanggan', 'arpu', 'trafik data', 'capex jaringan'],
  energy: ['volume produksi', 'tarif', 'kapasitas', 'utilisasi'],
  generic: ['volume penjualan', 'harga jual', 'kapasitas produksi'],
};

export type IndustryGroup = keyof typeof INDUSTRY_EVIDENCE_REQUIREMENTS;

export function classifyIndustryGroup(sector: string | null | undefined): IndustryGroup {
  const s = (sector ?? '').toLowerCase();
  if (/bank|financial|keuangan/.test(s)) return 'banking';
  if (/telekom|media|technology|teknologi/.test(s)) return 'telecom';
  if (/energi|energy|infrastruktur|infrastructure|utilit/.test(s)) return 'energy';
  if (/basic|material|tambang|mining|logam/.test(s)) return 'mining';
  if (/industri|industrial|manufactur/.test(s)) return 'manufacturing';
  if (/konsumer|consumer|retail/.test(s)) return 'consumer';
  return 'generic';
}

export interface EconomicComponent {
  key: string;
  label: string;
  score: number | null;
  weight: number;
  status: 'AVAILABLE' | 'UNAVAILABLE';
  evidence: string;
  gapPct: number | null;
  uncertaintyPct: number | null;
}

export interface EconomicRealityResult {
  score: number | null;
  status: 'OK' | 'INSUFFICIENT DATA';
  components: EconomicComponent[];
  coveragePct: number;
  requiredIndicators: Array<{ indicator: string; available: boolean; source: string | null }>;
  estimatedRevenue: { value: number | null; label: string; gapPct: number | null; assumptions: string[] };
  divergences: Array<{ component: string; detail: string; score: number | null }>;
}

const ECON_WEIGHTS: Record<string, number> = {
  revenueEconomicAlignment: 0.3,
  inventoryMovementConsistency: 0.2,
  capexCapacityAlignment: 0.2,
  receivableCashAlignment: 0.15,
  costInputAlignment: 0.15,
};

export function analyzeEconomicReality(input: {
  years: YearFinancials[];
  external: ExternalEvidenceInput[];
  industryGroup: IndustryGroup;
  classification: FdnaClassification;
}): EconomicRealityResult {
  const { years, external, industryGroup } = input;
  const latest = years[years.length - 1];
  const prev = years[years.length - 2];
  const find = (needle: string) => external.find((e) => normalizeKey(e.indicator).includes(normalizeKey(needle)) || normalizeKey(e.label).includes(normalizeKey(needle)));
  const growthOf = (e: ExternalEvidenceInput | undefined) => (e ? pctChange(e.value, e.previousValue ?? null) : null);
  const acctRevGrowth = latest && prev ? pctChange(latest.revenue, prev.revenue) : null;
  const unc = (e?: ExternalEvidenceInput) => (e && e.reliability != null ? Math.round((1 - clamp(e.reliability, 0, 1)) * 40 * 10) / 10 : 20);

  const components: EconomicComponent[] = [];
  const push = (key: string, label: string, gap: number | null, ev: ExternalEvidenceInput | undefined, evidenceText: string) => {
    const score = gap != null ? clamp(100 - Math.abs(gap) * 4, 0, 100) : null;
    components.push({
      key, label, score: round1(score), weight: ECON_WEIGHTS[key] ?? 0.1,
      status: score != null ? 'AVAILABLE' : 'UNAVAILABLE',
      evidence: evidenceText,
      gapPct: round1(gap),
      uncertaintyPct: gap != null ? unc(ev) : null,
    });
  };

  const salesVol = find('volume penjualan') ?? find('sales volume');
  const salesGrowth = growthOf(salesVol);
  push(
    'revenueEconomicAlignment', 'Revenue–Economic Activity Alignment',
    acctRevGrowth != null && salesGrowth != null ? acctRevGrowth - salesGrowth : null,
    salesVol,
    salesVol ? `${salesVol.label} (${salesVol.source}, ${salesVol.period ?? '-'}) tumbuh ${salesGrowth?.toFixed(1)}% vs revenue tercatat ${acctRevGrowth?.toFixed(1)}%` : 'Volume penjualan eksternal tidak tersedia.'
  );

  const prodVol = find('volume produksi') ?? find('production volume');
  const prodGrowth = growthOf(prodVol);
  const invGrowth = latest && prev ? pctChange(latest.inventory, prev.inventory) : null;
  push(
    'inventoryMovementConsistency', 'Inventory Movement Consistency',
    prodGrowth != null && invGrowth != null ? invGrowth - prodGrowth : null,
    prodVol,
    prodVol && invGrowth != null ? `Inventory tercatat tumbuh ${invGrowth.toFixed(1)}% vs volume produksi ${prodGrowth?.toFixed(1)}% (${prodVol.source})` : 'Butuh persediaan tercatat + volume produksi eksternal dengan satuan konsisten.'
  );

  const capacity = find('kapasitas') ?? find('capacity');
  const capGrowth = growthOf(capacity);
  const capexGrowth = latest && prev ? pctChange(latest.capex, prev.capex) : null;
  push(
    'capexCapacityAlignment', 'Capex–Capacity Alignment',
    capGrowth != null && capexGrowth != null ? capexGrowth - capGrowth : null,
    capacity,
    capacity && capexGrowth != null ? `Capex tumbuh ${capexGrowth.toFixed(1)}% vs kapasitas ${capGrowth?.toFixed(1)}% (${capacity.source})` : 'Kapasitas observable tidak tersedia di sumber existing.'
  );

  const cfoGrowth = latest && prev ? pctChange(latest.cfo, prev.cfo) : null;
  push(
    'receivableCashAlignment', 'Receivable–Cash Collection Alignment (internal derived)',
    acctRevGrowth != null && cfoGrowth != null ? acctRevGrowth - cfoGrowth : null,
    undefined,
    acctRevGrowth != null && cfoGrowth != null ? `Revenue tumbuh ${acctRevGrowth.toFixed(1)}% vs CFO ${cfoGrowth.toFixed(1)}% (derived dari laporan; bukan bukti eksternal)` : 'CFO/revenue tidak lengkap.'
  );

  const inputPrice = find('harga bahan baku') ?? find('harga komoditas') ?? find('commodity price');
  const inputGrowth = growthOf(inputPrice);
  const marginDelta = latest && prev && latest.operatingMarginPct != null && prev.operatingMarginPct != null ? latest.operatingMarginPct - prev.operatingMarginPct : null;
  push(
    'costInputAlignment', 'Cost–Economic Input Alignment',
    inputGrowth != null && marginDelta != null ? marginDelta + inputGrowth : null,
    inputPrice,
    inputPrice && marginDelta != null ? `Δoperating margin ${marginDelta.toFixed(1)}pp vs perubahan harga input ${inputGrowth?.toFixed(1)}% (${inputPrice.source})` : 'Harga input eksternal / margin tidak tersedia.'
  );

  const available = components.filter((c) => c.score != null);
  const wSum = available.reduce((a, c) => a + c.weight, 0);
  const score = available.length >= 2 && wSum > 0 ? round1(available.reduce((a, c) => a + ((c.score as number) * c.weight) / wSum, 0)) : null;

  const required = INDUSTRY_EVIDENCE_REQUIREMENTS[industryGroup].map((indicator) => {
    const hit = find(indicator);
    return { indicator, available: !!hit, source: hit ? `${hit.source} · ${hit.classification}` : null };
  });
  const coveragePct = required.length ? Math.round((required.filter((r) => r.available).length / required.length) * 100) : 0;

  let estimatedRevenue: EconomicRealityResult['estimatedRevenue'] = {
    value: null,
    label: 'Estimasi revenue ekonomi tidak dapat dihitung',
    gapPct: null,
    assumptions: ['Butuh volume penjualan × harga terealisasi (atau volume produksi + perubahan persediaan dengan satuan konsisten).'],
  };
  const price = find('harga jual') ?? find('harga terealisasi') ?? find('realized price') ?? find('harga komoditas');
  if (salesVol?.value != null && price?.value != null) {
    const est = salesVol.value * price.value;
    estimatedRevenue = {
      value: round1(est),
      label: `ESTIMATED: volume × harga (${price.classification === 'SIMULATED' ? 'simulasi' : 'proxy pasar, bukan harga terealisasi perusahaan'})`,
      gapPct: latest?.revenue ? round1(((latest.revenue - est) / Math.abs(latest.revenue)) * 100) : null,
      assumptions: [
        `Volume penjualan ${salesVol.value} ${salesVol.unit ?? ''} (${salesVol.source})`,
        `Harga ${price.value} ${price.unit ?? ''} (${price.source}) — benchmark pasar ≠ realized price perusahaan`,
        `Ketidakpastian ±${unc(price)}% mengikuti reliabilitas sumber harga`,
      ],
    };
  } else if (prodVol?.value != null && latest?.inventory != null && prev?.inventory != null) {
    estimatedRevenue = {
      value: null,
      label: 'Volume produksi tersedia, tetapi estimasi penjualan ditahan',
      gapPct: null,
      assumptions: ['Rumus SalesVolume = Production + OpeningInventory − ClosingInventory hanya dipakai bila satuan konsisten; satuan persediaan tercatat (nilai IDR) tidak sebanding dengan volume fisik sehingga estimasi ditahan.'],
    };
  }

  const divergences = components
    .filter((c) => c.score != null && c.score < 45)
    .map((c) => ({ component: c.label, detail: c.evidence, score: c.score }));

  return {
    score,
    status: score != null ? 'OK' : 'INSUFFICIENT DATA',
    components,
    coveragePct,
    requiredIndicators: required,
    estimatedRevenue,
    divergences,
  };
}

function normalizeKey(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/* ------------------------------------------------------------------ */
/* Engine C — Hidden capital consumption                             */
/* ------------------------------------------------------------------ */

export type GrowthClassification =
  | 'Capital Efficient Growth'
  | 'Sustainable but Capital Intensive'
  | 'Deteriorating Capital Efficiency'
  | 'Cash-Consuming Growth'
  | 'Insufficient Evidence';

export interface CapitalYearMetric {
  year: number;
  deltaRevenue: number | null;
  deltaEbitdaProxy: number | null;
  deltaCfo: number | null;
  incrementalCapex: number | null;
  incrementalWc: number | null;
  incrementalCapital: number | null;
  growthCapitalIntensity: number | null;
  cashConversionOfGrowth: number | null;
  growthCapitalEfficiency: number | null;
  fcfAfterInvestment: number | null;
  capitalReinvestmentRatio: number | null;
}

export interface CapitalConsumptionResult {
  series: CapitalYearMetric[];
  latest: CapitalYearMetric | null;
  classification: GrowthClassification;
  classificationReason: string;
  burdenScore: number | null;
  maintenanceEstimate: {
    status: 'ESTIMATED' | 'UNAVAILABLE';
    low: number | null;
    base: number | null;
    high: number | null;
    expansionLatest: number | null;
    method: string;
    confidence: string;
  };
  ebitdaBasis: string;
}

export function analyzeCapitalConsumption(years: YearFinancials[]): CapitalConsumptionResult {
  const ebitdaOf = (y: YearFinancials) =>
    y.operatingProfit != null && y.depreciation != null ? y.operatingProfit + y.depreciation : null;
  const wcOf = (y: YearFinancials) =>
    y.receivables != null && y.inventory != null && y.payables != null ? y.receivables + y.inventory - y.payables : null;
  const hasEbitda = years.some((y) => ebitdaOf(y) != null);

  const series: CapitalYearMetric[] = [];
  for (let i = 1; i < years.length; i++) {
    const c = years[i];
    const p = years[i - 1];
    const dRev = c.revenue != null && p.revenue != null ? c.revenue - p.revenue : null;
    const dEbitda = (() => { const a = ebitdaOf(c); const b = ebitdaOf(p); return a != null && b != null ? a - b : null; })();
    const dCfo = c.cfo != null && p.cfo != null ? c.cfo - p.cfo : null;
    const incCapex = c.capex != null && p.capex != null ? c.capex - p.capex : null;
    const wcC = wcOf(c); const wcP = wcOf(p);
    const incWc = wcC != null && wcP != null ? wcC - wcP : null;
    const incCapital = incCapex != null ? incCapex + (incWc ?? 0) : null;
    series.push({
      year: c.year,
      deltaRevenue: round1(dRev),
      deltaEbitdaProxy: round1(dEbitda),
      deltaCfo: round1(dCfo),
      incrementalCapex: round1(incCapex),
      incrementalWc: round1(incWc),
      incrementalCapital: round1(incCapital),
      growthCapitalIntensity: dRev != null && dRev > 0 && incCapital != null ? round1(incCapital / dRev) : null,
      cashConversionOfGrowth: dEbitda != null && dEbitda > 0 && dCfo != null ? round1(dCfo / dEbitda) : null,
      growthCapitalEfficiency: dEbitda != null && incCapital != null && incCapital > 0 ? round1(dEbitda / incCapital) : null,
      fcfAfterInvestment: c.cfo != null && c.capex != null ? round1(c.cfo - c.capex) : null,
      capitalReinvestmentRatio: c.capex != null && c.depreciation ? round1(c.capex / c.depreciation) : null,
    });
  }

  const latest = series[series.length - 1] ?? null;
  const latestYear = years[years.length - 1];
  const intensityHistory = series.filter((s) => s.growthCapitalIntensity != null && s.year !== latest?.year).map((s) => s.growthCapitalIntensity as number);
  const medianIntensity = median(intensityHistory);
  const intensityRising = latest?.growthCapitalIntensity != null && medianIntensity != null && medianIntensity > 0 && latest.growthCapitalIntensity > medianIntensity * 1.2;
  const gceHistory = series.filter((s) => s.growthCapitalEfficiency != null && s.year !== latest?.year).map((s) => s.growthCapitalEfficiency as number);
  const medianGce = median(gceHistory);
  const gceDeteriorating = latest?.growthCapitalEfficiency != null && medianGce != null && medianGce > 0 && latest.growthCapitalEfficiency < medianGce * 0.8;

  let classification: GrowthClassification;
  let reason: string;
  if (!latest || latest.deltaRevenue == null || years.length < 3) {
    classification = 'Insufficient Evidence';
    reason = `Butuh ≥3 tahun dan ΔRevenue terukur; tersedia ${years.length} tahun.`;
  } else if (latest.deltaRevenue > 0 && latest.fcfAfterInvestment != null && latest.fcfAfterInvestment < 0 && (latest.cashConversionOfGrowth == null || latest.cashConversionOfGrowth < 0.5)) {
    classification = 'Cash-Consuming Growth';
    reason = `Revenue bertambah (${Math.round(latest.deltaRevenue)}) tetapi FCF setelah capex negatif (${latest.fcfAfterInvestment}) dan cash conversion of growth lemah (${latest.cashConversionOfGrowth ?? 'n/a'}).`;
  } else if (gceDeteriorating || (intensityRising && (latest.cashConversionOfGrowth == null || latest.cashConversionOfGrowth < 0.7))) {
    classification = 'Deteriorating Capital Efficiency';
    reason = `Efisiensi modal melemah vs median historis (GCE kini ${latest.growthCapitalEfficiency ?? 'n/a'}, median ${medianGce ?? 'n/a'}) atau intensitas modal naik dengan cash conversion < 0.7.`;
  } else if (latest.fcfAfterInvestment != null && latest.fcfAfterInvestment >= 0 && intensityRising) {
    classification = 'Sustainable but Capital Intensive';
    reason = `FCF tetap positif (${latest.fcfAfterInvestment}) tetapi growth capital intensity naik di atas 1.2× median historis (${latest.growthCapitalIntensity}).`;
  } else if (latest.fcfAfterInvestment != null && latest.fcfAfterInvestment > 0 && latest.cashConversionOfGrowth != null && latest.cashConversionOfGrowth >= 0.7 && !intensityRising) {
    classification = 'Capital Efficient Growth';
    reason = `FCF positif, cash conversion of growth ≥ 0.7 (${latest.cashConversionOfGrowth}), intensitas modal tidak menanjak.`;
  } else if (latest.fcfAfterInvestment != null && latest.fcfAfterInvestment < 0) {
    classification = 'Deteriorating Capital Efficiency';
    reason = `FCF setelah capex negatif (${latest.fcfAfterInvestment}) pada tahun berjalan.`;
  } else {
    classification = 'Sustainable but Capital Intensive';
    reason = 'Pertumbuhan berlanjut dengan konsumsi modal terukur; kriteria efisiensi penuh tidak terpenuhi.';
  }

  // Hidden reinvestment burden (0–100): capex growth gap + conversion shortfall + FCF negativity
  let burdenScore: number | null = null;
  const prevYear = years[years.length - 2];
  const capexGrowth = latestYear && prevYear ? pctChange(latestYear.capex, prevYear.capex) : null;
  const revGrowth = latestYear && prevYear ? pctChange(latestYear.revenue, prevYear.revenue) : null;
  if (latest && capexGrowth != null && revGrowth != null) {
    const gapComponent = clamp(Math.max(0, capexGrowth - revGrowth) / 50, 0, 1) * 40;
    const conv = latest.cashConversionOfGrowth;
    const convComponent = conv == null ? 15 : clamp(1 - conv, 0, 1) * 35;
    const fcfComponent = latest.fcfAfterInvestment != null && latest.fcfAfterInvestment < 0 ? 25 : 0;
    burdenScore = round1(clamp(gapComponent + convComponent + fcfComponent, 0, 100));
  }

  // Maintenance vs expansion estimate (always ESTIMATED, never actual)
  const capexHistory = years.map((y) => y.capex).filter((x): x is number => x != null);
  const depHistory = years.map((y) => y.depreciation).filter((x): x is number => x != null);
  let maintenance: CapitalConsumptionResult['maintenanceEstimate'];
  if (capexHistory.length >= 2) {
    if (depHistory.length >= 2) {
      const baseDep = median(depHistory.slice(-3)) as number;
      maintenance = {
        status: 'ESTIMATED', low: round1(baseDep * 0.8), base: round1(baseDep), high: round1(baseDep * 1.2),
        expansionLatest: latestYear?.capex != null ? round1(Math.max(0, latestYear.capex - baseDep)) : null,
        method: 'ESTIMATED: base = median depresiasi 3 tahun (±20% rentang). Depresiasi bukan maintenance capex aktual; asumsi didokumentasikan.',
        confidence: 'LOW-MEDIUM (depresiasi tersedia, umur aset tidak)',
      };
    } else {
      const recent = capexHistory.slice(-3);
      maintenance = {
        status: 'ESTIMATED',
        low: round1(Math.min(...recent)), base: round1(median(recent)), high: round1(Math.max(...recent)),
        expansionLatest: latestYear?.capex != null ? round1(Math.max(0, latestYear.capex - (median(recent) as number))) : null,
        method: 'ESTIMATED: base = median capex 3 tahun terakhir, rentang = min–max. Depresiasi/guidance capex tidak tersedia sehingga klasifikasi hanya pola historis.',
        confidence: 'LOW (tanpa data depresiasi/umur aset)',
      };
    }
  } else {
    maintenance = { status: 'UNAVAILABLE', low: null, base: null, high: null, expansionLatest: null, method: 'Capex historis < 2 tahun.', confidence: 'INSUFFICIENT DATA' };
  }

  return {
    series,
    latest,
    classification,
    classificationReason: reason,
    burdenScore,
    maintenanceEstimate: maintenance,
    ebitdaBasis: hasEbitda ? 'EBITDA = OperatingProfit + Depreciation (terukur)' : 'EBITDA tidak tersedia (depresiasi tidak ada) — ΔEBITDA tidak dihitung; klasifikasi memakai ΔCFO/FCF/intensitas.',
  };
}

/* ------------------------------------------------------------------ */
/* Integrated findings + score                                         */
/* ------------------------------------------------------------------ */

export interface IntegratedFinding {
  rank: number;
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  whatHappened: string;
  whyItMatters: string;
  evidence: string[];
  potentialExplanation: string;
  alternativeExplanation: string;
  confidence: string;
  limitations: string;
  nextInvestigation: string;
}

export type OverallStatus = 'Stable' | 'Watchlist' | 'Diverging' | 'Deteriorating' | 'Insufficient Evidence';

export interface FinancialDnaResult {
  generatedAt: string;
  methodologyVersion: string;
  symbol: string;
  companyName: string;
  sector: string | null;
  industryGroup: IndustryGroup;
  dataClassification: FdnaClassification;
  years: YearFinancials[];
  provenance: { source: string; method: string; period: string };
  guards: string[];
  engineA: {
    features: DnaFeatureResult[];
    deviation: DnaDeviationResult;
    vector: Array<{ key: string; label: string; latest: number; baseline: number; observations: number }>;
    peerSimilarity: PeerSimilarityResult;
    stabilityScore: number | null;
  };
  engineB: EconomicRealityResult;
  engineC: CapitalConsumptionResult;
  integrated: {
    score: number | null;
    status: OverallStatus;
    components: Array<{ key: string; label: string; score: number | null; weight: number }>;
    partial: boolean;
  };
  findings: IntegratedFinding[];
  kpis: {
    dnaDeviation: number | null;
    economicConsistency: number | null;
    growthCapitalEfficiency: number | null;
    hiddenReinvestmentBurden: number | null;
    evidenceCoveragePct: number;
    overallStatus: OverallStatus;
  };
}

function growthEfficiencyScore(capital: CapitalConsumptionResult): number | null {
  const latest = capital.latest;
  if (!latest) return null;
  const hist = capital.series.map((s) => s.growthCapitalEfficiency).filter((x): x is number => x != null);
  if (latest.growthCapitalEfficiency != null && hist.length >= 3) {
    const below = hist.filter((x) => x < (latest.growthCapitalEfficiency as number)).length;
    return round1((below / hist.length) * 100);
  }
  if (latest.growthCapitalEfficiency != null) return round1(clamp(latest.growthCapitalEfficiency, 0, 1) * 100);
  return null;
}

export function buildFinancialDnaIntelligence(input: {
  symbol: string;
  companyName?: string;
  sector?: string | null;
  statements?: StatementLike[];
  ratios?: Array<Record<string, any>>;
  peers?: PeerInput[];
  externalEvidence?: ExternalEvidenceInput[];
  industryGroup?: IndustryGroup;
  dataClassification?: FdnaClassification;
  now?: string;
}): FinancialDnaResult {
  const now = input.now ?? new Date().toISOString();
  const symbol = (input.symbol || '').toUpperCase();
  const years = buildYearFinancials(input.statements ?? [], input.ratios ?? []);
  const classification = input.dataClassification ?? (years.length ? 'DERIVED' : 'UNAVAILABLE');
  const industryGroup = input.industryGroup ?? classifyIndustryGroup(input.sector ?? null);

  const featureSeries = computeDnaFeatures(years);
  const dna = analyzeDna(years, featureSeries);
  const latestFeatures: Record<string, number | null> = {};
  for (const f of dna.features) latestFeatures[f.key] = f.latestValue;
  const peerSimilarity = computePeerSimilarity(latestFeatures, input.peers ?? []);
  const stabilityScore = dna.deviation.score != null ? round1(100 - dna.deviation.score) : null;

  const engineB = analyzeEconomicReality({ years, external: input.externalEvidence ?? [], industryGroup, classification });
  const engineC = analyzeCapitalConsumption(years);
  const gceScore = growthEfficiencyScore(engineC);

  const components = [
    { key: 'dnaStability', label: 'Financial DNA Stability', score: stabilityScore, weight: 0.4 },
    { key: 'economicConsistency', label: 'Economic-Accounting Consistency', score: engineB.score, weight: 0.3 },
    { key: 'growthCapitalEfficiency', label: 'Growth Capital Efficiency', score: gceScore, weight: 0.3 },
  ];
  const availComps = components.filter((c) => c.score != null);
  const wSum = availComps.reduce((a, c) => a + c.weight, 0);
  const composite = stabilityScore != null && availComps.length >= 2 && wSum > 0
    ? round1(availComps.reduce((a, c) => a + ((c.score as number) * c.weight) / wSum, 0))
    : null;
  const overallStatus: OverallStatus =
    composite == null ? 'Insufficient Evidence'
      : composite >= 70 ? 'Stable'
        : composite >= 50 ? 'Watchlist'
          : composite >= 35 ? 'Diverging'
            : 'Deteriorating';

  const findingsRaw: Array<Omit<IntegratedFinding, 'rank'> & { rankScore: number }> = [];
  if (dna.deviation.score != null && dna.deviation.score >= 45) {
    const top = dna.deviation.anomalies[0];
    findingsRaw.push({
      rankScore: dna.deviation.score,
      severity: dna.deviation.score >= 65 ? 'HIGH' : 'MEDIUM',
      whatHappened: `Financial DNA deviation ${dna.deviation.score}/100 pada FY${years[years.length - 1]?.year}${top ? ` — fitur terkuat menyimpang: ${top.label} (robust-z ${top.robustZ})` : ''}.`,
      whyItMatters: 'Pola hubungan antar-variabel berubah dari karakter historis perusahaan itu sendiri; kualitas pertumbuhan perlu diuji ulang.',
      evidence: dna.deviation.anomalies.slice(0, 3).map((a) => a.direction),
      potentialExplanation: top?.potentialExplanation ?? 'Perubahan perilaku akuntansi/operasional vs baseline historis.',
      alternativeExplanation: top?.alternativeExplanation ?? 'Faktor musiman/transaksi satu kali.',
      confidence: 'MEDIUM (baseline robust perusahaan sendiri; bukan bukti manipulasi)',
      limitations: 'Deviation adalah statistik penyimpangan pola, bukan bukti fraud. Skor tinggi ≠ manipulasi; skor rendah ≠ bersih.',
      nextInvestigation: 'Buka disclosure perubahan kebijakan estimasi, piutang, dan rekonsiliasi laba–CFO pada periode penyimpangan.',
    });
  }
  if (engineB.score != null && engineB.score < 55) {
    findingsRaw.push({
      rankScore: 100 - engineB.score,
      severity: engineB.score < 40 ? 'HIGH' : 'MEDIUM',
      whatHappened: `Konsistensi ekonomi-akuntansi ${engineB.score}/100 — terdapat divergensi: ${engineB.divergences.map((d) => d.component).join(', ') || 'komponen di bawah 45'}.`,
      whyItMatters: 'Angka akuntansi belum sepenuhnya didukung indikator aktivitas ekonomi yang dapat diobservasi.',
      evidence: engineB.divergences.map((d) => d.detail),
      potentialExplanation: 'Timing produksi vs penjualan, perubahan persediaan, atau harga terealisasi berbeda dari benchmark.',
      alternativeExplanation: 'Proxy eksternal tidak mewakili realized price/volume perusahaan (basis estimasi lemah).',
      confidence: engineB.coveragePct >= 60 ? 'MEDIUM' : 'LOW (cakupan bukti eksternal terbatas)',
      limitations: 'Estimasi ekonomi ≠ aktual perusahaan; rentang ketidakpastian tercantum per komponen.',
      nextInvestigation: 'Verifikasi volume penjualan & harga terealisasi dari disclosure operasional emiten.',
    });
  }
  if (engineC.burdenScore != null && engineC.burdenScore >= 50) {
    findingsRaw.push({
      rankScore: engineC.burdenScore,
      severity: engineC.burdenScore >= 70 ? 'HIGH' : 'MEDIUM',
      whatHappened: `Hidden Reinvestment Burden ${engineC.burdenScore}/100; klasifikasi pertumbuhan: ${engineC.classification}.`,
      whyItMatters: engineC.classificationReason,
      evidence: [
        `Growth capital intensity: ${engineC.latest?.growthCapitalIntensity ?? 'INSUFFICIENT DATA'}`,
        `Cash conversion of growth: ${engineC.latest?.cashConversionOfGrowth ?? 'INSUFFICIENT DATA'}`,
        `FCF after investment: ${engineC.latest?.fcfAfterInvestment ?? 'INSUFFICIENT DATA'}`,
        `Maintenance capex (estimasi): base ${engineC.maintenanceEstimate.base ?? 'UNAVAILABLE'} [${engineC.maintenanceEstimate.low ?? '—'}–${engineC.maintenanceEstimate.high ?? '—'}]`,
      ],
      potentialExplanation: 'Pertumbuhan membutuhkan modal lebih besar per unit pendapatan (capex/WC), atau investasi kapasitas mendahului manfaatnya.',
      alternativeExplanation: 'Ekspansi produktif yang disengaja dapat tampak boros modal sebelum beroperasi penuh — pisahkan maintenance vs expansion.',
      confidence: engineC.maintenanceEstimate.status === 'ESTIMATED' ? 'MEDIUM-LOW (estimasi maintenance)' : 'LOW',
      limitations: engineC.ebitdaBasis,
      nextInvestigation: 'Pisahkan capex maintenance vs expansion dari disclosure proyek; uji utilisasi kapasitas pasca-investasi.',
    });
  }
  if (
    dna.deviation.score != null && dna.deviation.score >= 45 &&
    engineC.burdenScore != null && engineC.burdenScore >= 50
  ) {
    findingsRaw.push({
      rankScore: Math.max(dna.deviation.score, engineC.burdenScore) + 10,
      severity: 'HIGH',
      whatHappened: 'Perubahan pola DNA terjadi bersamaan dengan meningkatnya konsumsi modal tersembunyi.',
      whyItMatters: 'Kombinasi ini menguji kualitas pertumbuhan: pola berubah sementara modal yang dibutuhkan membesar dan konversi kas melemah.',
      evidence: [
        `DNA deviation ${dna.deviation.score}/100`,
        `Hidden burden ${engineC.burdenScore}/100 (${engineC.classification})`,
        ...(engineB.score != null ? [`Konsistensi ekonomi-akuntansi ${engineB.score}/100`] : []),
      ],
      potentialExplanation: 'Ekspansi agresif yang menyerap WC/capex sebelum pendapatan kas terealisasi.',
      alternativeExplanation: 'Siklus investasi multi-tahun yang normal untuk industri padat modal.',
      confidence: 'MEDIUM (dua engine independen searah)',
      limitations: 'Korelasi pola ≠ kausalitas; butuh bukti disclosure proyek & utilisasi.',
      nextInvestigation: 'Uji milestone proyek, jadwal commissioning, dan penerimaan kas dari kontrak terkait ekspansi.',
    });
  }
  const findings = findingsRaw
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, 6)
    .map((f, i) => ({ ...f, rank: i + 1 }));

  const latestYear = years[years.length - 1];
  const guards = [
    'Skor DNA/deviasi adalah statistik pola historis perusahaan sendiri — bukan bukti fraud atau kebersihan akuntansi.',
    'Estimasi ekonomi (Engine B) selalu berlabel ESTIMATED/SIMULATED dan tidak pernah dicampur dengan angka REPORTED.',
    'Maintenance capex adalah ESTIMASI berentang (Low/Base/High), bukan angka aktual.',
    'Peer similarity memakai fitur snapshot yang tersedia; peer tidak sebanding harus dikeluarkan dari interpretasi.',
  ];
  if (classification === 'SIMULATED') guards.push('SIMULATED DATA — seluruh dataset skenario adalah simulasi untuk pengujian, bukan kondisi aktual emiten.');

  return {
    generatedAt: now,
    methodologyVersion: FDNA_METHODOLOGY_VERSION,
    symbol,
    companyName: input.companyName ?? symbol,
    sector: input.sector ?? null,
    industryGroup,
    dataClassification: classification,
    years,
    provenance: {
      source: latestYear ? `${latestYear.sourceProvider} · FY${latestYear.year}` : 'Tidak ada statement tersedia',
      method: FDNA_METHODOLOGY_VERSION,
      period: years.length ? `FY${years[0].year}–FY${latestYear?.year}` : 'INSUFFICIENT DATA',
    },
    guards,
    engineA: { features: dna.features, deviation: dna.deviation, vector: dna.vector, peerSimilarity, stabilityScore },
    engineB,
    engineC,
    integrated: { score: composite, status: overallStatus, components, partial: engineB.score == null },
    findings,
    kpis: {
      dnaDeviation: dna.deviation.score,
      economicConsistency: engineB.score,
      growthCapitalEfficiency: gceScore,
      hiddenReinvestmentBurden: engineC.burdenScore,
      evidenceCoveragePct: Math.round(((dna.features.filter((f) => f.status === 'AVAILABLE').length) / Math.max(1, dna.features.length)) * 100),
      overallStatus,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Simulated scenarios A–D (fictional issuer, clearly labelled)       */
/* ------------------------------------------------------------------ */

export type DnaScenarioId = 'A' | 'B' | 'C' | 'D';

export interface DnaScenario {
  id: DnaScenarioId;
  label: string;
  description: string;
  statements: StatementLike[];
  ratios: Array<Record<string, any>>;
  externalEvidence: ExternalEvidenceInput[];
  peers: PeerInput[];
}

function scenarioStatements(rows: Array<Record<string, number>>): StatementLike[] {
  const out: StatementLike[] = [];
  for (const r of rows) {
    const y = r.year;
    const income: Array<{ lineCode: string; amount: number }> = [
      { lineCode: 'REVENUE', amount: r.revenue },
      { lineCode: 'GROSS_PROFIT', amount: r.grossProfit },
      { lineCode: 'OPERATING_PROFIT', amount: r.operatingProfit },
      { lineCode: 'NET_INCOME', amount: r.netIncome },
    ];
    const balance: Array<{ lineCode: string; amount: number }> = [
      { lineCode: 'CASH', amount: r.cash },
      { lineCode: 'TOTAL_ASSETS', amount: r.totalAssets },
      { lineCode: 'TOTAL_DEBT', amount: r.totalDebt },
      { lineCode: 'TOTAL_EQUITY', amount: r.totalAssets - r.totalDebt },
      { lineCode: 'RECEIVABLES', amount: r.receivables },
      { lineCode: 'INVENTORY', amount: r.inventory },
      { lineCode: 'PAYABLES', amount: r.payables },
    ];
    const cf: Array<{ lineCode: string; amount: number }> = [
      { lineCode: 'CFO', amount: r.cfo },
      { lineCode: 'CAPEX', amount: -r.capex },
      { lineCode: 'DEPRECIATION', amount: r.depreciation },
      { lineCode: 'FCF', amount: r.cfo - r.capex },
    ];
    out.push(
      { statementType: 'INCOME', fiscalYear: y, sourceProvider: 'SIMULATED', periodEndDate: `${y}-12-31`, items: income },
      { statementType: 'BALANCE', fiscalYear: y, sourceProvider: 'SIMULATED', periodEndDate: `${y}-12-31`, items: balance },
      { statementType: 'CASHFLOW', fiscalYear: y, sourceProvider: 'SIMULATED', periodEndDate: `${y}-12-31`, items: cf }
    );
  }
  return out;
}

export const DNA_SCENARIOS: Record<DnaScenarioId, DnaScenario> = {
  A: {
    id: 'A',
    label: 'Scenario A — Healthy Growth',
    description: 'Revenue/CFO tumbuh selaras, WC terkendali, capex proporsional, bukti ekonomi mendukung.',
    statements: scenarioStatements([
      { year: 2021, revenue: 1000, grossProfit: 320, operatingProfit: 150, netIncome: 105, cfo: 120, capex: 110, cash: 180, totalAssets: 1500, totalDebt: 450, receivables: 140, inventory: 160, payables: 130, depreciation: 100 },
      { year: 2022, revenue: 1140, grossProfit: 365, operatingProfit: 183, netIncome: 128, cfo: 150, capex: 125, cash: 210, totalAssets: 1650, totalDebt: 470, receivables: 158, inventory: 180, payables: 145, depreciation: 110 },
      { year: 2023, revenue: 1300, grossProfit: 420, operatingProfit: 220, netIncome: 154, cfo: 185, capex: 140, cash: 245, totalAssets: 1820, totalDebt: 500, receivables: 178, inventory: 200, payables: 160, depreciation: 122 },
      { year: 2024, revenue: 1480, grossProfit: 482, operatingProfit: 260, netIncome: 182, cfo: 225, capex: 158, cash: 280, totalAssets: 2000, totalDebt: 530, receivables: 200, inventory: 225, payables: 180, depreciation: 135 },
      { year: 2025, revenue: 1680, grossProfit: 552, operatingProfit: 305, netIncome: 214, cfo: 270, capex: 178, cash: 320, totalAssets: 2200, totalDebt: 560, receivables: 225, inventory: 250, payables: 205, depreciation: 150 },
    ]),
    ratios: [],
    externalEvidence: [
      { id: 'A-EXT1', label: 'Volume penjualan industri', indicator: 'volume penjualan', value: 114, previousValue: 100, unit: 'kt', period: 'FY2025', source: 'Simulasi asosiasi industri', classification: 'SIMULATED', reliability: 0.8 },
      { id: 'A-EXT2', label: 'Kapasitas terpasang', indicator: 'kapasitas produksi', value: 150, previousValue: 132, unit: 'kt', period: 'FY2025', source: 'Simulasi disclosure', classification: 'SIMULATED', reliability: 0.85 },
      { id: 'A-EXT3', label: 'Harga jual rata-rata', indicator: 'harga jual', value: 14.7, previousValue: 13.8, unit: 'juta/unit', period: 'FY2025', source: 'Simulasi pasar', classification: 'SIMULATED', reliability: 0.7 },
    ],
    peers: [
      { symbol: 'SIM-P1', name: 'Peer manufaktur 1 (simulasi)', features: { revenueGrowth: 12, grossMargin: 32, operatingMargin: 17, netMargin: 12 } },
      { symbol: 'SIM-P2', name: 'Peer manufaktur 2 (simulasi)', features: { revenueGrowth: 16, grossMargin: 34, operatingMargin: 19, netMargin: 13 } },
      { symbol: 'SIM-P3', name: 'Peer manufaktur 3 (simulasi)', features: { revenueGrowth: 2, grossMargin: 20, operatingMargin: 6, netMargin: 4 } },
    ],
  },
  B: {
    id: 'B',
    label: 'Scenario B — Accounting Behavior Shift',
    description: 'Revenue melonjak, piutang jauh melampaui revenue, CFO melemah, accrual intensity naik.',
    statements: scenarioStatements([
      { year: 2021, revenue: 1000, grossProfit: 320, operatingProfit: 150, netIncome: 105, cfo: 118, capex: 105, cash: 180, totalAssets: 1500, totalDebt: 450, receivables: 140, inventory: 160, payables: 130, depreciation: 100 },
      { year: 2022, revenue: 1080, grossProfit: 345, operatingProfit: 160, netIncome: 112, cfo: 122, capex: 112, cash: 195, totalAssets: 1620, totalDebt: 480, receivables: 152, inventory: 175, payables: 140, depreciation: 108 },
      { year: 2023, revenue: 1170, grossProfit: 372, operatingProfit: 178, netIncome: 124, cfo: 128, capex: 120, cash: 205, totalAssets: 1750, totalDebt: 515, receivables: 168, inventory: 190, payables: 152, depreciation: 116 },
      { year: 2024, revenue: 1420, grossProfit: 440, operatingProfit: 205, netIncome: 138, cfo: 112, capex: 150, cash: 190, totalAssets: 2050, totalDebt: 640, receivables: 285, inventory: 260, payables: 175, depreciation: 124 },
      { year: 2025, revenue: 1780, grossProfit: 540, operatingProfit: 245, netIncome: 158, cfo: 96, capex: 175, cash: 170, totalAssets: 2450, totalDebt: 790, receivables: 460, inventory: 340, payables: 195, depreciation: 132 },
    ]),
    ratios: [],
    externalEvidence: [
      { id: 'B-EXT1', label: 'Volume penjualan industri', indicator: 'volume penjualan', value: 112, previousValue: 106, unit: 'kt', period: 'FY2025', source: 'Simulasi asosiasi industri', classification: 'SIMULATED', reliability: 0.8 },
    ],
    peers: [
      { symbol: 'SIM-P1', name: 'Peer manufaktur 1 (simulasi)', features: { revenueGrowth: 8, grossMargin: 32, operatingMargin: 15, netMargin: 11 } },
      { symbol: 'SIM-P2', name: 'Peer manufaktur 2 (simulasi)', features: { revenueGrowth: 10, grossMargin: 31, operatingMargin: 16, netMargin: 12 } },
      { symbol: 'SIM-P3', name: 'Peer manufaktur 3 (simulasi)', features: { revenueGrowth: 9, grossMargin: 33, operatingMargin: 14, netMargin: 10 } },
    ],
  },
  C: {
    id: 'C',
    label: 'Scenario C — Economic-Accounting Divergence',
    description: 'Revenue tercatat melonjak, volume penjualan eksternal hanya tumbuh kecil, persediaan menumpuk.',
    statements: scenarioStatements([
      { year: 2021, revenue: 1000, grossProfit: 320, operatingProfit: 150, netIncome: 105, cfo: 115, capex: 108, cash: 180, totalAssets: 1500, totalDebt: 450, receivables: 140, inventory: 160, payables: 130, depreciation: 100 },
      { year: 2022, revenue: 1100, grossProfit: 352, operatingProfit: 168, netIncome: 118, cfo: 126, capex: 118, cash: 200, totalAssets: 1630, totalDebt: 480, receivables: 156, inventory: 178, payables: 144, depreciation: 110 },
      { year: 2023, revenue: 1210, grossProfit: 388, operatingProfit: 190, netIncome: 133, cfo: 138, capex: 130, cash: 220, totalAssets: 1780, totalDebt: 510, receivables: 172, inventory: 198, payables: 160, depreciation: 120 },
      { year: 2024, revenue: 1330, grossProfit: 425, operatingProfit: 212, netIncome: 149, cfo: 150, capex: 142, cash: 240, totalAssets: 1950, totalDebt: 545, receivables: 190, inventory: 225, payables: 178, depreciation: 132 },
      { year: 2025, revenue: 1630, grossProfit: 505, operatingProfit: 252, netIncome: 172, cfo: 128, capex: 150, cash: 225, totalAssets: 2350, totalDebt: 680, receivables: 270, inventory: 360, payables: 190, depreciation: 144 },
    ]),
    ratios: [],
    externalEvidence: [
      { id: 'C-EXT1', label: 'Volume penjualan (simulasi pasar)', indicator: 'volume penjualan', value: 103, previousValue: 100, unit: 'kt', period: 'FY2025', source: 'Simulasi asosiasi industri', classification: 'SIMULATED', reliability: 0.8 },
      { id: 'C-EXT2', label: 'Volume produksi (simulasi)', indicator: 'volume produksi', value: 118, previousValue: 102, unit: 'kt', period: 'FY2025', source: 'Simulasi disclosure', classification: 'SIMULATED', reliability: 0.8 },
      { id: 'C-EXT3', label: 'Harga jual rata-rata', indicator: 'harga jual', value: 13.9, previousValue: 13.8, unit: 'juta/unit', period: 'FY2025', source: 'Simulasi pasar', classification: 'SIMULATED', reliability: 0.7 },
    ],
    peers: [
      { symbol: 'SIM-P1', name: 'Peer manufaktur 1 (simulasi)', features: { revenueGrowth: 9, grossMargin: 32, operatingMargin: 16, netMargin: 11 } },
      { symbol: 'SIM-P2', name: 'Peer manufaktur 2 (simulasi)', features: { revenueGrowth: 11, grossMargin: 31, operatingMargin: 15, netMargin: 12 } },
      { symbol: 'SIM-P3', name: 'Peer manufaktur 3 (simulasi)', features: { revenueGrowth: 7, grossMargin: 33, operatingMargin: 17, netMargin: 10 } },
    ],
  },
  D: {
    id: 'D',
    label: 'Scenario D — Hidden Capital Consumption',
    description: 'Revenue & laba operasi naik, tetapi capex melonjak, WC menyerap kas, CFO stagnan, FCF negatif.',
    statements: scenarioStatements([
      { year: 2021, revenue: 1000, grossProfit: 320, operatingProfit: 150, netIncome: 105, cfo: 122, capex: 110, cash: 185, totalAssets: 1500, totalDebt: 450, receivables: 140, inventory: 160, payables: 130, depreciation: 100 },
      { year: 2022, revenue: 1120, grossProfit: 358, operatingProfit: 172, netIncome: 120, cfo: 130, capex: 128, cash: 200, totalAssets: 1660, totalDebt: 500, receivables: 160, inventory: 185, payables: 148, depreciation: 110 },
      { year: 2023, revenue: 1250, grossProfit: 400, operatingProfit: 198, netIncome: 139, cfo: 138, capex: 155, cash: 205, totalAssets: 1850, totalDebt: 580, receivables: 185, inventory: 220, payables: 165, depreciation: 122 },
      { year: 2024, revenue: 1420, grossProfit: 452, operatingProfit: 228, netIncome: 156, cfo: 132, capex: 225, cash: 180, totalAssets: 2200, totalDebt: 780, receivables: 240, inventory: 300, payables: 185, depreciation: 138 },
      { year: 2025, revenue: 1680, grossProfit: 530, operatingProfit: 272, netIncome: 182, cfo: 128, capex: 320, cash: 150, totalAssets: 2650, totalDebt: 1050, receivables: 330, inventory: 420, payables: 205, depreciation: 155 },
    ]),
    ratios: [],
    externalEvidence: [
      { id: 'D-EXT1', label: 'Volume penjualan industri', indicator: 'volume penjualan', value: 118, previousValue: 104, unit: 'kt', period: 'FY2025', source: 'Simulasi asosiasi industri', classification: 'SIMULATED', reliability: 0.8 },
      { id: 'D-EXT2', label: 'Kapasitas terpasang', indicator: 'kapasitas produksi', value: 128, previousValue: 124, unit: 'kt', period: 'FY2025', source: 'Simulasi disclosure', classification: 'SIMULATED', reliability: 0.85 },
    ],
    peers: [
      { symbol: 'SIM-P1', name: 'Peer manufaktur 1 (simulasi)', features: { revenueGrowth: 10, grossMargin: 32, operatingMargin: 16, netMargin: 11 } },
      { symbol: 'SIM-P2', name: 'Peer manufaktur 2 (simulasi)', features: { revenueGrowth: 12, grossMargin: 31, operatingMargin: 15, netMargin: 12 } },
      { symbol: 'SIM-P3', name: 'Peer manufaktur 3 (simulasi)', features: { revenueGrowth: 11, grossMargin: 33, operatingMargin: 17, netMargin: 10 } },
    ],
  },
};
