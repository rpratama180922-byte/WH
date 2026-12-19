import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEconomicOpportunityIntelligence } from './economicOpportunityIntelligence.ts';

test('buildEconomicOpportunityIntelligence returns 5 workspaces and no fabricated policy data', () => {
  const out = buildEconomicOpportunityIntelligence({
    now: '2026-05-18T00:00:00.000Z',
    overview: { indices: [{ changePct: 0.5 }], usdIdr: { rate: 16000 } },
    stocks: [{ symbol:'BBCA', sectorName:'Financials', changePct:1.2, ratios:{ per:20, pbv:4, roePct:20, der:0.8 } } as any],
  });
  assert.equal(out.workspaces.policyRadar.status, 'INSUFFICIENT_DATA');
  assert.equal(out.workspaces.bottleneck.status, 'INSUFFICIENT_DATA');
  assert.ok(out.workspaces.commodityTransmission.sectorSensitivity.length === 1);
  assert.ok(out.overview.beneficiaryIssuers[0].symbol === 'BBCA');
});
