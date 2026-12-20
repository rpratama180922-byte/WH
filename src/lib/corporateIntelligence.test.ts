import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyzeNarratives,
  buildCorporateGraph,
  buildCorporateIntelligence,
  buildSimulatedCorporateDataset,
  classifyEventSequences,
  classifyRelationshipEvidence,
  dedupeEvents,
  evaluateThesisSurvival,
  extractEventsFromText,
  propagateEventImpact,
  resolveEntity,
  type EvidenceRecordInput,
} from './corporateIntelligence.ts';
import type { YearFinancials } from './financialDnaIntelligence.ts';

const NOW = '2026-11-20T00:00:00.000Z';

function year(partial: Partial<YearFinancials>): YearFinancials {
  return {
    year: 2025, revenue: null, grossProfit: null, operatingProfit: null, netIncome: null,
    cfo: null, capex: null, fcf: null, cash: null, totalAssets: null, totalDebt: null,
    totalLiabilities: null, totalEquity: null, receivables: null, inventory: null,
    payables: null, depreciation: null, grossMarginPct: null, operatingMarginPct: null,
    netMarginPct: null, revenueGrowthPct: null, sourceProvider: 'test', periodEndDate: null, publicationDate: null,
    ...partial,
  } as YearFinancials;
}

test('entity resolution matches legal names and aliases, and refuses ambiguous containment', () => {
  const { entities } = buildSimulatedCorporateDataset();
  assert.equal(resolveEntity('PT Aruna Mineral Tbk', entities), 'ARN');
  assert.equal(resolveEntity('Aruna Mineral', entities), 'ARN');
  assert.equal(resolveEntity('Mineral', entities), null);
  assert.equal(resolveEntity('Perusahaan Tidak Ada', entities), null);
});

test('evidence classification keeps VERIFIED / INDICATED / HYPOTHESIS strictly separate', () => {
  const ev = (tier: number, explicit: boolean): EvidenceRecordInput => ({ id: 'e', label: 'x', source: 's', tier: tier as any, explicit });
  assert.equal(classifyRelationshipEvidence([ev(1, true)]).classification, 'VERIFIED');
  assert.equal(classifyRelationshipEvidence([ev(3, true)]).classification, 'HYPOTHESIS');
  assert.equal(classifyRelationshipEvidence([ev(3, false), ev(3, false)]).classification, 'INDICATED');
  assert.equal(classifyRelationshipEvidence([ev(2, false)]).classification, 'INDICATED');
  const empty = classifyRelationshipEvidence([]);
  assert.equal(empty.classification, 'HYPOTHESIS');
  assert.equal(empty.confidence, 0.2);
});

test('graph BFS respects depth and candidate links stay hypotheses', () => {
  const { entities, relationships } = buildSimulatedCorporateDataset();
  const g1 = buildCorporateGraph({ entities, relationships, rootKey: 'ARN', maxDepth: 1 });
  assert.equal(g1.nodes.length, 6);
  assert.ok(g1.nodes.every((n) => n.depth <= 1));
  const cand = g1.candidateLinks.find((c) => (c.a === 'BORN' && c.b === 'PROCMIN') || (c.a === 'PROCMIN' && c.b === 'BORN'));
  assert.ok(cand, 'expected common-neighbor candidate BORN×PROCMIN');
  assert.ok(cand!.basis.includes('HYPOTHESIS'));
});

test('event extraction is verbatim, typed, and deduplicated', () => {
  const text = [
    'ARN mengumumkan pengadaan alat berat untuk pit baru senilai besar.',
    'ARN mengumumkan pengadaan alat berat untuk pit baru senilai besar.',
    'ARN membuka lowongan teknisi tambang untuk proyek baru.',
    'Harga saham bergerak tanpa berita korporasi apa pun hari ini.',
  ].join(' ');
  const events = extractEventsFromText({ text, entityKey: 'ARN', source: 'Simulasi', publishedAt: '2026-03-01' });
  const deduped = dedupeEvents(events);
  assert.equal(deduped.length, 2);
  assert.ok(deduped.some((e) => e.kind === 'Procurement'));
  assert.ok(deduped.some((e) => e.kind === 'Hiring'));
  assert.ok(deduped[0].excerpt.includes('pengadaan alat berat'));
});

test('event sequences: shared project tag confirms, temporal chains are only probable', () => {
  const { events } = buildSimulatedCorporateDataset();
  const seq = classifyEventSequences(events);
  assert.equal(seq.get('SIM-X1'), 'CONFIRMED_SEQUENCE');
  assert.equal(seq.get('SIM-X4'), 'CONFIRMED_SEQUENCE');
  assert.equal(seq.get('SIM-X5'), 'COINCIDENTAL_SEQUENCE');
});

test('narrative divergence: demand claim diverges when revenue falls and regulation turns negative', () => {
  const { claims, events } = buildSimulatedCorporateDataset();
  const years = [
    year({ year: 2024, revenue: 1500, capex: 120, operatingMarginPct: 15, totalDebt: 500 }),
    year({ year: 2025, revenue: 1350, capex: 200, operatingMarginPct: 14, totalDebt: 560 }),
  ];
  const r = analyzeNarratives({ claims, years, events });
  const n3 = r.assessments.find((a) => a.claimId === 'SIM-N3')!;
  assert.equal(n3.verdict, 'DIVERGING');
  assert.equal(r.scorecard.contradictionCount, 1);
  const n1 = r.assessments.find((a) => a.claimId === 'SIM-N1')!;
  assert.equal(n1.verdict, 'CONSISTENT');
});

