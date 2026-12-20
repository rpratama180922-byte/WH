import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCompanyFingerprint, buildOwnershipSunburst, buildQualityUniverse, buildValuationBeeswarm, layoutBeeswarm } from './listedCompanyIntelligence.ts';

function stock(overrides: any = {}) {
  return {
    symbol: 'AAA', name: 'AAA Tbk', sectorName: 'Keuangan', industryName: 'Banks',
    marketCap: 100, close: 1000, changePct: 0, volume: 1, tradingValue: 1,
    sourceProvider: 'test', ratios: { asOfDate: '2026-03-31', per: 10, pbv: 1.2, evEbitda: 8, roePct: 15, roicPct: 9, der: 0.8, currentRatio: 1.5, netMarginPct: 20, revenueGrowthPct: 10, epsGrowthPct: 12, eps: 100, ...overrides.ratios },
    ...overrides,
  } as any;
}

test('valuation beeswarm computes percentile/median and excludes negative earnings from distribution', () => {
  const stocks = [
    stock({ symbol: 'A', sectorName: 'S1', ratios: { per: 8, eps: 10 } }),
    stock({ symbol: 'B', sectorName: 'S1', ratios: { per: 12, eps: 10 } }),
    stock({ symbol: 'C', sectorName: 'S1', ratios: { per: 20, eps: 10 } }),
    stock({ symbol: 'D', sectorName: 'S1', ratios: { per: -5, eps: -1 } }),
    stock({ symbol: 'E', sectorName: 'S1', ratios: { per: null, eps: null } }),
  ];
  const out = buildValuationBeeswarm({ stocks: stocks as any, metric: 'PER', sector: 'S1' });
  assert.equal(out.sampleSize, 3);
  assert.equal(out.median, 12);
  assert.equal(out.negativeExcludedCount, 1);
  assert.equal(out.missingCount, 1);
  const d = out.points.find((p) => p.symbol === 'D')!;
  assert.equal(d.isNegativeEarnings, true);
  assert.match(d.missingReason ?? '', /tidak bermakna/i);
  const b = out.points.find((p) => p.symbol === 'B')!;
  assert.equal(b.percentile, 50);
  const laid = layoutBeeswarm(out.points);
  assert.ok(laid.every((p) => Number.isFinite(p.x)));
  assert.ok(!laid.some((p) => p.symbol === 'D')); // negative excluded from swarm layout
});

test('quality universe classifies leverage/quality and preserves missing axis', () => {
  const out = buildQualityUniverse({
    stocks: [
      stock({ symbol: 'HQ', ratios: { roePct: 20, revenueGrowthPct: 15, netMarginPct: 15, der: 0.2 } }),
      stock({ symbol: 'LOSS', ratios: { roePct: -2, revenueGrowthPct: 5, netMarginPct: -1, der: 3 } }),
      stock({ symbol: 'MISS', ratios: { roePct: null, revenueGrowthPct: 5, netMarginPct: 5, der: null } }),
    ] as any,
    xAxis: 'ROE',
    yAxis: 'REVENUE_GROWTH',
  });
  assert.equal(out.points.find((p) => p.symbol === 'HQ')!.qualityClass, 'HIGH_QUALITY');
  assert.equal(out.points.find((p) => p.symbol === 'HQ')!.leverageClass, 'LOW');
  assert.equal(out.points.find((p) => p.symbol === 'LOSS')!.qualityClass, 'LOSS_MAKING');
  assert.equal(out.points.find((p) => p.symbol === 'MISS')!.x, null);
  assert.match(out.points.find((p) => p.symbol === 'MISS')!.missingReason ?? '', /ROE/);
});

test('ownership sunburst never infers controller and reports residual/public float caveat', () => {
  const out = buildOwnershipSunburst({
    symbol: 'BBCA',
    shareholders: [
      { holderName: 'PT Dwimuria', holderType: 'CONTROLLING', ownershipPct: 54.94 },
      { holderName: 'Public', holderType: 'PUBLIC', ownershipPct: 42.0 },
    ],
  });
  assert.equal(out.status, 'OK');
  assert.equal(out.concentrationTop1Pct, 54.94);
  assert.ok(out.publicFloatPct != null && out.publicFloatPct >= 42);
  assert.ok(out.caveats.some((c) => /tidak menyimpulkan beneficial ownership/i.test(c)));
  const root = out.nodes[0];
  assert.ok(root.children!.some((c) => c.name === 'PT Dwimuria'));
});

test('ownership sunburst returns insufficient data when no records', () => {
  const out = buildOwnershipSunburst({ symbol: 'NONE', shareholders: [] });
  assert.equal(out.status, 'INSUFFICIENT_DATA');
  assert.equal(out.nodes.length, 0);
});

test('fingerprint normalizes against sector peers and marks missing/not meaningful', () => {
  const peers = [
    stock({ symbol: 'A', sectorName: 'S', ratios: { roePct: 10, der: 0.5, per: 10, pbv: 1, evEbitda: 6, currentRatio: 1.2, netMarginPct: 10, revenueGrowthPct: 5, epsGrowthPct: 5, roicPct: 8 } }),
    stock({ symbol: 'B', sectorName: 'S', ratios: { roePct: 20, der: 1.0, per: 15, pbv: 2, evEbitda: 9, currentRatio: 1.8, netMarginPct: 20, revenueGrowthPct: 10, epsGrowthPct: 10, roicPct: 12 } }),
    stock({ symbol: 'C', sectorName: 'S', ratios: { roePct: 30, der: 1.5, per: 20, pbv: 3, evEbitda: 12, currentRatio: 2.2, netMarginPct: 30, revenueGrowthPct: 15, epsGrowthPct: 15, roicPct: 16 } }),
  ];
  const fp = buildCompanyFingerprint({ stock: peers[1] as any, sectorPeers: peers as any });
  const roe = fp.metrics.find((m) => m.key === 'roe')!;
  assert.equal(roe.percentile, 50);
  const der = fp.metrics.find((m) => m.key === 'der')!;
  assert.equal(der.direction, 'LOW_BETTER');
  assert.equal(der.percentile, 50); // middle value = 50th percentile but inverted => 50
  const bad = buildCompanyFingerprint({ stock: stock({ symbol: 'X', ratios: { per: -3, roePct: null } }) as any, sectorPeers: peers as any });
  assert.equal(bad.metrics.find((m) => m.key === 'per')!.status, 'NOT_MEANINGFUL');
  assert.equal(bad.metrics.find((m) => m.key === 'roe')!.status, 'MISSING');
});
