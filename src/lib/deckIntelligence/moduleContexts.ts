/**
 * Module-data -> DeckContext adapters.
 *
 * Pure, deterministic builders that turn live module state into the deck
 * engine's DeckContextInput. Every value is either traceable to real module
 * state or explicitly "INSUFFICIENT DATA" (never a fabricated number).
 */
import type { DeckContextInput, DeckEvidence, DeckMetric } from './types.ts';

export const DECK_MISSING = 'INSUFFICIENT DATA';

export type DeckContextPatch = Omit<DeckContextInput, 'moduleId' | 'moduleTitle'>;

type Num = number | null | undefined;

function isNum(v: Num): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

/** Plain numeric string (no thousands separators; decimal point only). */
function numStr(v: Num, digits = 2): string {
  return isNum(v) ? v.toFixed(digits) : DECK_MISSING;
}

/** Percentage display string accepted by the deck converters (e.g. "-0.45%"). */
function pctStr(v: Num, digits = 2): string {
  return isNum(v) ? `${v.toFixed(digits)}%` : DECK_MISSING;
}

/** Scale an IDR amount to the hire-your-mck scale units (k/M/B). */
function scaleIdr(v: Num): { value: string; unit: string } | null {
  if (!isNum(v)) return null;
  const abs = Math.abs(v);
  if (abs >= 1e9) return { value: (v / 1e9).toFixed(1), unit: 'B' };
  if (abs >= 1e6) return { value: (v / 1e6).toFixed(1), unit: 'M' };
  if (abs >= 1e3) return { value: (v / 1e3).toFixed(1), unit: 'k' };
  return { value: v.toFixed(0), unit: '' };
}

function metricStatus(value: string): 'observed' | 'missing' | 'calculated' {
  return value === DECK_MISSING ? 'missing' : 'observed';
}

function finalize(partial: DeckContextPatch): DeckContextPatch {
  return {
    ...partial,
    metrics: (partial.metrics ?? []).map((m) => {
      const status = m.status ?? metricStatus(String(m.value));
      return { ...m, status };
    }),
    evidence: (partial.evidence ?? []).map((e) => {
      const status = e.status ?? metricStatus(String(e.value));
      return { ...e, status };
    }),
  };
}

/* -------------------------------------------------------------------------- */
/* M01 — Market Opportunity                                                   */
/* -------------------------------------------------------------------------- */

export type MarketDeckOverview = {
  indices?: Array<{ symbol?: string; close?: number; changePct?: number; priceDate?: string | null }>;
  usdIdr?: { rate?: number; date?: string } | null;
  freshness?: { latestDate?: string | null; isStale?: boolean; daysOld?: number } | null;
};

export type MarketDeckStock = {
  symbol?: string;
  changePct?: number;
  sectorName?: string;
  tradingValue?: number;
};

