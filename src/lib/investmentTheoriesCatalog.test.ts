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
import {
  extractScatterPoints,
  calculateScatterStats,
  computeScatterBounds,
  detectIndustrySector,
  filterAndSortScatterPoints,
  computeSectorBreakdown,
  type DcfHistoryItem,
} from './dcfHistoryScatterMath.ts';
import {
  fetchStockFundamentalDcfProfile,
  profileToDcfInputs,
} from './dcfStockFundamentals.ts';
import { computePortfolioMosAllocation } from './dcfPortfolioAllocationMath.ts';
import {
  CURATED_LEARNING_PATHS,
  EXAM_PASS_THRESHOLD_PCT,
  buildTheoryExamQuestions,
  buildTheoryExamQuestionsAsync,
  computeLearningPathProgress,
  generateCertificateCode,
  mergeCertificates,
  scoreTheoryExam,
} from './theoryLearningPaths.ts';
import {
  THEORY_DOMAIN_SUMMARIES,
  TOTAL_THEORY_COUNT,
  getPartNumberForTheoryId,
  loadAllTheoryParts,
} from './investmentTheoriesLoader.ts';
import {
  buildValuationVsPriceSeries,
  computeMarginOfSafetySummary,
  computePriceChangeSummary,
  computeValuationGaugeMetrics,
} from './dcfValuationMarketChart.ts';
import {
  BEI_CASE_STUDIES,
  FORMULA_CHEATSHEET,
  extractIdxTickerFromTheory,
  resolveTheoryPracticeBridges,
} from './theoryPracticeAndCases.ts';
import {
  BEI_DECISION_SCENARIOS,
  computeScenarioRunSummary,
  recordScenarioChoiceProgress,
  resetScenarioRunProgress,
} from './theoryDecisionScenarios.ts';
import {
  mergeTutorThreads,
  parseTutorMessagesSafe,
  removeTutorThread,
  sanitizeTutorId,
  serializeTutorMessagesSafe,
  upsertTutorThread,
  type TheoryTutorThread,
} from './theoryTutorStore.ts';
import {
  createEmptyClinicState,
  evaluatePortfolioClinic,
  mergeTheoryClinicStates,
  parseClinicEntriesSafe,
  serializeClinicEntriesSafe,
  updateClinicEntry,
  type ClinicPortfolioInput,
  type ClinicStockInput,
} from './theoryPortfolioClinic.ts';