test('narrative score is withheld when financial evidence is unavailable', () => {
  const { claims, events } = buildSimulatedCorporateDataset();
  const r = analyzeNarratives({ claims, years: [year({ year: 2025 })], events });
  assert.equal(r.scorecard.status, 'INSUFFICIENT DATA');
  assert.equal(r.scorecard.score, null);
});

test('thesis survival: supporting conditions met, invalidation only on triggered conditions', () => {
  const { theses, events } = buildSimulatedCorporateDataset();
  const ev = evaluateThesisSurvival({ thesis: theses[0], metrics: new Map(), events, narrativeScore: 65 });
  assert.equal(ev.status, 'Strongly Supported');
  assert.ok(ev.supportingMet.length >= 2);
  assert.equal(ev.invalidationTriggered.length, 0);
  assert.ok(ev.survivalIndex != null && ev.survivalIndex > 50);
  assert.ok(ev.explanation.includes('bukan probabilitas objektif'));

  const killed = evaluateThesisSurvival({
    thesis: {
      id: 'T-X', title: 'x', statement: 'y',
      conditions: [
        { id: 'c1', label: 'Dua gangguan operasional', kind: 'INVALIDATION', keywords: ['gangguan operasional'] },
        { id: 'c2', label: 'Margin collapse', kind: 'INVALIDATION', metricCode: 'OPERATING_MARGIN', direction: 'DOWN', threshold: 5 },
      ],
    },
    metrics: new Map([['OPERATING_MARGIN', 3]]),
    events: [
      { id: 'e1', entityKey: 'ARN', title: 'gangguan operasional di pit A', kind: 'Operational Disruption', source: 'test', excerpt: 'x', confidence: 0.9, verificationStatus: 'VERIFIED', polarity: 'NEGATIVE' },
      { id: 'e2', entityKey: 'ARN', title: 'gangguan operasional di pit B', kind: 'Operational Disruption', source: 'test', excerpt: 'x', confidence: 0.9, verificationStatus: 'VERIFIED', polarity: 'NEGATIVE' },
    ],
    narrativeScore: null,
  });
  assert.equal(killed.status, 'Invalidated');
  assert.ok(killed.invalidationTriggered.length >= 1);
});

test('contagion propagates over graph paths with decaying confidence and uncertain stays uncertain', () => {
  const { entities, relationships, events } = buildSimulatedCorporateDataset();
  const x5 = events.find((e) => e.id === 'SIM-X5')!;
  const tx = propagateEventImpact({ event: x5, entities, relationships, maxHops: 2 });
  assert.ok(tx.length >= 4);
  assert.ok(tx.some((t) => t.entityKey === 'TRANS'));
  assert.ok(tx.some((t) => t.entityKey === 'PROCMIN' && t.channels.includes('Export Exposure')));
  assert.ok(tx.every((t) => t.path.includes('ARN')));
  assert.ok(tx.every((t) => (t.confidence ?? 1) <= 0.9));

  const unknown = propagateEventImpact({
    event: { ...x5, id: 'X-U', polarity: 'UNKNOWN' },
    entities, relationships, maxHops: 1,
  });
  assert.ok(unknown.length > 0 && unknown.every((t) => t.direction === 'Uncertain'));
});

test('orchestrator wires all five engines into one KPI contract (simulated)', () => {
  const sim = buildSimulatedCorporateDataset();
  const years = [
    year({ year: 2023, revenue: 1400, capex: 110, operatingMarginPct: 16, totalDebt: 480 }),
    year({ year: 2024, revenue: 1500, capex: 120, operatingMarginPct: 15, totalDebt: 500 }),
    year({ year: 2025, revenue: 1350, capex: 200, operatingMarginPct: 14, totalDebt: 560 }),
  ];
  const metrics = new Map<string, number | null>([['REVENUE_GROWTH', -10], ['CAPEX', 200]]);
  const r = buildCorporateIntelligence({
    symbol: 'ARN',
    entities: sim.entities,
    relationships: sim.relationships,
    events: sim.events,
    claims: sim.claims,
    years,
    theses: sim.theses,
    metrics,
    contagionEventId: 'SIM-X5',
    dataMode: 'SIMULATED',
    now: NOW,
  });
  assert.equal(r.dataMode, 'SIMULATED');
  assert.ok(r.guards.some((g) => g.includes('SIMULATION')));
  assert.equal(r.kpis.connectedEntities, 6);
  assert.equal(r.kpis.verifiedRelationships, 5);
  assert.equal(r.kpis.emergingEvents, 2);
  assert.equal(r.kpis.narrativeDivergences, 1);
  assert.equal(r.kpis.activeTheses, 1);
  assert.ok(r.kpis.potentialCrossExposures >= 4);
  assert.equal(r.thesisEvaluations[0].status, 'Strongly Supported');
  assert.ok(r.conclusion.whatCouldInvalidate.length >= 1);
  assert.ok(r.timeline.length >= sim.events.length);
});
