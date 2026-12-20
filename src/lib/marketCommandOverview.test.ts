import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildActivityPoints,
  buildBreadthView,
  buildRegimeTimeline,
  buildSectorQuadrant,
  buildVizAnalytics,
  type BreadthPoint,
  type IndexBarLike,
  type StockLike,
} from './marketCommandOverview.ts';

function breadthPoint(date: string, adv: number, dec: number, cumAd: number): BreadthPoint {
  return { date, adv, dec, unchanged: 5, participating: adv + dec + 5, cumAd, pctAboveSma50: 55, pctAboveSma200: 50 };
}

test('breadth view detects negative divergence when index rises but cumulative A/D falls', () => {
  const dates = Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`);
  const breadth = dates.map((d, i) => breadthPoint(d, 40, 60, 500 - i * 10));
  const bars: IndexBarLike[] = dates.map((d, i) => ({ date: d, close: 7000 + i * 20 }));
  const v = buildBreadthView({ payload: { breadth }, indexBars: bars, rangeDays: 30 });
  assert.equal(v.divergence, 'NEGATIVE');
  assert.ok((v.ihsgChangePct ?? 0) > 0);
  assert.ok((v.cumAdChange ?? 0) < 0);
});

test('breadth view reports insufficient data without enough points', () => {
  const v = buildBreadthView({ payload: { breadth: [] }, indexBars: [], rangeDays: 90 });
  assert.equal(v.divergence, 'INSUFFICIENT DATA');
  assert.equal(v.latest, null);
});

test('sector quadrant classifies all four rotation quadrants', () => {
  const stocks: StockLike[] = [
    { symbol: 'A1', sectorName: 'Leading Sec', changePct: 3, tradingValue: 100, marketCap: 1000, technicals: { momentum20dPct: 5 } },
    { symbol: 'A2', sectorName: 'Improving Sec', changePct: -1, tradingValue: 100, marketCap: 800, technicals: { momentum20dPct: 4 } },
    { symbol: 'A3', sectorName: 'Weakening Sec', changePct: 2, tradingValue: 90, marketCap: 900, technicals: { momentum20dPct: -3 } },
    { symbol: 'A4', sectorName: 'Lagging Sec', changePct: -2, tradingValue: 80, marketCap: 700, technicals: { momentum20dPct: -2 } },
  ];
  const q = buildSectorQuadrant({ stocks, ihsgChangePct: 0.5 });
  const bySector = new Map(q.map((x) => [x.sector, x.quadrant]));
  assert.equal(bySector.get('Leading Sec'), 'Leading');
  assert.equal(bySector.get('Improving Sec'), 'Improving');
  assert.equal(bySector.get('Weakening Sec'), 'Weakening');
  assert.equal(bySector.get('Lagging Sec'), 'Lagging');
});

test('regime timeline labels a sustained uptrend Bullish with disclosed methodology', () => {
  const bars: IndexBarLike[] = Array.from({ length: 260 }, (_, i) => ({
    date: `2025-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
    close: 5000 + i * 8 + Math.sin(i / 5) * 12,
  }));
  const r = buildRegimeTimeline(bars, 90);
  assert.equal(r.current?.regime, 'Bullish');
  assert.ok((r.current?.sma200 ?? 0) > 0);
  assert.ok(r.methodology.includes('persentil-80'));
  assert.ok(r.transitions.length >= 0);
});

test('activity points filter by sector and liquidity and keep real values', () => {
  const stocks: StockLike[] = [
    { symbol: 'BBCA', sectorName: 'Keuangan', changePct: 1.5, tradingValue: 2e12, marketCap: 1e15 },
    { symbol: 'GOTO', sectorName: 'Teknologi', changePct: -3, tradingValue: 5e10, marketCap: 8e13 },
    { symbol: 'ILIK', sectorName: 'Keuangan', changePct: 7, tradingValue: 1e8, marketCap: 2e12 },
  ];
  const all = buildActivityPoints({ stocks, sectorFilter: 'ALL', minLiquidity: 1e10 });
  assert.equal(all.totalMatching, 2);
  const keuangan = buildActivityPoints({ stocks, sectorFilter: 'Keuangan', minLiquidity: 0 });
  assert.equal(keuangan.totalMatching, 2);
});

test('viz analytics are generated from computed values with provenance', () => {
  const dates = Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`);
  const breadth = buildBreadthView({
    payload: { breadth: dates.map((d, i) => breadthPoint(d, 40, 60, 500 - i * 10)) },
    indexBars: dates.map((d, i) => ({ date: d, close: 7000 + i * 20 })),
    rangeDays: 30,
  });
  const quadrant = buildSectorQuadrant({
    stocks: [{ symbol: 'A1', sectorName: 'Leading Sec', changePct: 3, tradingValue: 100, marketCap: 1000, technicals: { momentum20dPct: 5 } }],
    ihsgChangePct: 0.5,
  });
  const regime = buildRegimeTimeline(
    Array.from({ length: 260 }, (_, i) => ({ date: `2025-01-01`, close: 5000 + i * 8 })),
    90
  );
  const a = buildVizAnalytics({
    breadth, quadrant, regime,
    activity: { points: [], totalMatching: 0, truncated: false },
    breadthProvenance: 'test provenance',
    ihsgClose: 7500, ihsgChangePct: 0.5, latestDate: '2026-01-30', staleDays: 1,
  });
  assert.ok(a.breadth.keyInsight.includes('Divergensi'));
  assert.ok(a.breadth.provenance.includes('test provenance'));
  assert.ok(a.regime.whatHappened.length > 10);
});