test('catalog contains exact 40 domains and 4000 unique investment theories', () => {
  assert.equal(THEORY_DOMAINS.length, 40);
  assert.equal(ALL_INVESTMENT_THEORIES.length, 4000);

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

test('DCF history scatter plot extracts fair value points and computes statistical distributions', () => {
  const dummyHistory: DcfHistoryItem[] = [
    {
      id: 'h1',
      timestamp: 1700000000000,
      label: 'Banking Test',
      expectedPrice: 10500,
      marketPrice: 9500,
      weights: { bull: 30, base: 50, bear: 20 },
      inputs: { ...DEFAULT_DCF_INPUTS, marketPrice: 9500 },
    },
    {
      id: 'h2',
      timestamp: 1700003600000,
      label: 'Consumer Test',
      expectedPrice: 12800,
      marketPrice: 11200,
      weights: { bull: 20, base: 60, bear: 20 },
      inputs: { ...DEFAULT_DCF_INPUTS, marketPrice: 11200, waccPct: 11.0 },
    },
  ];

  // 1. ev_only mode extracts 1 point per history item
  const evPoints = extractScatterPoints(dummyHistory, 'ev_only');
  assert.equal(evPoints.length, 2);
  assert.equal(evPoints[0].type, 'ev');
  assert.equal(evPoints[0].fairValue, 10500);
  assert.equal(evPoints[1].fairValue, 12800);

  // 2. all_scenarios mode extracts E[V], Bull, Base, and Bear points
  const allPoints = extractScatterPoints(dummyHistory, 'all_scenarios');
  assert.ok(allPoints.length >= 8); // 4 points per run (EV + 3 scenarios)
  const types = new Set(allPoints.map((p) => p.type));
  assert.ok(types.has('ev') && types.has('bull') && types.has('base') && types.has('bear'));

  // 3. calculateScatterStats computes proper range, mean, median, and undervalued ratio
  const stats = calculateScatterStats(allPoints, 9500);
  assert.ok(stats.totalPoints > 0);
  assert.ok(stats.minFairValue > 0);
  assert.ok(stats.maxFairValue >= stats.minFairValue);
  assert.ok(stats.avgFairValue >= stats.minFairValue && stats.avgFairValue <= stats.maxFairValue);
  assert.ok(stats.undervaluedCount >= 0 && stats.undervaluedCount <= stats.totalPoints);
  assert.ok(stats.undervaluedRatioPct >= 0 && stats.undervaluedRatioPct <= 100);

  // 4. computeScatterBounds computes padded margins without NaN
  const boundsWacc = computeScatterBounds(allPoints, 'wacc', 9500);
  assert.ok(boundsWacc.minX < boundsWacc.maxX);
  assert.ok(boundsWacc.minY < boundsWacc.maxY);
  assert.ok(boundsWacc.minY <= 9500);
});

test('DCF history detects BEI industry sectors, filters by search query and sector, and sorts correctly', () => {
  // 1. Sector detection
  assert.equal(detectIndustrySector('Sektor BEI: Perbankan (Blue-Chip)'), 'Perbankan');
  assert.equal(detectIndustrySector('Analisis BBCA Bank Central Asia'), 'Perbankan');
  assert.equal(detectIndustrySector('Sektor BEI: Konsumer Primer (FMCG)'), 'Konsumer');
  assert.equal(detectIndustrySector('Sektor BEI: Pertambangan & Komoditas'), 'Pertambangan');
  assert.equal(detectIndustrySector('Sektor BEI: Telekomunikasi & Digital'), 'Telekomunikasi');
  assert.equal(detectIndustrySector('Sektor BEI: Infrastruktur & Utilitas'), 'Infrastruktur');
  assert.equal(detectIndustrySector('Sektor BEI: Teknologi & Growth'), 'Teknologi');
  assert.equal(detectIndustrySector('Skenario Kustom Khusus'), 'Lainnya / Kustom');
  assert.equal(detectIndustrySector('Apa saja', 'Perbankan'), 'Perbankan');

  const sampleHistory: DcfHistoryItem[] = [
    {
      id: 's1',
      timestamp: 1700000000000,
      label: 'Sektor BEI: Perbankan (Blue-Chip)',
      expectedPrice: 10500,
      marketPrice: 9500,
      weights: { bull: 20, base: 60, bear: 20 },
      inputs: { ...DEFAULT_DCF_INPUTS, marketPrice: 9500, waccPct: 9.5 },
    },
    {
      id: 's2',
      timestamp: 1700003600000,
      label: 'Sektor BEI: Pertambangan & Komoditas',
      expectedPrice: 3200,
      marketPrice: 2600,
      weights: { bull: 20, base: 60, bear: 20 },
      inputs: { ...DEFAULT_DCF_INPUTS, marketPrice: 2600, waccPct: 12.5 },
    },
    {
      id: 's3',
      timestamp: 1700007200000,
      label: 'Sektor BEI: Konsumer Primer (FMCG)',
      expectedPrice: 12800,
      marketPrice: 11200,
      weights: { bull: 20, base: 60, bear: 20 },
      inputs: { ...DEFAULT_DCF_INPUTS, marketPrice: 11200, waccPct: 10.0 },
    },
  ];

  const pts = extractScatterPoints(sampleHistory, 'ev_only');
  assert.equal(pts.length, 3);
  assert.ok(pts.every((p) => p.sector !== ''));

  // 2. Sector filtering
  const bankPts = filterAndSortScatterPoints(pts, { selectedSector: 'Perbankan' });
  assert.equal(bankPts.length, 1);
  assert.equal(bankPts[0].sector, 'Perbankan');

  // 3. Search query filtering
  const searchMining = filterAndSortScatterPoints(pts, { searchQuery: 'tambang' });
  assert.equal(searchMining.length, 1);
  assert.equal(searchMining[0].sector, 'Pertambangan');

  // 4. Sorting by sector A-Z
  const sortedSector = filterAndSortScatterPoints(pts, { sortBy: 'sector_asc' });
  assert.equal(sortedSector[0].sector, 'Konsumer');
  assert.equal(sortedSector[1].sector, 'Perbankan');
  assert.equal(sortedSector[2].sector, 'Pertambangan');

  // 5. Sorting by fair value descending
  const sortedFv = filterAndSortScatterPoints(pts, { sortBy: 'fairValue_desc' });
  assert.equal(sortedFv[0].fairValue, 12800);
  assert.equal(sortedFv[2].fairValue, 3200);

  // 6. Sector breakdown computation
  const breakdown = computeSectorBreakdown(pts);
  assert.equal(breakdown.length, 3);
  const bankSummary = breakdown.find((b) => b.sector === 'Perbankan');
  assert.ok(bankSummary && bankSummary.count === 1 && bankSummary.avgFairValue === 10500);
});

test('Stock fundamental profile mapping extracts DCF inputs and provides IDX benchmarks', async () => {
  const bbca = await fetchStockFundamentalDcfProfile('BBCA');
  assert.ok(bbca !== null);
  assert.equal(bbca.symbol, 'BBCA');
  assert.equal(bbca.sector, 'Perbankan');
  assert.ok(bbca.marketPrice > 0);
  assert.ok(bbca.sharesB > 0);
  assert.ok(bbca.baseFcfB > 0);

  const inputs = profileToDcfInputs(bbca);
  assert.equal(inputs.marketPrice, bbca.marketPrice);
  assert.equal(inputs.baseFcfB, bbca.baseFcfB);
  assert.equal(inputs.waccPct, bbca.waccPct);
});

test('Portfolio Margin of Safety allocator computes tactical weight adjustments and risk levels', () => {
  const weights = { bull: 20, base: 60, bear: 20 };

  // 1. Strong Overweight (> +25% MOS)
  const strongBuy = computePortfolioMosAllocation(13000, 10000, 15000, 9500, weights);
  assert.equal(strongBuy.stance, 'STRONG OVERWEIGHT');
  assert.equal(strongBuy.tone, 'emerald');
  assert.ok(strongBuy.deltaWeightPct > 0);
  assert.ok(strongBuy.stopLossPrice < 10000);

  // 2. Moderate Overweight (+10% to +25% MOS)
  const modBuy = computePortfolioMosAllocation(11500, 10000, 13000, 9000, weights);
  assert.equal(modBuy.stance, 'MODERATE OVERWEIGHT');
  assert.equal(modBuy.tone, 'blue');

  // 3. Neutral / Equal Weight (-5% to +10% MOS)
  const neutral = computePortfolioMosAllocation(10200, 10000, 11500, 8500, weights);
  assert.equal(neutral.stance, 'EQUAL WEIGHT');
  assert.equal(neutral.tone, 'amber');
  assert.equal(neutral.deltaWeightPct, 0);

  // 4. Strong Underweight (< -15% MOS)
  const sell = computePortfolioMosAllocation(8000, 10000, 9500, 6500, weights);
  assert.equal(sell.stance, 'STRONG UNDERWEIGHT');
  assert.equal(sell.tone, 'rose');
  assert.ok(sell.deltaWeightPct < 0);
});

test('curated learning paths map to real theories and compute sequential progress', () => {
  assert.equal(CURATED_LEARNING_PATHS.length, 10);
  const allIds = new Set(ALL_INVESTMENT_THEORIES.map((t) => t.id));
  for (const path of CURATED_LEARNING_PATHS) {
    assert.ok(path.theoryIds.length >= 8, `Path ${path.id} should have at least 8 steps`);
    assert.equal(new Set(path.theoryIds).size, path.theoryIds.length, `Duplicate IDs in ${path.id}`);
    for (const tid of path.theoryIds) {
      assert.ok(allIds.has(tid), `Missing theory ID ${tid} in path ${path.id}`);
    }
  }

  const firstPath = CURATED_LEARNING_PATHS[0];
  const mastered = new Set(firstPath.theoryIds.slice(0, 3));
  const stats = computeLearningPathProgress(firstPath, mastered);
  assert.equal(stats.completedCount, 3);
  assert.equal(stats.totalCount, firstPath.theoryIds.length);
  assert.equal(stats.nextTheoryId, firstPath.theoryIds[3]);
});

test('theory exam builder and scorer validate pass threshold and certificates merge cleanly', () => {
  const qs = buildTheoryExamQuestions({
    scopeType: 'path',
    scopeId: CURATED_LEARNING_PATHS[0].id,
    count: 5,
    seed: 42,
    theoryPool: ALL_INVESTMENT_THEORIES,
  });
  assert.equal(qs.length, 5);

  const perfectAnswers: Record<number, number> = {};
  qs.forEach((q, i) => {
    perfectAnswers[i] = q.answerIndex;
  });
  const passRes = scoreTheoryExam(qs, perfectAnswers);
  assert.equal(passRes.scorePct, 100);
  assert.equal(passRes.passed, true);
  assert.ok(passRes.scorePct >= EXAM_PASS_THRESHOLD_PCT);

  const wrongAnswers: Record<number, number> = {};
  qs.forEach((q, i) => {
    wrongAnswers[i] = (q.answerIndex + 1) % q.options.length;
  });
  const failRes = scoreTheoryExam(qs, wrongAnswers);
  assert.equal(failRes.scorePct, 0);
  assert.equal(failRes.passed, false);

  const code = generateCertificateCode('investor-pemula-bei', 123456789);
  assert.match(code, /^WR-[A-Z0-9]+-\d{6}$/);

  const merged = mergeCertificates(
    [
      {
        id: 'c1',
        scopeType: 'path',
        scopeId: 'investor-pemula-bei',
        scopeTitle: 'Fondasi',
        learnerName: 'A',
        scorePct: 75,
        correctCount: 6,
        totalQuestions: 8,
        certificateCode: 'WR-TEST-100001',
        issuedAtIso: '2026-01-01T00:00:00.000Z',
      },
    ],
    [
      {
        id: 'c1',
        scopeType: 'path',
        scopeId: 'investor-pemula-bei',
        scopeTitle: 'Fondasi',
        learnerName: 'A',
        scorePct: 90,
        correctCount: 7,
        totalQuestions: 8,
        certificateCode: 'WR-TEST-100001',
        issuedAtIso: '2026-01-02T00:00:00.000Z',
      },
    ]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].scorePct, 90);
});

test('DCF valuation vs market price chart computes gauge verdicts, series gaps, and change summary', () => {
  const gauge = computeValuationGaugeMetrics({
    bearPrice: 8000,
    basePrice: 11000,
    bullPrice: 13500,
    marketPrice: 9200,
    low52w: 7800,
    high52w: 11200,
  });
  assert.equal(gauge.verdict, 'UNDERVALUED');
  assert.ok(gauge.upsideToBasePct !== null && gauge.upsideToBasePct > 15);
  assert.ok(gauge.marginOfSafetyPct !== null && gauge.marginOfSafetyPct > 10);
  assert.ok(gauge.bearPct !== null && gauge.bullPct !== null && gauge.bearPct < gauge.bullPct);
  assert.ok(gauge.low52wPct !== null && gauge.high52wPct !== null && gauge.low52wPct < gauge.high52wPct);

  const prices = [
    { date: '2026-10-01', close: 8800 },
    { date: '2026-10-02', close: 9000 },
    { date: '2026-10-03', close: 9200 },
  ];
  const series = buildValuationVsPriceSeries(
    prices,
    { bearPrice: 8000, basePrice: 11000, bullPrice: 13500, marketPrice: 9200 },
    '1M'
  );
  assert.equal(series.length, 3);
  assert.equal(series[2].close, 9200);
  assert.equal(series[2].basePrice, 11000);
  assert.ok(series[2].gapToBasePct !== null && series[2].gapToBasePct > 19);

  const summary = computePriceChangeSummary(prices);
  assert.equal(summary.latestClose, 9200);
  assert.equal(summary.periodLow, 8800);
  assert.equal(summary.periodHigh, 9200);
  assert.ok(summary.dailyDeltaPct !== null && summary.dailyDeltaPct > 2);

  const mosWide = computeMarginOfSafetySummary(10000, 7000);
  assert.equal(mosWide.tier, 'WIDE');
  assert.equal(mosWide.label, 'Diskon Lebar');
  assert.equal(Math.round(mosWide.pct!), 30);

  const mosSafe = computeMarginOfSafetySummary(10000, 8500);
  assert.equal(mosSafe.tier, 'SAFE');
  assert.equal(mosSafe.label, 'Aman');

  const mosThin = computeMarginOfSafetySummary(10000, 9500);
  assert.equal(mosThin.tier, 'THIN');
  assert.equal(mosThin.label, 'Tipis');

  const mosOver = computeMarginOfSafetySummary(8000, 10000);
  assert.equal(mosOver.tier, 'OVERVALUED');
  assert.equal(mosOver.label, 'Premium');
  assert.equal(Math.round(mosOver.pct!), -25);

  const mosInvalid = computeMarginOfSafetySummary(null, 9000);
  assert.equal(mosInvalid.tier, 'INVALID');
  assert.equal(mosInvalid.pct, null);
});

test('lazy theory loader matches full catalog 1:1 and powers async exam builder', async () => {
  assert.equal(THEORY_DOMAIN_SUMMARIES.length, 40);
  assert.equal(TOTAL_THEORY_COUNT, 4000);
  assert.equal(getPartNumberForTheoryId('theory-0001'), 1);
  assert.equal(getPartNumberForTheoryId('theory-0501'), 2);
  assert.equal(getPartNumberForTheoryId('theory-4000'), 8);

  const lazyAll = await loadAllTheoryParts();
  assert.equal(lazyAll.length, ALL_INVESTMENT_THEORIES.length);
  for (const i of [0, 499, 500, 1999, 2000, 3500, 3999]) {
    assert.equal(lazyAll[i].id, ALL_INVESTMENT_THEORIES[i].id);
    assert.equal(lazyAll[i].title, ALL_INVESTMENT_THEORIES[i].title);
    assert.equal(lazyAll[i].domainId, ALL_INVESTMENT_THEORIES[i].domainId);
  }

  const asyncQs = await buildTheoryExamQuestionsAsync({
    scopeType: 'path',
    scopeId: CURATED_LEARNING_PATHS[0].id,
    count: 5,
    seed: 99,
  });
  assert.equal(asyncQs.length, 5);
});

test('actionable bridge, formula cheat-sheet, and BEI case studies resolve cleanly', () => {
  const allIds = new Set(ALL_INVESTMENT_THEORIES.map((t) => t.id));
  const dcfTheory = ALL_INVESTMENT_THEORIES.find((t) => t.id === 'theory-0001')!;
  const riskTheory = ALL_INVESTMENT_THEORIES.find((t) => t.domainId === 'risk-sizing')!;
  const quantTheory = ALL_INVESTMENT_THEORIES.find((t) => t.domainId === 'quant-factor')!;

  const dcfBridges = resolveTheoryPracticeBridges(dcfTheory);
  assert.ok(dcfBridges.some((b) => b.to.startsWith('/equity-research/valuation?symbol=')));
  assert.ok(dcfBridges.some((b) => b.actionKind === 'dcf_lab'));

  const riskBridges = resolveTheoryPracticeBridges(riskTheory);
  assert.ok(riskBridges.some((b) => b.to.startsWith('/portfolio-office')));

  const quantBridges = resolveTheoryPracticeBridges(quantTheory);
  assert.ok(quantBridges.some((b) => b.to === '/market-opportunity/screener'));
  assert.ok(extractIdxTickerFromTheory(dcfTheory).length >= 4);

  assert.ok(FORMULA_CHEATSHEET.length >= 12);
  for (const item of FORMULA_CHEATSHEET) {
    assert.ok(allIds.has(item.relatedTheoryId), `missing theory ${item.relatedTheoryId}`);
    const defaults: Record<string, number> = {};
    for (const inp of item.inputs) defaults[inp.key] = inp.defaultValue;
    const res = item.evaluate(defaults);
    assert.ok(res.valueLabel.length > 0);
    assert.ok(res.verdict.length > 0);
  }

  assert.ok(BEI_CASE_STUDIES.length >= 8);
  for (const cs of BEI_CASE_STUDIES) {
    assert.ok(cs.tickers.length >= 2);
    assert.ok(cs.bridgeRoute.to.startsWith('/'));
    if (cs.secondaryBridge) {
      assert.ok(cs.secondaryBridge.to.startsWith('/'));
    }
    assert.ok(cs.timelinePhases.length >= 4, `${cs.id} should have >= 4 timeline phases`);
    assert.ok(cs.prePostMatrix.length >= 3, `${cs.id} should have >= 3 matrix rows`);
    assert.ok(cs.investorPlaybooks.length >= 3, `${cs.id} should have >= 3 investor playbooks`);
    assert.ok(cs.verificationChecklist.length >= 4, `${cs.id} should have >= 4 checklist items`);
    assert.ok(cs.theoryDeepLinks.length >= 4, `${cs.id} should have >= 4 theory deep-links`);

    const deepLinkIds = cs.theoryDeepLinks.map((d) => d.theoryId);
    assert.deepEqual(
      deepLinkIds,
      cs.relatedTheoryIds,
      `${cs.id} theoryDeepLinks must stay in sync with relatedTheoryIds`
    );

    for (const link of cs.theoryDeepLinks) {
      assert.ok(allIds.has(link.theoryId), `case study missing theory ${link.theoryId}`);
      assert.ok(link.roleTag.trim().length > 0);
      assert.ok(link.applicationNote.trim().length > 15);
    }
  }
});

test('BEI decision simulator scenarios pair cleanly, validate all stages/choices, and score equity paths', () => {
  const allIds = new Set(ALL_INVESTMENT_THEORIES.map((t) => t.id));
  const caseIds = new Set(BEI_CASE_STUDIES.map((c) => c.id));
  const scenarioIds = new Set<string>();

  assert.equal(BEI_DECISION_SCENARIOS.length, 8);

  for (const sc of BEI_DECISION_SCENARIOS) {
    assert.ok(!scenarioIds.has(sc.id), `duplicate scenario id: ${sc.id}`);
    scenarioIds.add(sc.id);
    assert.ok(caseIds.has(sc.pairedCaseId), `missing pairedCaseId ${sc.pairedCaseId} in ${sc.id}`);
    assert.ok(sc.tickers.length >= 2);
    assert.ok(sc.bridgeRoute.to.startsWith('/'));
    if (sc.secondaryBridge) {
      assert.ok(sc.secondaryBridge.to.startsWith('/'));
    }
    assert.equal(sc.stages.length, 3, `${sc.id} must have 3 stages`);

    const optimalChoices: Record<string, string> = {};
    const trapChoices: Record<string, string> = {};

    for (const st of sc.stages) {
      assert.equal(st.choices.length, 4, `${sc.id}:${st.id} must have 4 choices`);
      const optimals = st.choices.filter((c) => c.outcome === 'optimal');
      assert.equal(optimals.length, 1, `${sc.id}:${st.id} must have exact 1 optimal choice`);
      const codes = new Set(st.choices.map((c) => c.code));
      assert.deepEqual(Array.from(codes).sort(), ['A', 'B', 'C', 'D']);

      for (const ch of st.choices) {
        assert.ok(allIds.has(ch.theoryId), `missing theory ${ch.theoryId} in ${sc.id}:${ch.id}`);
        assert.ok(ch.scores.valuation >= 0 && ch.scores.valuation <= 100);
        assert.ok(ch.scores.risk >= 0 && ch.scores.risk <= 100);
        assert.ok(ch.scores.behavior >= 0 && ch.scores.behavior <= 100);
      }

      optimalChoices[st.id] = optimals[0].id;
      const worst = [...st.choices].sort((a, b) => a.portfolioReturnPct - b.portfolioReturnPct)[0];
      trapChoices[st.id] = worst.id;
    }

    const optSummary = computeScenarioRunSummary(sc, optimalChoices);
    const trapSummary = computeScenarioRunSummary(sc, trapChoices);
    assert.equal(optSummary.isCompleted, true);
    assert.equal(optSummary.userEquitySeries.length, 4);
    assert.ok(optSummary.finalEquityIdr > trapSummary.finalEquityIdr);
    assert.ok(optSummary.compositeScore > trapSummary.compositeScore);
    assert.ok(optSummary.compositeScore >= 85 && optSummary.compositeScore <= 100);
  }

  // Test sequential state recording and reset helper
  const first = BEI_DECISION_SCENARIOS[0];
  let map = {};
  for (const st of first.stages) {
    const opt = st.choices.find((c) => c.outcome === 'optimal')!;
    map = recordScenarioChoiceProgress(first, map, st.id, opt.id);
  }
  assert.equal((map as Record<string, { completed: boolean }>)[first.id].completed, true);

  const cleared = resetScenarioRunProgress(first.id, map);
  assert.equal(first.id in cleared, false);
});

test('theory tutor store serializes bounded messages safely and merges local/cloud threads cleanly', () => {
  assert.equal(sanitizeTutorId('tutor thread @#$ 123'), 'tutorthread123');

  const bigMessages = Array.from({ length: 30 }, (_, idx) => ({
    id: `m-${idx}`,
    role: (idx % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
    content: `Pesan ke-${idx}: ${'analisis valuasi BEI '.repeat(120)}`,
    createdAtIso: `2026-12-23T06:${String(idx).padStart(2, '0')}:00.000Z`,
    model: 'gemini-4-hydrogen',
  }));

  const { messagesJson, keptMessages } = serializeTutorMessagesSafe(bigMessages);
  assert.ok(messagesJson.length <= 58_000);
  assert.ok(keptMessages.length <= 24 && keptMessages.length >= 1);

  const reparsed = parseTutorMessagesSafe(messagesJson);
  assert.equal(reparsed.length, keptMessages.length);
  assert.equal(reparsed[0].role, keptMessages[0].role);

  const localThread: TheoryTutorThread = {
    id: 'tutor-0001',
    theoryId: 'theory-0001',
    theoryCode: 'WR-0001',
    theoryTitle: 'Margin of Safety',
    symbol: 'BBCA',
    title: 'WR-0001 · BBCA',
    messages: [keptMessages[0]],
    updatedAtIso: '2026-12-23T06:10:00.000Z',
  };
  const newerCloudThread: TheoryTutorThread = {
    ...localThread,
    messages: [keptMessages[0], keptMessages[1]],
    updatedAtIso: '2026-12-23T06:20:00.000Z',
  };
  const secondCloudThread: TheoryTutorThread = {
    ...localThread,
    id: 'tutor-0002',
    symbol: 'ADRO',
    updatedAtIso: '2026-12-23T06:05:00.000Z',
  };

  const merged = mergeTutorThreads([localThread], [newerCloudThread, secondCloudThread]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].id, 'tutor-0001');
  assert.equal(merged[0].messages.length, 2);

  const upserted = upsertTutorThread(merged, {
    ...secondCloudThread,
    updatedAtIso: '2026-12-23T06:30:00.000Z',
  });
  assert.equal(upserted[0].id, 'tutor-0002');

  const afterRemove = removeTutorThread(upserted, 'tutor-0001');
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].id, 'tutor-0002');
});

