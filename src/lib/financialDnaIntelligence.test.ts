import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DNA_SCENARIOS,
  buildFinancialDnaIntelligence,
  buildYearFinancials,
  computeDnaFeatures,
  type DnaScenarioId,
} from './financialDnaIntelligence.ts';

const NOW = '2026-11-20T00:00:00.000Z';

function runScenario(id: DnaScenarioId) {
  const s = DNA_SCENARIOS[id];
  return buildFinancialDnaIntelligence({
    symbol: 'SIM',
    companyName: 'PT Simulasi (fiktif)',
    sector: 'Industri Manufaktur',
    statements: s.statements,
    ratios: s.ratios,
    peers: s.peers,
    externalEvidence: s.externalEvidence,
    industryGroup: 'manufacturing',
    dataClassification: 'SIMULATED',
    now: NOW,
  });
}

test('Scenario A healthy growth: capital-efficient class, stable DNA, supported economics', () => {
  const r = runScenario('A');
  assert.equal(r.dataClassification, 'SIMULATED');
  assert.equal(r.engineC.classification, 'Capital Efficient Growth');
  assert.ok((r.engineA.deviation.score ?? 100) < 45, `deviation=${r.engineA.deviation.score}`);
  assert.ok((r.engineB.score ?? 0) >= 65, `consistency=${r.engineB.score}`);
  assert.equal(r.engineA.peerSimilarity.status, 'OK');
  assert.notEqual(r.engineA.peerSimilarity.mostSimilar, 'SIM-P3');
  assert.equal(r.integrated.status, 'Stable');
});

test('Scenario B accounting shift: DNA deviation is flagged with receivables anomaly', () => {
  const r = runScenario('B');
  assert.ok((r.engineA.deviation.score ?? 0) >= 55, `deviation=${r.engineA.deviation.score}`);
  assert.ok(r.engineA.deviation.anomalies.length >= 1);
  assert.ok(r.engineA.deviation.anomalies.some((a) => a.feature === 'receivablesDays' || a.feature === 'receivablesVsRevenueGap' || a.feature === 'revenueCashConversion'));
  assert.ok(r.findings.some((f) => f.whatHappened.includes('DNA')));
});

test('Scenario C divergence: consistency score collapses and estimated revenue is labelled', () => {
  const r = runScenario('C');
  assert.ok(r.engineB.score != null && r.engineB.score < 50, `consistency=${r.engineB.score}`);
  assert.ok(r.engineB.divergences.length >= 1);
  assert.ok(r.engineB.estimatedRevenue.value != null);
  assert.ok(r.engineB.estimatedRevenue.label.includes('ESTIMATED'));
  assert.ok(r.engineB.estimatedRevenue.assumptions.length >= 2);
});

test('Scenario D hidden capital consumption: cash-consuming class with high burden', () => {
  const r = runScenario('D');
  assert.equal(r.engineC.classification, 'Cash-Consuming Growth');
  assert.ok((r.engineC.burdenScore ?? 0) >= 60, `burden=${r.engineC.burdenScore}`);
  assert.ok((r.engineC.latest?.fcfAfterInvestment ?? 0) < 0);
  assert.equal(r.engineC.maintenanceEstimate.status, 'ESTIMATED');
  assert.ok(r.findings.length >= 1);
});

