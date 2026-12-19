import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCorporateFinancialIntelligence } from './corporateFinancialIntelligence.ts';

test('buildCorporateFinancialIntelligence returns 5 engines and honest limitations', () => {
  const out = buildCorporateFinancialIntelligence({
    symbol: 'BBCA',
    stock: { symbol:'BBCA', name:'Bank Central Asia', sectorName:'Financials', changePct:1, ratios:{ roePct:20, npmPct:40, der:0.8, per:20, pbv:4, dprPct:55, dividendYieldPct:2.5 } } as any,
    peers: [],
    now: '2026-05-18T00:00:00.000Z',
  });
  assert.equal(out.symbol, 'BBCA');
  assert.ok(out.dependency.items.length > 0);
  assert.ok(out.propagation.items.length > 0);
  assert.ok(out.distress.items.length > 0);
  assert.ok(out.anomaly.items.length > 0);
  assert.ok(out.capitalAllocation.items.length > 0);
  assert.match(out.dependency.items[0].value, /INSUFFICIENT DATA/);
  assert.ok(out.assessment.limitations.length >= 2);
});