export function buildMarketOpportunityDeckContext(input: {
  activeTab?: string;
  activeTabLabel?: string;
  overview?: MarketDeckOverview | null;
  stocks?: MarketDeckStock[] | null;
}): DeckContextPatch {
  const { activeTab, activeTabLabel, overview } = input;
  const stocks = input.stocks ?? [];
  const indices = overview?.indices ?? [];
  const ihsg = indices.find((i) => i.symbol === '^JKSE') ?? indices[0];
  const lq45 = indices.find((i) => i.symbol === '^JKLQ45');
  const fresh = overview?.freshness;
  const snapshotDate = ihsg?.priceDate ?? fresh?.latestDate ?? undefined;

  const advancers = stocks.filter((s) => (s.changePct ?? 0) > 0).length;
  const decliners = stocks.filter((s) => (s.changePct ?? 0) < 0).length;
  const hasStocks = stocks.length > 0;

  const sectorMap = new Map<string, { name: string; count: number; sumChg: number; totalVal: number }>();
  for (const st of stocks) {
    const key = st.sectorName || 'Lainnya';
    const cur = sectorMap.get(key) ?? { name: key, count: 0, sumChg: 0, totalVal: 0 };
    cur.count += 1;
    cur.sumChg += Number.isFinite(st.changePct) ? (st.changePct as number) : 0;
    cur.totalVal += Number.isFinite(st.tradingValue) ? (st.tradingValue as number) : 0;
    sectorMap.set(key, cur);
  }
  const sectors = [...sectorMap.values()]
    .map((s) => ({ ...s, avgChg: s.count > 0 ? s.sumChg / s.count : NaN }))
    .sort((a, b) => b.avgChg - a.avgChg);
  const topSector = sectors[0];
  const worstSector = sectors.length > 1 ? sectors[sectors.length - 1] : undefined;
  const totalTradingValue = sectors.reduce((acc, s) => acc + s.totalVal, 0);
  const tradingValueScaled = totalTradingValue > 0 ? scaleIdr(totalTradingValue) : null;

  const metrics: DeckMetric[] = [
    { label: 'IHSG', value: numStr(ihsg?.close), source: 'Market overview snapshot', period: snapshotDate },
    { label: 'IHSG change', value: pctStr(ihsg?.changePct), source: 'Market overview snapshot', period: snapshotDate },
    { label: 'LQ45', value: numStr(lq45?.close), source: 'Market overview snapshot', period: snapshotDate },
    { label: 'USD/IDR', value: numStr(overview?.usdIdr?.rate, 0), source: 'Market overview snapshot (FX)', period: overview?.usdIdr?.date },
    { label: 'Advancers', value: hasStocks ? String(advancers) : DECK_MISSING, source: 'Stock snapshot breadth (calculated)', period: snapshotDate, status: hasStocks ? 'calculated' : 'missing' },
    { label: 'Decliners', value: hasStocks ? String(decliners) : DECK_MISSING, source: 'Stock snapshot breadth (calculated)', period: snapshotDate, status: hasStocks ? 'calculated' : 'missing' },
    { label: 'Stocks tracked', value: hasStocks ? String(stocks.length) : DECK_MISSING, source: 'Stock snapshot', period: snapshotDate },
    { label: 'Sectors tracked', value: sectorMap.size > 0 ? String(sectorMap.size) : DECK_MISSING, source: 'Sector aggregation (stock snapshot)', period: snapshotDate, status: sectorMap.size > 0 ? 'calculated' : 'missing' },
    {
      label: 'Trading value (IDR)',
      value: tradingValueScaled ? tradingValueScaled.value : DECK_MISSING,
      unit: tradingValueScaled ? tradingValueScaled.unit : undefined,
      source: 'Stock snapshot aggregation (calculated)',
      period: snapshotDate,
      status: tradingValueScaled ? 'calculated' : 'missing',
    },
  ];

  const evidence: DeckEvidence[] = sectors.slice(0, 4).map((s) => ({
    label: `Sector ${s.name} avg change`,
    value: pctStr(s.avgChg),
    source: 'Sector aggregation (stock snapshot)',
    period: snapshotDate,
    status: 'calculated',
  }));
  evidence.push({
    label: 'Foreign net flow',
    value: DECK_MISSING,
    source: 'Foreign flow feed (not connected in workspace)',
    status: 'missing',
  });

  const findings: string[] = [];
  if (isNum(ihsg?.changePct)) {
    findings.push(`IHSG ${ihsg!.changePct >= 0 ? 'menguat' : 'melemah'} ${pctStr(ihsg!.changePct)} pada snapshot terakhir.`);
  } else {
    findings.push('IHSG belum tersedia pada snapshot (INSUFFICIENT DATA).');
  }
  if (hasStocks) {
    findings.push(`Breadth pasar: ${advancers} saham naik vs ${decliners} saham turun dari ${stocks.length} saham yang dilacak.`);
  } else {
    findings.push('Breadth pasar belum dapat dihitung karena snapshot saham kosong.');
  }
  if (topSector) {
    findings.push(`Sektor dengan rata-rata perubahan terkuat (proxy): ${topSector.name} (${pctStr(topSector.avgChg)}).`);
  }
  if (worstSector) {
    findings.push(`Sektor terlemah (proxy): ${worstSector.name} (${pctStr(worstSector.avgChg)}).`);
  }

  const risks: string[] = ['Data adalah snapshot; proxy bukan sinyal kausal.'];
  if (fresh?.isStale || (isNum(fresh?.daysOld) && (fresh!.daysOld as number) > 1)) {
    risks.push(`Snapshot pasar ${fresh?.isStale ? 'ditandai stale' : `berumur ${fresh?.daysOld} hari`}; validasi kesegaran data sebelum keputusan.`);
  }
  risks.push('Feed foreign flow, makro, komoditas, dan konsensus mungkin belum terhubung.');

  return finalize({
    activeTab,
    activeTabLabel,
    subject: 'Market Opportunity Overview',
    summary: `Ringkasan peluang pasar modul 01 (${activeTabLabel ?? activeTab ?? 'overview'}) dari snapshot pasar.`,
    metrics,
    findings,
    risks,
    recommendations: [
      'Validasi kandidat peluang dengan bukti fundamental dan flow sebelum keputusan.',
      'Tolak sinyal yang belum memiliki sumber dan periode data yang jelas.',
    ],
    evidence,
  });
}

