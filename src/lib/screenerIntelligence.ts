import type { StockSummary } from '../context/TerminalContext.tsx';

export type FilterField =
  | 'per' | 'pbv' | 'peg' | 'evEbitda' | 'roePct' | 'roaPct' | 'roicPct' | 'der' | 'currentRatio'
  | 'grossMarginPct' | 'operatingMarginPct' | 'netMarginPct' | 'revenueGrowthPct' | 'epsGrowthPct'
  | 'dividendYieldPct' | 'payoutRatioPct' | 'rsi14' | 'momentum20dPct' | 'marketCapT';

export interface ScreenerRule { id: string; field: FilterField; op: '<=' | '>=' | '<' | '>'; value: number; }

export function extractMetric(s: StockSummary, field: FilterField): number | null {
  if (field === 'marketCapT') return s.marketCap ? s.marketCap / 1e12 : null;
  if (field === 'rsi14') return s.technicals.rsi14;
  if (field === 'momentum20dPct') return s.technicals.momentum20dPct;
  const r = s.ratios;
  if (!r) return null;
  return (r as any)[field] ?? null;
}

export function evalRule(s: StockSummary, r: ScreenerRule): { pass: boolean; value: number | null; missing: boolean } {
  const val = extractMetric(s, r.field);
  if (val == null || !Number.isFinite(val)) return { pass: false, value: val, missing: true };
  let pass = false;
  if (r.op === '<=') pass = val <= r.value;
  if (r.op === '>=') pass = val >= r.value;
  if (r.op === '<') pass = val < r.value;
  if (r.op === '>') pass = val > r.value;
  return { pass, value: val, missing: false };
}

const FIELD_LABEL: Record<string, string> = {
  per: 'PER', pbv: 'PBV', peg: 'PEG', evEbitda: 'EV/EBITDA', roePct: 'ROE%', roaPct: 'ROA%', roicPct: 'ROIC%',
  der: 'DER', currentRatio: 'Current Ratio', grossMarginPct: 'Gross Margin%', operatingMarginPct: 'Op Margin%',
  netMarginPct: 'Net Margin%', revenueGrowthPct: 'Revenue Growth%', epsGrowthPct: 'EPS Growth%',
  dividendYieldPct: 'Div Yield%', payoutRatioPct: 'Payout%', rsi14: 'RSI14', momentum20dPct: 'Momentum 20D%', marketCapT: 'Mkt Cap (T)',
};

export function fieldLabel(field: string) { return FIELD_LABEL[field] ?? field; }

export type CoverageState = 'PASS' | 'FAIL' | 'NOT_AVAILABLE' | 'NOT_APPLICABLE';

export interface CoverageRow {
  symbol: string;
  name: string;
  sectorName: string;
  cells: Array<{ ruleId: string; field: string; state: CoverageState; value: number | null; threshold: number; op: string }>;
  passCount: number;
  failCount: number;
  missingCount: number;
}

export function buildCoverageMatrix(args: { stocks: StockSummary[]; rules: ScreenerRule[]; logic: 'AND' | 'OR' }): { rows: CoverageRow[]; summary: { pass: number; fail: number; na: number } } {
  const rows: CoverageRow[] = args.stocks.map((s) => {
    const cells = args.rules.map((r) => {
      const ev = evalRule(s, r);
      const state: CoverageState = ev.missing ? 'NOT_AVAILABLE' : ev.pass ? 'PASS' : 'FAIL';
      return { ruleId: r.id, field: r.field, state, value: ev.value, threshold: r.value, op: r.op };
    });
    return {
      symbol: s.symbol, name: s.name, sectorName: s.sectorName, cells,
      passCount: cells.filter((c) => c.state === 'PASS').length,
      failCount: cells.filter((c) => c.state === 'FAIL').length,
      missingCount: cells.filter((c) => c.state === 'NOT_AVAILABLE').length,
    };
  });
  const pass = rows.filter((r) => args.logic === 'AND' ? r.failCount === 0 && r.missingCount === 0 : r.passCount > 0).length;
  return { rows, summary: { pass, fail: rows.length - pass, na: rows.filter((r) => r.missingCount > 0).length } };
}

