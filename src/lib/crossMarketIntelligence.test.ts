import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActivitySankey,
  buildCrossMarketIntelligence,
  buildCrossMarketVizInsights,
  buildDislocationSeries,
  buildLaggedCorrelations,
  buildSurpriseTimeline,
} from './crossMarketIntelligence.ts';

test('buildCrossMarketIntelligence returns 4 sections with honest unavailable external data', () => {
  const out = buildCrossMarketIntelligence({
    now: '2026-05-18T00:00:00.000Z',
    overview: { indices:[{changePct:0.4}], usdIdr:{rate:16000} },
    stocks: [
      { symbol:'BBCA', sectorName:'Financials', close:9000, changePct:1, tradingValue:100, ratios:{per:20,pbv:4,roePct:20,der:0.5} } as any,
      { symbol:'ADRO', sectorName:'Energy', close:2000, changePct:2, tradingValue:200, ratios:{per:6,pbv:1,roePct:18,der:0.4} } as any,
    ],
  });
  assert.equal(out.overview.dataStatus.externalFeeds, 'UNAVAILABLE');
  assert.ok(out.leadLag.length > 0);
  assert.ok(out.mispricing.length > 0);
  assert.ok(out.migration.length > 0);
  assert.ok(out.unified.length > 0);
  assert.match(out.leadLag[0].granger, /NOT COMPUTABLE/);
});

function seriesFromReturns(symbol: string, start: number, rets: number[], startDate = '2026-01-01') {
  const bars = [{ date: startDate, close: start }];
  let price = start;
  const d0 = new Date(`${startDate}T00:00:00Z`);
  rets.forEach((r, i) => {
    price *= 1 + r;
    const d = new Date(d0.getTime() + (i + 1) * 86_400_000).toISOString().slice(0, 10);
    bars.push({ date: d, close: price });
  });
  return { symbol, label: symbol, bars };
}

test('lagged correlations recover a true +1 session lead with Fisher CI and Bonferroni flag', () => {
  const benchRets = Array.from({ length: 120 }, (_, i) => Math.sin(i / 3) * 0.01 + Math.cos(i / 7) * 0.005);
  const bench = seriesFromReturns('^JKSE', 7000, benchRets);
  // Asset returns = benchmark returns shifted one session EARLIER (asset leads by 1):
  const assetRets = benchRets.map((_, i) => (i + 1 < benchRets.length ? benchRets[i + 1] : 0.001));
  const asset = seriesFromReturns('LEAD', 100, assetRets);
  const out = buildLaggedCorrelations({ seriesList: [bench, asset], benchmarkSymbol: '^JKSE', lookbackSessions: 120, maxLag: 3 });
  const row = out.rows[0];
  assert.ok(row.bestLag, 'best lag should exist');
  assert.equal(row.bestLag!.lag, 1);
  assert.ok((row.bestLag!.correlation ?? 0) > 0.9);
  assert.ok(row.bestLag!.ciLow != null && row.bestLag!.ciHigh != null);
  assert.ok(out.methodology.includes('BUKAN kausalitas'));
});

test('dislocation series labels stretched moves and refuses short overlaps', () => {
  const dates = Array.from({ length: 140 }, (_, i) => new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10));
  const bench = dates.map((d, i) => ({ date: d, close: 7000 + i }));
  const asset = dates.map((d, i) => ({ date: d, close: i < 120 ? 100 + i * 0.1 : 112 + (i - 119) * 3 }));
  const dis = buildDislocationSeries({ assetBars: asset, benchmarkBars: bench, window: 60 });
  assert.ok(dis.points.length > 100);
  assert.ok(dis.current, 'current dislocation point should exist');
  assert.ok(['NORMAL', 'STRETCHED', 'EXTREME'].includes(dis.current!.regime));

  const short = buildDislocationSeries({ assetBars: asset.slice(0, 10), benchmarkBars: bench.slice(0, 10), window: 60 });
  assert.equal(short.current, null);
});

test('activity sankey is labelled a trading-activity proxy with sector HHI', () => {
  const stocks: any[] = [
    { symbol: 'A1', sectorName: 'Energi', board: 'MAIN', tradingValue: 300 },
    { symbol: 'A2', sectorName: 'Energi', board: 'MAIN', tradingValue: 100 },
    { symbol: 'B1', sectorName: 'Keuangan', board: 'MAIN', tradingValue: 600 },
  ];
  const s = buildActivitySankey({ stocks });
  assert.ok(s.note.includes('CAPITAL ACTIVITY PROXY'));
  assert.equal(s.sectorShares[0].sector, 'Keuangan');
  assert.equal(s.sectorShares[0].sharePct, 60);
  assert.ok(s.hhi != null && s.hhi > 40);
  assert.ok(s.links.some((l) => l.target === 'A1'));
});

test('surprise timeline only computes where numeric forecast and actual exist', () => {
  const bars = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    close: 7000 + i * 10,
  }));
  const out = buildSurpriseTimeline({
    indexBars: bars,
    calendarEvents: [
      { id: 'e1', title: 'PDB', date: bars[10].date, forecastValue: '5.0%', actualValue: '5.5%' },
      { id: 'e2', title: 'Inflasi', date: bars[12].date, forecastValue: '2.5%', actualValue: null },
      { id: 'e3', title: 'Tanpa forecast', date: bars[14].date, forecastValue: '—', actualValue: '1.2' },
    ],
  });
  assert.equal(out.points.length, 1);
  assert.equal(out.skipped, 2);
  assert.equal(out.points[0].surprisePct, 10);
  assert.ok(out.points[0].reaction0Pct != null);
});

test('viz insights cite the strongest lag candidate without causal claims', () => {
  const benchRets = Array.from({ length: 80 }, (_, i) => Math.sin(i / 4) * 0.012);
  const bench = seriesFromReturns('^JKSE', 7000, benchRets);
  const asset = seriesFromReturns('LEAD', 100, benchRets.map((r, i) => (i + 1 < benchRets.length ? benchRets[i + 1] : 0.001)));
  const lag = buildLaggedCorrelations({ seriesList: [bench, asset], benchmarkSymbol: '^JKSE', lookbackSessions: 80, maxLag: 3 });
  const insights = buildCrossMarketVizInsights({
    lagRows: lag.rows,
    dislocationCurrent: null,
    dislocationPairLabel: 'LEAD vs ^JKSE',
    activity: buildActivitySankey({ stocks: [{ symbol: 'A1', sectorName: 'Energi', board: 'MAIN', tradingValue: 100 } as any] }),
    surprises: [],
  });
  assert.ok(insights.leadLag.includes('LEAD'));
  assert.ok(insights.counterEvidence.includes('tidak membuktikan sebab-akibat'));
});
