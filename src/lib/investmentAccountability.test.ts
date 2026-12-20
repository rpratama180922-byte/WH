import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  achievementRatio,
  assessEvidence,
  buildCommitmentVarianceWaterfall,
  buildContradictionMatrix,
  buildCrossEngineIntegrations,
  buildEvidenceGraph,
  buildForensicInsight,
  buildInvestmentAccountabilityCenter,
  buildKaplanMeier,
  buildRealityMetrics,
  buildSimulatedAccountabilityDataset,
  buildSimulatedThesisCohort,
  buildThesisAttributionNetwork,
  classifyEvidence,
  computeManagementCredibility,
  evaluateThesis,
  verifyCommitment,
  type EvidenceInput,
  type ManagementCommitment,
  type RealityMetric,
} from './investmentAccountability.ts';

const NOW = '2026-11-20T00:00:00.000Z';

function reality(code: string, value: number): Map<string, RealityMetric> {
  return new Map([[code, { code, label: code, value, unit: '%', source: 'test', classification: 'DERIVED' }]]);
}

function commitment(partial: Partial<ManagementCommitment>): ManagementCommitment {
  return {
    id: 'C1',
    symbol: 'BBCA',
    statement: 'Target tercapai pada akhir tahun.',
    sourceDocument: 'Public expose',
    publicationDate: '2026-01-01',
    category: 'REVENUE_GROWTH_TARGET',
    commitmentType: 'EXPLICIT',
    targetMetric: 'REVENUE_GROWTH',
    baselineValue: 0,
    targetValue: 20,
    targetUnit: '%',
    targetDeadline: '2026-12-31',
    revisionCount: 0,
    ...partial,
  };
}

test('achievement ratio uses baseline progress for growth and debt-reduction targets', () => {
  assert.equal(achievementRatio({ actual: 15, target: 20, baseline: 0 }), 0.75);
  assert.equal(achievementRatio({ actual: 4.5e12, target: 4e12, baseline: 5e12, direction: 'DOWN' }), 0.5);
  assert.equal(achievementRatio({ actual: 11.2, target: 15, baseline: 8 }), Math.min(1.25, Math.max(0, (11.2 - 8) / 7)));
});

test('commitment before deadline with 75% progress is not yet due, never failed outright', () => {
  const v = verifyCommitment(commitment({}), reality('REVENUE_GROWTH', 15), NOW);
  assert.equal(v.status, 'NOT_YET_DUE');
  assert.equal(v.achievementRatio, 0.8);
});

test('due commitment at/above target is fulfilled; far below is missed', () => {
  const past = commitment({ targetDeadline: '2025-12-31' });
  assert.equal(verifyCommitment(past, reality('REVENUE_GROWTH', 22), NOW).status, 'FULFILLED');
  assert.equal(verifyCommitment(past, reality('REVENUE_GROWTH', 5), NOW).status, 'MISSED');
});

test('non-quantitative aspirational statements are unverifiable, not fulfilled by repetition', () => {
  const v = verifyCommitment(
    commitment({ commitmentType: 'ASPIRATIONAL', targetMetric: null, targetValue: null, category: 'SUSTAINABILITY_COMMITMENT' }),
    reality('REVENUE_GROWTH', 15),
    NOW
  );
  assert.equal(v.status, 'UNVERIFIABLE');
  assert.equal(v.achievementRatio, null);
});

test('missing reality metric yields missing evidence, never an invented verdict', () => {
  const v = verifyCommitment(commitment({}), new Map(), NOW);
  assert.equal(v.status, 'NOT_YET_DUE');
  assert.equal(v.evidenceStatus, 'MISSING');
  assert.equal(v.achievementRatio, null);
});

test('credibility score is withheld below the minimum verifiable sample', () => {
  const c = commitment({});
  const verdicts = [verifyCommitment(c, reality('REVENUE_GROWTH', 15), NOW)];
  const cred = computeManagementCredibility([c], verdicts);
  assert.equal(cred.status, 'INSUFFICIENT_EVIDENCE');
  assert.equal(cred.score, null);
  assert.equal(cred.verifiableCount, 1);
});