export interface FactorContribution {
  field: string;
  label: string;
  value: number | null;
  threshold: number;
  op: string;
  weight: number;
  normalizedScore: number | null; // 0..1 where 1 = satisfies strongly
  contribution: number | null; // weight * normalizedScore
  status: 'POSITIVE' | 'NEGATIVE' | 'MISSING';
  note: string;
}

export interface ScoreExplanation {
  symbol: string;
  finalScore: number | null; // 0..100
  coveragePct: number;
  contributions: FactorContribution[];
  strongest: FactorContribution | null;
  weakest: FactorContribution | null;
  missing: FactorContribution[];
  passedRuleCount: number;
  failedRuleCount: number;
  missingRuleCount: number;
  verdict: 'PASS' | 'FAIL' | 'INCOMPLETE';
  methodology: string;
}

function clamp01(v: number) { return Math.max(0, Math.min(1, v)); }

function normalizeRuleValue(value: number, threshold: number, op: string): number {
  // Transparent linear normalization around threshold; capped to avoid infinities.
  // For <= rules: value <= threshold is good. score = clamp01(1 - (value-threshold)/max(|threshold|,1))
  // For >= rules: value >= threshold is good.
  const denom = Math.max(Math.abs(threshold), 1);
  if (op === '<=' || op === '<') {
    const delta = (value - threshold) / denom; // negative is good
    return clamp01(1 - delta);
  }
  const delta = (threshold - value) / denom; // negative is good
  return clamp01(1 - delta);
}

export function explainStockScore(args: { stock: StockSummary; rules: ScreenerRule[]; logic: 'AND' | 'OR' }): ScoreExplanation {
  const { stock, rules, logic } = args;
  const n = Math.max(1, rules.length);
  const weight = 1 / n; // equal weight across active rules; disclosed
  const contributions: FactorContribution[] = rules.map((r) => {
    const ev = evalRule(stock, r);
    if (ev.missing || ev.value == null) {
      return {
        field: r.field, label: fieldLabel(r.field), value: ev.value, threshold: r.value, op: r.op,
        weight, normalizedScore: null, contribution: null, status: 'MISSING',
        note: 'Data tidak tersedia; faktor tidak ikut dihitung.',
      };
    }
    const normalized = normalizeRuleValue(ev.value, r.value, r.op);
    const contribution = weight * normalized;
    const pass = ev.pass;
    return {
      field: r.field, label: fieldLabel(r.field), value: ev.value, threshold: r.value, op: r.op,
      weight, normalizedScore: Math.round(normalized * 1000) / 1000, contribution: Math.round(contribution * 1000) / 1000,
      status: pass ? 'POSITIVE' : 'NEGATIVE',
      note: pass ? `Memenuhi syarat (${r.op} ${r.value}).` : `Tidak memenuhi syarat (${r.op} ${r.value}).`,
    };
  });

  const available = contributions.filter((c) => c.contribution != null);
  const finalScore = available.length ? Math.round((available.reduce((a, c) => a + (c.contribution ?? 0), 0) / (rules.length ? 1 : 1)) * 100) : null;
  const passedRuleCount = contributions.filter((c) => c.status === 'POSITIVE').length;
  const failedRuleCount = contributions.filter((c) => c.status === 'NEGATIVE').length;
  const missingRuleCount = contributions.filter((c) => c.status === 'MISSING').length;
  const verdict = missingRuleCount > 0 && (logic === 'AND' ? passedRuleCount < rules.length : passedRuleCount === 0) ? (failedRuleCount > 0 ? 'FAIL' : 'INCOMPLETE')
    : (logic === 'AND' ? (passedRuleCount === rules.length ? 'PASS' : 'FAIL') : (passedRuleCount > 0 ? 'PASS' : 'FAIL'));

  const ranked = available.slice().sort((a, b) => (b.contribution ?? 0) - (a.contribution ?? 0));
  return {
    symbol: stock.symbol,
    finalScore,
    coveragePct: rules.length ? Math.round((available.length / rules.length) * 100) : 0,
    contributions,
    strongest: ranked[0] ?? null,
    weakest: ranked.length ? ranked[ranked.length - 1] : null,
    missing: contributions.filter((c) => c.status === 'MISSING'),
    passedRuleCount, failedRuleCount, missingRuleCount, verdict,
    methodology: `Skor adalah komposit aritmatika berbobot setara (${rules.length} aturan aktif, bobot ${Math.round(weight * 1000) / 10}% tiap aturan). Normalisasi linear di sekitar threshold; ini penjelasan kepatuhan aturan, BUKAN kontribusi kausal terhadap return/harga. Aturan missing tidak dihitung sebagai lulus.`,
  };
}

