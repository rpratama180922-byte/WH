import test from 'node:test';
import assert from 'node:assert/strict';
import { marginPct, pctChange, ratio } from './metricEngine.ts';
import { analyzeFinancialStory } from './narrativeEngine.ts';
import { specToSyntax } from './adapter.ts';
import { buildEquityStorySpec } from './specBuilder.ts';
import { selectTemplate } from './templates.ts';

test('pctChange guards missing and zero denominators', () => {
  assert.ok(Math.abs((pctChange(115, 100) ?? 0) - 15) < 1e-9);
  assert.equal(pctChange(null, 100), null);
  assert.equal(pctChange(115, null), null);
  assert.equal(pctChange(115, 0), null);
  assert.equal(pctChange(undefined, 100), null);
});

test('marginPct and ratio guard zero denominators', () => {
  assert.equal(marginPct(20, 100), 20);
  assert.equal(marginPct(20, 0), null);
  assert.equal(marginPct(null, 100), null);
  assert.equal(ratio(50, 100), 0.5);
  assert.equal(ratio(50, 0), null);
});

test('narrative cites both growth numbers on earnings divergence', () => {
  const { findings, narrative } = analyzeFinancialStory({
    symbol: 'BBCA',
    periodLabel: 'FY2025',
    previousPeriodLabel: 'FY2024',
    revenueGrowthPct: 15,
    netIncomeGrowthPct: 5,
    netMarginPct: 30,
    previousNetMarginPct: 33,
  });
  assert.ok(findings.some((f) => f.kind === 'earnings-divergence'));
  assert.match(narrative.what, /15,0%/);
  assert.match(narrative.what, /\+5,0%/);
  assert.ok(findings.some((f) => f.kind === 'margin-compression'));
});

test('narrative refuses invented causality when margin evidence is absent', () => {
  const { narrative } = analyzeFinancialStory({
    symbol: 'BBCA',
    periodLabel: 'FY2025',
    revenueGrowthPct: 10,
    netIncomeGrowthPct: 4,
  });
  assert.match(narrative.why, /memerlukan data/i);
  assert.ok(narrative.limitations.length >= 1);
});

test('adapter emits valid DSL head and drops null metrics', () => {
  const spec = buildEquityStorySpec({
    symbol: 'BBCA',
    companyName: 'Bank Central Asia',
    sectorName: 'Keuangan',
    source: '/api/market/stocks/BBCA',
    ratios: [
      { fiscalYear: 2024, revenueGrowthPct: 8, netIncomeGrowthPct: 9, grossMarginPct: 55, netMarginPct: 31, roePct: 21, der: 0.4 },
      { fiscalYear: 2025, revenueGrowthPct: 15, netIncomeGrowthPct: 5, grossMarginPct: 52, netMarginPct: 30, roePct: 19, der: 0.45, freeCashFlow: 12e12, eps: 350 },
    ],
    amounts: { revenue: 115e12, netIncome: 57e12, previousRevenue: 100e12, previousNetIncome: 54e12 },
  });
  assert.ok(spec);
  const syntax = specToSyntax(spec);
  assert.ok(syntax.startsWith('infographic list-row-horizontal-icon-arrow'));
  assert.match(syntax, /palette #E6B85C/);
  assert.match(syntax, /Revenue Growth/);
  assert.doesNotMatch(syntax, /null|NaN|undefined/);
});

test('adapter comparison renders exactly two roots', () => {
  const spec = buildEquityStorySpec({
    symbol: 'BBCA',
    source: 'test',
    ratios: [
      { fiscalYear: 2024, revenueGrowthPct: 8, netIncomeGrowthPct: 9 },
      { fiscalYear: 2025, revenueGrowthPct: 15, netIncomeGrowthPct: 5 },
    ],
  });
  assert.ok(spec);
  const syntax = specToSyntax({ ...spec, kind: 'comparison' });
  const roots = syntax.match(/^ {4}- label /gm) ?? [];
  assert.equal(roots.length, 2);
  assert.match(syntax, /FY2025/);
  assert.match(syntax, /FY2024/);
});

test('spec builder returns null when no usable data exists', () => {
  assert.equal(buildEquityStorySpec({ symbol: 'XXXX', source: 'test', ratios: [] }), null);
});

test('intelligent selection maps objectives to templates', () => {
  assert.equal(selectTemplate('single-kpi').kind, 'kpi-strip');
  assert.equal(selectTemplate('historical').kind, 'trend');
  assert.equal(selectTemplate('investment-thesis').kind, 'swot');
  assert.equal(selectTemplate('financial-drivers').kind, 'driver-chain');
});