test('portfolio clinic returns starter foundation guides on empty portfolio', () => {
  const res = evaluatePortfolioClinic({
    portfolio: null,
    stocks: [],
    masteredIds: [],
    clinicState: createEmptyClinicState(),
  });
  assert.equal(res.snapshot.isEmptyPortfolio, true);
  assert.equal(res.prescriptions.length, 3);
  assert.equal(res.counts.open, 3);
  assert.ok(res.prescriptions.every((p) => p.isStarterGuide === true));

  const theoryIds = new Set(ALL_INVESTMENT_THEORIES.map((t) => t.id));
  for (const p of res.prescriptions) {
    for (const ref of p.recommendedTheories) {
      assert.ok(theoryIds.has(ref.theoryId), `invalid clinic theoryId: ${ref.theoryId}`);
    }
  }
});

test('portfolio clinic detects concentration, drawdown, leverage, sector & corporate action rules and auto-resolves mastered theories', () => {
  const portfolio: ClinicPortfolioInput = {
    id: 'p-main',
    name: 'Portofolio Utama BEI',
    strategyType: 'CORE_VALUE',
    targets: [],
    transactions: [
      {
        id: 'tx-1',
        symbol: 'BBRI',
        txType: 'RIGHTS_ISSUE',
        txDate: '2026-01-10',
        units: 500,
        price: 4200,
        feeAmount: 0,
        taxAmount: 0,
      },
    ],
    summary: {
      cashBalance: 60_000_000,
      equityValue: 100_000_000,
      totalValue: 160_000_000,
      realizedPnl: 0,
      unrealizedPnl: -8_000_000,
      dividendIncome: 2_500_000,
      totalReturnPct: -5,
      holdings: [
        {
          symbol: 'BBRI',
          assetName: 'Bank Rakyat Indonesia',
          sectorName: 'Keuangan',
          units: 10_000,
          lots: 100,
          avgCost: 4800,
          costBasisTotal: 48_000_000,
          marketPrice: 5200,
          marketValue: 52_000_000,
          unrealizedPnl: 4_000_000,
          unrealizedPnlPct: 8.3,
          realizedPnl: 0,
          dividendReceived: 2_500_000,
          yieldOnCostPct: 5.2,
          weightPct: 52,
          fifoLots: [],
        },
        {
          symbol: 'ADRO',
          assetName: 'Alamtri Resources Indonesia',
          sectorName: 'Energi',
          units: 10_000,
          lots: 100,
          avgCost: 3000,
          costBasisTotal: 30_000_000,
          marketPrice: 2100,
          marketValue: 21_000_000,
          unrealizedPnl: -9_000_000,
          unrealizedPnlPct: -30,
          realizedPnl: 0,
          dividendReceived: 0,
          yieldOnCostPct: 0,
          weightPct: 21,
          fifoLots: [],
        },
        {
          symbol: 'WIKA',
          assetName: 'Wijaya Karya',
          sectorName: 'Infrastruktur',
          units: 50_000,
          lots: 500,
          avgCost: 600,
          costBasisTotal: 30_000_000,
          marketPrice: 540,
          marketValue: 27_000_000,
          unrealizedPnl: -3_000_000,
          unrealizedPnlPct: -10,
          realizedPnl: 0,
          dividendReceived: 0,
          yieldOnCostPct: 0,
          weightPct: 27,
          fifoLots: [],
        },
      ],
    },
  };

  const stocks: ClinicStockInput[] = [
    {
      symbol: 'BBRI',
      sector: 'Keuangan',
      fundamentals: { per: 12.1, pbv: 2.3, der: 5.8, dividendYieldPct: 6.4, payoutRatioPct: 80 },
      technicals: { rsi14: 54, deathCross: false },
    },
    {
      symbol: 'ADRO',
      sector: 'Energi',
      fundamentals: { per: 4.5, pbv: 1.1, der: 0.4, dividendYieldPct: 7.5, payoutRatioPct: 65 },
      technicals: { rsi14: 28, deathCross: true },
    },
    {
      symbol: 'WIKA',
      sector: 'Infrastruktur',
      fundamentals: { per: -12, pbv: 1.8, der: 2.9, dividendYieldPct: 0, payoutRatioPct: 0 },
      technicals: { rsi14: 38, deathCross: false },
    },
  ];

  const eval1 = evaluatePortfolioClinic({
    portfolio,
    stocks,
    masteredIds: [],
    clinicState: createEmptyClinicState(),
  });

  const ruleIds = new Set(eval1.prescriptions.map((p) => p.ruleId));
  assert.ok(ruleIds.has('single-stock-concentration'));
  assert.ok(ruleIds.has('sector-concentration'));
  assert.ok(ruleIds.has('low-diversification-count'));
  assert.ok(ruleIds.has('deep-drawdown-loss-aversion'));
  assert.ok(ruleIds.has('high-leverage-solvency-risk'));
  assert.ok(ruleIds.has('banking-interest-rate-exposure'));
  assert.ok(ruleIds.has('commodity-cyclical-exposure'));
  assert.ok(ruleIds.has('dividend-trap-payout-check'));
  assert.ok(ruleIds.has('cash-drag-idle-capital'));
  assert.ok(ruleIds.has('corporate-action-dilution-check'));

  const theoryIds = new Set(ALL_INVESTMENT_THEORIES.map((t) => t.id));
  const scenarioIds = new Set(BEI_DECISION_SCENARIOS.map((s) => s.id));
  const caseIds = new Set(BEI_CASE_STUDIES.map((c) => c.id));
  for (const p of eval1.prescriptions) {
    assert.ok(p.recommendedTheories.length >= 2);
    for (const ref of p.recommendedTheories) {
      assert.ok(theoryIds.has(ref.theoryId), `invalid theoryId ${ref.theoryId} in ${p.ruleId}`);
    }
    if (p.relatedScenarioId) {
      assert.ok(scenarioIds.has(p.relatedScenarioId), `invalid scenario ${p.relatedScenarioId}`);
    }
    if (p.relatedCaseId) {
      assert.ok(caseIds.has(p.relatedCaseId), `invalid case ${p.relatedCaseId}`);
    }
  }

  // Mastering all recommended theories on single-stock-concentration resolves it automatically
  const concRule = eval1.prescriptions.find((p) => p.ruleId === 'single-stock-concentration')!;
  const evalMastered = evaluatePortfolioClinic({
    portfolio,
    stocks,
    masteredIds: concRule.recommendedTheories.map((r) => r.theoryId),
    clinicState: createEmptyClinicState(),
  });
  const concAfter = evalMastered.prescriptions.find((p) => p.ruleId === 'single-stock-concentration')!;
  assert.equal(concAfter.allTheoriesMastered, true);
  assert.equal(concAfter.isCompleted, true);
});

