import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_INVESTMENT_THEORIES,
  THEORY_DOMAINS,
  filterTheories,
  DEFAULT_THEORY_PROGRESS,
} from './investmentTheoriesCatalog.ts';
import { simulateTheoryChart } from './investmentTheoriesSim.ts';
import { CHART_SLIDERS } from './investmentTheoriesPresets.ts';
import type { TheoryChartKind } from './investmentTheoriesTypes.ts';
import { LEARNING_MODULES, THEORY_CURRICULUM_TOPICS } from '../data/learningCurriculum.ts';
import {
  LEARNING_MODULE_DIAGRAMS,
  THEORY_TOPIC_CHART_KIND,
  getLearningModuleDiagram,
  getTheoryTopicDiagram,
} from './theoryDiagramPresets.ts';
import { CHART_SCENARIOS, buildLiveEquation } from './explorableEconMath.ts';
import {
  DCF_PRESETS,
  DEFAULT_DCF_INPUTS,
  buildDcfHeatmap2D,
  buildDcfScenarios,
  buildWaccCurvePoints,
  computeDcfModel,
  getDcfHeatmapCellTone,
  stepDcfAnimationState,
  stepExpLerp,
} from './dcfModelMath.ts';
import { DEFAULT_MC_SETTINGS, runDcfMonteCarlo } from './dcfMonteCarloMath.ts';

test('catalog contains exact 20 domains and 2000 unique investment theories', () => {
  assert.equal(THEORY_DOMAINS.length, 20);
  assert.equal(ALL_INVESTMENT_THEORIES.length, 2000);

  const ids = new Set<string>();
  const codes = new Set<string>();
  const titles = new Set<string>();

  for (const t of ALL_INVESTMENT_THEORIES) {
    assert.ok(!ids.has(t.id), `duplicate id: ${t.id}`);
    assert.ok(!codes.has(t.code), `duplicate code: ${t.code}`);
    assert.ok(!titles.has(t.title), `duplicate title: ${t.title}`);
    ids.add(t.id);
    codes.add(t.code);
    titles.add(t.title);

    assert.ok(t.formula.trim().length > 0, `empty formula for ${t.id}`);
    assert.ok(t.references.length >= 1, `missing references for ${t.id}`);
    for (const ref of t.references) {
      assert.ok(ref.author.trim().length > 0, `missing ref author for ${t.id}`);
      assert.ok(ref.title.trim().length > 0, `missing ref title for ${t.id}`);
      assert.ok(ref.year > 1850, `invalid ref year for ${t.id}`);
    }
    assert.equal(t.quiz.options.length, 4, `quiz must have 4 options for ${t.id}`);
    assert.ok(
      t.quiz.answerIndex >= 0 && t.quiz.answerIndex < t.quiz.options.length,
      `invalid quiz answerIndex for ${t.id}`
    );
    assert.ok(t.sliders.length >= 2, `sliders missing for ${t.id}`);
    for (const s of t.sliders) {
      assert.ok(s.min < s.max, `invalid slider bounds for ${t.id}:${s.key}`);
      assert.ok(s.defaultValue >= s.min && s.defaultValue <= s.max, `default out of bounds for ${t.id}:${s.key}`);
    }
  }
});

test('all 12 simulation chart kinds produce finite values across animation phases', () => {
  const kinds = Object.keys(CHART_SLIDERS) as TheoryChartKind[];
  assert.equal(kinds.length, 12);

  for (const kind of kinds) {
    const params: Record<string, number> = {};
    for (const s of CHART_SLIDERS[kind]) {
      params[s.key] = s.defaultValue;
    }
    for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
      const out = simulateTheoryChart(kind, params, phase);
      assert.ok(out.points.length >= 6, `too few points for ${kind}`);
      assert.ok(out.readouts.length >= 2, `missing readouts for ${kind}`);
      for (const pt of out.points) {
        assert.ok(Number.isFinite(pt.x), `non-finite x in ${kind}`);
        assert.ok(Number.isFinite(pt.primary), `non-finite primary in ${kind}`);
        if (pt.secondary !== undefined) {
          assert.ok(Number.isFinite(pt.secondary), `non-finite secondary in ${kind}`);
        }
        if (pt.tertiary !== undefined) {
          assert.ok(Number.isFinite(pt.tertiary), `non-finite tertiary in ${kind}`);
        }
      }
    }
  }
});

