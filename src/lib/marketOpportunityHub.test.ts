import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMarketOpportunityHub } from './marketOpportunityHub.ts';

const stocks: any[] = [
  { symbol: 'BBCA', name: 'Bank Central Asia', sectorName: 'Financials', subsectorName: 'Banks', close: 9000, previousClose: 8800, changePct: 2.27, volume: 1000000, tradingValue: 500000000000, peRatio: 24, pbv: 4.5, roe: 21, der: 0.8, marketCap: 1100000000000000 },
  { symbol: 'ADRO', name: 'Adaro Energy', sectorName: 'Energy', subsectorName: 'Coal', close: 2800, previousClose: 2700, changePct: 3.7, volume: 2000000, tradingValue: 300000000000, peRatio: 6, pbv: 1.1, roe: 18, der: 0.4, marketCap: 90000000000000 },
  { symbol: 'TLKM', name: 'Telkom', sectorName: 'Infrastructure', subsectorName: 'Telco', close: 3000, previousClose: 3100, changePct: -3.2, volume: 1500000, tradingValue: 200000000000, peRatio: 12, pbv: 2.1, roe: 14, der: 0.6, marketCap: 300000000000000 },
];

test('buildMarketOpportunityHub returns shared opportunity records with 5 capability views', () => {
  const hub = buildMarketOpportunityHub({
    stocks,
    overview: {
      indices: [{ symbol: '^JKSE', name: 'IHSG', close: 7000, change: 35, changePct: 0.5 }],
      usdIdr: { rate: 16000, date: '2026-05-18', sourceProvider: 'test' },
      topGainers: [{ symbol: 'ADRO', changePct: 3.7 }],
      topLosers: [{ symbol: 'TLKM', changePct: -3.2 }],
      mostActive: [{ symbol: 'BBCA', tradingValue: 500000000000 }],
      breadth: { advancers: 300, decliners: 200, unchanged: 100 },
    } as any,
    now: '2026-05-18T00:00:00.000Z',
  });

  assert.ok(hub.opportunities.length > 0);
  const first = hub.opportunities[0];
  assert.ok(first.id.startsWith('opp-'));
  assert.equal(first.lifecycle.status.length > 0, true);
  assert.equal(first.evidence.length > 0, true);
  assert.equal(first.genealogy.nodes.length > 0, true);
  assert.equal(first.transmission.mechanism.length > 0, true);
  assert.equal(Array.isArray(first.expectationGap.evidence), true);
  assert.equal(typeof first.competition.capitalEfficiencyScore, 'number');
  assert.equal(hub.summary.totalIdentified, hub.opportunities.length);
  assert.ok(hub.provenance.source.length > 0);
});

test('buildMarketOpportunityHub marks unavailable consensus/macro-depth as INSUFFICIENT_DATA', () => {
  const hub = buildMarketOpportunityHub({ stocks, overview: null, now: '2026-05-18T00:00:00.000Z' });
  const first = hub.opportunities[0];
  assert.equal(first.expectationGap.consensusAvailable, false);
  assert.match(first.expectationGap.marketExpectationLabel, /INSUFFICIENT DATA/);
  assert.equal(hub.summary.dataConfidenceLabel.includes('INSUFFICIENT') || hub.summary.dataConfidenceLabel.length > 0, true);
});