test('credibility is capped on a small sample instead of looking falsely precise', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const byCode = new Map(demo.reality.map((m) => [m.code, m]));
  const verdicts = demo.commitments.map((c) => verifyCommitment(c, byCode, NOW));
  const cred = computeManagementCredibility(demo.commitments, verdicts);
  assert.equal(cred.verifiableCount, 4);
  assert.equal(cred.score, 74);
  assert.equal(cred.smallSampleCapApplied, true);
});

test('evidence without source or date is INSUFFICIENT DATA; impact needs materiality', () => {
  const bare: EvidenceInput = { id: 'E0', label: 'Klaim tanpa sumber', kind: 'NEWS', source: '' };
  assert.equal(classifyEvidence(bare, NOW), 'INSUFFICIENT DATA');
  assert.equal(assessEvidence(bare, [bare], NOW).impactScore, null);
});

test('simulated dataset surfaces a same-topic contradiction pair', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const graph = buildEvidenceGraph({
    symbol: 'NME',
    commitments: demo.commitments,
    evidence: demo.evidence,
    reality: demo.reality,
    thesisTitles: demo.theses.map((t) => t.title),
  });
  assert.ok(graph.contradictions.length >= 1);
  assert.ok(graph.contradictions.some((c) => c.topic === 'EXPANSION_PROGRESS'));
  const filing = demo.evidence.find((e) => e.id === 'SIM-E2')!;
  assert.equal(assessEvidence(filing, demo.evidence, NOW).classification, 'CONTRADICTED');
  assert.ok((assessEvidence(filing, demo.evidence, NOW).impactScore ?? 0) > 60);
});

test('thesis engine detects potential resurrection only with multi-category improvement', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const ev = evaluateThesis(demo.theses[0]);
  assert.equal(ev.status, 'POTENTIAL_RESURRECTION');
  assert.ok((ev.strengthScore ?? 0) > 65);
  assert.ok(ev.improvingDrivers >= 4);
});

test('thesis with deteriorating drivers decays; thesis without measurable drivers is insufficient', () => {
  const decaying = evaluateThesis({
    id: 'T-X',
    title: 'Thesis memburuk',
    statement: 'Margin akan naik.',
    previousStatus: 'VALID',
    previousScore: 70,
    drivers: [
      { id: 'D1', name: 'Margin', category: 'FINANCIAL', currentValue: 4, previousValue: 12, baselineValue: 0, targetValue: 15, expectedDirection: 'UP', sensitivity: 0.9, source: 'test' },
      { id: 'D2', name: 'Volume', category: 'OPERATIONAL', currentValue: 30, previousValue: 80, baselineValue: 0, targetValue: 100, expectedDirection: 'UP', sensitivity: 0.8, source: 'test' },
    ],
  });
  assert.equal(decaying.status, 'AT_RISK');
  assert.ok((decaying.strengthScore ?? 100) < 35);
  assert.ok(decaying.driverAlerts.length >= 1);

  const empty = evaluateThesis({ id: 'T-E', title: 'Kosong', statement: 'x', drivers: [] });
  assert.equal(empty.status, 'INSUFFICIENT DATA');
  assert.equal(empty.strengthScore, null);
});