/* -------------------------------------------------------------------------- */
/* M02 — Equity Research                                                      */
/* -------------------------------------------------------------------------- */

export type EquityDeckStock = {
  symbol?: string;
  name?: string;
  close?: Num;
  changePct?: Num;
  sectorName?: string | null;
  tradingValue?: Num;
  ratios?: { per?: Num; pbv?: Num; roePct?: Num; der?: Num } | null;
};

export function buildEquityResearchDeckContext(input: {
  activeTab?: string;
  activeTabLabel?: string;
  symbol: string;
  stock?: EquityDeckStock | null;
}): DeckContextPatch {
  const { activeTab, activeTabLabel, symbol, stock } = input;
  const ratios = stock?.ratios ?? {};
  const price = stock?.close;
  const priceStr = isNum(price) ? (Math.abs(price) >= 100 ? price.toFixed(0) : price.toFixed(2)) : DECK_MISSING;

  const metrics: DeckMetric[] = [
    { label: 'Price (IDR)', value: priceStr, source: 'Stock snapshot (active equity workspace)' },
    { label: 'Change', value: pctStr(stock?.changePct), source: 'Stock snapshot (active equity workspace)' },
    { label: 'PER', value: numStr(ratios.per), unit: isNum(ratios.per) ? 'x' : undefined, source: 'Ratios snapshot' },
    { label: 'PBV', value: numStr(ratios.pbv), unit: isNum(ratios.pbv) ? 'x' : undefined, source: 'Ratios snapshot' },
    { label: 'ROE', value: pctStr(ratios.roePct), source: 'Ratios snapshot' },
    { label: 'DER', value: numStr(ratios.der), unit: isNum(ratios.der) ? 'x' : undefined, source: 'Ratios snapshot' },
  ];

  const evidence: DeckEvidence[] = [
    { label: 'PER (ratios snapshot)', value: numStr(ratios.per), source: 'Ratios snapshot' },
    { label: 'PBV (ratios snapshot)', value: numStr(ratios.pbv), source: 'Ratios snapshot' },
    { label: 'ROE (ratios snapshot)', value: pctStr(ratios.roePct), source: 'Ratios snapshot' },
    { label: 'DER (ratios snapshot)', value: numStr(ratios.der), source: 'Ratios snapshot' },
  ];

  const findings: string[] = [];
  if (stock) {
    findings.push(`${symbol}${stock.name ? ` (${stock.name})` : ''} tersedia pada snapshot saham${stock.sectorName ? `, sektor ${stock.sectorName}` : ''}.`);
    const haveRatios = [ratios.per, ratios.pbv, ratios.roePct, ratios.der].filter(isNum).length;
    findings.push(
      haveRatios > 0
        ? `${haveRatios} dari 4 rasio kunci (PER/PBV/ROE/DER) tersedia di snapshot; validasi terhadap laporan keuangan multi-periode.`
        : 'Rasio valuasi dan profitabilitas belum tersedia di snapshot (INSUFFICIENT DATA).'
    );
  } else {
    findings.push(`${symbol} tidak ditemukan pada snapshot saham aktif; seluruh metrik ditandai INSUFFICIENT DATA.`);
  }

  const risks: string[] = ['Data laporan keuangan lengkap/time-series mungkin belum termuat; validasi sebelum keputusan.'];
  if (!stock) risks.push('Entitas tidak ditemukan pada snapshot saham; jangan menarik kesimpulan fundamental.');

  return finalize({
    activeTab,
    activeTabLabel,
    subject: `${symbol} — ${activeTabLabel ?? activeTab ?? 'equity research'}`,
    summary: `Equity research context for ${symbol} (${activeTabLabel ?? activeTab ?? 'workspace'}).`,
    metrics,
    findings,
    risks,
    recommendations: [
      `Gunakan Valuation, Financial statements, dan Company Intelligence untuk ${symbol} sebagai bukti tambahan.`,
      'Lengkapi data yang masih INSUFFICIENT DATA sebelum menaikkan keyakinan tesis.',
    ],
    evidence,
  });
}

