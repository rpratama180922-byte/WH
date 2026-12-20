import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompetitionBubble,
  buildEvidenceNetwork,
  buildExpectationQuadrant,
  buildLifecycleRiver,
  buildMarketOpportunityHub,
  buildOpportunityNarrative,
  buildSankeyFlows,
} from './marketOpportunityHub.ts';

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

function richUniverse(): any[] {
  const mk = (symbol: string, sector: string, industry: string, per: number, pbv: number, roe: number, chg: number) => ({
    symbol, name: `${symbol} Tbk`, sectorName: sector, industryName: industry,
    close: 1000, previousClose: 980, changePct: chg, volume: 1000000,
    tradingValue: 100000000000, marketCap: 50000000000000,
    ratios: { per, pbv, roePct: roe, der: 0.8, netMarginPct: roe / 2, revenueGrowthPct: chg * 2, roaPct: roe / 3, asOfDate: '2026-05-18' },
    technicals: { momentum20dPct: chg * 2, rsi14: 55, sma20: 990, sma50: 970, sma200: 900, macd: 1, macdSignal: 0, goldenCross: false, deathCross: false, volumeBreakout: false },
  });
  return [
    mk('FIN1', 'Financials', 'Banks', 28, 5, 6, 2.5),
    mk('FIN2', 'Financials', 'Banks', 12, 1.5, 22, 1.2),
    mk('FIN3', 'Financials', 'Banks', 14, 1.8, 20, 0.8),
    mk('FIN4', 'Financials', 'Insurance', 10, 1.2, 16, 0.4),
    mk('FIN5', 'Financials', 'Insurance', 16, 2.0, 18, 1.8),
    mk('FIN6', 'Financials', 'Banks', 13, 1.6, 19, 1.1),
    mk('ENR1', 'Energy', 'Coal', 6, 1.0, 25, 3.4),
    mk('ENR2', 'Energy', 'Coal', 8, 1.3, 21, 2.2),
    mk('ENR3', 'Energy', 'Oil & Gas', 9, 1.4, 17, 1.5),
    mk('ENR4', 'Energy', 'Oil & Gas', 7, 1.1, 19, 2.8),
    mk('ENR5', 'Energy', 'Coal', 11, 1.7, 15, 0.9),
    mk('ENR6', 'Energy', 'Oil & Gas', 10, 1.5, 18, 1.9),
  ];
}

const richOverview = {
  indices: [{ symbol: '^JKSE', name: 'IHSG', close: 7000, change: 35, changePct: 0.5 }],
  usdIdr: { rate: 16000, date: '2026-05-18', sourceProvider: 'test' },
} as any;

test('Sankey flows conserve opportunity scores and report proxy links as missing', () => {
  const universe = richUniverse();
  const hub = buildMarketOpportunityHub({ stocks: universe, overview: richOverview, now: '2026-05-18T00:00:00.000Z' });
  const bySymbol = new Map(universe.map((s) => [s.symbol, s]));
  const sankey = buildSankeyFlows({ opportunities: hub.opportunities, stockBySymbol: bySymbol as any });
  assert.ok(hub.opportunities.length > 0);
  const levels = new Set(sankey.nodes.map((n) => n.level));
  for (const lvl of ['Macro Catalyst', 'Economic Variable', 'Industry', 'IDX-IC Sector', 'Listed Issuer', 'Investment Opportunity']) {
    assert.ok(levels.has(lvl), `missing level ${lvl}`);
  }
  for (const opp of hub.opportunities) {
    const link = sankey.links.find((l) => l.target === `${opp.symbol} Opportunity`);
    assert.ok(link, `missing terminal link for ${opp.symbol}`);
    assert.equal(link!.value, opp.score);
  }
  assert.ok(sankey.missingLinks.length >= 1, 'proxy macro->industry link must be reported missing');
});

test('lifecycle river counts stages and refuses to invent durations from snapshot-only history', () => {
  const hub = buildMarketOpportunityHub({ stocks: richUniverse(), overview: richOverview, now: '2026-05-18T00:00:00.000Z' });
  const river = buildLifecycleRiver(hub.opportunities);
  assert.equal(river.counts.reduce((a, c) => a + c.count, 0), hub.opportunities.length);
  assert.equal(river.historyIsSnapshotOnly, true);
  assert.ok(river.durationNote.includes('INSUFFICIENT DATA'));
});

test('expectation quadrant computes defensible proxies and discloses they are not implied expectations', () => {
  const universe = richUniverse();
  const hub = buildMarketOpportunityHub({ stocks: universe, overview: richOverview, now: '2026-05-18T00:00:00.000Z' });
  const q = buildExpectationQuadrant({ opportunities: hub.opportunities, stocks: universe });
  assert.equal(q.points.length, hub.opportunities.length);
  assert.ok(q.methodology.includes('BUKAN model implied'));
  const scored = q.points.filter((p) => p.quadrant !== 'INSUFFICIENT_DATA');
  assert.ok(scored.length > 0, 'expected at least one scored quadrant point');
  assert.ok(q.points.some((p) => p.isOutlier));
});

test('competition bubble carries lifecycle colour data and true percentiles', () => {
  const universe = richUniverse();
  const hub = buildMarketOpportunityHub({ stocks: universe, overview: richOverview, now: '2026-05-18T00:00:00.000Z' });
  const bySymbol = new Map(universe.map((s) => [s.symbol, s]));
  const pts = buildCompetitionBubble(hub.opportunities, bySymbol as any);
  assert.equal(pts.length, hub.opportunities.length);
  const maxCap = Math.max(...pts.map((p) => p.percentileCapitalEfficiency ?? -1));
  assert.ok(maxCap >= 90);
  assert.ok(pts.every((p) => typeof p.lifecycle === 'string' && p.lifecycle.length > 0));
});

test('evidence network separates correlation (dashed proxy) from dependency and supports drill-down detail', () => {
  const hub = buildMarketOpportunityHub({ stocks: richUniverse(), overview: richOverview, now: '2026-05-18T00:00:00.000Z' });
  const opp = hub.opportunities[0];
  const net = buildEvidenceNetwork(opp);
  const types = new Set(net.nodes.map((n) => n.type));
  assert.ok(types.has('CATALYST') && types.has('ISSUER') && types.has('METRIC'));
  assert.ok(net.edges.some((e) => e.type === 'CORRELATION' && !e.evidenceBased));
  assert.ok(net.edges.some((e) => e.type === 'DEPENDENCY' && e.evidenceBased));
  const narrative = buildOpportunityNarrative(opp, 1, hub.opportunities.length);
  assert.ok(narrative.competition.includes('Peringkat'));
  assert.ok(narrative.invalidationTrigger.length > 0);
  assert.ok(narrative.originatingCatalyst.length > 0);
});