test('reality metrics derive growth and margins from statements, tolerating missing lines', () => {
  const metrics = buildRealityMetrics({
    statements: [
      {
        statementType: 'INCOME', fiscalYear: 2024, sourceProvider: 'IDX', periodEndDate: '2024-12-31',
        items: [
          { lineCode: 'REVENUE', amount: 800 },
          { lineCode: 'GROSS_PROFIT', amount: 240 },
          { lineCode: 'OPERATING_INCOME', amount: 120 },
          { lineCode: 'NET_INCOME', amount: 80 },
        ],
      },
      {
        statementType: 'INCOME', fiscalYear: 2025, sourceProvider: 'IDX', periodEndDate: '2025-12-31',
        items: [
          { lineCode: 'REVENUE', amount: 1000 },
          { lineCode: 'GROSS_PROFIT', amount: 300 },
          { lineCode: 'OPERATING_INCOME', amount: 150 },
          { lineCode: 'NET_INCOME', amount: 100 },
        ],
      },
      {
        statementType: 'CASHFLOW', fiscalYear: 2025, sourceProvider: 'IDX',
        items: [
          { lineCode: 'CFO', amount: 120 },
          { lineCode: 'CAPEX', amount: -50 },
        ],
      },
      {
        statementType: 'BALANCE', fiscalYear: 2025, sourceProvider: 'IDX',
        items: [{ lineCode: 'TOTAL_DEBT', amount: 400 }],
      },
    ],
    ratios: [{ fiscalYear: 2025, der: 0.8, roePct: 12 }],
  });
  const byCode = new Map(metrics.map((m) => [m.code, m]));
  assert.equal(byCode.get('REVENUE_GROWTH')?.value, 25);
  assert.equal(byCode.get('OPERATING_MARGIN')?.value, 15);
  assert.equal(byCode.get('CAPEX')?.value, 50);
  assert.equal(byCode.get('TOTAL_DEBT')?.value, 400);
  assert.equal(byCode.get('INVENTORY')?.value, null);
});

test('orchestrator wires the three engines into one contract with KPIs and no buy/sell verdict', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const result = buildInvestmentAccountabilityCenter({
    symbol: 'NME',
    companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
    commitments: demo.commitments,
    reality: demo.reality,
    evidence: demo.evidence,
    theses: demo.theses,
    dataClassification: 'SIMULATED',
    now: NOW,
  });
  assert.equal(result.dataClassification, 'SIMULATED');
  assert.ok(result.guards.some((g) => g.includes('SIMULATED DATA')));
  assert.equal(result.engine1.engine_id, 'E01_PROMISE_VS_REALITY');
  assert.equal(result.engine2.engine_id, 'E02_INFORMATION_ASYMMETRY');
  assert.equal(result.engine3.engine_id, 'E03_THESIS_SURVIVAL');
  assert.ok(result.kpis.evidenceContradictions >= 1);
  assert.equal(result.kpis.thesisResurrected, 1);
  assert.equal(result.kpis.credibilityIndex, 74);
  const verdictJson = JSON.stringify(result.verdict).toLowerCase();
  assert.ok(!verdictJson.includes('buy') && !verdictJson.includes('sell'));
});

test('cross-engine integration A links a missed margin promise to the matching thesis driver', () => {
  const result = buildInvestmentAccountabilityCenter({
    symbol: 'BBCA',
    commitments: [commitment({ id: 'C-MISS', targetMetric: 'OPERATING_MARGIN', baselineValue: 0, targetValue: 15, targetDeadline: '2025-12-31', category: 'MARGIN_IMPROVEMENT' })],
    reality: [ { code: 'OPERATING_MARGIN', label: 'Operating margin', value: 6, unit: '%', source: 'test', classification: 'DERIVED' } ],
    evidence: [],
    theses: [{
      id: 'T-M.Z',
      title: 'Margin membaik',
      statement: 'Margin naik karena efisiensi.',
      drivers: [
        { id: 'D-M', name: 'Operating margin', category: 'FINANCIAL', currentValue: 6, previousValue: 10, baselineValue: 0, targetValue: 15, expectedDirection: 'UP', sensitivity: 0.9, source: 'test' },
        { id: 'D-R', name: 'Revenue growth', category: 'FINANCIAL', currentValue: 8, previousValue: 10, baselineValue: 0, targetValue: 12, expectedDirection: 'UP', sensitivity: 0.7, source: 'test' },
      ],
    }],
    now: NOW,
  });
  const a = result.integrations.filter((f) => f.integration === 'A_PROMISE_TO_THESIS');
  assert.ok(a.length >= 1);
  assert.equal(a[0].relatedCommitmentIds[0], 'C-MISS');
});

