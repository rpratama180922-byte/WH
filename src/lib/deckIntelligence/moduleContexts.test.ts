import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMarketOpportunityDeckContext,
  buildEquityResearchDeckContext,
  buildQuantStrategyDeckContext,
  buildPortfolioRiskDeckContext,
  DECK_MISSING,
} from './moduleContexts.ts';
import { buildStorylineSpec } from '../deckIntelligence.ts';
import { UNIFIED_MODULES } from '../core/platformArchitecture.ts';
import { toHireYourMckSpec, parseHireNumber } from './hireSpec.ts';

test('M01 market context maps live snapshot values and flags missing feeds', () => {
  const ctx = buildMarketOpportunityDeckContext({
    activeTab: 'overview',
    activeTabLabel: 'Opportunity Hub',
    overview: {
      indices: [
        { symbol: '^JKSE', close: 7123.45, changePct: -0.45, priceDate: '2026-12-18' },
        { symbol: '^JKLQ45', close: 1012.3, changePct: -0.2 },
      ],
      usdIdr: { rate: 16000, date: '2026-12-18' },
      freshness: { latestDate: '2026-12-18', isStale: false, daysOld: 0 },
    },
    stocks: [
      { symbol: 'BBCA', changePct: 1.2, sectorName: 'Financials', tradingValue: 1.2e12 },
      { symbol: 'BBRI', changePct: 0.8, sectorName: 'Financials', tradingValue: 0.8e12 },
      { symbol: 'ADRO', changePct: -0.5, sectorName: 'Energy', tradingValue: 0.4e12 },
    ],
  });
  const byLabel = new Map((ctx.metrics ?? []).map((m) => [m.label, m]));
  assert.equal(byLabel.get('IHSG')?.value, '7123.45');
  assert.equal(byLabel.get('IHSG change')?.value, '-0.45%');
  assert.equal(byLabel.get('LQ45')?.value, '1012.30');
  assert.equal(byLabel.get('USD/IDR')?.value, '16000');
  assert.equal(byLabel.get('Advancers')?.value, '2');
  assert.equal(byLabel.get('Decliners')?.value, '1');
  assert.equal(byLabel.get('Stocks tracked')?.value, '3');
  assert.equal(byLabel.get('Sectors tracked')?.value, '2');
  assert.equal(byLabel.get('Trading value (IDR)')?.value, '2400.0');
  assert.equal(byLabel.get('Trading value (IDR)')?.unit, 'B');
  const sectorRows = (ctx.evidence ?? []).filter((e) => e.label.startsWith('Sector '));
  assert.equal(sectorRows.length, 2);
  assert.equal(sectorRows[0].label, 'Sector Financials avg change');
  assert.equal(sectorRows[0].value, '1.00%');
  assert.equal(sectorRows[0].status, 'calculated');
  const foreign = (ctx.evidence ?? []).find((e) => e.label === 'Foreign net flow');
  assert.equal(foreign?.value, DECK_MISSING);
  assert.equal(foreign?.status, 'missing');
});

test('M01 market context without overview emits explicit INSUFFICIENT DATA', () => {
  const ctx = buildMarketOpportunityDeckContext({ activeTab: 'overview', overview: null, stocks: [] });
  const byLabel = new Map((ctx.metrics ?? []).map((m) => [m.label, m]));
  assert.equal(byLabel.get('IHSG')?.value, DECK_MISSING);
  assert.equal(byLabel.get('IHSG')?.status, 'missing');
  assert.equal(byLabel.get('Advancers')?.value, DECK_MISSING);
  assert.ok((ctx.findings ?? []).some((f) => f.includes('belum tersedia')));
  assert.ok((ctx.risks ?? []).some((r) => r.includes('snapshot')));
});

test('M02 equity context maps price/ratios and keeps missing ratios explicit', () => {
  const ctx = buildEquityResearchDeckContext({
    activeTab: 'corporate-intelligence',
    activeTabLabel: 'Advanced Financial Intel',
    symbol: 'BBCA',
    stock: {
      symbol: 'BBCA',
      name: 'Bank Central Asia',
      sectorName: 'Financials',
      close: 9850,
      changePct: 0.51,
      ratios: { per: 20.1, pbv: 4.2, roePct: 21.5, der: undefined },
    },
  });
  const byLabel = new Map((ctx.metrics ?? []).map((m) => [m.label, m]));
  assert.equal(byLabel.get('Price (IDR)')?.value, '9850');
  assert.equal(byLabel.get('Change')?.value, '0.51%');
  assert.equal(byLabel.get('PER')?.value, '20.10');
  assert.equal(byLabel.get('PER')?.unit, 'x');
  assert.equal(byLabel.get('ROE')?.value, '21.50%');
  assert.equal(byLabel.get('DER')?.value, DECK_MISSING);
  assert.equal(byLabel.get('DER')?.status, 'missing');

  const missingStock = buildEquityResearchDeckContext({ symbol: 'XXXX', stock: null });
  assert.ok((missingStock.metrics ?? []).every((m) => m.value === DECK_MISSING));
  assert.ok((missingStock.findings ?? []).some((f) => f.includes('tidak ditemukan')));
});

