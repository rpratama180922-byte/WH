import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDecisionBehaviorAnalytics } from './decisionBehaviorAnalytics.ts';

test('buildDecisionBehaviorAnalytics computes deterministic summaries and flags insufficient evidence safely', () => {
  const out = buildDecisionBehaviorAnalytics([
    { decisionId: 'd1', symbol: 'BBCA', action: 'BUY', processScore: 80, expectedReturnPct: 15, realizedReturnPct: 10, benchmarkReturnPct: 5, decisionDate: '2026-01-01', horizonLabel: '1Y', conviction: 'HIGH', rationale: 'Fundamental kuat', riskFactors: 'Valuasi premium', evidenceSources: ['FS'] },
    { decisionId: 'd2', symbol: 'BBCA', action: 'BUY', processScore: 55, expectedReturnPct: 20, realizedReturnPct: -5, benchmarkReturnPct: 4, decisionDate: '2026-02-01', horizonLabel: '1Y', conviction: 'HIGH', rationale: 'Ikut momentum FOMO', riskFactors: 'singkat', evidenceSources: [] },
  ]);
  assert.equal(out.summary.totalDecisions, 2);
  assert.equal(out.summary.decisionsWithOutcome, 2);
  assert.ok(out.summary.regretRatePct !== null);
  assert.ok(out.calibration.brierScore !== null);
  assert.equal(out.calibration.sampleSize, 2);
  assert.ok(out.contagion.length >= 1);
  assert.ok(out.mutations.length >= 1);
  assert.ok(out.portability.length >= 1);
  assert.equal(out.timeline.length, 2);
});

test('buildDecisionBehaviorAnalytics handles empty/no-outcome data without NaN', () => {
  const out = buildDecisionBehaviorAnalytics([
    { decisionId: 'd3', symbol: 'TLKM', action: 'WATCH', processScore: 70, expectedReturnPct: 10, realizedReturnPct: null, benchmarkReturnPct: null, decisionDate: '2026-03-01', conviction: 'MEDIUM' },
  ]);
  assert.equal(out.summary.decisionsWithOutcome, 0);
  assert.equal(out.calibration.brierScore, null);
  assert.equal(out.calibration.biasLabel, 'INSUFFICIENT_EVIDENCE');
  assert.equal(Number.isNaN(out.summary.regretRatePct ?? 0), false);
});