test('cross-engine integration B flags contradictory evidence tied to a commitment (simulated dataset)', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const result = buildInvestmentAccountabilityCenter({
    symbol: 'NME',
    commitments: demo.commitments,
    reality: demo.reality,
    evidence: demo.evidence,
    theses: demo.theses,
    dataClassification: 'SIMULATED',
    now: NOW,
  });
  const b = result.integrations.filter((f) => f.integration === 'B_EVIDENCE_TO_ACCOUNTABILITY');
  assert.ok(b.length >= 1);
  assert.ok(b.some((f) => f.relatedCommitmentIds.includes('SIM-C3')));
});

test('cross-engine integration C routes material emerging evidence into thesis survival', () => {
  const ev: EvidenceInput = {
    id: 'E-NEW', label: 'Guidance margin direvisi turun (uji)', kind: 'NEWS', source: 'test feed',
    publishedAt: '2026-11-18', topic: 'OPERATING_MARGIN', stance: 'UNKNOWN', verificationStatus: 'PENDING',
    confidence: 0.8, materiality: 90, reliability: 0.8, novelty: 0.9,
  };
  const assessed = assessEvidence(ev, [ev], NOW);
  assert.equal(assessed.classification, 'EMERGING');
  const findings = buildCrossEngineIntegrations({
    commitments: [],
    verdicts: [],
    assessments: [assessed],
    contradictions: [],
    theses: [{
      id: 'T-C', title: 'Margin thesis', statement: 'x',
      drivers: [{ id: 'D1', name: 'Operating margin', category: 'FINANCIAL', currentValue: 9, baselineValue: 0, targetValue: 15, expectedDirection: 'UP', sensitivity: 0.9, source: 'test' }],
    }],
    evaluations: [],
  });
  assert.ok(findings.some((f) => f.integration === 'C_EVIDENCE_TO_THESIS'));
});

test('kpi deltas compare against the previous snapshot without inventing a baseline', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const now = buildInvestmentAccountabilityCenter({
    symbol: 'NME', commitments: demo.commitments, reality: demo.reality, evidence: demo.evidence, theses: demo.theses,
    dataClassification: 'SIMULATED', now: NOW,
    previousKpis: { credibilityIndex: 61, verifiedCommitments: 0, unfulfilledCommitments: 1, evidenceContradictions: 0, activeTheses: 1, thesisAtRisk: 1, thesisResurrected: 0 },
  });
  assert.equal(now.kpiDeltas.credibilityIndex, 13);
  assert.equal(now.kpiDeltas.evidenceContradictions, 1);

  const noPrev = buildInvestmentAccountabilityCenter({
    symbol: 'NME', commitments: demo.commitments, reality: demo.reality, evidence: demo.evidence, theses: demo.theses,
    dataClassification: 'SIMULATED', now: NOW,
  });
  assert.equal(noPrev.kpiDeltas.credibilityIndex, null);
});

test('category performance aggregates achievement per commitment category', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const result = buildInvestmentAccountabilityCenter({
    symbol: 'NME', commitments: demo.commitments, reality: demo.reality, evidence: demo.evidence, theses: demo.theses,
    dataClassification: 'SIMULATED', now: NOW,
  });
  const rev = result.categoryPerformance.find((c) => c.category === 'REVENUE_GROWTH_TARGET');
  assert.ok(rev);
  assert.equal(rev.measurable, 1);
  assert.equal(rev.meanAchievementPct, 80);
});

