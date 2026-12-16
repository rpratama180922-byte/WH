import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveModuleBrief } from './moduleBriefCatalog.ts';

test('Autonomous Trading module routes resolve to the trading intelligence brief', () => {
  for (const route of [
    '/autonomous-trading',
    '/autonomous-trading/paper-approval',
    '/algo-trading/risk-governance',
    '/quant-studio/algo/paper-approval',
  ]) {
    const brief = resolveModuleBrief(route);
    assert.equal(brief.title, 'Autonomous Trading Intelligence — Riset Saham BEI');
  }
});
