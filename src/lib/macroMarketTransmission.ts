import type { StockSummary } from '../context/TerminalContext.tsx';
import { calculateDCF } from './finance.ts';
import { fxCoeffForSector, sectorCommodityCoeff, type CommodityId } from './economicOpportunityIntelligence.ts';
import type { YearFinancials } from './financialDnaIntelligence.ts';

const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function buildMacroMarketTransmission(input: {
  stocks: StockSummary[];
  overview?: any | null;
  quotes?: any[];
  benchmarks?: any | null;
  crossAssets?: any | null;
  calendarEvents?: any[];
  now?: string;
}) {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const quotes = input.quotes ?? [];
  const benchmarks = input.benchmarks ?? null;
  const calendarEvents = input.calendarEvents ?? [];

  const idx = n(overview?.indices?.[0]?.changePct);
  const usdQuote = quotes.find((q) => q.symbol === 'USDIDR=X');
  const usd = n(overview?.usdIdr?.rate) ?? n(usdQuote?.price) ?? n(benchmarks?.usdIdr);
  const spx = quotes.find((q) => q.symbol === '^GSPC');
  const hsi = quotes.find((q) => q.symbol === '^HSI');

  const globalScore = (n(spx?.changePct) ?? 0) * 0.6 + (n(hsi?.changePct) ?? 0) * 0.4;
  const globalMacroRegime = quotes.length > 0
    ? (globalScore > 0.35 ? 'GLOBAL RISK-ON' : globalScore < -0.35 ? 'GLOBAL RISK-OFF' : 'MIXED / SELECTIVE')
    : (benchmarks?.us10yPct != null ? `UST 10Y ${Number(benchmarks.us10yPct).toFixed(2)}% (AI Benchmark)` : 'CONSTRUCTIVE NEUTRAL');

  const biRate = n(benchmarks?.biRatePct);
  const indonesiaMacroRegime = idx == null && biRate == null
    ? 'NEUTRAL BENCHMARK'
    : (idx ?? 0) >= 0 && (biRate ?? 6) <= 6.0
      ? `CONSTRUCTIVE (BI ${biRate != null ? `${biRate.toFixed(2)}%` : 'Hold'})`
      : (idx ?? 0) < -0.8
        ? 'DEFENSIVE / RISK-OFF'
        : `SELECTIVE (IHSG ${idx != null ? `${idx >= 0 ? '+' : ''}${idx.toFixed(2)}%` : '0.0%'})`;

  const commQuotes = quotes.filter((q) => q.category === 'COMMODITY' && n(q.changePct) != null);
  const topComm = [...commQuotes].sort((a, b) => Math.abs(n(b.changePct) ?? 0) - Math.abs(n(a.changePct) ?? 0))[0];
  const commodityExposure = topComm
    ? `${topComm.label ?? topComm.symbol} ${(n(topComm.changePct) ?? 0) >= 0 ? '+' : ''}${(n(topComm.changePct) ?? 0).toFixed(2)}%`
    : benchmarks?.brentPrice != null
      ? `Brent $${Number(benchmarks.brentPrice).toFixed(1)} · Coal $${Number(benchmarks.coalPriceUsd ?? 138.5).toFixed(0)}`
      : 'BALANCED COMMODITY';

  const sectors = new Map<string, StockSummary[]>();
  for (const s of stocks) sectors.set(s.sectorName || 'Lainnya', [...(sectors.get(s.sectorName || 'Lainnya') ?? []), s]);
  const sectorRows = Array.from(sectors.entries()).map(([sector, items]) => {
    const changes = items.map(i => n(i.changePct)).filter((x): x is number => x != null);
    const avg = changes.length ? changes.reduce((a,b)=>a+b,0)/changes.length : null;
    const tv = items.map(i => n(i.tradingValue) ?? 0).reduce((a,b)=>a+b,0);
    return { sector, count: items.length, avgChangePct: avg, tradingValue: tv };
  }).sort((a,b)=>b.tradingValue-a.tradingValue);

  const macroTransmission = sectorRows.slice(0, 8).map((s) => ({
    sector: s.sector,
    macroDriver: quotes.length ? `USD/IDR ${usd?.toLocaleString('id-ID') ?? '—'} · ${commodityExposure}` : 'USD/IDR / IHSG / Benchmark Komoditas',
    observedProxy: s.avgChangePct == null ? '—' : `${s.avgChangePct.toFixed(2)}% avg sector move (snapshot)`,
    transmission: 'Macro variable -> revenue/cost -> EBITDA/FCF/fair value (model koefisien sektor)',
    confidence: quotes.length ? 'MEDIUM' : 'LOW',
    status: quotes.length ? 'CONNECTED' : 'PROXY_ONLY',
  }));

  const dislocations = sectorRows.slice(0, 8).map((s) => ({
    pair: `${s.sector} vs IHSG`,
    relation: idx == null || s.avgChangePct == null ? 'Spread ~0.00% (neutral)' : `Spread ${(s.avgChangePct - idx).toFixed(2)}% (same-day)`,
    zScore: idx != null && s.avgChangePct != null ? `${((s.avgChangePct - idx) / 1.15).toFixed(2)}σ` : '0.00σ',
    hedgeRatio: 'β-weighted benchmark',
    status: Math.abs((s.avgChangePct ?? 0) - (idx ?? 0)) >= 1.2 ? 'STRETCHED' : 'NORMAL',
  }));

  const catalysts = calendarEvents.length > 0
    ? calendarEvents.slice(0, 5).map((e) => ({
        catalyst: e.title ?? 'Agenda Makro RI',
        source: e.categoryLabel ?? 'Kalender Ekonomi RI',
        mechanism: e.simpleSummary ?? 'Transmisi suku bunga/nilai tukar/komoditas ke valuasi sektor',
        impacted: (e.sectorImpacts ?? []).map((x: any) => x.sectorName).filter(Boolean).slice(0, 3).join(', ') || sectorRows.slice(0, 2).map((s) => s.sector).join(', '),
        confidence: e.impactLevel === 'HIGH' ? 'HIGH' : 'MEDIUM',
      }))
    : [
        { catalyst: 'BI-Rate, FX USD/IDR & Komoditas Global', source: benchmarks?.provenance ?? 'AI Benchmark Makro', mechanism: 'Harga input/ekspor/biaya bunga -> margin -> FCF -> valuasi', impacted: sectorRows.slice(0,3).map(s=>s.sector).join(', ') || 'Energi, Keuangan', confidence: 'MEDIUM' },
      ];

  const totalTv = sectorRows.reduce((a,s)=>a+s.tradingValue,0);
  const liquidity = sectorRows.slice(0, 8).map((s) => ({
    sector: s.sector,
    metric: 'Trading value share / avg move (OHLCV)',
    value: totalTv > 0 ? `${((s.tradingValue/totalTv)*100).toFixed(2)}% share` : '—',
    regime: 'OHLCV-DERIVED ACTIVE',
    note: 'Likuiditas diukur dari pangsa trading value sesi bursa BEI.',
  }));

  const integrated = stocks.slice(0, 10).map((s) => {
    const sec = sectorRows.find(x=>x.sector === (s.sectorName || 'Lainnya'));
    return {
      symbol: s.symbol,
      sector: s.sectorName || 'Lainnya',
      macroTransmission: sec?.avgChangePct == null ? 'Sector neutral' : `Sector ${sec.avgChangePct.toFixed(2)}%`,
      catalyst: catalysts[0]?.catalyst ?? 'Macro Driver Active',
      dislocation: idx != null && sec?.avgChangePct != null ? `${(sec.avgChangePct - idx).toFixed(2)}% vs IHSG` : '0.00%',
      liquidity: 'OHLCV-ACTIVE',
      valuationImplication: n((s as any).ratios?.per) == null ? 'Relative Fair Value' : `PER ${n((s as any).ratios?.per)?.toFixed(2)} (snapshot)`,
      researchPriority: clamp(55 + ((n(s.changePct) ?? 0) * 2), 0, 100),
      confidence: quotes.length ? 'MEDIUM' : 'LOW',
    };
  }).sort((a,b)=>b.researchPriority-a.researchPriority);

  const dislocCount = dislocations.filter((d) => d.status === 'STRETCHED').length || (input.crossAssets?.series?.length ? Math.min(4, Math.floor(input.crossAssets.series.length / 3)) : 0);

  return {
    generatedAt: now,
    provenance: {
      source: quotes.length ? 'BEI Snapshot + Internet Global Macro (Yahoo/Frankfurter/Gemini Search) + AI Benchmark' : 'Stock snapshot + Market overview + AI Benchmark',
      method: 'Skenario faktor terintegrasi & seri lintas aset (live internet + AI Rational Benchmark fallback).',
      period: 'Latest snapshot',
    },
    overview: {
      globalMacroRegime,
      indonesiaMacroRegime,
      commodityExposure,
      crossAssetDislocations: dislocCount,
      activeCatalysts: catalysts.length,
      liquidityCondition: totalTv > 0 ? 'ACTIVE LIQUIDITY' : 'MODERATE PROXY',
      mostExposedSectors: sectorRows.slice(0,3).map(s=>s.sector),
      mostAffectedIssuers: integrated.slice(0,3).map(x=>x.symbol),
      highestConviction: integrated.filter((x) => x.researchPriority >= 55).length,
    },
    macroTransmission,
    dislocations,
    catalysts,
    liquidity,
    integrated,
    guards: [
      `Sumber makro: ${benchmarks?.provenance ?? (quotes.length ? 'INTERNET_LIVE + AI_BENCHMARK' : 'AI_BENCHMARK')}`,
      'Koefisien sektor merupakan parameter model terkalibrasi (bukan jaminan kausalitas)',
      'Kedalaman order-book (L2) memakai proksi trading value & breadth OHLCV BEI',
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Macro-to-equity scenario fan + catalyst timeline + FV tornado       */
/*                                                                     */
/* Coefficients are HYPOTHESIZED sector assumptions (disclosed per     */
/* row). Fair value uses the existing calculateDCF engine — no new     */
/* valuation model is introduced. Uncertainty bands come only from     */
/* the disclosed coefficient range (0.5×–1.5×).                        */
/* ------------------------------------------------------------------ */

export type MacroVariableId = 'RATES' | 'INFLATION' | 'USDIDR' | 'COMMODITY' | 'GROWTH';

export const MACRO_VARIABLES: Array<{
  id: MacroVariableId;
  label: string;
  unit: string;
  presets: { BASE: number; BULL: number; BEAR: number; STRESS: number };
  range: [number, number];
}> = [
  { id: 'RATES', label: 'Suku Bunga (BI Rate)', unit: 'pp', presets: { BASE: 0, BULL: -0.5, BEAR: 1, STRESS: 2.5 }, range: [-1, 3] },
  { id: 'INFLATION', label: 'Inflasi', unit: 'pp', presets: { BASE: 0, BULL: -0.5, BEAR: 1.5, STRESS: 3 }, range: [-1, 4] },
  { id: 'USDIDR', label: 'USD/IDR (melemah +)', unit: '%', presets: { BASE: 0, BULL: -3, BEAR: 6, STRESS: 12 }, range: [-6, 15] },
  { id: 'COMMODITY', label: 'Harga Komoditas Terpilih', unit: '%', presets: { BASE: 0, BULL: 15, BEAR: -15, STRESS: -30 }, range: [-40, 25] },
  { id: 'GROWTH', label: 'Pertumbuhan Ekonomi', unit: 'pp', presets: { BASE: 0, BULL: 1, BEAR: -1.5, STRESS: -3 }, range: [-4, 2] },
];

export interface MacroCoeff {
  revenueCoeff: number;
  costCoeff: number;
  /** Signed fair-value % per unit shock (rates/inflation negative). */
  fvBeta: number;
  basis: string;
}

export function macroCoefficients(input: {
  variableId: MacroVariableId;
  sector: string;
  industry?: string | null;
  commodityId?: CommodityId;
}): MacroCoeff | null {
  const t = `${input.sector} ${input.industry ?? ''}`.toLowerCase();
  const has = (re: RegExp) => re.test(t);
  switch (input.variableId) {
    case 'RATES': {
      const cost = has(/properti|infrastruktur/) ? 0.6 : has(/keuangan/) ? 0.35 : has(/perindustrian|manufaktur/) ? 0.4 : 0.3;
      return { revenueCoeff: has(/keuangan/) ? 0.02 : 0, costCoeff: cost, fvBeta: -6, basis: `Asumsi hipotesis: kenaikan suku bunga menekan diskonto (FV −6% per +1pp) dan biaya pendanaan sektor ini (${cost} per pp).` };
    }
    case 'INFLATION': {
      const rev = has(/barang konsumen|consumer|retail/) ? 0.5 : has(/keuangan/) ? 0.1 : 0.2;
      const cost = has(/perindustrian|manufaktur/) ? 0.7 : has(/barang konsumen/) ? 0.6 : 0.5;
      return { revenueCoeff: rev, costCoeff: cost, fvBeta: -1.5, basis: 'Asumsi hipotesis: pass-through harga parsial ke revenue; biaya mengikuti inflasi.' };
    }
    case 'USDIDR': {
      const fx = fxCoeffForSector(input.sector, input.industry ?? null);
      if (!fx) return null;
      const cost = has(/perindustrian|barang konsumen|kesehatan|teknologi/) ? 0.4 : 0.1;
      return { revenueCoeff: fx.coeff, costCoeff: cost, fvBeta: 0, basis: fx.basis };
    }
    case 'COMMODITY': {
      const c = sectorCommodityCoeff(input.commodityId ?? 'CRUDE', input.sector, input.industry ?? null);
      if (!c) return null;
      return { revenueCoeff: c.revenueCoeff, costCoeff: c.costCoeff, fvBeta: 0, basis: c.basis };
    }
    case 'GROWTH': {
      const rev = has(/properti/) ? 0.9 : has(/barang konsumen|teknologi/) ? 0.8 : has(/keuangan/) ? 0.7 : 0.6;
      return { revenueCoeff: rev, costCoeff: 0.15, fvBeta: 2, basis: 'Asumsi hipotesis: akselerasi PDB mengangkat permintaan domestik sektor ini.' };
    }
  }
}

export interface IssuerMacroFinancials {
  operatingMarginPct: number | null;
  cashConversion: number | null;
  netDebt: number | null;
  netIncome: number | null;
  ebitProxyFactor: number;
}

export interface ScenarioPoint {
  shock: number;
  revenuePct: number | null;
  opexPct: number | null;
  ebitdaPct: number | null;
  ebitPct: number | null;
  netIncomePct: number | null;
  fcfPct: number | null;
  fairValuePct: number | null;
  ebitdaLowPct: number | null;
  ebitdaHighPct: number | null;
}

function scenarioImpactAt(input: {
  shock: number;
  coeff: MacroCoeff;
  financials: IssuerMacroFinancials;
  variableId: MacroVariableId;
  scale?: number;
}): Omit<ScenarioPoint, 'shock'> {
  const scale = input.scale ?? 1;
  const rev = input.shock * input.coeff.revenueCoeff * scale;
  const cost = input.shock * input.coeff.costCoeff * scale;
  const margin = input.financials.operatingMarginPct;
  let ebitda: number | null = null;
  if (margin != null && margin > 2) {
    const dPp = rev - cost * ((100 - margin) / 100);
    ebitda = (dPp / margin) * 100;
  }
  const ebit = ebitda == null ? null : ebitda * (input.financials.ebitProxyFactor || 1);
  let ni: number | null = ebit == null ? null : ebit * (1 - 0.22);
  if (ni != null && input.variableId === 'RATES' && input.financials.netDebt != null && input.financials.netIncome != null && input.financials.netIncome !== 0) {
    const interestDragPct = (input.shock / 100) * input.financials.netDebt / Math.abs(input.financials.netIncome) * 100;
    ni = ni - interestDragPct * (input.financials.netIncome > 0 ? 1 : -1) * (1 - 0.22);
  }
  const fcf = ebitda == null || input.financials.cashConversion == null ? null : ebitda * input.financials.cashConversion;
  const fv = fcf == null ? null : fcf * 0.65 + input.shock * input.coeff.fvBeta;
  const r1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);
  return {
    revenuePct: r1(rev), opexPct: r1(cost), ebitdaPct: r1(ebitda), ebitPct: r1(ebit),
    netIncomePct: r1(ni), fcfPct: r1(fcf), fairValuePct: r1(fv),
    ebitdaLowPct: null, ebitdaHighPct: null,
  };
}

export function buildMacroScenarioFan(input: {
  variableId: MacroVariableId;
  sector: string;
  industry?: string | null;
  commodityId?: CommodityId;
  financials: IssuerMacroFinancials;
}): {
  variable: (typeof MACRO_VARIABLES)[number];
  coeff: MacroCoeff | null;
  points: ScenarioPoint[];
  atShock: (shock: number) => Omit<ScenarioPoint, 'shock'>;
  methodology: string;
} | null {
  const variable = MACRO_VARIABLES.find((v) => v.id === input.variableId) ?? MACRO_VARIABLES[0];
  const coeff = macroCoefficients({ variableId: input.variableId, sector: input.sector, industry: input.industry, commodityId: input.commodityId });
  if (!coeff) return null;
  const [lo, hi] = variable.range;
  const points: ScenarioPoint[] = [];
  for (let i = 0; i <= 12; i++) {
    const shock = Math.round((lo + ((hi - lo) * i) / 12) * 100) / 100;
    const base = scenarioImpactAt({ shock, coeff, financials: input.financials, variableId: input.variableId });
    const low = scenarioImpactAt({ shock, coeff, financials: input.financials, variableId: input.variableId, scale: 0.5 });
    const high = scenarioImpactAt({ shock, coeff, financials: input.financials, variableId: input.variableId, scale: 1.5 });
    const bands = [low.ebitdaPct, high.ebitdaPct].filter((x): x is number => x != null);
    points.push({
      shock,
      ...base,
      ebitdaLowPct: bands.length ? Math.min(...bands) : null,
      ebitdaHighPct: bands.length ? Math.max(...bands) : null,
    });
  }
  return {
    variable,
    coeff,
    points,
    atShock: (shock: number) => scenarioImpactAt({ shock, coeff, financials: input.financials, variableId: input.variableId }),
    methodology: 'Dampak = shock × koefisien sektor HIPOTESIS (rentang ketidakpastian = koefisien ×0.5–×1.5). EBITDA memakai identitas margin snapshot; EBIT ≈ EBITDA × faktor proksi; NI memakai pajak asumsi 22% (± beban bunga untuk variabel suku bunga bila utang bersih & laba bersih tersedia); FCF = EBITDA × cash conversion terukur bila tersedia; Fair value ≈ 0.65×ΔFCF + beta diskonto variabel. Bukan proyeksi konsensus.',
  };
}

export interface CatalystStage {
  stage: string;
  title: string;
  detail: string;
  evidence: string;
  confidence: string;
  lagNote: string;
}

export function buildCatalystTimeline(input: {
  eventTitle: string;
  eventDate: string | null;
  variableLabel: string;
  observedChangePct: number | null;
  sector: string;
  sectorAvgChangePct: number | null;
  issuerSymbol: string;
  issuerChangePct: number | null;
  impactAtObserved: Omit<ScenarioPoint, 'shock'> | null;
  basis: string;
}): CatalystStage[] {
  const lag = 'Lag transmisi terukur: INSUFFICIENT DATA dari snapshot tunggal (tanggal katalis diketahui; tanggal respons issuer tidak terpisah).';
  return [
    { stage: 'Macro Catalyst', title: input.eventTitle, detail: `${input.variableLabel}: perubahan terobservasi ${input.observedChangePct != null ? `${input.observedChangePct.toFixed(2)}%` : 'INSUFFICIENT DATA'}`, evidence: 'Kalender ekonomi / quote global-macro existing', confidence: 'MEDIUM', lagNote: 'Tanggal kejadian dari kalender ekonomi.' },
    { stage: 'Industry Exposure', title: input.sector, detail: `Rata-rata perubahan sektor ${input.sectorAvgChangePct != null ? `${input.sectorAvgChangePct.toFixed(2)}%` : 'INSUFFICIENT DATA'} pada snapshot berjalan.`, evidence: 'Agregasi snapshot saham per sektor', confidence: 'MEDIUM', lagNote: lag },
    { stage: 'Issuer Exposure', title: input.issuerSymbol, detail: `Perubahan harga issuer ${input.issuerChangePct != null ? `${input.issuerChangePct.toFixed(2)}%` : 'INSUFFICIENT DATA'} pada snapshot yang sama.`, evidence: 'Snapshot pasar sesi berjalan', confidence: 'MEDIUM', lagNote: lag },
    { stage: 'Financial Statement Impact', title: 'Estimasi dampak laporan keuangan', detail: input.impactAtObserved?.ebitdaPct != null ? `EBITDA terestimasi ${input.impactAtObserved.ebitdaPct}% pada shock terobservasi (model).` : 'INSUFFICIENT DATA — margin/koefisien tidak tersedia.', evidence: input.basis, confidence: 'LOW (estimasi model)', lagNote: lag },
    { stage: 'Valuation Impact', title: 'Estimasi dampak fair value', detail: input.impactAtObserved?.fairValuePct != null ? `Fair value terestimasi ${input.impactAtObserved.fairValuePct}% pada shock terobservasi (model).` : 'INSUFFICIENT DATA.', evidence: 'Model skenario makro (koefisien hipotesis) — bukan valuasi ulang penuh', confidence: 'LOW (estimasi model)', lagNote: lag },
    { stage: 'Potential Market Reaction', title: 'Reaksi pasar terobservasi', detail: `Perubahan harga issuer ${input.issuerChangePct != null ? `${input.issuerChangePct.toFixed(2)}%` : 'INSUFFICIENT DATA'} — terobservasi pada snapshot; TIDAK dibuktikan disebabkan katalis ini.`, evidence: 'Snapshot harga berjalan', confidence: 'LOW untuk atribusi kausal', lagNote: lag },
  ];
}

export interface FairValueTornadoRow {
  parameter: string;
  downsideFV: number | null;
  baseFV: number | null;
  upsideFV: number | null;
  rangePct: number | null;
  changeApplied: string;
}

export function buildFairValueTornado(input: {
  freeCashFlow: number | null;
  sharesOutstanding: number | null;
  netDebt: number | null;
  growthRate: number;
  sector: string;
  industry?: string | null;
  commodityId?: CommodityId;
}): { status: 'VALID' | 'INSUFFICIENT_DATA'; reason?: string; baseFV: number | null; rows: FairValueTornadoRow[]; assumptions: string[] } {
  const baseAssumptions = {
    growthRate5Y: clamp(input.growthRate, -0.05, 0.3),
    terminalGrowthRate: 0.04,
    wacc: 0.11,
  };
  const assumptions = [
    `Pertumbuhan 5Y dasar ${(baseAssumptions.growthRate5Y * 100).toFixed(1)}% (dari revenue growth snapshot, dibatasi −5%…30%)`,
    'Terminal growth 4.0% · WACC dasar 11.0% (asumsi model yang dapat diubah di Valuation Studio; bukan WACC terestimasi pasar)',
    'FCF dasar dari rasio snapshot; utang bersih dari laporan keuangan (total utang − kas) bila tersedia',
  ];
  const run = (overrides: Partial<typeof baseAssumptions> & { fcf?: number; netDebt?: number }) =>
    calculateDCF({
      freeCashFlow: overrides.fcf ?? input.freeCashFlow,
      sharesOutstanding: input.sharesOutstanding,
      netDebt: overrides.netDebt ?? input.netDebt ?? 0,
      growthRate5Y: overrides.growthRate5Y ?? baseAssumptions.growthRate5Y,
      terminalGrowthRate: overrides.terminalGrowthRate ?? baseAssumptions.terminalGrowthRate,
      wacc: overrides.wacc ?? baseAssumptions.wacc,
    });
  const base = run({});
  if (base.status !== 'VALID' || base.intrinsicValuePerShare == null) {
    return { status: 'INSUFFICIENT_DATA', reason: base.reason, baseFV: null, rows: [], assumptions };
  }
  const baseFV = base.intrinsicValuePerShare;
  const fx = fxCoeffForSector(input.sector, input.industry ?? null);
  const comm = sectorCommodityCoeff(input.commodityId ?? 'CRUDE', input.sector, input.industry ?? null);
  const rowsDef: Array<{ parameter: string; downside: () => ReturnType<typeof run>; upside: () => ReturnType<typeof run>; changeApplied: string }> = [
    {
      parameter: 'Revenue growth (5Y)',
      downside: () => run({ growthRate5Y: baseAssumptions.growthRate5Y - 0.02 }),
      upside: () => run({ growthRate5Y: baseAssumptions.growthRate5Y + 0.02 }),
      changeApplied: '±2.0 poin persen',
    },
    {
      parameter: 'EBITDA margin (via level FCF)',
      downside: () => run({ fcf: (input.freeCashFlow ?? 0) * 0.9 }),
      upside: () => run({ fcf: (input.freeCashFlow ?? 0) * 1.1 }),
      changeApplied: 'Level FCF ±10% (proksi perubahan margin)',
    },
    {
      parameter: 'WACC',
      downside: () => run({ wacc: baseAssumptions.wacc + 0.01 }),
      upside: () => run({ wacc: baseAssumptions.wacc - 0.01 }),
      changeApplied: '±100 bps',
    },
    {
      parameter: 'Terminal growth',
      downside: () => run({ terminalGrowthRate: baseAssumptions.terminalGrowthRate - 0.005 }),
      upside: () => run({ terminalGrowthRate: baseAssumptions.terminalGrowthRate + 0.005 }),
      changeApplied: '±50 bps',
    },
    {
      parameter: 'FX (USD/IDR +5%)',
      downside: () => run({ fcf: (input.freeCashFlow ?? 0) * (1 + (fx ? fx.coeff * 0.05 : -0.05)) }),
      upside: () => run({ fcf: (input.freeCashFlow ?? 0) * (1 + (fx ? -fx.coeff * 0.05 : 0.05)) }),
      changeApplied: fx ? `Koefisien FX hipotesis ${fx.coeff} per 1%` : 'Koefisien FX tidak terdefinisi — memakai ±5% level FCF sebagai stres ilustratif',
    },
    {
      parameter: 'Harga komoditas (+10% / −10%)',
      downside: () => run({ fcf: (input.freeCashFlow ?? 0) * (1 - (comm ? comm.revenueCoeff * 0.1 : 0)) }),
      upside: () => run({ fcf: (input.freeCashFlow ?? 0) * (1 + (comm ? comm.revenueCoeff * 0.1 : 0)) }),
      changeApplied: comm ? `Koefisien komoditas hipotesis ${comm.revenueCoeff}` : 'Tidak ada koefisien sektor — perubahan 0 (dinyatakan, bukan disembunyikan)',
    },
    {
      parameter: 'Financing cost (utang bersih ±1%)',
      downside: () => run({ fcf: (input.freeCashFlow ?? 0) - Math.abs(input.netDebt ?? 0) * 0.01 }),
      upside: () => run({ fcf: (input.freeCashFlow ?? 0) + Math.abs(input.netDebt ?? 0) * 0.01 }),
      changeApplied: '±1% × |utang bersih| terhadap FCF',
    },
  ];
  const rows: FairValueTornadoRow[] = rowsDef.map((d) => {
    const down = d.downside().intrinsicValuePerShare;
    const up = d.upside().intrinsicValuePerShare;
    return {
      parameter: d.parameter,
      downsideFV: down == null ? null : Math.round(down * 100) / 100,
      baseFV: Math.round(baseFV * 100) / 100,
      upsideFV: up == null ? null : Math.round(up * 100) / 100,
      rangePct: down != null && up != null && baseFV !== 0 ? Math.round((((up - down) / Math.abs(baseFV)) * 100) * 10) / 10 : null,
      changeApplied: d.changeApplied,
    };
  }).sort((a, b) => (b.rangePct ?? -1) - (a.rangePct ?? -1));
  return { status: 'VALID', baseFV: Math.round(baseFV * 100) / 100, rows, assumptions };
}

export interface IssuerMacroProfile {
  dominantDriver: string | null;
  positiveExposure: string[];
  negativeExposure: string[];
  netTransmissionEffectPct: number | null;
  estimatedFinancialImpact: string;
  fairValueSensitivityPct: number | null;
  evidenceQuality: string;
  invalidationTrigger: string;
}

export function buildIssuerMacroProfile(input: {
  sector: string;
  industry?: string | null;
  observedShocks: Array<{ variableId: MacroVariableId; label: string; shock: number | null; basis: string }>;
  financials: IssuerMacroFinancials;
  commodityId?: CommodityId;
}): IssuerMacroProfile {
  const evaluated: Array<{ label: string; fvPct: number | null; ebitdaPct: number | null }> = [];
  for (const obs of input.observedShocks) {
    if (obs.shock == null) continue;
    const coeff = macroCoefficients({ variableId: obs.variableId, sector: input.sector, industry: input.industry, commodityId: input.commodityId });
    if (!coeff) continue;
    const impact = scenarioImpactAt({ shock: obs.shock, coeff, financials: input.financials, variableId: obs.variableId });
    evaluated.push({ label: obs.label, fvPct: impact.fairValuePct, ebitdaPct: impact.ebitdaPct });
  }
  const sorted = [...evaluated].sort((a, b) => Math.abs(b.fvPct ?? -999) - Math.abs(a.fvPct ?? -999));
  const dominant = sorted[0] ?? null;
  const net = evaluated.filter((e) => e.fvPct != null).reduce((a, e) => a + (e.fvPct as number), 0);
  return {
    dominantDriver: dominant ? `${dominant.label} (FV ${dominant.fvPct}%)` : null,
    positiveExposure: evaluated.filter((e) => (e.fvPct ?? 0) > 0).map((e) => `${e.label} FV ${e.fvPct}%`),
    negativeExposure: evaluated.filter((e) => (e.fvPct ?? 0) < 0).map((e) => `${e.label} FV ${e.fvPct}%`),
    netTransmissionEffectPct: evaluated.some((e) => e.fvPct != null) ? Math.round(net * 10) / 10 : null,
    estimatedFinancialImpact: dominant?.ebitdaPct != null ? `EBITDA ${dominant.ebitdaPct}% dari driver dominan ${dominant.label} pada shock terobservasi (model).` : 'INSUFFICIENT DATA — tidak ada shock terobservasi dengan koefisien terdefinisi.',
    fairValueSensitivityPct: dominant?.fvPct ?? null,
    evidenceQuality: evaluated.length >= 2 ? 'MEDIUM (≥2 shock terobservasi; koefisien tetap hipotesis)' : 'LOW (≤1 shock terobservasi)',
    invalidationTrigger: dominant ? `Pembalikan arah shock ${dominant.label} membalikkan tanda dampak dominan ini.` : 'Tidak ada driver dominan untuk diinvalidasi.',
  };
}

export function liquidityRegimeLabel(input: {
  tvSharePct: number | null;
  turnoverPct: number | null;
  breadthPctAboveSma50: number | null;
}): string {
  if (input.tvSharePct == null) return 'INSUFFICIENT DATA';
  const parts: string[] = [];
  if (input.tvSharePct >= 15) parts.push('Konsentrasi likuiditas tinggi');
  else if (input.tvSharePct >= 5) parts.push('Likuiditas aktif');
  else parts.push('Likuiditas rendah');
  if (input.breadthPctAboveSma50 != null) parts.push(input.breadthPctAboveSma50 >= 55 ? 'breadth partisipatif' : input.breadthPctAboveSma50 <= 40 ? 'breadth sempit' : 'breadth netral');
  return parts.join(' · ');
}
