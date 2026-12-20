import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBottleneckMap,
  buildCommodityTornado,
  buildEconomicOpportunityIntelligence,
  buildEconomicVizInsights,
  buildExpectationWaterfall,
  buildNarrativeDiffusion,
  buildPolicyPropagation,
} from './economicOpportunityIntelligence.ts';

test('buildEconomicOpportunityIntelligence returns 5 workspaces and no fabricated policy data', () => {
  const out = buildEconomicOpportunityIntelligence({
    now: '2026-05-18T00:00:00.000Z',
    overview: { indices: [{ changePct: 0.5 }], usdIdr: { rate: 16000 } },
    stocks: [{ symbol: 'BBCA', sectorName: 'Financials', changePct: 1.2, ratios: { per: 20, pbv: 4, roePct: 20, der: 0.8 } } as any],
  });
  assert.equal(out.workspaces.policyRadar.status, 'INSUFFICIENT_DATA');
  assert.equal(out.workspaces.bottleneck.status, 'INSUFFICIENT_DATA');
  assert.ok(out.workspaces.commodityTransmission.sectorSensitivity.length === 1);
  assert.ok(out.overview.beneficiaryIssuers[0].symbol === 'BBCA');
});

const energyStocks: any[] = [
  { symbol: 'ADRO', name: 'Adaro', sectorName: 'Energi', industryName: 'Batu Bara', changePct: 2, tradingValue: 3e11, ratios: { operatingMarginPct: 20, der: 0.4, eps: 200, freeCashFlow: 3e12 }, sharesOutstanding: 3e10 },
  { symbol: 'PTBA', name: 'Bukit Asam', sectorName: 'Energi', industryName: 'Batu Bara', changePct: 1, tradingValue: 2e11, ratios: { operatingMarginPct: 25, der: 0.5, eps: 400, freeCashFlow: 2e12 }, sharesOutstanding: 1e10 },
  { symbol: 'BBCA', name: 'BCA', sectorName: 'Keuangan', industryName: 'Banks', changePct: 0.5, tradingValue: 5e11, ratios: { operatingMarginPct: 40, der: 1.2 } },
];

test('commodity tornado uses disclosed hypothesized coefficients and refuses unavailable commodities', () => {
  const coal = buildCommodityTornado({ stocks: energyStocks, commodityId: 'COAL', shockPct: 20, quotes: [] });
  assert.equal(coal.status, 'UNAVAILABLE');
  assert.equal(coal.rows.length, 0);

  const crude = buildCommodityTornado({
    stocks: energyStocks, commodityId: 'CRUDE', shockPct: 10,
    quotes: [{ symbol: 'CL=F', label: 'WTI', category: 'COMMODITY', price: 70, changePct: 2.5, unit: 'USD/bbl', status: 'OK' }],
  });
  assert.equal(crude.status, 'OK');
  const adro = crude.rows.find((r) => r.symbol === 'ADRO')!;
  assert.ok(adro, 'energy issuer should be exposed to crude hypothesis');
  // margin 20: revShock=10*0.6=6pp; costShock=10*0.2=2% on 80% cost base => 1.6pp; delta=4.4pp => +22%
  assert.equal(adro.ebitdaImpactPct, 22);
  assert.ok(adro.basis.includes('hipotesis'));
  assert.equal(crude.referenceChangePct, 2.5);
});

test('policy propagation graph separates measured from hypothesized edges', () => {
  const g = buildPolicyPropagation({
    stocks: energyStocks,
    sectorFilter: 'Energi',
    ihsgChangePct: 0.5,
    quotes: [{ symbol: 'USDIDR=X', label: 'USD/IDR', category: 'FX', price: 16000, changePct: -0.4, unit: 'IDR', status: 'OK' }],
    calendarEvents: [
      { id: 'e1', title: 'Rapat BI', date: '2026-11-19', status: 'SUDAH_RILIS', impactLevel: 'HIGH', sectorImpacts: [{ sectorName: 'Energi', direction: 'POSITIVE', liveAvgChangePct: 1.8, exampleSymbols: ['ADRO'] }] },
      { id: 'e2', title: 'Data inflasi', date: '2026-12-02', status: 'DIJADWALKAN', impactLevel: 'MEDIUM', sectorImpacts: [{ sectorName: 'Energi', direction: 'MIXED', exampleSymbols: ['PTBA'] }] },
    ] as any,
  });
  assert.ok(g.columns.length === 5);
  assert.ok(g.edges.some((e) => e.style === 'HYPOTHESIZED'));
  assert.ok(g.edges.some((e) => e.style === 'MEASURED'));
  assert.ok(g.edges.some((e) => e.style === 'ESTIMATED'));
  assert.ok(g.sensitivityNote.includes('INSUFFICIENT DATA'));
});