test('variance waterfall separates quantitative commitments and excludes aspirational statements', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const byCode = new Map(demo.reality.map((m) => [m.code, m]));
  const verdicts = demo.commitments.map((c) => verifyCommitment(c, byCode, NOW));
  const wf = buildCommitmentVarianceWaterfall({ commitments: demo.commitments, verdicts });
  assert.ok(wf);
  assert.equal(wf!.steps.length, 3);
  assert.equal(wf!.steps[0].kind, 'start');
  assert.equal(wf!.steps[2].kind, 'total');
  assert.equal(wf!.steps[2].value, wf!.achievementPct);
  assert.ok(wf!.excludedAspirational >= 1);
  assert.ok(wf!.byType.some((t) => t.type === 'EXPLICIT' && t.measurable >= 1));
});

test('contradiction matrix classifies cells from evidence assessments without mixing states', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const assessments = demo.evidence.map((e) => assessEvidence(e, demo.evidence, NOW));
  const matrix = buildContradictionMatrix({ commitments: demo.commitments, assessments });
  assert.equal(matrix.rows.length, 6);
  assert.equal(matrix.columns.length, 6);
  assert.equal(matrix.cells.length, 36);
  assert.ok(matrix.cells.some((c) => c.state === 'CONTRADICTION'));
  assert.ok(matrix.cells.some((c) => c.state === 'VERIFIED SUPPORT'));
  assert.ok(matrix.cells.some((c) => c.state === 'NOT AVAILABLE'));
  const contra = matrix.cells.find((c) => c.state === 'CONTRADICTION')!;
  assert.ok(contra.evidenceIds.length > 0);
});

test('Kaplan-Meier refuses inadequate cohorts and computes the simulated cohort', () => {
  const small = buildKaplanMeier({
    subjects: [
      { id: 'a', createdAt: '2026-01-01', eventAt: '2026-06-01', censoredAt: null },
      { id: 'b', createdAt: '2026-02-01', eventAt: null, censoredAt: NOW },
    ],
    now: NOW,
  });
  assert.equal(small.status, 'INSUFFICIENT DATA');
  assert.equal(small.points.length, 0);

  const sim = buildKaplanMeier({ subjects: buildSimulatedThesisCohort(NOW), now: NOW });
  assert.equal(sim.status, 'OK');
  assert.equal(sim.sampleSize, 12);
  assert.equal(sim.eventCount, 5);
  assert.equal(sim.censoredCount, 7);
  assert.ok(sim.points.length >= 4);
  assert.ok(sim.points.every((p) => p.survival >= 0 && p.survival <= 1 && p.ciLow <= p.survival && p.survival <= p.ciHigh + 1e-9));
  assert.ok(sim.points[sim.points.length - 1].survival < 1);
});

test('thesis attribution network only weights measurable edges', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const assessments = demo.evidence.map((e) => assessEvidence(e, demo.evidence, NOW));
  const thesis = demo.theses[0];
  const evaluation = evaluateThesis(thesis);
  const net = buildThesisAttributionNetwork({ thesis, evaluation, assessments });
  assert.ok(net.nodes.some((n) => n.type === 'THESIS'));
  assert.ok(net.nodes.some((n) => n.type === 'DRIVER'));
  assert.ok(net.nodes.some((n) => n.type === 'METRIC'));
  const evidenceEdges = net.edges.filter((e) => e.label.includes('tanpa bobot'));
  assert.ok(evidenceEdges.every((e) => e.weight === null));
  assert.ok(net.edges.some((e) => e.weight != null));
});

test('forensic insight aggregates credibility change, failures and unresolved risks', () => {
  const demo = buildSimulatedAccountabilityDataset();
  const byCode = new Map(demo.reality.map((m) => [m.code, m]));
  const verdicts = demo.commitments.map((c) => verifyCommitment(c, byCode, NOW));
  const insight = buildForensicInsight({
    credibilityHistory: demo.credibilityHistory,
    verdicts,
    commitments: demo.commitments,
    contradictionCount: 1,
    thesisEvaluations: [],
  });
  assert.ok(insight.credibilityChange.includes('+'));
  assert.ok(insight.unresolvedRisks.length >= 1);
  assert.equal(insight.contradictions, 1);
});