test('clinic triage persistence serializes safely and merges local/cloud by latest timestamp', () => {
  let local = createEmptyClinicState();
  local = updateClinicEntry(
    local,
    'single-stock-concentration',
    { status: 'resolved', note: 'Sudah trim BBCA 10%' },
    '2026-12-23T06:00:00.000Z'
  );
  local = updateClinicEntry(
    local,
    'cash-drag-idle-capital',
    { status: 'open', note: 'Cicil ke SBN & blue chip' },
    '2026-12-23T06:30:00.000Z'
  );

  let cloud = createEmptyClinicState();
  cloud = updateClinicEntry(
    cloud,
    'single-stock-concentration',
    { status: 'open', note: 'Catatan lama di cloud' },
    '2026-12-23T05:00:00.000Z'
  );
  cloud = updateClinicEntry(
    cloud,
    'sector-concentration',
    { status: 'dismissed', note: 'Sengaja fokus keuangan' },
    '2026-12-23T06:45:00.000Z'
  );

  const merged = mergeTheoryClinicStates(local, cloud);
  assert.equal(merged.entries['single-stock-concentration'].status, 'resolved');
  assert.equal(merged.entries['cash-drag-idle-capital'].note, 'Cicil ke SBN & blue chip');
  assert.equal(merged.entries['sector-concentration'].status, 'dismissed');

  const { entriesJson, entryCount } = serializeClinicEntriesSafe(merged.entries);
  assert.equal(entryCount, 3);
  const parsed = parseClinicEntriesSafe(entriesJson);
  assert.equal(parsed['sector-concentration'].status, 'dismissed');
});