export interface ParallelPoint {
  symbol: string;
  name: string;
  sectorName: string;
  values: (number | null)[];
}

export const PARALLEL_DIMS: Array<{ key: string; label: string; field: FilterField | 'liquidity'; lowerBetter?: boolean }> = [
  { key: 'roePct', label: 'ROE%', field: 'roePct' },
  { key: 'roicPct', label: 'ROIC%', field: 'roicPct' },
  { key: 'per', label: 'PER', field: 'per', lowerBetter: true },
  { key: 'pbv', label: 'PBV', field: 'pbv', lowerBetter: true },
  { key: 'evEbitda', label: 'EV/EBITDA', field: 'evEbitda', lowerBetter: true },
  { key: 'revenueGrowthPct', label: 'Rev Growth%', field: 'revenueGrowthPct' },
  { key: 'epsGrowthPct', label: 'EPS Growth%', field: 'epsGrowthPct' },
  { key: 'der', label: 'DER', field: 'der', lowerBetter: true },
  { key: 'momentum20dPct', label: 'Momentum 20D%', field: 'momentum20dPct' },
  { key: 'liquidity', label: 'Liquidity (log Rp)', field: 'liquidity' },
];

export function buildParallelCoordinates(stocks: StockSummary[]): { points: ParallelPoint[]; dimStats: Array<{ min: number; max: number; missing: number }> } {
  const get = (s: StockSummary, key: string): number | null => {
    if (key === 'liquidity') {
      const tv = s.tradingValue;
      return tv != null && tv > 0 ? Math.log10(tv) : null;
    }
    return extractMetric(s, key as FilterField);
  };
  const points: ParallelPoint[] = stocks.map((s) => ({
    symbol: s.symbol, name: s.name, sectorName: s.sectorName,
    values: PARALLEL_DIMS.map((d) => get(s, d.key)),
  }));
  const dimStats = PARALLEL_DIMS.map((d, i) => {
    const vals = points.map((p) => p.values[i]).filter((v): v is number => v != null && Number.isFinite(v));
    return { min: vals.length ? Math.min(...vals) : 0, max: vals.length ? Math.max(...vals) : 1, missing: points.length - vals.length };
  });
  return { points, dimStats };
}

export type RankingSnapshot = { savedAt: string; label: string; configHash: string; rows: Array<{ symbol: string; rank: number; score: number | null }> };

export function loadRankingSnapshots(): RankingSnapshot[] {
  try {
    const raw = localStorage.getItem('wr.screener.rankingSnapshots');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

export function saveRankingSnapshot(snap: RankingSnapshot): RankingSnapshot[] {
  const prev = loadRankingSnapshots();
  const next = [...prev.filter((p) => !(p.savedAt === snap.savedAt && p.configHash === snap.configHash)), snap]
    .sort((a, b) => a.savedAt.localeCompare(b.savedAt))
    .slice(-20);
  localStorage.setItem('wr.screener.rankingSnapshots', JSON.stringify(next));
  return next;
}
