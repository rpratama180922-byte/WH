/**
 * WNIE spec builder for equity financial stories.
 *
 * Maps the existing stock-detail payload (statements + backend-computed
 * ratios — preserved as-is, see ResearchAndValuationPages) into MetricRefs.
 * Amounts are taken verbatim from statement line items; growth/margin/ROE/DER
 * come from the backend ratio engine. Change percentages for absolute amounts
 * are computed here deterministically via pctChange().
 */
import { pctChange } from './metricEngine.ts';
import { analyzeFinancialStory } from './narrativeEngine.ts';
import { templateByKind } from './templates.ts';
import type { MetricRef, SeriesPoint, WnieSpec } from './types.ts';

export interface EquityRatioPoint {
  fiscalYear: number;
  roePct?: number | null;
  der?: number | null;
  grossMarginPct?: number | null;
  operatingMarginPct?: number | null;
  netMarginPct?: number | null;
  revenueGrowthPct?: number | null;
  netIncomeGrowthPct?: number | null;
  freeCashFlow?: number | null;
  eps?: number | null;
}

export interface EquityStoryInput {
  symbol: string;
  companyName?: string;
  sectorName?: string;
  /** Backend ratios, any order. */
  ratios: EquityRatioPoint[];
  /** Absolute IDR amounts from the latest income statement (full IDR units). */
  amounts?: {
    revenue?: number | null;
    netIncome?: number | null;
    grossProfit?: number | null;
    operatingProfit?: number | null;
    previousRevenue?: number | null;
    previousNetIncome?: number | null;
  };
  source: string;
}

const fy = (year: number) => `FY${year}`;

export function buildEquityStorySpec(input: EquityStoryInput): WnieSpec | null {
  const sorted = [...input.ratios].sort((a, b) => a.fiscalYear - b.fiscalYear);
  const latest = sorted[sorted.length - 1];
  const previous = sorted.length > 1 ? sorted[sorted.length - 2] : undefined;
  if (!latest) return null;

  const periodLabel = fy(latest.fiscalYear);
  const previousLabel = previous ? fy(previous.fiscalYear) : 'periode sebelumnya';
  const method = 'Rasio dihitung mesin fundamental backend (statements + ratios)';
  const amountMethod = 'Line item laporan keuangan';

  const metrics: MetricRef[] = [];
  const push = (m: MetricRef) => metrics.push(m);

  const amt = input.amounts;
  if (amt?.revenue !== null && amt?.revenue !== undefined) {
    push({
      id: 'revenue', label: 'Revenue', value: amt.revenue, unit: 'IDR', currency: 'IDR',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source, quality: 'actual',
      ...(previous ? { comparison: { label: previousLabel, value: amt.previousRevenue ?? null } } : {}),
      changePct: pctChange(amt.revenue, amt.previousRevenue),
      method: amountMethod,
    });
  }
  if (amt?.grossProfit !== null && amt?.grossProfit !== undefined) {
    push({
      id: 'gross-profit', label: 'Gross Profit', value: amt.grossProfit, unit: 'IDR', currency: 'IDR',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source, quality: 'actual', method: amountMethod,
    });
  }
  if (amt?.operatingProfit !== null && amt?.operatingProfit !== undefined) {
    push({
      id: 'operating-profit', label: 'Operating Profit', value: amt.operatingProfit, unit: 'IDR', currency: 'IDR',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source, quality: 'actual', method: amountMethod,
    });
  }
  if (amt?.netIncome !== null && amt?.netIncome !== undefined) {
    push({
      id: 'net-income', label: 'Net Income', value: amt.netIncome, unit: 'IDR', currency: 'IDR',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source, quality: 'actual',
      ...(previous ? { comparison: { label: previousLabel, value: amt.previousNetIncome ?? null } } : {}),
      changePct: pctChange(amt.netIncome, amt.previousNetIncome),
      method: amountMethod,
    });
  }

  const pctMetric = (
    id: string, label: string, value: number | null | undefined, prevValue: number | null | undefined,
  ) => {
    push({
      id, label, value: value ?? null, unit: '%',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source,
      quality: value === null || value === undefined ? 'unavailable' : 'actual',
      ...(previous ? { comparison: { label: previousLabel, value: prevValue ?? null } } : {}),
      method,
    });
  };

  pctMetric('revenue-growth', 'Revenue Growth (YoY)', latest.revenueGrowthPct, previous?.revenueGrowthPct);
  pctMetric('net-income-growth', 'Net Income Growth (YoY)', latest.netIncomeGrowthPct, previous?.netIncomeGrowthPct);
  pctMetric('gross-margin', 'Gross Margin', latest.grossMarginPct, previous?.grossMarginPct);
  pctMetric('operating-margin', 'Operating Margin', latest.operatingMarginPct, previous?.operatingMarginPct);
  pctMetric('net-margin', 'Net Margin', latest.netMarginPct, previous?.netMarginPct);
  pctMetric('roe', 'ROE', latest.roePct, previous?.roePct);

  push({
    id: 'der', label: 'DER', value: latest.der ?? null, unit: 'x',
    periodLabel, fiscalYear: latest.fiscalYear, source: input.source,
    quality: latest.der === null || latest.der === undefined ? 'unavailable' : 'actual',
    ...(previous ? { comparison: { label: previousLabel, value: previous.der ?? null } } : {}),
    method,
  });

  if (latest.freeCashFlow !== null && latest.freeCashFlow !== undefined) {
    push({
      id: 'free-cash-flow', label: 'Free Cash Flow', value: latest.freeCashFlow, unit: 'IDR', currency: 'IDR',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source, quality: 'actual', method,
    });
  }
  if (latest.eps !== null && latest.eps !== undefined) {
    push({
      id: 'eps', label: 'EPS', value: latest.eps, unit: 'IDR/lembar',
      periodLabel, fiscalYear: latest.fiscalYear, source: input.source, quality: 'actual', method,
    });
  }

  const usable = metrics.filter((m) => m.value !== null);
  if (usable.length === 0) return null;

  const { findings, narrative } = analyzeFinancialStory({
    symbol: input.symbol,
    companyName: input.companyName,
    periodLabel,
    previousPeriodLabel: previousLabel,
    revenueGrowthPct: latest.revenueGrowthPct,
    netIncomeGrowthPct: latest.netIncomeGrowthPct,
    grossMarginPct: latest.grossMarginPct,
    previousGrossMarginPct: previous?.grossMarginPct,
    operatingMarginPct: latest.operatingMarginPct,
    previousOperatingMarginPct: previous?.operatingMarginPct,
    netMarginPct: latest.netMarginPct,
    previousNetMarginPct: previous?.netMarginPct,
    roePct: latest.roePct,
    der: latest.der,
    freeCashFlowIDR: latest.freeCashFlow,
    netIncomeIDR: amt?.netIncome,
  });

  const series: SeriesPoint[] = sorted
    .filter((r) => r.revenueGrowthPct !== null && r.revenueGrowthPct !== undefined)
    .map((r) => ({ label: fy(r.fiscalYear), value: r.revenueGrowthPct as number }));

  return {
    title: narrative.headline,
    subtitle: `${input.symbol}${input.companyName ? ` — ${input.companyName}` : ''} · ${periodLabel}`,
    kind: 'kpi-strip',
    templateId: templateByKind('kpi-strip').antvTemplate,
    metrics,
    narrative,
    findings,
    series,
    hierarchyRoot: input.sectorName
      ? {
          label: input.sectorName,
          children: usable.slice(0, 6).map((m) => ({ label: m.label })),
        }
      : undefined,
    sourceNote: `${input.source} · ${method}`,
    periodLabel,
  };
}
