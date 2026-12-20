import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildHierarchicalTreemap,
  buildIndexContributions,
  buildPriceVolumeConviction,
  buildReturnDistribution,
  buildStructureAnnotations,
} from './marketStructure.ts';

const stocks: any[] = [
  { symbol: 'BBCA', name: 'BCA', sectorName: 'Keuangan', industryName: 'Banks', changePct: 2.0, tradingValue: 5e12, volume: 1e9, marketCap: 1e15, indicesMembership: ['LQ45'] },
  { symbol: 'BMRI', name: 'Mandiri', sectorName: 'Keuangan', industryName: 'Banks', changePct: 1.0, tradingValue: 2e12, volume: 5e8, marketCap: 5e14, indicesMembership: ['LQ45'] },
  { symbol: 'ADRO', name: 'Adaro', sectorName: 'Energi', industryName: 'Batu Bara', changePct: -1.5, tradingValue: 3e11, volume: 2e8, marketCap: 9e13, indicesMembership: [] },
  { symbol: 'PTBA', name: 'Bukit Asam', sectorName: 'Energi', industryName: 'Batu Bara', changePct: -0.5, tradingValue: 1e11, volume: 1e8, marketCap: 3e13, indicesMembership: [] },
  { symbol: 'TLKM', name: 'Telkom', sectorName: 'Infrastruktur', industryName: 'Telekomunikasi', changePct: 0.4, tradingValue: 8e11, volume: 3e8, marketCap: 3e14, indicesMembership: ['LQ45'], technicals: { momentum20dPct: 6, volumeBreakout: true } },
  { symbol: 'ASII', name: 'Astra', sectorName: 'Perindustrian', industryName: 'Otomotif', changePct: 1.1, tradingValue: 1.5e12, volume: 4e8, marketCap: 2.8e14, indicesMembership: ['LQ45'] },
  { symbol: 'BBRI', name: 'BRI', sectorName: 'Keuangan', industryName: 'Banks', changePct: 0.8, tradingValue: 2.5e12, volume: 6e8, marketCap: 6e14, indicesMembership: ['LQ45'] },
  { symbol: 'ICBP', name: 'Indofood CBP', sectorName: 'Barang Konsumen', industryName: 'Makanan', changePct: -0.3, tradingValue: 4e11, volume: 1.5e8, marketCap: 1.2e14, indicesMembership: ['LQ45'] },
];

test('hierarchical treemap nests sector>industry>issuer and switches size metric independently', () => {
  const byCap = buildHierarchicalTreemap({ stocks, sizeMetric: 'MARKET_CAP', colorMetric: 'DAILY' });
  assert.equal(byCap.tree[0].name, 'Keuangan');
  const bbca = byCap.tree[0].children[0].children.find((l) => l.symbol === 'BBCA')!;
  assert.equal(bbca.value, 1e15);
  assert.equal(bbca.colorValue, 2);
  const byTv = buildHierarchicalTreemap({ stocks, sizeMetric: 'TRADING_VALUE', colorMetric: 'PERIOD_20D' });
  const bbcaTv = byTv.tree.flatMap((s) => s.children).flatMap((i) => i.children).find((l) => l.symbol === 'BBCA')!;
  assert.equal(bbcaTv.value, 5e12);
  assert.equal(byCap.excludedCount, 0);
});

test('price-volume conviction marks breakouts and flags low-volume breakouts as divergence', () => {
  const bars = Array.from({ length: 80 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
    close: 7000 + i * 5 + (i === 79 ? 60 : 0),
    volume: i === 79 ? 500 : 1000,
  }));
  const out = buildPriceVolumeConviction({ bars, rangeDays: 90 });
  assert.ok(out.points.length > 0);
  assert.ok(out.markers.some((m) => m.type === 'BREAKOUT_UP'));
  assert.ok(out.markers.some((m) => m.type === 'PRICE_VOLUME_DIVERGENCE'));
  assert.ok(/interpretasi/i.test(out.methodology));
});

test('return distribution reports percentiles and refuses tiny samples', () => {
  const many = Array.from({ length: 60 }, (_, i) => ({
    symbol: `S${i}`, sectorName: i < 30 ? 'Keuangan' : 'Energi', changePct: (i - 30) / 2, marketCap: 1e12,
  }));
  const d = buildReturnDistribution({ stocks: many as any, metric: 'DAILY', sectorFilter: 'ALL' });
  assert.equal(d.status, 'OK');
  assert.equal(d.sampleSize, 60);
  assert.ok(d.percentiles.p50 != null && Math.abs((d.percentiles.p50 as number)) < 1);
  assert.ok(d.kde.length > 0);
  assert.equal(d.tails.top.length, 5);

  const tiny = buildReturnDistribution({ stocks: stocks as any, metric: 'DAILY', sectorFilter: 'ALL' });
  assert.equal(tiny.status, 'INSUFFICIENT DATA');
});

test('index contributions use disclosed cap-weight proxy and close the residual against index change', () => {
  const out = buildIndexContributions({ stocks: stocks as any, indexSymbol: '^JKLQ45', indexChangePct: 1.2 });
  assert.equal(out.status, 'OK');
  assert.equal(out.memberCount, 6);
  const wSum = out.contributors.reduce((a, c) => a + c.weightProxyPct, 0);
  assert.ok(Math.abs(wSum - 100) < 0.1);
  const bbca = out.contributors.find((c) => c.symbol === 'BBCA')!;
  assert.ok(bbca.contributionPp > 0);
  assert.ok(out.proxyIndexReturnPct != null);
  assert.ok(out.residualPp != null);
  assert.ok(out.methodology.includes('BUKAN bobot resmi'));

  const missing = buildIndexContributions({ stocks: stocks as any, indexSymbol: 'IDX80', indexChangePct: 1 });
  assert.equal(missing.status, 'INSUFFICIENT DATA');
});

test('structure annotations flag concentration and participation from computed values', () => {
  const universe = [
    ...stocks,
    ...Array.from({ length: 6 }, (_, i) => ({
      symbol: `X${i}`, name: `X${i}`, sectorName: i % 2 ? 'Energi' : 'Keuangan', changePct: i % 3 === 0 ? 1.2 : -0.4,
      tradingValue: 1e11, volume: 1e8, marketCap: 5e13, indicesMembership: [] as string[],
    })),
  ];
  const contrib = buildIndexContributions({ stocks: universe as any, indexSymbol: '^JKSE', indexChangePct: 0.8 });
  const anns = buildStructureAnnotations({ stocks: universe as any, contributions: contrib, indexBars: [] });
  assert.ok(anns.some((a) => a.id === 'concentration'));
  assert.ok(anns.some((a) => a.id === 'participation'));
  assert.ok(anns.some((a) => a.id === 'unusual-activity'));
});