test('expectation waterfall arithmetic closes with residual industry adjustment and disclosed rates gap', () => {
  const w = buildExpectationWaterfall({
    stocks: energyStocks, sectorFilter: 'Energi', commodityId: 'CRUDE', ihsgChangePct: 0.5,
    quotes: [
      { symbol: 'CL=F', label: 'WTI', category: 'COMMODITY', price: 70, changePct: 2, unit: 'USD/bbl', status: 'OK' },
      { symbol: 'USDIDR=X', label: 'USD/IDR', category: 'FX', price: 16000, changePct: -0.5, unit: 'IDR', status: 'OK' },
    ],
  });
  assert.equal(w.status, 'OK');
  const total = w.steps.filter((s) => s.kind === 'delta').reduce((a, s) => a + s.value, 0);
  const revised = w.steps[w.steps.length - 1].value;
  assert.equal(Math.round((100 + total) * 10) / 10, revised);
  const rates = w.components.find((c) => c.key === 'rates')!;
  assert.equal(rates.contribution, null);
  assert.ok(rates.basis.includes('INSUFFICIENT DATA'));
});

test('bottleneck centrality is computed on the documented assumption graph', () => {
  const b = buildBottleneckMap({ sector: 'Perindustrian' });
  assert.equal(b.meaningful, true);
  assert.ok(b.nodes.length >= 8);
  assert.ok(b.edges.length >= 10);
  assert.ok(b.nodes[0].centrality != null);
  assert.ok(b.note.includes('BUKAN ukuran ekonomi terukur'));
});

test('narrative diffusion clusters themes with first-seen and price response, without causal claims', () => {
  const items = [
    { title: 'Ekspor batu bara menguat', summary: 'Volume ekspor naik', publishedAt: '2026-11-01', sourceName: 'Media A', matchedSymbols: ['ADRO'] },
    { title: 'Ekspor energi diperluas', summary: '', publishedAt: '2026-11-03', sourceName: 'Media B', matchedSymbols: ['PTBA'] },
    { title: 'Dividen dibagikan', summary: '', publishedAt: '2026-11-05', sourceName: 'Media A', matchedSymbols: ['BBCA'] },
  ];
  const d = buildNarrativeDiffusion({ newsItems: items, stocks: energyStocks });
  const exportTheme = d.themes.find((t) => t.id === 'export')!;
  assert.equal(exportTheme.mentions, 2);
  assert.equal(exportTheme.firstSeen, '2026-11-01');
  assert.equal(exportTheme.sourceDiversity, 2);
  assert.ok(exportTheme.avgPriceResponsePct != null);
  assert.ok(d.note.includes('BUKAN bukti perbaikan fundamental'));
});

test('viz insights aggregate top exposures per section', () => {
  const tornado = buildCommodityTornado({ stocks: energyStocks, commodityId: 'CRUDE', shockPct: 10, quotes: [] });
  const insights = buildEconomicVizInsights({
    propagation: buildPolicyPropagation({ stocks: energyStocks, sectorFilter: 'Energi', calendarEvents: [], quotes: [] }),
    tornado: tornado.rows,
    tornadoCommodityLabel: 'Minyak WTI',
    shockPct: 10,
    waterfall: buildExpectationWaterfall({ stocks: energyStocks, sectorFilter: 'Energi', commodityId: 'CRUDE', quotes: [], ihsgChangePct: 0.5 }),
    bottleneck: buildBottleneckMap({ sector: 'Energi' }),
    narrativeThemes: [],
    sectorFilter: 'Energi',
  });
  assert.ok(insights.commodity.topExposedIssuers.length > 0);
  assert.ok(insights.commodity.confidence.includes('LOW'));
  assert.ok(insights.policy.invalidationConditions.length > 0);
});