test('unavailable inputs are reported UNAVAILABLE, never fabricated (seeded line codes only)', () => {
  const r = buildFinancialDnaIntelligence({
    symbol: 'BBCA',
    statements: [
      { statementType: 'INCOME', fiscalYear: 2024, sourceProvider: 'YAHOO_FUNDAMENTALS', items: [{ lineCode: 'REVENUE', amount: 100 }, { lineCode: 'OPERATING_PROFIT', amount: 30 }, { lineCode: 'NET_INCOME', amount: 22 }] },
      { statementType: 'CASHFLOW', fiscalYear: 2024, sourceProvider: 'YAHOO_FUNDAMENTALS', items: [{ lineCode: 'CFO', amount: 25 }, { lineCode: 'CAPEX', amount: -4 }] },
      { statementType: 'BALANCE', fiscalYear: 2024, sourceProvider: 'YAHOO_FUNDAMENTALS', items: [{ lineCode: 'TOTAL_ASSETS', amount: 1000 }, { lineCode: 'TOTAL_DEBT', amount: 700 }] },
      { statementType: 'INCOME', fiscalYear: 2025, sourceProvider: 'YAHOO_FUNDAMENTALS', items: [{ lineCode: 'REVENUE', amount: 112 }, { lineCode: 'OPERATING_PROFIT', amount: 34 }, { lineCode: 'NET_INCOME', amount: 25 }] },
      { statementType: 'CASHFLOW', fiscalYear: 2025, sourceProvider: 'YAHOO_FUNDAMENTALS', items: [{ lineCode: 'CFO', amount: 27 }, { lineCode: 'CAPEX', amount: -5 }] },
      { statementType: 'BALANCE', fiscalYear: 2025, sourceProvider: 'YAHOO_FUNDAMENTALS', items: [{ lineCode: 'TOTAL_ASSETS', amount: 1080 }, { lineCode: 'TOTAL_DEBT', amount: 730 }] },
    ],
    ratios: [
      { fiscalYear: 2024, grossMarginPct: 60, operatingMarginPct: null, netMarginPct: 22, revenueGrowthPct: 9 },
      { fiscalYear: 2025, grossMarginPct: 61, operatingMarginPct: null, netMarginPct: 22.3, revenueGrowthPct: 12 },
    ],
    now: NOW,
  });
  const byKey = new Map(r.engineA.features.map((f) => [f.key, f]));
  assert.equal(byKey.get('receivablesDays')?.status, 'UNAVAILABLE');
  assert.equal(byKey.get('depreciationRate')?.status, 'UNAVAILABLE');
  assert.equal(byKey.get('ebitdaCashConversion')?.status, 'UNAVAILABLE');
  assert.equal(r.engineC.latest?.capitalReinvestmentRatio, null);
  assert.equal(r.engineC.ebitdaBasis.includes('tidak tersedia'), true);
  // Only 2 years -> deviation & classification must refuse to score.
  assert.equal(r.engineA.deviation.status, 'INSUFFICIENT DATA');
  assert.equal(r.engineC.classification, 'Insufficient Evidence');
  assert.equal(r.integrated.status, 'Insufficient Evidence');
});

test('DNA features are computed from year financials with correct formulas', () => {
  const years = buildYearFinancials(DNA_SCENARIOS.A.statements, []);
  assert.equal(years.length, 5);
  const feats = computeDnaFeatures(years);
  assert.equal(feats.get('revenueCashConversion')?.[4], 270 / 1680 * 100);
  assert.equal(feats.get('capexIntensity')?.[0], 11);
  assert.equal(feats.get('receivablesDays')?.[4] != null, true);
});

test('maintenance estimate is a labelled range, never a claimed actual', () => {
  const r = runScenario('A');
  const m = r.engineC.maintenanceEstimate;
  assert.equal(m.status, 'ESTIMATED');
  assert.ok(m.low != null && m.base != null && m.high != null);
  assert.ok(m.low <= m.base && m.base <= m.high);
  assert.ok(m.method.includes('ESTIMATED'));
});

test('peer similarity refuses to score below three peers', () => {
  const r = buildFinancialDnaIntelligence({
    symbol: 'SIM', statements: DNA_SCENARIOS.A.statements, peers: DNA_SCENARIOS.A.peers.slice(0, 2),
    externalEvidence: DNA_SCENARIOS.A.externalEvidence, industryGroup: 'manufacturing', dataClassification: 'SIMULATED', now: NOW,
  });
  assert.equal(r.engineA.peerSimilarity.status, 'INSUFFICIENT DATA');
  assert.equal(r.engineA.peerSimilarity.mostSimilar, null);
});