test('filterTheories filters by domain, difficulty, query, and bookmark status', () => {
  const valueOnly = filterTheories(ALL_INVESTMENT_THEORIES, {
    domainId: 'value-fundamental',
  });
  assert.equal(valueOnly.length, 100);

  const sharpeMatches = filterTheories(ALL_INVESTMENT_THEORIES, {
    query: 'Sharpe',
  });
  assert.ok(sharpeMatches.length >= 10);

  const bookmarked = filterTheories(ALL_INVESTMENT_THEORIES, {
    status: 'bookmarked',
    progress: { ...DEFAULT_THEORY_PROGRESS, bookmarkedIds: ['theory-0001', 'theory-0101'] },
  });
  assert.equal(bookmarked.length, 2);
});

test('all 23 learning modules and 27 theory topics have valid real-time diagram presets', () => {
  assert.equal(LEARNING_MODULES.length, 23);
  assert.equal(THEORY_CURRICULUM_TOPICS.length, 27);

  for (const mod of LEARNING_MODULES) {
    assert.ok(LEARNING_MODULE_DIAGRAMS[mod.id], `missing dedicated diagram for module ${mod.id}`);
    const cfg = getLearningModuleDiagram(mod.id);
    const params: Record<string, number> = {};
    for (const s of cfg.sliders) {
      assert.ok(s.defaultValue >= s.min && s.defaultValue <= s.max);
      params[s.key] = s.defaultValue;
    }
    const sim = simulateTheoryChart(cfg.chartKind, params, 0.35);
    assert.ok(sim.points.length >= 6);
    assert.ok(sim.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.primary)));
  }

  for (const topic of THEORY_CURRICULUM_TOPICS) {
    assert.ok(THEORY_TOPIC_CHART_KIND[topic.number], `missing chart mapping for topic ${topic.number}`);
    const cfg = getTheoryTopicDiagram(topic.number, topic.topic);
    const params: Record<string, number> = {};
    for (const s of cfg.sliders) params[s.key] = s.defaultValue;
    const sim = simulateTheoryChart(cfg.chartKind, params, 0.5);
    assert.ok(sim.points.length >= 6);
    assert.ok(sim.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.primary)));
  }
});

test('all 12 explorable economic models have scenario presets and live equations', () => {
  const kinds = Object.keys(CHART_SLIDERS) as TheoryChartKind[];
  for (const kind of kinds) {
    const scenarios = CHART_SCENARIOS[kind];
    assert.ok(scenarios && scenarios.length >= 3, `missing scenarios for ${kind}`);
    for (const sc of scenarios) {
      const eq = buildLiveEquation(kind, sc.values, 0.25);
      assert.ok(eq.symbol.length > 0);
      assert.ok(eq.tokens.length >= 2);
      assert.ok(eq.insight.length > 10);
      assert.ok(!eq.tokens.some((t) => t.text.includes('NaN')));
    }
  }
});

test('DCF model reacts monotonically to WACC and terminal growth rate and rejects WACC <= g', () => {
  const base = computeDcfModel(DEFAULT_DCF_INPUTS);
  assert.equal(base.valid, true);
  assert.ok(base.intrinsicPrice !== null && base.intrinsicPrice > 0);
  assert.ok(base.tvSharePct > 30 && base.tvSharePct < 95);
  assert.equal(base.sensitivityMatrix.length, 5);
  assert.equal(base.sensitivityMatrix[0].length, 5);

  const higherWacc = computeDcfModel({ ...DEFAULT_DCF_INPUTS, waccPct: DEFAULT_DCF_INPUTS.waccPct + 2 });
  assert.ok(higherWacc.valid && higherWacc.intrinsicPrice! < base.intrinsicPrice!);

  const higherG = computeDcfModel({ ...DEFAULT_DCF_INPUTS, terminalGrowthPct: DEFAULT_DCF_INPUTS.terminalGrowthPct + 1 });
  assert.ok(higherG.valid && higherG.intrinsicPrice! > base.intrinsicPrice!);

  const invalid = computeDcfModel({ ...DEFAULT_DCF_INPUTS, waccPct: 4, terminalGrowthPct: 4.5 });
  assert.equal(invalid.valid, false);
  assert.equal(invalid.intrinsicPrice, null);

  const pts = buildWaccCurvePoints(DEFAULT_DCF_INPUTS);
  assert.ok(pts.length >= 10);
  assert.ok(pts.every((p) => Number.isFinite(p.waccPct) && Number.isFinite(p.intrinsicPrice)));
});