/* -------------------------------------------------------------------------- */
/* M03 — Quant Strategy                                                       */
/* -------------------------------------------------------------------------- */

export type QuantDeckBacktest = {
  name?: string;
  mode?: string;
  strategyType?: string;
  universe?: string;
  startDate?: string;
  endDate?: string;
  metrics?: {
    totalReturnPct?: Num;
    cagrPct?: Num;
    sharpeRatio?: Num;
    sortinoRatio?: Num;
    maxDrawdownPct?: Num;
    winRatePct?: Num;
    calmarRatio?: Num;
    volatilityPct?: Num;
    numTrades?: Num;
  } | null;
};

export type QuantDeckWalkForward = {
  foldsCount?: number;
  summary?: {
    avgOutOfSampleSharpe?: Num;
    avgInSampleSharpe?: Num;
    avgOutOfSampleReturnPct?: Num;
    efficiencyRatio?: Num;
    parameterStabilityPct?: Num;
    overfittingRisk?: string;
    warnings?: string[];
  } | null;
} | null;

export type QuantDeckMonteCarlo = {
  iterations?: number;
  riskOfRuinPct?: Num;
  probLossPct?: Num;
  drawdownStats?: { p95MaxDDPct?: Num; medianMaxDDPct?: Num } | null;
  caveat?: string;
} | null;