test('M03 quant context uses real backtest/walk-forward/Monte Carlo fields only', () => {
  const empty = buildQuantStrategyDeckContext({ symbol: 'BBCA', activeTab: 'advanced-quant-lab' });
  assert.ok((empty.metrics ?? []).every((m) => m.value === DECK_MISSING), 'no backtest => every metric is INSUFFICIENT DATA (no fabricated fallbacks)');

  const ctx = buildQuantStrategyDeckContext({
    symbol: 'BBCA',
    activeTab: 'overview',
    activeTabLabel: 'Quant Strategy Overview',
    activeBacktest: {
      name: 'Momentum 20D',
      mode: 'backtest',
      strategyType: 'momentum',
      startDate: '2024-01-01',
      endDate: '2025-12-31',
      metrics: { totalReturnPct: 18.4, cagrPct: 14.2, sharpeRatio: 1.18, sortinoRatio: 1.45, maxDrawdownPct: -14.8, winRatePct: 56, numTrades: 28 },
    },
    latestWalkForward: { summary: { avgOutOfSampleSharpe: 0.84, efficiencyRatio: 0.68, overfittingRisk: 'MODERATE' } },
    latestMonteCarlo: { iterations: 1000, riskOfRuinPct: 4.2 },
  });
  const byLabel = new Map((ctx.metrics ?? []).map((m) => [m.label, m]));
  assert.equal(byLabel.get('Total return (backtest)')?.value, '18.40%');
  assert.equal(byLabel.get('Sharpe ratio')?.value, '1.18');
  assert.equal(byLabel.get('Sharpe ratio')?.unit, 'x');
  assert.equal(byLabel.get('Max drawdown')?.value, '-14.80%');
  assert.equal(byLabel.get('Trades in backtest')?.value, '28');
  assert.equal(byLabel.get('Walk-forward OOS Sharpe')?.value, '0.84');
  assert.equal(byLabel.get('Walk-forward efficiency ratio')?.value, '0.68');
  assert.equal(byLabel.get('Monte Carlo risk of ruin')?.value, '4.20%');
  assert.ok((ctx.findings ?? []).some((f) => f.includes('MODERATE')));
});

test('M05 portfolio context scales IDR values and computes concentration', () => {
  const ctx = buildPortfolioRiskDeckContext({
    activeTab: 'overview',
    activeTabLabel: 'Portfolio Overview',
    portfolio: {
      name: 'Core IDX',
      benchmarkSymbol: '^JKSE',
      summary: {
        totalValue: 250_000_000,
        cashBalance: 25_000_000,
        totalReturnPct: 7.5,
        holdings: [
          { symbol: 'BBCA', sectorName: 'Financials', weightPct: 40, marketValue: 100_000_000 },
          { symbol: 'BBRI', sectorName: 'Financials', weightPct: 30, marketValue: 75_000_000 },
          { symbol: 'ADRO', sectorName: 'Energy', weightPct: 20, marketValue: 50_000_000 },
        ],
      },
    },
  });
  const byLabel = new Map((ctx.metrics ?? []).map((m) => [m.label, m]));
  assert.equal(byLabel.get('Portfolio value — Core IDX (IDR)')?.value, '250.0');
  assert.equal(byLabel.get('Portfolio value — Core IDX (IDR)')?.unit, 'M');
  assert.equal(byLabel.get('Cash weight')?.value, '10.00%');
  assert.equal(byLabel.get('Top holding weight')?.value, '40.00%');
  assert.equal(byLabel.get('Top sector weight')?.value, '70.00%');
  assert.equal((ctx.evidence ?? []).length, 3);

  const none = buildPortfolioRiskDeckContext({ portfolio: null });
  assert.ok((none.metrics ?? []).every((m) => m.value === DECK_MISSING));
});

test('module contexts survive buildStorylineSpec -> toHireYourMckSpec with numeric data points', () => {
  const module = UNIFIED_MODULES[0];
  const ctx = buildMarketOpportunityDeckContext({
    activeTab: 'overview',
    activeTabLabel: 'Opportunity Hub',
    overview: { indices: [{ symbol: '^JKSE', close: 7123.45, changePct: -0.45, priceDate: '2026-12-18' }], usdIdr: { rate: 16000 } },
    stocks: [{ symbol: 'BBCA', changePct: 1.2, sectorName: 'Financials', tradingValue: 1.2e12 }],
  });
  const spec = buildStorylineSpec({ module, context: ctx as any, mode: 'standard', audience: 'IC', theme: 'navy', title: '' });
  const { hireSpec } = toHireYourMckSpec(spec);
  assert.equal(hireSpec.spec_version, '0.1');
  assert.equal(hireSpec.meta.theme, 'navy');
  assert.ok(hireSpec.data_points.length >= 8);
  assert.ok(hireSpec.data_points.every((d: any) => typeof d.value === 'number' && d.source_id));
  const percentPoint = hireSpec.data_points.find((d: any) => d.label === 'IHSG change');
  assert.ok(percentPoint);
  assert.equal(percentPoint.value, -0.0045);
  assert.equal(percentPoint.unit, '%');
  const tradeValue = hireSpec.data_points.find((d: any) => d.label === 'Trading value (IDR)');
  assert.ok(tradeValue);
  assert.equal(tradeValue.value, 1200);
  assert.equal(tradeValue.unit, 'B');
  // placeholder stickers exist for missing values (foreign flow)
  const hasPlaceholder = hireSpec.slides.some((s: any) => s.sticker === 'ILLUSTRATIVE \u2014 DATA NEEDED');
  assert.ok(hasPlaceholder, 'missing evidence should render as an explicit placeholder');
});

test('parseHireNumber handles display formats without mis-scaling', () => {
  assert.deepEqual(parseHireNumber('7,123.45'), { value: 7123.45, unit: '', decimals: 2 });
  assert.deepEqual(parseHireNumber('-0.45%'), { value: -0.0045, unit: '%', decimals: 2 });
  assert.deepEqual(parseHireNumber('13.4x'), { value: 13.4, unit: 'x' });
  assert.deepEqual(parseHireNumber('Rp 1,250'), { value: 1250, unit: 'IDR' });
  assert.equal(parseHireNumber('INSUFFICIENT DATA'), null);
  assert.equal(parseHireNumber('312 / 198'), null);
});
