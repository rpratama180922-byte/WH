import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIntegrationHub } from './investmentIntelligenceHub.ts';

test('buildIntegrationHub composes cross-module workspace with honest statuses', () => {
  const hub = buildIntegrationHub({
    contextLabel: 'BBCA',
    now: '2026-05-18T00:00:00.000Z',
    decisions: [
      { decisionId: 'd1', symbol: 'BBCA', action: 'BUY', processScore: 80, expectedReturnPct: 15, realizedReturnPct: 5, benchmarkReturnPct: 3, decisionDate: '2026-01-01', conviction: 'HIGH' },
    ],
    lineage: [{ lineageId: 'l1', datasetId: 'prices', source: 'market', updatedAt: '2026-05-18', status: 'ok' }],
  });
  assert.ok(hub.contextId.startsWith('ctx-'));
  assert.equal(hub.modules.length, 8);
  assert.ok(hub.causal.edges.length >= 5);
  assert.ok(hub.scenario.results.some((r) => r.status === 'NOT_SUPPORTED' || r.status === 'INSUFFICIENT_DATA'));
  assert.ok(hub.evidenceChain.length >= 2);
  assert.ok(hub.knowledge.length >= 1);
  assert.equal(hub.overview.knowledgeRecords, 1);
});