export function buildQuantStrategyDeckContext(input: {
  activeTab?: string;
  activeTabLabel?: string;
  symbol: string;
  activeBacktest?: QuantDeckBacktest | null;
  latestWalkForward?: QuantDeckWalkForward;
  latestMonteCarlo?: QuantDeckMonteCarlo;
}): DeckContextPatch {
  const { activeTab, activeTabLabel, symbol, activeBacktest, latestWalkForward, latestMonteCarlo } = input;
  const m = activeBacktest?.metrics ?? {};
  const wf = latestWalkForward?.summary ?? null;
  const btPeriod = activeBacktest?.startDate && activeBacktest?.endDate
    ? `${activeBacktest.startDate}..${activeBacktest.endDate}`
    : undefined;

  const metrics: DeckMetric[] = [
    { label: 'Total return (backtest)', value: pctStr(m.totalReturnPct), source: 'Active backtest result', period: btPeriod, status: isNum(m.totalReturnPct) ? 'calculated' : 'missing' },
    { label: 'CAGR (backtest)', value: pctStr(m.cagrPct), source: 'Active backtest result', period: btPeriod, status: isNum(m.cagrPct) ? 'calculated' : 'missing' },
    { label: 'Sharpe ratio', value: numStr(m.sharpeRatio), unit: isNum(m.sharpeRatio) ? 'x' : undefined, source: 'Active backtest result', period: btPeriod, status: isNum(m.sharpeRatio) ? 'calculated' : 'missing' },
    { label: 'Sortino ratio', value: numStr(m.sortinoRatio), unit: isNum(m.sortinoRatio) ? 'x' : undefined, source: 'Active backtest result', period: btPeriod, status: isNum(m.sortinoRatio) ? 'calculated' : 'missing' },
    { label: 'Max drawdown', value: pctStr(m.maxDrawdownPct), source: 'Active backtest result', period: btPeriod, status: isNum(m.maxDrawdownPct) ? 'calculated' : 'missing' },
    { label: 'Win rate', value: pctStr(m.winRatePct), source: 'Active backtest result', period: btPeriod, status: isNum(m.winRatePct) ? 'calculated' : 'missing' },
    { label: 'Trades in backtest', value: numStr(m.numTrades, 0), source: 'Active backtest result', period: btPeriod, status: isNum(m.numTrades) ? 'calculated' : 'missing' },
    { label: 'Walk-forward OOS Sharpe', value: numStr(wf?.avgOutOfSampleSharpe), unit: isNum(wf?.avgOutOfSampleSharpe) ? 'x' : undefined, source: 'Walk-forward validation result', status: isNum(wf?.avgOutOfSampleSharpe) ? 'calculated' : 'missing' },
    { label: 'Walk-forward efficiency ratio', value: numStr(wf?.efficiencyRatio), unit: isNum(wf?.efficiencyRatio) ? 'x' : undefined, source: 'Walk-forward validation result', status: isNum(wf?.efficiencyRatio) ? 'calculated' : 'missing' },
    { label: 'Monte Carlo risk of ruin', value: pctStr(latestMonteCarlo?.riskOfRuinPct), source: 'Monte Carlo simulation result', status: isNum(latestMonteCarlo?.riskOfRuinPct) ? 'calculated' : 'missing' },
  ];

  const evidence: DeckEvidence[] = [
    { label: 'Backtest total return', value: pctStr(m.totalReturnPct), source: 'Active backtest result', period: btPeriod, status: isNum(m.totalReturnPct) ? 'calculated' : 'missing' },
    { label: 'Backtest max drawdown', value: pctStr(m.maxDrawdownPct), source: 'Active backtest result', period: btPeriod, status: isNum(m.maxDrawdownPct) ? 'calculated' : 'missing' },
    { label: 'Walk-forward OOS Sharpe', value: numStr(wf?.avgOutOfSampleSharpe), source: 'Walk-forward validation result', status: isNum(wf?.avgOutOfSampleSharpe) ? 'calculated' : 'missing' },
    { label: 'Monte Carlo risk of ruin', value: pctStr(latestMonteCarlo?.riskOfRuinPct), source: 'Monte Carlo simulation result', status: isNum(latestMonteCarlo?.riskOfRuinPct) ? 'calculated' : 'missing' },
  ];

  const findings: string[] = [];
  if (activeBacktest && isNum(m.totalReturnPct)) {
    findings.push(
      `Backtest aktif "${activeBacktest.name || activeBacktest.strategyType || 'unnamed'}" tercatat pada mode ${activeBacktest.mode || 'backtest'} (historis/simulasi, bukan hasil live).`
    );
  } else {
    findings.push('Belum ada backtest aktif yang dimuat; metrik backtest ditandai INSUFFICIENT DATA.');
  }
  if (wf && isNum(wf.avgOutOfSampleSharpe)) {
    findings.push(`Validasi walk-forward tersedia (OOS Sharpe ${numStr(wf.avgOutOfSampleSharpe)}x)${wf.overfittingRisk ? `; risiko overfitting: ${wf.overfittingRisk}` : ''}.`);
  } else {
    findings.push('Hasil walk-forward belum tersedia; validasi out-of-sample belum dapat dikutip.');
  }
  if (latestMonteCarlo && isNum(latestMonteCarlo.riskOfRuinPct)) {
    findings.push(`Simulasi Monte Carlo melaporkan risk of ruin ${pctStr(latestMonteCarlo.riskOfRuinPct)} (iterasi: ${numStr(latestMonteCarlo.iterations, 0)}).`);
  } else {
    findings.push('Hasil Monte Carlo belum tersedia (INSUFFICIENT DATA).');
  }

  const risks: string[] = ['Overfitting, data leakage, dan degradasi model.', 'Hasil backtest dan simulasi bukan jaminan kinerja masa depan.'];
  if (Array.isArray(wf?.warnings) && wf!.warnings!.length > 0) {
    risks.push(...wf!.warnings!.slice(0, 3));
  }

  return finalize({
    activeTab,
    activeTabLabel,
    subject: `${symbol} — ${activeTabLabel ?? activeTab ?? 'quant strategy'}`,
    summary: `Quant strategy workspace context (${activeTabLabel ?? activeTab ?? 'workspace'}) for ${symbol}.`,
    metrics,
    findings,
    risks,
    recommendations: [
      'Validasi OOS/walk-forward dan risk gate sebelum deployment.',
      'Pisahkan hasil backtest, simulasi, dan live pada setiap klaim kinerja.',
    ],
    evidence,
  });
}

