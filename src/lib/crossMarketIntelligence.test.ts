import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCrossMarketIntelligence } from './crossMarketIntelligence.ts';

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
