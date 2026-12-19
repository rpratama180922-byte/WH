import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMacroMarketTransmission } from './macroMarketTransmission.ts';

test('buildMacroMarketTransmission returns 4 engine sections with honest guards', () => {
  const out = buildMacroMarketTransmission({
    now: '2026-05-18T00:00:00.000Z',
    overview: { indices: [{ changePct: 0.3 }], usdIdr: { rate: 16000 } },
    stocks: [{ symbol:'BBCA', sectorName:'Financials', changePct:1.1, tradingValue:1000, ratios:{ per: 20 } } as any],
  });
  assert.ok(out.macroTransmission.length > 0);
  assert.ok(out.dislocations.length > 0);
  assert.ok(out.liquidity.length > 0);
  assert.ok(out.integrated.length > 0);
  assert.match(out.guards.join(' '), /ACTUAL MARKET DEPTH DATA NOT AVAILABLE/);
});