/* -------------------------------------------------------------------------- */
/* M05 — Portfolio & Risk                                                     */
/* -------------------------------------------------------------------------- */

export type PortfolioDeckRecord = {
  name?: string;
  strategyType?: string;
  benchmarkSymbol?: string;
  summary?: {
    totalValue?: Num;
    cashBalance?: Num;
    equityValue?: Num;
    totalReturnPct?: Num;
    unrealizedPnl?: Num;
    realizedPnl?: Num;
    hasMissingPrices?: boolean;
    holdings?: Array<{
      symbol?: string;
      sectorName?: string;
      weightPct?: Num;
      marketValue?: Num | null;
      unrealizedPnlPct?: Num | null;
    }>;
  } | null;
};

export function buildPortfolioRiskDeckContext(input: {
  activeTab?: string;
  activeTabLabel?: string;
  portfolio?: PortfolioDeckRecord | null;
}): DeckContextPatch {
  const { activeTab, activeTabLabel, portfolio } = input;
  const s = portfolio?.summary ?? null;
  const holdings = (s?.holdings ?? []).filter((h) => h && h.symbol);
  const totalValue = s?.totalValue;
  const totalScaled = scaleIdr(totalValue);
  const cashScaled = scaleIdr(s?.cashBalance);

  const weights = holdings.map((h) => ({ symbol: String(h.symbol), weight: isNum(h.weightPct) ? h.weightPct : NaN, sector: h.sectorName || 'Lainnya' }));
  const topHolding = [...weights].filter((w) => Number.isFinite(w.weight)).sort((a, b) => b.weight - a.weight)[0];
  const sectorWeights = new Map<string, number>();
  for (const w of weights) {
    if (!Number.isFinite(w.weight)) continue;
    sectorWeights.set(w.sector, (sectorWeights.get(w.sector) ?? 0) + w.weight);
  }
  const topSector = [...sectorWeights.entries()].sort((a, b) => b[1] - a[1])[0];
  const cashPct = isNum(totalValue) && totalValue! > 0 && isNum(s?.cashBalance) ? ((s!.cashBalance as number) / totalValue!) * 100 : NaN;

  const metrics: DeckMetric[] = [
    {
      label: portfolio?.name ? `Portfolio value — ${portfolio.name} (IDR)` : 'Portfolio value (IDR)',
      value: totalScaled ? totalScaled.value : DECK_MISSING,
      unit: totalScaled?.unit,
      source: 'Portfolio ledger reconciliation',
      status: totalScaled ? 'calculated' : 'missing',
    },
    {
      label: 'Cash balance (IDR)',
      value: cashScaled ? cashScaled.value : DECK_MISSING,
      unit: cashScaled?.unit,
      source: 'Portfolio ledger reconciliation',
      status: cashScaled ? 'calculated' : 'missing',
    },
    { label: 'Cash weight', value: pctStr(cashPct), source: 'Portfolio ledger reconciliation (calculated)', status: Number.isFinite(cashPct) ? 'calculated' : 'missing' },
    { label: 'Total return (ledger)', value: pctStr(s?.totalReturnPct), source: 'Portfolio ledger reconciliation', status: isNum(s?.totalReturnPct) ? 'calculated' : 'missing' },
    { label: 'Holdings', value: holdings.length > 0 ? String(holdings.length) : DECK_MISSING, source: 'Portfolio ledger reconciliation', status: holdings.length > 0 ? 'observed' : 'missing' },
    { label: 'Top holding weight', value: topHolding ? pctStr(topHolding.weight) : DECK_MISSING, source: `Portfolio ledger reconciliation (${topHolding?.symbol ?? 'n/a'})`, status: topHolding ? 'calculated' : 'missing' },
    { label: 'Top sector weight', value: topSector ? pctStr(topSector[1]) : DECK_MISSING, source: `Portfolio ledger reconciliation (${topSector?.[0] ?? 'n/a'})`, status: topSector ? 'calculated' : 'missing' },
  ];

  const evidence: DeckEvidence[] = weights
    .filter((w) => Number.isFinite(w.weight))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map((w) => ({ label: `${w.symbol} weight`, value: pctStr(w.weight), source: 'Portfolio ledger reconciliation', status: 'calculated' }));

  const findings: string[] = [];
  if (portfolio) {
    findings.push(`Portofolio aktif: ${portfolio.name || 'tanpa nama'}${portfolio.benchmarkSymbol ? ` (benchmark ${portfolio.benchmarkSymbol})` : ''}.`);
    findings.push(
      holdings.length > 0
        ? `${holdings.length} posisi dilacak; konsentrasi terbesar ${topHolding ? `${topHolding.symbol} (${pctStr(topHolding.weight)})` : 'belum tersedia'}.`
        : 'Belum ada posisi pada portofolio aktif atau data holdings belum termuat.'
    );
    if (topSector) findings.push(`Eksposur sektor terbesar: ${topSector[0]} (${pctStr(topSector[1])}).`);
  } else {
    findings.push('Belum ada portofolio aktif pada workspace; metrik portofolio ditandai INSUFFICIENT DATA.');
  }

  const risks: string[] = ['Konsentrasi posisi/sektor, drawdown, dan mismatch mandat dapat mengubah kesimpulan.'];
  if (s?.hasMissingPrices) risks.push('Sebagian harga posisi belum tersedia (hasMissingPrices=true); nilai portofolio dapat understated.');
  risks.push('Data pasar adalah snapshot; VaR/CVaR penuh memerlukan seri waktu yang belum tentu termuat.');

  return finalize({
    activeTab,
    activeTabLabel,
    subject: portfolio?.name ? `Portofolio ${portfolio.name} — ${activeTabLabel ?? activeTab ?? 'overview'}` : `Portfolio & Risk — ${activeTabLabel ?? activeTab ?? 'overview'}`,
    summary: `Portfolio risk workspace context (${activeTabLabel ?? activeTab ?? 'overview'}).`,
    metrics,
    findings,
    risks,
    recommendations: [
      'Tinjau VaR/CVaR, eksposur, dan suitability sebelum rebalance.',
      'Validasi harga dan bobot posisi terhadap ledger sebelum keputusan.',
    ],
    evidence,
  });
}