test('DCF animation interpolation keeps spread valid, converges smoothly, and anchors active WACC point', () => {
  const start = DCF_PRESETS[0].inputs;
  const target = {
    ...DCF_PRESETS[1].inputs,
    waccPct: 7.25,
    terminalGrowthPct: 5.5,
  };

  let cur = start;
  let settled = false;
  let prevDist = Math.abs(cur.waccPct - target.waccPct);
  for (let i = 0; i < 120; i++) {
    const next = stepDcfAnimationState(cur, target, 16.67, { waccHalfLifeMs: 50, paramHalfLifeMs: 60 });
    const spread = next.inputs.waccPct - next.inputs.terminalGrowthPct;
    assert.ok(spread > 0.45, `spread dropped too low during transition: ${spread}`);
    const out = computeDcfModel(next.inputs);
    assert.equal(out.valid, true, 'intermediate animation frame must stay valid');
    const dist = Math.abs(next.inputs.waccPct - target.waccPct);
    assert.ok(dist <= prevDist + 1e-6, 'wacc interpolation must approach target monotonically');
    prevDist = dist;
    cur = next.inputs;
    settled = next.settled;
    if (settled) break;
  }

  assert.equal(settled, true, 'DCF animation should converge within 2 seconds at 60fps');
  assert.equal(cur.waccPct, target.waccPct);
  assert.equal(cur.terminalGrowthPct, target.terminalGrowthPct);

  const exactPts = buildWaccCurvePoints(target, 5.5, 18, 48, 7.25);
  assert.ok(exactPts.some((p) => Math.abs(p.waccPct - 7.25) < 0.02));

  const lerped = stepExpLerp(0, 100, 55, 55);
  assert.ok(lerped.value > 45 && lerped.value < 55);
});

test('2D DCF sensitivity heatmap generates ordered axes, detects WACC <= g cells, and produces valid tones', () => {
  const hmTerm = buildDcfHeatmap2D(DEFAULT_DCF_INPUTS, { yMode: 'terminal', cols: 9, rows: 7 });
  assert.equal(hmTerm.waccAxis.length, 9);
  assert.equal(hmTerm.yAxis.length, 7);
  assert.equal(hmTerm.cells.length, 7);
  assert.equal(hmTerm.cells[0].length, 9);
  // Descending Y axis (top row highest growth)
  assert.ok(hmTerm.yAxis[0] > hmTerm.yAxis[hmTerm.yAxis.length - 1]);
  // Ascending X axis (rightmost highest WACC)
  assert.ok(hmTerm.waccAxis[hmTerm.waccAxis.length - 1] > hmTerm.waccAxis[0]);

  // Top-left cell (WACC 6%, g 6%) must be invalid (WACC <= g)
  assert.equal(hmTerm.cells[0][0].valid, false);
  // Bottom-right cell (WACC 16%, g 0%) must be valid and lower value than lower WACC
  assert.equal(hmTerm.cells[6][8].valid, true);
  assert.ok(hmTerm.cells[6][0].intrinsicPrice! > hmTerm.cells[6][8].intrinsicPrice!);
  // Same WACC, higher g increases value
  assert.ok(hmTerm.cells[0][8].intrinsicPrice! > hmTerm.cells[6][8].intrinsicPrice!);

  const invalidTone = getDcfHeatmapCellTone('upside', hmTerm.cells[0][0]);
  const validTone = getDcfHeatmapCellTone('upside', hmTerm.cells[6][8]);
  const tvTone = getDcfHeatmapCellTone('tvShare', hmTerm.cells[0][8]);
  assert.ok(invalidTone.bg.length > 0 && validTone.bg.startsWith('hsla(') && tvTone.bg.startsWith('hsla('));

  const hmFcf = buildDcfHeatmap2D(DEFAULT_DCF_INPUTS, { yMode: 'fcf', cols: 7, rows: 5 });
  assert.equal(hmFcf.yMode, 'fcf');
  assert.equal(hmFcf.cells.length, 5);
  assert.ok(hmFcf.cells[0][3].intrinsicPrice! > hmFcf.cells[4][3].intrinsicPrice!);
});

test('DCF Monte Carlo simulation is reproducible, maintains percentile order, and reacts to parameter spread', () => {
  const baseRun = runDcfMonteCarlo({
    baseInputs: DEFAULT_DCF_INPUTS,
    ...DEFAULT_MC_SETTINGS,
    iterations: 1500,
    seed: 101,
  });
  const repeatRun = runDcfMonteCarlo({
    baseInputs: DEFAULT_DCF_INPUTS,
    ...DEFAULT_MC_SETTINGS,
    iterations: 1500,
    seed: 101,
  });

  assert.equal(baseRun.p50, repeatRun.p50);
  assert.equal(baseRun.probAboveMarketPct, repeatRun.probAboveMarketPct);
  assert.ok(baseRun.validCount > 1000);
  assert.ok(baseRun.p5 <= baseRun.p10 && baseRun.p10 <= baseRun.p25 && baseRun.p25 <= baseRun.p50);
  assert.ok(baseRun.p50 <= baseRun.p75 && baseRun.p75 <= baseRun.p90 && baseRun.p90 <= baseRun.p95);
  assert.ok(baseRun.probAboveMarketPct >= 0 && baseRun.probAboveMarketPct <= 100);
  assert.ok(baseRun.probMoS20Pct <= baseRun.probAboveMarketPct);
  assert.equal(baseRun.bins.length, 26);
  assert.ok(baseRun.bins[baseRun.bins.length - 1].cdfPct >= 99);

  // Wider uncertainty must widen P90 - P10 fair value range
  const widerRun = runDcfMonteCarlo({
    baseInputs: DEFAULT_DCF_INPUTS,
    ...DEFAULT_MC_SETTINGS,
    iterations: 1500,
    waccStdPct: 2.2,
    fcfGrowthStdPct: 6.0,
    seed: 101,
  });
  assert.ok(widerRun.p90 - widerRun.p10 > baseRun.p90 - baseRun.p10);

  // Triangular & uniform modes work cleanly
  for (const dist of ['triangular', 'uniform'] as const) {
    const res = runDcfMonteCarlo({
      baseInputs: DEFAULT_DCF_INPUTS,
      ...DEFAULT_MC_SETTINGS,
      distribution: dist,
      iterations: 600,
      seed: 7,
    });
    assert.ok(res.validCount > 400 && Number.isFinite(res.p50));
  }

  // Tight spread triggers honest WACC <= g discard count
  const tightRun = runDcfMonteCarlo({
    baseInputs: { ...DEFAULT_DCF_INPUTS, waccPct: 6.2, terminalGrowthPct: 5.5 },
    ...DEFAULT_MC_SETTINGS,
    waccStdPct: 1.8,
    terminalGrowthStdPct: 1.0,
    iterations: 500,
    seed: 9,
  });
  assert.ok(tightRun.discardedCount > 0);
});

test('DCF multi-scenario comparison (Bull, Base, Bear) produces ordered valuations and weighted expected value', () => {
  const scenarios = buildDcfScenarios(DEFAULT_DCF_INPUTS);
  assert.equal(scenarios.length, 3);
  const bull = scenarios.find((s) => s.id === 'bull')!;
  const base = scenarios.find((s) => s.id === 'base')!;
  const bear = scenarios.find((s) => s.id === 'bear')!;

  assert.ok(bull.output.valid && base.output.valid && bear.output.valid);
  assert.ok(bull.output.intrinsicPrice! > base.output.intrinsicPrice!);
  assert.ok(base.output.intrinsicPrice! > bear.output.intrinsicPrice!);

  // Test custom probability weights (e.g. 25% Bull, 50% Base, 25% Bear)
  const weights = { bull: 0.25, base: 0.5, bear: 0.25 };
  const expectedVal =
    bull.output.intrinsicPrice! * weights.bull +
    base.output.intrinsicPrice! * weights.base +
    bear.output.intrinsicPrice! * weights.bear;

  assert.ok(expectedVal > bear.output.intrinsicPrice!);
  assert.ok(expectedVal < bull.output.intrinsicPrice!);
});





