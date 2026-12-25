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
import {
  CONCEPT_ANCHOR_CATALOG,
  CONCEPT_RELATION_EDGES,
  FINANCE_FAMILY_CATALOG,
  buildDomainMatrixData,
  classifyCorrelation,
  createDefaultConceptMapState,
  filterConceptEdges,
  formatConceptSynthesisMarkdown,
  getConceptAnchorList,
  getConceptNeighborhood,
  getDomainFinanceFamily,
  matchesConceptFilters,
  togglePinnedConceptEdge,
  updateConceptSynthesisNote,
} from './theoryConceptMap.ts';
import {
  PHENOMENON_LAB_SCENARIOS,
  computeDynamicTimelineSeries,
  computeIdxAraArbLimits,
  computeIdxTickSize,
  computePhenomenonRunSummary,
  createDefaultPhenomenonLabState,
  recordPhenomenonDecision,
  resetPhenomenonScenario,
  updatePhenomenonReflection,
  updatePhenomenonSandboxParams,
} from './theoryPhenomenonLab.ts';
import {
  PATTERN_BIAS_CASES,
  createDefaultPatternLabState,
  recordPatternGuess,
  resetPatternCase,
  runPatternBehavioralMonteCarlo,
  togglePatternRevealOnly,
  updatePatternReflection,
  updatePatternSliderParams,
} from './theoryPatternBiasLab.ts';
import {
  BUBBLE_CYCLE_SCENARIOS,
  computeBubbleDuelRunSummary,
  createDefaultBubbleLabState,
  recordBubbleDecision,
  resetBubbleScenario,
  updateBubblePlayhead,
  updateBubbleReflection,
  updateBubbleSandboxParams,
} from './theoryBubbleCycleLab.ts';
import {
  ANATOMY_PHENOMENON_CASES,
  createDefaultAnatomyLabState,
  recordAnatomyActionChoice,
  resetAnatomyCase,
  setAnatomyActiveCausalStep,
  simulateAnatomyActionImpact,
  toggleAnatomyPlaybookItem,
  updateAnatomyImpactParams,
  updateAnatomyReflection,
} from './theoryAnatomyLab.ts';
import {
  EARNINGS_ANOMALY_CASES,
  computeEarningsAnomalySimulation,
  createDefaultEarningsLabState,
  recordEarningsActionChoice,
  resetEarningsCase,
  updateEarningsParams,
  updateEarningsPlayhead,
  updateEarningsReflection,
} from './theoryEarningsAnomalyLab.ts';
import {
  SECTOR_ROTATION_SCENARIOS,
  classifyRotationQuadrant,
  computeSectorRotationSimulation,
  createDefaultSectorRotationLabState,
  recordRotationActionChoice,
  resetRotationScenario,
  updateRotationFocusedSector,
  updateRotationParams,
  updateRotationPlayhead,
  updateRotationReflection,
} from './theorySectorRotationLab.ts';
import {
  VALUE_TRAP_CASES,
  computeValueTrapSimulation,
  createDefaultValueTrapLabState,
  recordValueTrapActionChoice,
  resetValueTrapCase,
  setValueTrapCausalStep,
  updateValueTrapParams,
  updateValueTrapReflection,
} from './theoryValueTrapLab.ts';
import {
  CORRELATION_CRISIS_SCENARIOS,
  computeAverageOffDiagCorr,
  computeCorrelationCrisisSimulation,
  computeEffectiveIndependentBets,
  createDefaultCorrelationCrisisLabState,
  recordCorrelationActionChoice,
  resetCorrelationScenario,
  setCorrelationMatrixMode,
  setCorrelationTransmissionStep,
  updateCorrelationParams,
  updateCorrelationReflection,
} from './theoryCorrelationCrisisLab.ts';
import {
  CORPORATE_ACTION_SCENARIOS,
  computeCorporateActionRunSummary,
  computeOrderSlippagePct,
  createDefaultCorporateActionLabState,
  recordCorporateActionDecision,
  resetCorporateActionScenario,
  updateCorporateActionParams,
  updateCorporateActionPlayhead,
  updateCorporateActionReflection,
} from './theoryCorporateActionLab.ts';
import {
  INITIAL_CAPITAL_IDR,
  OVERTRADING_SCENARIOS,
  computeOvertradingSimulation,
  createDefaultOvertradingLabState,
  recordOvertradingActionChoice,
  resetOvertradingScenario,
  setOvertradingCascadeStep,
  updateOvertradingParams,
  updateOvertradingReflection,
} from './theoryOvertradingLab.ts';
import {
  ORDERBOOK_SCENARIOS,
  computeOrderbookSimulation,
  createDefaultOrderbookLabState,
  recordOrderbookActionChoice,
  resetOrderbookScenario,
  setOrderbookCausalStep,
  updateOrderbookParams,
  updateOrderbookReflection,
} from './theoryOrderbookLab.ts';
import {
  SENTIMENT_BANDAR_SCENARIOS,
  computeSentimentBandarSummary,
  createDefaultSentimentBandarLabState,
  recordSentimentBandarDecision,
  resetSentimentBandarScenario,
  setSentimentBandarCausalStep,
  setSentimentBandarPlayhead,
  updateSentimentBandarParams,
  updateSentimentBandarReflection,
} from './theorySentimentBandarLab.ts';
import {
  ARBITRAGE_SCENARIOS,
  computeArbitrageSummary,
  createDefaultArbitrageLabState,
  recordArbitrageDecision,
  resetArbitrageScenario,
  setArbitrageCausalStep,
  setArbitragePlayhead,
  updateArbitrageParams,
  updateArbitrageReflection,
} from './theoryArbitrageLab.ts';
import {
  ACCUMULATION_SCENARIOS,
  computeAccumulationSummary,
  createDefaultAccumulationLabState,
  recordAccumulationDecision,
  resetAccumulationScenario,
  setAccumulationCausalStep,
  setAccumulationPlayhead,
  updateAccumulationParams,
  updateAccumulationReflection,
} from './theoryAccumulationLab.ts';
import {
  IPO_LOCKUP_SCENARIOS,
  computeIpoLockupSummary,
  createDefaultIpoLockupLabState,
  recordIpoLockupDecision,
  resetIpoLockupScenario,
  setIpoLockupCausalStep,
  setIpoLockupPlayhead,
  updateIpoLockupParams,
  updateIpoLockupReflection,
} from './theoryIpoLockupLab.ts';
import {
  CYCLICAL_VALUATION_SCENARIOS,
  computeCyclicalValuationSummary,
  createDefaultCyclicalValuationLabState,
  recordCyclicalDecision,
  resetCyclicalScenario,
  setCyclicalCausalStep,
  setCyclicalPlayhead,
  updateCyclicalParams,
  updateCyclicalReflection,
} from './theoryCyclicalValuationLab.ts';
import {
  FORCED_SELL_EQUITY_THRESHOLD_PCT,
  MARGIN_CALL_EQUITY_THRESHOLD_PCT,
  MARGIN_CALL_SCENARIOS,
  computeMarginCallSummary,
  createDefaultMarginCallLabState,
  recordMarginDecision,
  resetMarginScenario,
  setMarginCausalStep,
  setMarginPlayhead,
  updateMarginParams,
  updateMarginReflection,
} from './theoryMarginCallLab.ts';
import {
  CROSS_LIQUIDITY_SCENARIOS,
  computeCrossLiquiditySummary,
  createDefaultCrossLiquidityLabState,
  recordCrossLiquidityDecision,
  resetCrossLiquidityScenario,
  setCrossLiquidityCausalStep,
  setCrossLiquidityPlayhead,
  updateCrossLiquidityParams,
  updateCrossLiquidityReflection,
} from './theoryCrossLiquidityLab.ts';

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

test('concept map anchors and relation edges match catalog IDs, domains, and case studies', () => {
  const theoryById = new Map(ALL_INVESTMENT_THEORIES.map((t) => [t.id, t]));
  const caseIds = new Set(BEI_CASE_STUDIES.map((c) => c.id));

  const anchors = getConceptAnchorList();
  assert.ok(anchors.length >= 40);

  for (const anchor of anchors) {
    const real = theoryById.get(anchor.theoryId);
    assert.ok(real, `Missing theory in CONCEPT_ANCHOR_CATALOG: ${anchor.theoryId}`);
    assert.equal(
      real.domainId,
      anchor.domainId,
      `Domain mismatch for ${anchor.theoryId}: expected ${real.domainId}, got ${anchor.domainId}`
    );
  }

  const edgeIds = new Set<string>();
  assert.ok(CONCEPT_RELATION_EDGES.length >= 25);

  for (const edge of CONCEPT_RELATION_EDGES) {
    assert.ok(!edgeIds.has(edge.id), `Duplicate edge id: ${edge.id}`);
    edgeIds.add(edge.id);
    assert.notEqual(edge.sourceTheoryId, edge.targetTheoryId, `Self-loop edge: ${edge.id}`);
    assert.ok(CONCEPT_ANCHOR_CATALOG[edge.sourceTheoryId], `Missing source anchor: ${edge.sourceTheoryId}`);
    assert.ok(CONCEPT_ANCHOR_CATALOG[edge.targetTheoryId], `Missing target anchor: ${edge.targetTheoryId}`);
    assert.ok(theoryById.has(edge.sourceTheoryId), `Missing source theory: ${edge.sourceTheoryId}`);
    assert.ok(theoryById.has(edge.targetTheoryId), `Missing target theory: ${edge.targetTheoryId}`);
    if (edge.relatedCaseId) {
      assert.ok(caseIds.has(edge.relatedCaseId), `Missing relatedCaseId ${edge.relatedCaseId} on ${edge.id}`);
    }
  }
});

test('concept map neighborhood, symmetrical matrix, local notes, pinning, and markdown export work properly', () => {
  // Margin of Safety (theory-0001) has multiple incoming & outgoing bridges
  const mosNeighbors = getConceptNeighborhood('theory-0001', 'all');
  assert.ok(mosNeighbors.length >= 4);
  const mosBeiOnly = getConceptNeighborhood('theory-0001', 'bei_application');
  assert.ok(mosBeiOnly.length >= 1);
  assert.ok(mosBeiOnly.every((n) => n.edge.relationType === 'bei_application'));

  // Symmetrical cross-domain matrix
  const matrixAll = buildDomainMatrixData('all');
  assert.ok(matrixAll.domains.length >= 10);
  assert.ok(matrixAll.maxCount >= 1);
  const dcfCellAB = matrixAll.cells.find(
    (c) => c.rowDomainId === 'corporate-valuation' && c.colDomainId === 'value-fundamental'
  );
  const dcfCellBA = matrixAll.cells.find(
    (c) => c.rowDomainId === 'value-fundamental' && c.colDomainId === 'corporate-valuation'
  );
  assert.ok(dcfCellAB && dcfCellBA);
  assert.equal(dcfCellAB.count, dcfCellBA.count);
  assert.ok(dcfCellAB.count >= 2);

  // Search filtering
  const filteredDcf = filterConceptEdges(CONCEPT_RELATION_EDGES, 'BBRI', 'all');
  assert.ok(filteredDcf.some((e) => e.id === 'edge-dcf-to-mos'));

  // Pinning & synthesis notes stay bounded and export clean Markdown
  let state = createDefaultConceptMapState();
  state = togglePinnedConceptEdge(state, 'edge-dcf-to-mos', '2026-12-24T08:00:00.000Z');
  assert.deepEqual(state.pinnedEdgeIds, ['edge-dcf-to-mos']);

  const longNote = '  Pakai DCF dulu baru MoS 25%. '.repeat(30);
  state = updateConceptSynthesisNote(state, 'edge-dcf-to-mos', longNote, '2026-12-24T08:05:00.000Z');
  assert.ok(state.synthesisNotesByEdgeId['edge-dcf-to-mos'].length <= 400);

  const md = formatConceptSynthesisMarkdown(state);
  assert.match(md, /Catatan Sintesis Peta Konsep Hub Teori WealthRio/);
  assert.match(md, /Discounted Cash Flow/);
  assert.match(md, /Margin of Safety/);

  state = updateConceptSynthesisNote(state, 'edge-dcf-to-mos', '   ', '2026-12-24T08:06:00.000Z');
  assert.equal('edge-dcf-to-mos' in state.synthesisNotesByEdgeId, false);

  state = togglePinnedConceptEdge(state, 'edge-dcf-to-mos', '2026-12-24T08:07:00.000Z');
  assert.deepEqual(state.pinnedEdgeIds, []);
});

test('concept map covers all 40 domains across finance families and filters matrix by quantitative correlation & discipline family', () => {
  // 1. All 40 domains belong to exactly one Finance Discipline Family
  const familyAssignedDomains = FINANCE_FAMILY_CATALOG.flatMap((f) => f.domainIds);
  assert.equal(familyAssignedDomains.length, 40);
  assert.equal(new Set(familyAssignedDomains).size, 40);
  for (const dom of THEORY_DOMAIN_SUMMARIES) {
    const fam = getDomainFinanceFamily(dom.id);
    assert.ok(fam.domainIds.includes(dom.id), `Domain ${dom.id} missing from family mapping`);
  }

  // 2. Every edge carries finite correlationScore in [-1, 1] and method note
  for (const edge of CONCEPT_RELATION_EDGES) {
    assert.ok(
      Number.isFinite(edge.correlationScore) &&
        edge.correlationScore >= -1 &&
        edge.correlationScore <= 1 &&
        edge.correlationScore !== 0,
      `Invalid correlationScore on ${edge.id}: ${edge.correlationScore}`
    );
    assert.ok(edge.correlationMethodNote.trim().length > 10, `Missing correlationMethodNote on ${edge.id}`);
  }

  assert.equal(classifyCorrelation(0.86).tier, 'strong_positive');
  assert.equal(classifyCorrelation(0.64).tier, 'moderate_positive');
  assert.equal(classifyCorrelation(-0.63).tier, 'moderate_inverse');
  assert.equal(classifyCorrelation(-0.84).tier, 'strong_inverse');

  // 3. Matrix correlation presets & minAbsCorrelation filtering
  const strongOnly = buildDomainMatrixData({ correlationPreset: 'strong' });
  assert.ok(strongOnly.totalMatchingEdges >= 8);
  assert.ok(strongOnly.avgAbsCorrelation >= 0.75);
  for (const cell of strongOnly.cells) {
    for (const edge of cell.edges) {
      assert.ok(Math.abs(edge.correlationScore) >= 0.75);
    }
  }

  const inverseOnly = buildDomainMatrixData({ correlationPreset: 'inverse' });
  assert.ok(inverseOnly.totalMatchingEdges >= 5);
  for (const cell of inverseOnly.cells) {
    if (cell.count > 0) {
      assert.ok(cell.avgCorrelation !== null && cell.avgCorrelation < 0);
      assert.equal(cell.dominantDirection, 'negative');
    }
  }

  const min85 = buildDomainMatrixData({ minAbsCorrelation: 0.85 });
  assert.ok(min85.totalMatchingEdges >= 3);
  assert.ok(
    min85.cells.every((c) => c.edges.every((e) => Math.abs(e.correlationScore) >= 0.85))
  );

  // 4. Finance family connected vs internal scope filtering
  const famConnected = buildDomainMatrixData({
    familyFilter: 'fundamental-valuation',
    familyScope: 'connected',
  });
  const famInternal = buildDomainMatrixData({
    familyFilter: 'fundamental-valuation',
    familyScope: 'internal',
  });
  assert.ok(famConnected.totalMatchingEdges > famInternal.totalMatchingEdges);
  assert.ok(famInternal.totalMatchingEdges >= 5);
  assert.ok(famInternal.domains.every((d) => d.familyId === 'fundamental-valuation'));

  assert.equal(
    matchesConceptFilters(CONCEPT_RELATION_EDGES[0], {
      familyFilter: 'fundamental-valuation',
      familyScope: 'internal',
      minAbsCorrelation: 0.85,
    }),
    true
  );
});

test('phenomenon lab validates BEI tick rules, FCA/ARA/ARB dynamics, linked theories, and real-time decision equity runs', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  // 1. Validate BEI 5-tier price tick fractions and ARA/ARB limits
  assert.equal(computeIdxTickSize(120), 1);
  assert.equal(computeIdxTickSize(320), 2);
  assert.equal(computeIdxTickSize(1850), 5);
  assert.equal(computeIdxTickSize(2400), 10);
  assert.equal(computeIdxTickSize(5200), 25);

  const symLimits = computeIdxAraArbLimits(1000, {
    araArbRegime: 'symmetrical',
    fcaEnabled: false,
    foreignFlowMultiplier: 1,
    retailFomoIntensity: 'normal',
  });
  assert.equal(symLimits.araPct, 0.25);
  assert.equal(symLimits.arbPct, 0.25);

  const asymLimits = computeIdxAraArbLimits(1000, {
    araArbRegime: 'asymmetrical',
    fcaEnabled: false,
    foreignFlowMultiplier: 1,
    retailFomoIntensity: 'normal',
  });
  assert.equal(asymLimits.arbPct, 0.07);
  assert.ok(asymLimits.arbLimit > symLimits.arbLimit);

  const fcaLimits = computeIdxAraArbLimits(120, {
    araArbRegime: 'symmetrical',
    fcaEnabled: true,
    foreignFlowMultiplier: 1,
    retailFomoIntensity: 'normal',
  });
  assert.equal(fcaLimits.araPct, 0.1);
  assert.equal(fcaLimits.arbPct, 0.1);

  // 2. Every scenario, checkpoint, and option links to real loaded theories
  assert.equal(PHENOMENON_LAB_SCENARIOS.length, 4);
  for (const sc of PHENOMENON_LAB_SCENARIOS) {
    assert.ok(sc.sessions.length >= 15, `Scenario ${sc.id} too short`);
    assert.equal(sc.checkpoints.length, 3, `Scenario ${sc.id} must have 3 checkpoints`);
    for (const tid of sc.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${sc.id} references unknown theory ${tid}`);
    }
    for (const cp of sc.checkpoints) {
      assert.ok(theoryById.has(cp.linkedTheoryId), `Checkpoint ${cp.id} unknown theory ${cp.linkedTheoryId}`);
      assert.equal(cp.options.length, 4);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.theoryId), `Option ${opt.id} unknown theory ${opt.theoryId}`);
      }
    }
  }

  // 3. Sandbox regulatory toggles dynamically alter timeline series & liquidity risk
  const araScenario = PHENOMENON_LAB_SCENARIOS[1];
  const simSym = computeDynamicTimelineSeries(araScenario, {
    araArbRegime: 'symmetrical',
    fcaEnabled: false,
    foreignFlowMultiplier: 1,
    retailFomoIntensity: 'normal',
  });
  const simFca = computeDynamicTimelineSeries(araScenario, {
    araArbRegime: 'symmetrical',
    fcaEnabled: true,
    foreignFlowMultiplier: 1.5,
    retailFomoIntensity: 'high',
  });
  assert.notEqual(simSym[3].araLimit, simFca[3].araLimit);
  assert.ok(simFca.every((p) => p.liquidityLockRisk === 'tinggi'));

  // 4. Local state progression & optimal decision outperforms behavioral trap
  const accumScenario = PHENOMENON_LAB_SCENARIOS[0];
  let labState = createDefaultPhenomenonLabState();
  for (const cp of accumScenario.checkpoints) {
    const optChoice = cp.options.find((o) => o.outcome === 'optimal')!;
    labState = recordPhenomenonDecision(labState, accumScenario.id, cp.id, optChoice.id);
  }
  labState = updatePhenomenonSandboxParams(labState, accumScenario.id, { foreignFlowMultiplier: 1.5 });
  labState = updatePhenomenonReflection(labState, accumScenario.id, 'Perhatikan divergensi CVD dan Foreign Net Buy');

  const optimalRun = computePhenomenonRunSummary(
    accumScenario,
    accumScenario.defaultParams,
    labState.experiments[accumScenario.id].decisionsByCheckpointId
  );
  assert.equal(optimalRun.isCompleted, true);
  assert.ok(optimalRun.scores.composite >= 90);

  const trapDecisions = Object.fromEntries(
    accumScenario.checkpoints.map((cp) => [
      cp.id,
      (cp.options.find((o) => o.outcome === 'trap') ?? cp.options[1]).id,
    ])
  );
  const trapRun = computePhenomenonRunSummary(
    accumScenario,
    accumScenario.defaultParams,
    trapDecisions
  );
  assert.ok(optimalRun.finalUserEquityIdr > trapRun.finalUserEquityIdr);

  labState = resetPhenomenonScenario(labState, accumScenario.id);
  assert.deepEqual(labState.experiments[accumScenario.id].decisionsByCheckpointId, {});
  assert.equal(labState.experiments[accumScenario.id].reflectionNote, '');
});

test('pattern & cognitive bias lab validates blind cases, Monte Carlo percentile ordering, behavioral penalty gap, and streak persistence', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(PATTERN_BIAS_CASES.length, 5);
  for (const c of PATTERN_BIAS_CASES) {
    assert.equal(c.maskedBars.length, 14, `Case ${c.id} maskedBars length`);
    assert.equal(c.revealedBars.length, 12, `Case ${c.id} revealedBars length`);
    assert.equal(c.options.length, 4, `Case ${c.id} must have 4 options`);
    const correctOpts = c.options.filter((o) => o.isCorrect);
    assert.equal(correctOpts.length, 1, `Case ${c.id} must have exactly 1 correct option`);

    for (const tid of c.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Case ${c.id} unknown relatedTheoryId ${tid}`);
    }
    for (const opt of c.options) {
      assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown linkedTheoryId ${opt.linkedTheoryId}`);
    }
  }

  // Deterministic Monte Carlo percentile ordering & behavioral gap
  const springCase = PATTERN_BIAS_CASES[0];
  const baseMc = runPatternBehavioralMonteCarlo(springCase, springCase.defaultParams, 120);
  const baseMcRepeat = runPatternBehavioralMonteCarlo(springCase, springCase.defaultParams, 120);
  assert.deepEqual(baseMc.percentiles, baseMcRepeat.percentiles);

  assert.equal(baseMc.percentiles.length, 12);
  for (const step of baseMc.percentiles) {
    assert.ok(step.p10 <= step.p25);
    assert.ok(step.p25 <= step.p50);
    assert.ok(step.p50 <= step.p75);
    assert.ok(step.p75 <= step.p90);
  }

  // High FOMO + high Loss Aversion lambda widens the behavioral penalty gap vs disciplined account
  const highBiasMc = runPatternBehavioralMonteCarlo(
    springCase,
    {
      ...springCase.defaultParams,
      fomoDriftBias: 95,
      lossAversionLambda: 3.1,
    },
    120
  );
  assert.ok(
    highBiasMc.behavioralGapPct > baseMc.behavioralGapPct,
    `Expected higher FOMO/lambda to widen gap (${highBiasMc.behavioralGapPct} vs ${baseMc.behavioralGapPct})`
  );

  // Reseed changes stochastic sample trajectories
  const reseededMc = runPatternBehavioralMonteCarlo(
    springCase,
    { ...springCase.defaultParams, simulationSeed: 999 },
    120
  );
  assert.notDeepEqual(reseededMc.samplePaths[0], baseMc.samplePaths[0]);

  // Streak & local state helpers
  let pState = createDefaultPatternLabState();
  const c0Correct = PATTERN_BIAS_CASES[0].options.find((o) => o.isCorrect)!;
  const c1Correct = PATTERN_BIAS_CASES[1].options.find((o) => o.isCorrect)!;
  pState = recordPatternGuess(pState, PATTERN_BIAS_CASES[0].id, c0Correct.id);
  pState = recordPatternGuess(pState, PATTERN_BIAS_CASES[1].id, c1Correct.id);
  assert.equal(pState.stats.totalAttempted, 2);
  assert.equal(pState.stats.correctCount, 2);
  assert.equal(pState.stats.currentStreak, 2);
  assert.equal(pState.stats.bestStreak, 2);

  pState = updatePatternSliderParams(pState, PATTERN_BIAS_CASES[0].id, { volatilityPct: 4.5 });
  assert.equal(pState.cases[PATTERN_BIAS_CASES[0].id].params.volatilityPct, 4.5);

  pState = updatePatternReflection(pState, PATTERN_BIAS_CASES[0].id, 'Perhatikan volume B12 saat spring.');
  assert.equal(pState.cases[PATTERN_BIAS_CASES[0].id].reflectionNote, 'Perhatikan volume B12 saat spring.');

  pState = togglePatternRevealOnly(pState, PATTERN_BIAS_CASES[2].id, true);
  assert.equal(pState.cases[PATTERN_BIAS_CASES[2].id].revealed, true);

  pState = resetPatternCase(pState, PATTERN_BIAS_CASES[0].id);
  assert.equal(pState.cases[PATTERN_BIAS_CASES[0].id].revealed, false);
  assert.equal(pState.stats.totalAttempted, 1);
});

test('bubble cycle & panic selling simulator validates scenarios, real theory IDs, Contrarian vs Herd duel divergence, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(BUBBLE_CYCLE_SCENARIOS.length, 4);
  for (const sc of BUBBLE_CYCLE_SCENARIOS) {
    assert.equal(sc.periods.length, 18, `Scenario ${sc.id} must have 18 periods`);
    assert.equal(sc.checkpoints.length, 4, `Scenario ${sc.id} must have 4 checkpoints`);

    for (const tid of sc.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${sc.id} unknown relatedTheoryId ${tid}`);
    }
    for (const cp of sc.checkpoints) {
      assert.ok(theoryById.has(cp.linkedTheoryId), `Checkpoint ${cp.id} unknown linkedTheoryId ${cp.linkedTheoryId}`);
      assert.equal(cp.options.length, 4, `Checkpoint ${cp.id} must have 4 options`);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.theoryId), `Option ${opt.id} unknown theoryId ${opt.theoryId}`);
      }
    }
  }

  // Verify Contrarian outperforms Herd/Momentum across full bubble-bust cycle and avoids severe drawdown
  const techScenario = BUBBLE_CYCLE_SCENARIOS[0];
  const baseDuel = computeBubbleDuelRunSummary(techScenario, techScenario.defaultParams, {});
  assert.equal(baseDuel.simulatedPeriods.length, 18);
  assert.ok(
    baseDuel.contrarian.finalEquityIdr > baseDuel.momentum.finalEquityIdr,
    `Expected Contrarian (${baseDuel.contrarian.finalEquityIdr}) to beat Herd (${baseDuel.momentum.finalEquityIdr}) across full bubble-bust`
  );
  assert.ok(
    baseDuel.contrarian.maxDrawdownPct < baseDuel.momentum.maxDrawdownPct,
    `Expected Contrarian drawdown (${baseDuel.contrarian.maxDrawdownPct}%) < Herd drawdown (${baseDuel.momentum.maxDrawdownPct}%)`
  );

  // Higher herding sensitivity & leverage increases euphoria overshoot and widens Contrarian edge / herd drawdown
  const extremeDuel = computeBubbleDuelRunSummary(
    techScenario,
    {
      herdingSensitivityPct: 95,
      marketLeverageRatio: 2.8,
      contrarianRebalanceBandPct: 25,
    },
    {}
  );
  assert.ok(
    extremeDuel.momentum.maxDrawdownPct > baseDuel.momentum.maxDrawdownPct,
    `Expected higher leverage/herding to deepen Herd drawdown (${extremeDuel.momentum.maxDrawdownPct}% vs ${baseDuel.momentum.maxDrawdownPct}%)`
  );

  // Optimal player decisions vs trap player decisions
  let bState = createDefaultBubbleLabState();
  for (const cp of techScenario.checkpoints) {
    const optChoice = cp.options.find((o) => o.outcome === 'optimal')!;
    bState = recordBubbleDecision(bState, techScenario.id, cp.id, optChoice.id);
  }
  const optimalPlayerRun = computeBubbleDuelRunSummary(
    techScenario,
    techScenario.defaultParams,
    bState.scenarios[techScenario.id].decisionsByCheckpointId
  );
  assert.equal(optimalPlayerRun.isCompleted, true);
  assert.equal(optimalPlayerRun.resilienceScore, 100);

  const trapMap = Object.fromEntries(
    techScenario.checkpoints.map((cp) => [
      cp.id,
      (cp.options.find((o) => o.outcome === 'trap') ?? cp.options[0]).id,
    ])
  );
  const trapPlayerRun = computeBubbleDuelRunSummary(techScenario, techScenario.defaultParams, trapMap);
  assert.ok(optimalPlayerRun.player.finalEquityIdr > trapPlayerRun.player.finalEquityIdr);
  assert.ok(optimalPlayerRun.resilienceScore > trapPlayerRun.resilienceScore);

  // Playhead, sliders, reflection clamping & reset helpers
  bState = updateBubblePlayhead(bState, techScenario.id, 11);
  assert.equal(bState.scenarios[techScenario.id].playheadIndex, 11);

  bState = updateBubbleSandboxParams(bState, techScenario.id, { marketLeverageRatio: 2.6 });
  assert.equal(bState.scenarios[techScenario.id].sandboxParams.marketLeverageRatio, 2.6);

  bState = updateBubbleReflection(bState, techScenario.id, 'Kontrarian menjaga kas saat euforia P09.');
  assert.equal(
    bState.scenarios[techScenario.id].reflectionNote,
    'Kontrarian menjaga kas saat euforia P09.'
  );

  bState = resetBubbleScenario(bState, techScenario.id);
  assert.deepEqual(bState.scenarios[techScenario.id].decisionsByCheckpointId, {});
  assert.equal(bState.scenarios[techScenario.id].playheadIndex, 4);
  assert.equal(bState.scenarios[techScenario.id].reflectionNote, '');
});

test('phenomenon anatomy lab validates 5 causal cases, real theory IDs, action impact sensitivity, and playbook checklist persistence', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(ANATOMY_PHENOMENON_CASES.length, 5);
  for (const c of ANATOMY_PHENOMENON_CASES) {
    assert.equal(c.bars.length, 14, `Anatomy case ${c.id} must have 14 bars`);
    assert.equal(c.causalSteps.length, 4, `Anatomy case ${c.id} must have 4 causal steps`);
    assert.equal(c.actions.length, 4, `Anatomy case ${c.id} must have 4 actions`);
    assert.equal(c.playbookChecklist.length, 4, `Anatomy case ${c.id} must have 4 playbook items`);

    for (const tid of c.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Case ${c.id} unknown relatedTheoryId ${tid}`);
    }
    for (const step of c.causalSteps) {
      assert.ok(theoryById.has(step.linkedTheoryId), `Causal step ${step.id} unknown theoryId ${step.linkedTheoryId}`);
      assert.ok(step.highlightBarStart >= 1 && step.highlightBarEnd <= 14 && step.highlightBarStart <= step.highlightBarEnd);
    }
    for (const act of c.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
      assert.equal(act.impactProfile.baseForwardTrajectoryPct.length, 10);
    }
  }

  // Action impact comparison: optimal playbook vs impulsive trap, and sensitivity to thin liquidity + high emotion
  const squeezeCase = ANATOMY_PHENOMENON_CASES[0];
  const optAct = squeezeCase.actions.find((a) => a.outcome === 'optimal')!;
  const trapAct = squeezeCase.actions.find((a) => a.outcome === 'trap')!;

  const optImpact = simulateAnatomyActionImpact(squeezeCase, optAct.id, squeezeCase.defaultImpactParams);
  const trapImpact = simulateAnatomyActionImpact(squeezeCase, trapAct.id, squeezeCase.defaultImpactParams);
  assert.ok(optImpact.netReturnPct > trapImpact.netReturnPct);
  assert.ok(optImpact.slippageCostPct < trapImpact.slippageCostPct);
  assert.ok(optImpact.playbookEdgePct > 10);

  // Thin liquidity + extreme crowd emotion amplifies trap slippage and worsens trap net return
  const stressedTrapImpact = simulateAnatomyActionImpact(squeezeCase, trapAct.id, {
    liquidityDepthPct: 20,
    crowdEmotionPct: 100,
  });
  assert.ok(stressedTrapImpact.slippageCostPct > trapImpact.slippageCostPct);
  assert.ok(stressedTrapImpact.netReturnPct < trapImpact.netReturnPct);

  // Local state helpers: causal step navigation, action selection, checklist toggle, reflection & reset
  let aState = createDefaultAnatomyLabState();
  aState = setAnatomyActiveCausalStep(aState, squeezeCase.id, 3);
  assert.equal(aState.cases[squeezeCase.id].activeCausalStepOrder, 3);
  assert.deepEqual(aState.cases[squeezeCase.id].visitedCausalStepOrders, [1, 3]);

  aState = recordAnatomyActionChoice(aState, squeezeCase.id, optAct.id);
  assert.equal(aState.cases[squeezeCase.id].selectedActionId, optAct.id);

  aState = updateAnatomyImpactParams(aState, squeezeCase.id, { liquidityDepthPct: 25 });
  assert.equal(aState.cases[squeezeCase.id].impactParams.liquidityDepthPct, 25);

  aState = toggleAnatomyPlaybookItem(aState, squeezeCase.id, squeezeCase.playbookChecklist[0].id);
  assert.equal(aState.cases[squeezeCase.id].checkedPlaybookIds.length, 1);

  aState = updateAnatomyReflection(aState, squeezeCase.id, 'Selalu tunggu reclaim close di atas support.');
  assert.equal(
    aState.cases[squeezeCase.id].reflectionNote,
    'Selalu tunggu reclaim close di atas support.'
  );

  aState = resetAnatomyCase(aState, squeezeCase.id);
  assert.equal(aState.cases[squeezeCase.id].activeCausalStepOrder, 1);
  assert.deepEqual(aState.cases[squeezeCase.id].visitedCausalStepOrders, [1]);
  assert.equal(aState.cases[squeezeCase.id].selectedActionId, null);
  assert.deepEqual(aState.cases[squeezeCase.id].checkedPlaybookIds, []);
  assert.equal(aState.cases[squeezeCase.id].reflectionNote, '');
});

test('earnings anomaly lab validates 4 cases, real theory IDs, whisper & cash quality sensitivity, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(EARNINGS_ANOMALY_CASES.length, 4);
  for (const c of EARNINGS_ANOMALY_CASES) {
    assert.equal(c.sessions.length, 16, `Earnings case ${c.id} must have 16 sessions (H-5..H+10)`);
    assert.equal(c.actions.length, 4, `Earnings case ${c.id} must have 4 actions`);
    assert.equal(c.sessions[5].label, 'H0', `Earnings case ${c.id} index 5 must be H0`);

    for (const tid of c.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Earnings case ${c.id} unknown relatedTheoryId ${tid}`);
    }
    for (const st of Object.values(c.stageDiagnostics)) {
      assert.ok(theoryById.has(st.linkedTheoryId), `Stage diagnostic unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const act of c.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
    }
  }

  // Sell on Good News & Accrual Trap reward disciplined audit/wait over headline chase
  const sellOnNewsCase = EARNINGS_ANOMALY_CASES[0];
  const sonOut = computeEarningsAnomalySimulation(sellOnNewsCase, null, sellOnNewsCase.defaultParams);
  assert.ok(sonOut.optimalEvaluation.netReturnPct > sonOut.trapEvaluation.netReturnPct);
  assert.ok(sonOut.disciplineEdgePct > 5);

  // Higher pre-runup raises dynamicWhisperPct and deepens H0 headline chase loss
  const hypedSonOut = computeEarningsAnomalySimulation(sellOnNewsCase, null, {
    ...sellOnNewsCase.defaultParams,
    preRunupExpectationPct: 30,
  });
  assert.ok(hypedSonOut.dynamicWhisperPct > sonOut.dynamicWhisperPct);
  assert.ok(hypedSonOut.trapEvaluation.netReturnPct < sonOut.trapEvaluation.netReturnPct);

  // PEAD case: high cash quality delivers strong positive drift and cashQualityVerdict === 'kuat'
  const peadCase = EARNINGS_ANOMALY_CASES[1];
  const peadOut = computeEarningsAnomalySimulation(peadCase, null, peadCase.defaultParams);
  assert.equal(peadOut.cashQualityVerdict, 'kuat');
  assert.ok(peadOut.optimalEvaluation.netReturnPct > 10);
  assert.ok(peadOut.optimalEvaluation.netReturnPct > peadOut.trapEvaluation.netReturnPct);

  // Accrual trap case: cashQualityVerdict === 'rapuh_akrual'
  const accrualCase = EARNINGS_ANOMALY_CASES[2];
  const accOut = computeEarningsAnomalySimulation(accrualCase, null, accrualCase.defaultParams);
  assert.equal(accOut.cashQualityVerdict, 'rapuh_akrual');
  assert.ok(accOut.optimalEvaluation.netReturnPct > accOut.trapEvaluation.netReturnPct);

  // Local state persistence helpers
  let eState = createDefaultEarningsLabState();
  assert.equal(eState.cases[sellOnNewsCase.id].playheadIndex, 6);

  eState = updateEarningsPlayhead(eState, sellOnNewsCase.id, 11);
  assert.equal(eState.cases[sellOnNewsCase.id].playheadIndex, 11);

  const chosenId = sellOnNewsCase.actions[0].id;
  eState = recordEarningsActionChoice(eState, sellOnNewsCase.id, chosenId);
  assert.equal(eState.cases[sellOnNewsCase.id].selectedActionId, chosenId);

  eState = updateEarningsParams(eState, sellOnNewsCase.id, { cashQualityCfoPct: 130 });
  assert.equal(eState.cases[sellOnNewsCase.id].params.cashQualityCfoPct, 130);

  eState = updateEarningsReflection(eState, sellOnNewsCase.id, 'Selalu cek whisper dan CFO/NI di H0.');
  assert.equal(eState.cases[sellOnNewsCase.id].reflectionNote, 'Selalu cek whisper dan CFO/NI di H0.');

  eState = resetEarningsCase(eState, sellOnNewsCase.id);
  assert.equal(eState.cases[sellOnNewsCase.id].playheadIndex, 6);
  assert.equal(eState.cases[sellOnNewsCase.id].selectedActionId, null);
  assert.equal(eState.cases[sellOnNewsCase.id].reflectionNote, '');
});

test('sector rotation lab validates 4 scenarios, real theory IDs, RRG quadrants, flow sensitivity, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(classifyRotationQuadrant(104, 103), 'leading');
  assert.equal(classifyRotationQuadrant(104, 96), 'weakening');
  assert.equal(classifyRotationQuadrant(96, 96), 'lagging');
  assert.equal(classifyRotationQuadrant(96, 104), 'improving');

  assert.equal(SECTOR_ROTATION_SCENARIOS.length, 4);
  for (const s of SECTOR_ROTATION_SCENARIOS) {
    assert.equal(s.periods.length, 12, `Scenario ${s.id} must have 12 periods`);
    assert.ok(s.sectors.length >= 5, `Scenario ${s.id} must have >= 5 sectors`);
    assert.equal(s.actions.length, 4, `Scenario ${s.id} must have 4 actions`);
    assert.ok(
      s.sectors.some((sec) => sec.id === s.defaultFocusedSectorId),
      `Scenario ${s.id} defaultFocusedSectorId must exist`
    );

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const diag of Object.values(s.phaseDiagnostics)) {
      assert.ok(theoryById.has(diag.linkedTheoryId), `Phase diag unknown theoryId ${diag.linkedTheoryId}`);
    }
    for (const act of s.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
      assert.equal(act.baseMonthlyReturnsPct.length, 12);
    }
  }

  // Optimal proactive rotation beats chase-peak trap, and extreme FOMO/foreign flow widens edge
  const recScenario = SECTOR_ROTATION_SCENARIOS[0];
  const baseOut = computeSectorRotationSimulation(recScenario, null, recScenario.defaultParams);
  assert.ok(baseOut.optimalEvaluation.netReturnPct > baseOut.trapEvaluation.netReturnPct);
  assert.ok(baseOut.disciplineEdgePct > 10);

  const extremeOut = computeSectorRotationSimulation(recScenario, null, {
    foreignFlowIntensityPct: 150,
    retailFomoSpeedPct: 155,
  });
  assert.ok(extremeOut.optimalEvaluation.netReturnPct > baseOut.optimalEvaluation.netReturnPct);
  assert.ok(extremeOut.trapEvaluation.netReturnPct < baseOut.trapEvaluation.netReturnPct);
  assert.ok(extremeOut.disciplineEdgePct > baseOut.disciplineEdgePct);

  // Local state helpers
  let rState = createDefaultSectorRotationLabState();
  assert.equal(rState.scenarios[recScenario.id].playheadIndex, 6);

  rState = updateRotationPlayhead(rState, recScenario.id, 10);
  assert.equal(rState.scenarios[recScenario.id].playheadIndex, 10);

  const altSectorId = recScenario.sectors[1].id;
  rState = updateRotationFocusedSector(rState, recScenario.id, altSectorId);
  assert.equal(rState.scenarios[recScenario.id].focusedSectorId, altSectorId);

  const chosenActId = recScenario.actions[0].id;
  rState = recordRotationActionChoice(rState, recScenario.id, chosenActId);
  assert.equal(rState.scenarios[recScenario.id].selectedActionId, chosenActId);

  rState = updateRotationParams(rState, recScenario.id, { foreignFlowIntensityPct: 140 });
  assert.equal(rState.scenarios[recScenario.id].params.foreignFlowIntensityPct, 140);

  rState = updateRotationReflection(rState, recScenario.id, 'Masuk di kuadran Improving saat asing akumulasi.');
  assert.equal(
    rState.scenarios[recScenario.id].reflectionNote,
    'Masuk di kuadran Improving saat asing akumulasi.'
  );

  rState = resetRotationScenario(rState, recScenario.id);
  assert.equal(rState.scenarios[recScenario.id].playheadIndex, 6);
  assert.equal(rState.scenarios[recScenario.id].focusedSectorId, recScenario.defaultFocusedSectorId);
  assert.equal(rState.scenarios[recScenario.id].selectedActionId, null);
  assert.equal(rState.scenarios[recScenario.id].reflectionNote, '');
});

test('value trap lab validates 4 cases, real theory IDs, verdicts, slider sensitivity, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(VALUE_TRAP_CASES.length, 4);
  for (const c of VALUE_TRAP_CASES) {
    assert.equal(c.quarters.length, 12, `Value trap case ${c.id} must have 12 quarters`);
    assert.equal(c.causalSteps.length, 4, `Value trap case ${c.id} must have 4 causal steps`);
    assert.equal(c.actions.length, 4, `Value trap case ${c.id} must have 4 actions`);

    for (const tid of c.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Value trap case ${c.id} unknown relatedTheoryId ${tid}`);
    }
    for (const step of c.causalSteps) {
      assert.ok(theoryById.has(step.linkedTheoryId), `Causal step ${step.id} unknown theoryId ${step.linkedTheoryId}`);
      assert.ok(
        step.highlightStartQ >= 1 &&
          step.highlightEndQ <= 12 &&
          step.highlightStartQ <= step.highlightEndQ,
        `Causal step ${step.id} invalid highlight range`
      );
    }
    for (const act of c.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
      assert.equal(act.baseQuarterlyReturnsPct.length, 12, `Action ${act.id} must have 12 quarterly returns`);
    }
  }

  // Value trap & growth illusion default to penghancur_nilai and optimal beats trap
  const peTrapCase = VALUE_TRAP_CASES.find((c) => c.id === 'vt-pe-murah-erosi')!;
  const growthIllusionCase = VALUE_TRAP_CASES.find((c) => c.id === 'vt-growth-semu-roic')!;
  const turnaroundCase = VALUE_TRAP_CASES.find((c) => c.id === 'vt-turnaround-sehat')!;

  const peTrapOut = computeValueTrapSimulation(peTrapCase, null, peTrapCase.defaultParams);
  assert.equal(peTrapOut.verdict, 'penghancur_nilai');
  assert.ok(peTrapOut.optimalEvaluation.netReturnPct > peTrapOut.trapEvaluation.netReturnPct);
  assert.ok(peTrapOut.disciplineEdgePct > 0);

  const growthOut = computeValueTrapSimulation(growthIllusionCase, null, growthIllusionCase.defaultParams);
  assert.equal(growthOut.verdict, 'penghancur_nilai');
  assert.ok(growthOut.optimalEvaluation.netReturnPct > growthOut.trapEvaluation.netReturnPct);

  const turnaroundOut = computeValueTrapSimulation(turnaroundCase, null, turnaroundCase.defaultParams);
  assert.equal(turnaroundOut.verdict, 'pencipta_nilai');
  assert.ok(turnaroundOut.optimalEvaluation.netReturnPct > turnaroundOut.trapEvaluation.netReturnPct);

  // Slider sensitivity: improving ROIC-WACC spread & FCF yield flips verdict to pencipta_nilai
  const healedOut = computeValueTrapSimulation(peTrapCase, null, {
    roicWaccSpreadPct: 8,
    fcfYieldPct: 7,
  });
  assert.equal(healedOut.verdict, 'pencipta_nilai');
  assert.ok(healedOut.annualValueCreationPct > peTrapOut.annualValueCreationPct);

  // Local state helpers
  let vState = createDefaultValueTrapLabState();
  assert.equal(vState.cases[peTrapCase.id].activeCausalStepOrder, 1);

  vState = setValueTrapCausalStep(vState, peTrapCase.id, 3);
  assert.equal(vState.cases[peTrapCase.id].activeCausalStepOrder, 3);
  assert.deepEqual(vState.cases[peTrapCase.id].visitedCausalStepOrders, [1, 3]);

  const chosenActId = peTrapCase.actions[0].id;
  vState = recordValueTrapActionChoice(vState, peTrapCase.id, chosenActId);
  assert.equal(vState.cases[peTrapCase.id].selectedActionId, chosenActId);

  vState = updateValueTrapParams(vState, peTrapCase.id, { roicWaccSpreadPct: 5, fcfYieldPct: 6 });
  assert.equal(vState.cases[peTrapCase.id].params.roicWaccSpreadPct, 5);
  assert.equal(vState.cases[peTrapCase.id].params.fcfYieldPct, 6);

  vState = updateValueTrapReflection(vState, peTrapCase.id, 'Selalu cek spread ROIC - WACC dan FCF sebelum tergoda P/E murah.');
  assert.equal(
    vState.cases[peTrapCase.id].reflectionNote,
    'Selalu cek spread ROIC - WACC dan FCF sebelum tergoda P/E murah.'
  );

  vState = resetValueTrapCase(vState, peTrapCase.id);
  assert.equal(vState.cases[peTrapCase.id].activeCausalStepOrder, 1);
  assert.deepEqual(vState.cases[peTrapCase.id].visitedCausalStepOrders, [1]);
  assert.equal(vState.cases[peTrapCase.id].selectedActionId, null);
  assert.equal(vState.cases[peTrapCase.id].params.roicWaccSpreadPct, peTrapCase.defaultParams.roicWaccSpreadPct);
  assert.equal(vState.cases[peTrapCase.id].reflectionNote, '');
});

test('correlation crisis lab validates 4 scenarios, symmetric 5x5 matrices, real theory IDs, verdicts, stress sliders, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(CORRELATION_CRISIS_SCENARIOS.length, 4);
  for (const s of CORRELATION_CRISIS_SCENARIOS) {
    assert.equal(s.assetLabels.length, 5);
    assert.equal(s.calmMatrix.length, 5);
    assert.equal(s.crisisMatrix.length, 5);
    assert.equal(s.transmissionSteps.length, 4);
    assert.equal(s.periods.length, 12);
    assert.equal(s.actions.length, 4);

    // Check 5x5 symmetry and diagonal = 1
    for (const mat of [s.calmMatrix, s.crisisMatrix]) {
      for (let i = 0; i < 5; i++) {
        assert.equal(mat[i].length, 5);
        assert.equal(mat[i][i], 1);
        for (let j = i + 1; j < 5; j++) {
          assert.equal(mat[i][j], mat[j][i], `Matrix asymmetry in ${s.id} [${i},${j}]`);
        }
      }
    }

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Correlation scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const step of s.transmissionSteps) {
      assert.ok(theoryById.has(step.linkedTheoryId), `Step ${step.id} unknown theoryId ${step.linkedTheoryId}`);
      assert.ok(step.highlightStartP >= 1 && step.highlightEndP <= 12 && step.highlightStartP <= step.highlightEndP);
    }
    for (const act of s.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
      assert.equal(act.basePeriodReturnsPct.length, 12);
    }
  }

  // Math helpers
  assert.ok(computeEffectiveIndependentBets(0, 5) === 5);
  assert.ok(computeEffectiveIndependentBets(0.85, 5) < 1.25);

  const illusionScenario = CORRELATION_CRISIS_SCENARIOS.find((s) => s.id === 'cc-ilusi-10-saham')!;
  const healthyBarbell = CORRELATION_CRISIS_SCENARIOS.find((s) => s.id === 'cc-barbell-sehat')!;

  const illusionOut = computeCorrelationCrisisSimulation(illusionScenario, null, illusionScenario.defaultParams);
  assert.equal(illusionOut.verdict, 'korelasi_runtuh');
  assert.ok(illusionOut.calmAvgCorr < illusionOut.effectiveAvgCorrWithCash);
  assert.ok(illusionOut.calmEffectiveBets > illusionOut.crisisEffectiveBets);
  assert.ok(illusionOut.optimalEvaluation.netReturnPct > illusionOut.trapEvaluation.netReturnPct);
  assert.ok(illusionOut.disciplineEdgePct > 20);

  const barbellOut = computeCorrelationCrisisSimulation(healthyBarbell, null, healthyBarbell.defaultParams);
  assert.equal(barbellOut.verdict, 'kokoh');
  assert.ok(barbellOut.optimalEvaluation.netReturnPct > barbellOut.trapEvaluation.netReturnPct);

  // Stress slider sensitivity: higher cash buffer lowers effective crisis corr and shifts verdict safer
  const cushionedOut = computeCorrelationCrisisSimulation(illusionScenario, null, {
    crisisCorrTarget: 0.45,
    cashBufferPct: 35,
  });
  assert.equal(cushionedOut.verdict, 'kokoh');
  assert.ok(cushionedOut.effectiveAvgCorrWithCash < illusionOut.effectiveAvgCorrWithCash);
  assert.ok(computeAverageOffDiagCorr(cushionedOut.dynamicCrisisMatrix) < 0.5);

  // Local state helpers
  let cState = createDefaultCorrelationCrisisLabState();
  assert.equal(cState.scenarios[illusionScenario.id].activeStepOrder, 1);
  assert.equal(cState.scenarios[illusionScenario.id].matrixMode, 'side_by_side');

  cState = setCorrelationTransmissionStep(cState, illusionScenario.id, 3);
  assert.equal(cState.scenarios[illusionScenario.id].activeStepOrder, 3);
  assert.deepEqual(cState.scenarios[illusionScenario.id].visitedStepOrders, [1, 3]);

  cState = setCorrelationMatrixMode(cState, illusionScenario.id, 'crisis');
  assert.equal(cState.scenarios[illusionScenario.id].matrixMode, 'crisis');

  const actId = illusionScenario.actions[0].id;
  cState = recordCorrelationActionChoice(cState, illusionScenario.id, actId);
  assert.equal(cState.scenarios[illusionScenario.id].selectedActionId, actId);

  cState = updateCorrelationParams(cState, illusionScenario.id, { crisisCorrTarget: 0.9, cashBufferPct: 30 });
  assert.equal(cState.scenarios[illusionScenario.id].params.crisisCorrTarget, 0.9);
  assert.equal(cState.scenarios[illusionScenario.id].params.cashBufferPct, 30);

  cState = updateCorrelationReflection(cState, illusionScenario.id, 'Diversifikasi sejati memisahkan sumber risiko, bukan sekadar jumlah ticker.');
  assert.equal(
    cState.scenarios[illusionScenario.id].reflectionNote,
    'Diversifikasi sejati memisahkan sumber risiko, bukan sekadar jumlah ticker.'
  );

  cState = resetCorrelationScenario(cState, illusionScenario.id);
  assert.equal(cState.scenarios[illusionScenario.id].activeStepOrder, 1);
  assert.deepEqual(cState.scenarios[illusionScenario.id].visitedStepOrders, [1]);
  assert.equal(cState.scenarios[illusionScenario.id].matrixMode, 'side_by_side');
  assert.equal(cState.scenarios[illusionScenario.id].selectedActionId, null);
  assert.equal(cState.scenarios[illusionScenario.id].reflectionNote, '');
});

test('corporate action & thin liquidity lab validates 4 scenarios, 14 days, 3 checkpoints, real theory IDs, slippage math, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(CORPORATE_ACTION_SCENARIOS.length, 4);
  for (const s of CORPORATE_ACTION_SCENARIOS) {
    assert.equal(s.days.length, 14, `Scenario ${s.id} must have 14 trading days`);
    assert.equal(s.days[5].label, 'H0', `Scenario ${s.id} day index 5 must be H0`);
    assert.equal(s.checkpoints.length, 3, `Scenario ${s.id} must have 3 checkpoints`);

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.dayIndex >= 0 && cp.dayIndex < 14);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  // Slippage monotonicity: larger order share & wider spread strictly raise execution cost; limit < market
  const lowSlip = computeOrderSlippagePct(4, 0.5, 1.0);
  const highAdvSlip = computeOrderSlippagePct(25, 0.5, 1.0);
  const highSpreadSlip = computeOrderSlippagePct(25, 4.5, 1.0);
  const limitSlip = computeOrderSlippagePct(25, 4.5, 0.35);
  assert.ok(highAdvSlip > lowSlip);
  assert.ok(highSpreadSlip > highAdvSlip);
  assert.ok(limitSlip < highSpreadSlip);

  // Optimal run vs trap run on Rights Issue & Buyback
  const ri = CORPORATE_ACTION_SCENARIOS.find((s) => s.id === 'ca-rights-issue-dilutif')!;
  const optDecisions = Object.fromEntries(
    ri.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    ri.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );
  const optSum = computeCorporateActionRunSummary(ri, optDecisions, ri.defaultParams);
  const trapSum = computeCorporateActionRunSummary(ri, trapDecisions, ri.defaultParams);
  assert.equal(optSum.isCompleted, true);
  assert.ok(optSum.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(optSum.playerTotalSlippagePct < trapSum.playerTotalSlippagePct);
  assert.ok(optSum.disciplineScore > 90 && trapSum.disciplineScore < 30);

  // Verdict transitions across liquidity levels
  const buyback = CORPORATE_ACTION_SCENARIOS.find((s) => s.id === 'ca-buyback-sehat')!;
  const efficientSum = computeCorporateActionRunSummary(buyback, {}, buyback.defaultParams);
  assert.equal(efficientSum.liquidityVerdict, 'efisien');
  const thinSum = computeCorporateActionRunSummary(ri, {}, { orderShareOfAdvPct: 28, spreadPct: 4.8 });
  assert.equal(thinSum.liquidityVerdict, 'jebakan_likuiditas');

  // Local state helpers
  let caState = createDefaultCorporateActionLabState();
  assert.equal(caState.scenarios[ri.id].playheadIndex, ri.checkpoints[0].dayIndex);

  caState = updateCorporateActionPlayhead(caState, ri.id, 9);
  assert.equal(caState.scenarios[ri.id].playheadIndex, 9);

  caState = recordCorporateActionDecision(caState, ri.id, ri.checkpoints[0].id, ri.checkpoints[0].options[0].id);
  assert.equal(caState.scenarios[ri.id].decisionsByCheckpointId[ri.checkpoints[0].id], ri.checkpoints[0].options[0].id);

  caState = updateCorporateActionParams(caState, ri.id, { orderShareOfAdvPct: 20, spreadPct: 3.6 });
  assert.equal(caState.scenarios[ri.id].params.orderShareOfAdvPct, 20);
  assert.equal(caState.scenarios[ri.id].params.spreadPct, 3.6);

  caState = updateCorporateActionReflection(caState, ri.id, 'Wajib hitung harga teoretis HMETD dan pakai limit order di saham tipis.');
  assert.equal(
    caState.scenarios[ri.id].reflectionNote,
    'Wajib hitung harga teoretis HMETD dan pakai limit order di saham tipis.'
  );

  caState = resetCorporateActionScenario(caState, ri.id);
  assert.equal(caState.scenarios[ri.id].playheadIndex, ri.checkpoints[0].dayIndex);
  assert.deepEqual(caState.scenarios[ri.id].decisionsByCheckpointId, {});
  assert.equal(caState.scenarios[ri.id].params.orderShareOfAdvPct, ri.defaultParams.orderShareOfAdvPct);
  assert.equal(caState.scenarios[ri.id].reflectionNote, '');
});

test('overtrading & execution bias lab validates 4 scenarios, 4 cascade steps, real theory IDs, compounding drag math, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(OVERTRADING_SCENARIOS.length, 4);
  for (const s of OVERTRADING_SCENARIOS) {
    assert.equal(s.cascadeSteps.length, 4, `Scenario ${s.id} must have 4 cascade steps`);
    assert.equal(s.actions.length, 4, `Scenario ${s.id} must have 4 actions`);
    assert.equal(s.actions.filter((a) => a.outcome === 'optimal').length, 1);
    assert.equal(s.actions.filter((a) => a.outcome === 'trap').length, 1);

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const st of s.cascadeSteps) {
      assert.ok(st.highlightStartY >= 1 && st.highlightEndY <= 10 && st.highlightStartY <= st.highlightEndY);
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const act of s.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
    }
  }

  const feeDrag = OVERTRADING_SCENARIOS.find((s) => s.id === 'ot-fee-tax-drag')!;
  const calm = OVERTRADING_SCENARIOS.find((s) => s.id === 'ot-compounding-tenang')!;

  const feeDragOut = computeOvertradingSimulation(feeDrag, null, feeDrag.defaultParams);
  assert.equal(feeDragOut.verdict, 'erosi_berat');
  assert.equal(feeDragOut.years.length, 10);
  assert.ok(feeDragOut.totalFeeTaxDragIdr > 0 && feeDragOut.totalBehaviorGapIdr > 0);
  assert.ok(feeDragOut.finalGrossIdr > feeDragOut.finalActiveIdr);
  assert.ok(feeDragOut.optimalEvaluation.finalWealthIdr > feeDragOut.trapEvaluation.finalWealthIdr);
  assert.ok(feeDragOut.disciplineEdgeIdr > INITIAL_CAPITAL_IDR * 0.5);

  const calmOut = computeOvertradingSimulation(calm, null, calm.defaultParams);
  assert.equal(calmOut.verdict, 'sehat_efisien');
  assert.ok(calmOut.optimalEvaluation.finalWealthIdr > calmOut.trapEvaluation.finalWealthIdr);

  // Monotonic sensitivity: higher turnover & friction strictly lower final active wealth and raise fee drag
  const highStressOut = computeOvertradingSimulation(feeDrag, null, {
    turnoverPctPerYear: 600,
    roundTripFrictionPct: 1.5,
  });
  assert.ok(highStressOut.finalActiveIdr < feeDragOut.finalActiveIdr);
  assert.ok(highStressOut.totalFeeTaxDragIdr > feeDragOut.totalFeeTaxDragIdr);

  // Local state helpers
  let otState = createDefaultOvertradingLabState();
  assert.equal(otState.scenarios[feeDrag.id].activeStepOrder, 1);

  otState = setOvertradingCascadeStep(otState, feeDrag.id, 3);
  assert.equal(otState.scenarios[feeDrag.id].activeStepOrder, 3);
  assert.deepEqual(otState.scenarios[feeDrag.id].visitedStepOrders, [1, 3]);

  const actId = feeDrag.actions[0].id;
  otState = recordOvertradingActionChoice(otState, feeDrag.id, actId);
  assert.equal(otState.scenarios[feeDrag.id].selectedActionId, actId);

  otState = updateOvertradingParams(otState, feeDrag.id, { turnoverPctPerYear: 180, roundTripFrictionPct: 0.55 });
  assert.equal(otState.scenarios[feeDrag.id].params.turnoverPctPerYear, 180);
  assert.equal(otState.scenarios[feeDrag.id].params.roundTripFrictionPct, 0.55);

  otState = updateOvertradingReflection(otState, feeDrag.id, 'Pasang jeda 48 jam dan jaga turnover tahunan di bawah 30%.');
  assert.equal(
    otState.scenarios[feeDrag.id].reflectionNote,
    'Pasang jeda 48 jam dan jaga turnover tahunan di bawah 30%.'
  );

  otState = resetOvertradingScenario(otState, feeDrag.id);
  assert.equal(otState.scenarios[feeDrag.id].activeStepOrder, 1);
  assert.deepEqual(otState.scenarios[feeDrag.id].visitedStepOrders, [1]);
  assert.equal(otState.scenarios[feeDrag.id].selectedActionId, null);
  assert.equal(otState.scenarios[feeDrag.id].params.turnoverPctPerYear, feeDrag.defaultParams.turnoverPctPerYear);
  assert.equal(otState.scenarios[feeDrag.id].reflectionNote, '');
});

test('orderbook manipulation & fake breakout lab validates 4 scenarios, 4 causal steps, 5-level Bid/Offer ladder, real theory IDs, sensitivity, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(ORDERBOOK_SCENARIOS.length, 4);
  for (const s of ORDERBOOK_SCENARIOS) {
    assert.equal(s.bars.length, 16, `Scenario ${s.id} must have 16 bars`);
    assert.equal(s.cascadeSteps.length, 4, `Scenario ${s.id} must have 4 causal steps`);
    assert.equal(s.actions.length, 4, `Scenario ${s.id} must have 4 actions`);
    assert.equal(s.actions.filter((a) => a.outcome === 'optimal').length, 1);
    assert.equal(s.actions.filter((a) => a.outcome === 'trap').length, 1);

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const st of s.cascadeSteps) {
      assert.ok(st.highlightStartBar >= 1 && st.highlightEndBar <= 16 && st.highlightStartBar <= st.highlightEndBar);
      assert.equal(st.orderbookSnapshot.bidLevels.length, 5);
      assert.equal(st.orderbookSnapshot.askLevels.length, 5);
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const act of s.actions) {
      assert.ok(theoryById.has(act.linkedTheoryId), `Action ${act.id} unknown theoryId ${act.linkedTheoryId}`);
    }
  }

  const spoof = ORDERBOOK_SCENARIOS.find((s) => s.id === 'ob-spoofing-bid-palsu')!;
  const valid = ORDERBOOK_SCENARIOS.find((s) => s.id === 'ob-breakout-valid-institusi')!;

  const spoofOut = computeOrderbookSimulation(spoof, 1, null, spoof.defaultParams);
  assert.equal(spoofOut.verdict, 'jebakan_orderbook');
  assert.ok(spoofOut.bidRealTotalLots < spoofOut.bidVisibleTotalLots);
  assert.ok(spoofOut.realBidAskRatio < spoofOut.apparentBidAskRatio);
  assert.ok(spoofOut.optimalEvaluation.netReturnPct > spoofOut.trapEvaluation.netReturnPct);
  assert.ok(spoofOut.disciplineEdgePct > 3);

  const validOut = computeOrderbookSimulation(valid, 2, null, valid.defaultParams);
  assert.equal(validOut.verdict, 'valid');
  assert.ok(validOut.optimalEvaluation.netReturnPct > validOut.trapEvaluation.netReturnPct);

  // Monotonic sensitivity: lowering spoof ratio & raising CVD confirmation improves authenticity score and lowers whipsaw risk
  const cleanerOut = computeOrderbookSimulation(spoof, 1, null, {
    spoofCancelRatioPct: 10,
    volumeCvdConfirmPct: 75,
  });
  assert.ok(cleanerOut.authenticityScore > spoofOut.authenticityScore);
  assert.ok(cleanerOut.whipsawRiskPct < spoofOut.whipsawRiskPct);
  assert.ok(cleanerOut.bidRealTotalLots > spoofOut.bidRealTotalLots);
  assert.equal(cleanerOut.verdict, 'valid');

  // Local state helpers
  let obState = createDefaultOrderbookLabState();
  assert.equal(obState.scenarios[spoof.id].activeStepOrder, 1);

  obState = setOrderbookCausalStep(obState, spoof.id, 3);
  assert.equal(obState.scenarios[spoof.id].activeStepOrder, 3);
  assert.deepEqual(obState.scenarios[spoof.id].visitedStepOrders, [1, 3]);

  const actId = spoof.actions[0].id;
  obState = recordOrderbookActionChoice(obState, spoof.id, actId);
  assert.equal(obState.scenarios[spoof.id].selectedActionId, actId);

  obState = updateOrderbookParams(obState, spoof.id, { spoofCancelRatioPct: 30, volumeCvdConfirmPct: 40 });
  assert.equal(obState.scenarios[spoof.id].params.spoofCancelRatioPct, 30);
  assert.equal(obState.scenarios[spoof.id].params.volumeCvdConfirmPct, 40);

  obState = updateOrderbookReflection(obState, spoof.id, 'Selalu cek divergensi CVD dan volume sebelum mengejar breakout.');
  assert.equal(
    obState.scenarios[spoof.id].reflectionNote,
    'Selalu cek divergensi CVD dan volume sebelum mengejar breakout.'
  );

  obState = resetOrderbookScenario(obState, spoof.id);
  assert.equal(obState.scenarios[spoof.id].activeStepOrder, 1);
  assert.deepEqual(obState.scenarios[spoof.id].visitedStepOrders, [1]);
  assert.equal(obState.scenarios[spoof.id].selectedActionId, null);
  assert.equal(obState.scenarios[spoof.id].params.spoofCancelRatioPct, spoof.defaultParams.spoofCancelRatioPct);
  assert.equal(obState.scenarios[spoof.id].reflectionNote, '');
});

test('sentiment media & bandarmologi lab validates 4 scenarios, 4 causal steps, 3 checkpoints, real theory IDs, phase verdicts, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(SENTIMENT_BANDAR_SCENARIOS.length, 4);
  for (const s of SENTIMENT_BANDAR_SCENARIOS) {
    assert.equal(s.timeline.length, 16, `Scenario ${s.id} must have 16 periods`);
    assert.equal(s.causalSteps.length, 4, `Scenario ${s.id} must have 4 causal steps`);
    assert.equal(s.checkpoints.length, 3, `Scenario ${s.id} must have 3 checkpoints`);

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(st.highlightStartIdx >= 0 && st.highlightEndIdx < 16 && st.highlightStartIdx <= st.highlightEndIdx);
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const hype = SENTIMENT_BANDAR_SCENARIOS.find((s) => s.id === 'sb-euforia-distribusi')!;
  const stealth = SENTIMENT_BANDAR_SCENARIOS.find((s) => s.id === 'sb-akumulasi-senyap')!;
  const healthy = SENTIMENT_BANDAR_SCENARIOS.find((s) => s.id === 'sb-markup-sehat-katalis')!;

  const optDecisions = Object.fromEntries(
    hype.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    hype.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  const hypeOpt = computeSentimentBandarSummary(hype, optDecisions, hype.defaultParams);
  const hypeTrap = computeSentimentBandarSummary(hype, trapDecisions, hype.defaultParams);
  assert.equal(hypeOpt.phaseVerdict, 'distribusi_euforia');
  assert.equal(hypeOpt.isCompleted, true);
  assert.ok(hypeOpt.divergenceIndex < -60);
  assert.ok(hypeOpt.playerNetReturnPct > hypeTrap.playerNetReturnPct);
  assert.ok(hypeOpt.disciplineScore > 90 && hypeTrap.disciplineScore < 20);

  const stealthSum = computeSentimentBandarSummary(stealth, {}, stealth.defaultParams);
  assert.equal(stealthSum.phaseVerdict, 'akumulasi_senyap');
  assert.ok(stealthSum.divergenceIndex > 60);

  const healthySum = computeSentimentBandarSummary(healthy, {}, healthy.defaultParams);
  assert.equal(healthySum.phaseVerdict, 'markup_sehat');

  // Local state helpers
  let sbState = createDefaultSentimentBandarLabState();
  assert.equal(sbState.scenarios[hype.id].playheadIndex, hype.checkpoints[0].periodIndex);

  sbState = setSentimentBandarPlayhead(sbState, hype.id, 10);
  assert.equal(sbState.scenarios[hype.id].playheadIndex, 10);

  sbState = setSentimentBandarCausalStep(sbState, hype.id, 3);
  assert.equal(sbState.scenarios[hype.id].activeStepOrder, 3);
  assert.deepEqual(sbState.scenarios[hype.id].visitedStepOrders, [1, 3]);

  const cp0 = hype.checkpoints[0];
  sbState = recordSentimentBandarDecision(sbState, hype.id, cp0.id, cp0.options[0].id);
  assert.equal(sbState.scenarios[hype.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  sbState = updateSentimentBandarParams(sbState, hype.id, { mediaHypePct: -20, brokerAccumPct: 60 });
  assert.equal(sbState.scenarios[hype.id].params.mediaHypePct, -20);
  assert.equal(sbState.scenarios[hype.id].params.brokerAccumPct, 60);

  sbState = updateSentimentBandarReflection(sbState, hype.id, 'Selalu bandingkan headline media dengan akumulasi broker Top-3.');
  assert.equal(
    sbState.scenarios[hype.id].reflectionNote,
    'Selalu bandingkan headline media dengan akumulasi broker Top-3.'
  );

  sbState = resetSentimentBandarScenario(sbState, hype.id);
  assert.equal(sbState.scenarios[hype.id].playheadIndex, hype.checkpoints[0].periodIndex);
  assert.equal(sbState.scenarios[hype.id].activeStepOrder, 1);
  assert.deepEqual(sbState.scenarios[hype.id].visitedStepOrders, [1]);
  assert.deepEqual(sbState.scenarios[hype.id].decisionsByCheckpointId, {});
  assert.equal(sbState.scenarios[hype.id].params.mediaHypePct, hype.defaultParams.mediaHypePct);
  assert.equal(sbState.scenarios[hype.id].reflectionNote, '');
});

test('arbitrage & BEI market efficiency lab validates 4 scenarios, 4 causal steps, 3 checkpoints, real theory IDs, board comparison, friction sensitivity, and local state helpers', async () => {
  const allParts = await loadAllTheoryParts();
  const theoryById = new Map(allParts.map((t) => [t.id, t]));

  assert.equal(ARBITRAGE_SCENARIOS.length, 4);
  for (const s of ARBITRAGE_SCENARIOS) {
    assert.equal(s.timeline.length, 16, `Scenario ${s.id} must have 16 periods`);
    assert.equal(s.causalSteps.length, 4, `Scenario ${s.id} must have 4 causal steps`);
    assert.equal(s.checkpoints.length, 3, `Scenario ${s.id} must have 3 checkpoints`);

    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown relatedTheoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(st.highlightStartIdx >= 0 && st.highlightEndIdx < 16 && st.highlightStartIdx <= st.highlightEndIdx);
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const regCash = ARBITRAGE_SCENARIOS.find((s) => s.id === 'arb-reguler-vs-tunai')!;
  const holding = ARBITRAGE_SCENARIOS.find((s) => s.id === 'arb-holding-stub')!;

  const optDecisions = Object.fromEntries(
    regCash.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    regCash.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  // At H1 (spread 2.0%), low friction + low risk gives peluang_bersih; high friction collapses it
  const lowCostSum = computeArbitrageSummary(regCash, 0, optDecisions, {
    totalFrictionPct: 0.4,
    executionRiskPct: 10,
  });
  const highCostSum = computeArbitrageSummary(regCash, 0, optDecisions, {
    totalFrictionPct: 2.8,
    executionRiskPct: 65,
  });
  assert.equal(lowCostSum.verdict, 'peluang_bersih');
  assert.equal(highCostSum.verdict, 'jebakan_arb');
  assert.ok(lowCostSum.currentNetSpreadPct > highCostSum.currentNetSpreadPct);
  assert.equal(lowCostSum.boards.length, 3);
  assert.equal(lowCostSum.isCompleted, true);

  const trapSum = computeArbitrageSummary(regCash, 0, trapDecisions, regCash.defaultParams);
  const optDefaultSum = computeArbitrageSummary(regCash, 0, optDecisions, regCash.defaultParams);
  assert.ok(optDefaultSum.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(optDefaultSum.disciplineScore > 90 && trapSum.disciplineScore < 20);

  // Holding discount with high execution risk defaults to jebakan_arb
  const holdingSum = computeArbitrageSummary(holding, 0, {}, holding.defaultParams);
  assert.equal(holdingSum.verdict, 'jebakan_arb');

  // Local state helpers
  let arbState = createDefaultArbitrageLabState();
  assert.equal(arbState.scenarios[regCash.id].playheadIndex, regCash.checkpoints[0].periodIndex);

  arbState = setArbitragePlayhead(arbState, regCash.id, 9);
  assert.equal(arbState.scenarios[regCash.id].playheadIndex, 9);

  arbState = setArbitrageCausalStep(arbState, regCash.id, 3);
  assert.equal(arbState.scenarios[regCash.id].activeStepOrder, 3);
  assert.deepEqual(arbState.scenarios[regCash.id].visitedStepOrders, [1, 3]);

  const cp0 = regCash.checkpoints[0];
  arbState = recordArbitrageDecision(arbState, regCash.id, cp0.id, cp0.options[0].id);
  assert.equal(arbState.scenarios[regCash.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  arbState = updateArbitrageParams(arbState, regCash.id, { totalFrictionPct: 0.65, executionRiskPct: 20 });
  assert.equal(arbState.scenarios[regCash.id].params.totalFrictionPct, 0.65);
  assert.equal(arbState.scenarios[regCash.id].params.executionRiskPct, 20);

  arbState = updateArbitrageReflection(arbState, regCash.id, 'Wajib hitung fee dua sisi, pajak final, dan biaya dana T+2.');
  assert.equal(
    arbState.scenarios[regCash.id].reflectionNote,
    'Wajib hitung fee dua sisi, pajak final, dan biaya dana T+2.'
  );

  arbState = resetArbitrageScenario(arbState, regCash.id);
  assert.equal(arbState.scenarios[regCash.id].playheadIndex, regCash.checkpoints[0].periodIndex);
  assert.equal(arbState.scenarios[regCash.id].activeStepOrder, 1);
  assert.deepEqual(arbState.scenarios[regCash.id].visitedStepOrders, [1]);
  assert.deepEqual(arbState.scenarios[regCash.id].decisionsByCheckpointId, {});
  assert.equal(arbState.scenarios[regCash.id].params.totalFrictionPct, regCash.defaultParams.totalFrictionPct);
  assert.equal(arbState.scenarios[regCash.id].reflectionNote, '');
});

test('Lab Akumulasi Bandar & Distribusi Tersembunyi engine, tape classifier, divergence, and helpers', () => {
  const theoryById = new Map(ALL_INVESTMENT_THEORIES.map((t) => [t.id, t]));
  assert.equal(ACCUMULATION_SCENARIOS.length, 4);

  for (const s of ACCUMULATION_SCENARIOS) {
    assert.equal(s.timeline.length, 16);
    assert.equal(s.causalSteps.length, 4);
    assert.equal(s.checkpoints.length, 3);
    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown theoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const iceberg = ACCUMULATION_SCENARIOS.find((s) => s.id === 'acc-iceberg-sideways')!;
  const churning = ACCUMULATION_SCENARIOS.find((s) => s.id === 'dist-churning-puncak')!;

  const optDecisions = Object.fromEntries(
    iceberg.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    iceberg.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  // At H8 (peak absorption), iceberg must show akumulasi_senyap & positive divergence
  const accLowThresh = computeAccumulationSummary(iceberg, 7, optDecisions, {
    blockThresholdLot: 1500,
    absorptionSensitivity: 70,
  });
  const accHighThresh = computeAccumulationSummary(iceberg, 7, optDecisions, {
    blockThresholdLot: 5500,
    absorptionSensitivity: 70,
  });
  assert.equal(accLowThresh.verdict, 'akumulasi_senyap');
  assert.equal(accLowThresh.divergenceDetected, true);
  assert.equal(accLowThresh.liveTapePrints.length, 6);
  const blockCountLow = accLowThresh.liveTapePrints.filter((p) => p.classification === 'block').length;
  const blockCountHigh = accHighThresh.liveTapePrints.filter((p) => p.classification === 'block').length;
  assert.ok(blockCountLow >= blockCountHigh, 'Lowering threshold should classify >= as many block prints');

  // At H9 (upthrust climax), churning must show distribusi_tersembunyi & negative divergence
  const distSum = computeAccumulationSummary(churning, 8, {}, churning.defaultParams);
  assert.equal(distSum.verdict, 'distribusi_tersembunyi');
  assert.equal(distSum.divergenceDetected, true);
  assert.ok(distSum.cumulativeBlockDelta < 0 && distSum.cumulativeRetailDelta > 0);

  // Optimal outperforms trap
  const optSum = computeAccumulationSummary(iceberg, 7, optDecisions, iceberg.defaultParams);
  const trapSum = computeAccumulationSummary(iceberg, 7, trapDecisions, iceberg.defaultParams);
  assert.equal(optSum.isCompleted, true);
  assert.ok(optSum.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(optSum.disciplineScore > 90 && trapSum.disciplineScore < 20);

  // Local state helpers
  let accState = createDefaultAccumulationLabState();
  assert.equal(accState.scenarios[iceberg.id].playheadIndex, iceberg.checkpoints[0].periodIndex);

  accState = setAccumulationPlayhead(accState, iceberg.id, 10);
  assert.equal(accState.scenarios[iceberg.id].playheadIndex, 10);

  accState = setAccumulationCausalStep(accState, iceberg.id, 4);
  assert.equal(accState.scenarios[iceberg.id].activeStepOrder, 4);
  assert.deepEqual(accState.scenarios[iceberg.id].visitedStepOrders, [1, 4]);

  const cp0 = iceberg.checkpoints[0];
  accState = recordAccumulationDecision(accState, iceberg.id, cp0.id, cp0.options[0].id);
  assert.equal(accState.scenarios[iceberg.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  accState = updateAccumulationParams(accState, iceberg.id, {
    blockThresholdLot: 4000,
    absorptionSensitivity: 80,
  });
  assert.equal(accState.scenarios[iceberg.id].params.blockThresholdLot, 4000);
  assert.equal(accState.scenarios[iceberg.id].params.absorptionSensitivity, 80);

  accState = updateAccumulationReflection(
    accState,
    iceberg.id,
    'Bedakan selalu HAKI ritel panik dengan serapan block buy di support.'
  );
  assert.equal(
    accState.scenarios[iceberg.id].reflectionNote,
    'Bedakan selalu HAKI ritel panik dengan serapan block buy di support.'
  );

  accState = resetAccumulationScenario(accState, iceberg.id);
  assert.equal(accState.scenarios[iceberg.id].playheadIndex, iceberg.checkpoints[0].periodIndex);
  assert.equal(accState.scenarios[iceberg.id].activeStepOrder, 1);
  assert.deepEqual(accState.scenarios[iceberg.id].visitedStepOrders, [1]);
  assert.deepEqual(accState.scenarios[iceberg.id].decisionsByCheckpointId, {});
  assert.equal(accState.scenarios[iceberg.id].params.blockThresholdLot, iceberg.defaultParams.blockThresholdLot);
  assert.equal(accState.scenarios[iceberg.id].reflectionNote, '');
});

test('Lab Jebakan IPO, Lock-Up & Hype Saham Baru engine, float/unlock elasticity, and helpers', () => {
  const theoryById = new Map(ALL_INVESTMENT_THEORIES.map((t) => [t.id, t]));
  assert.equal(IPO_LOCKUP_SCENARIOS.length, 4);

  for (const s of IPO_LOCKUP_SCENARIOS) {
    assert.equal(s.timeline.length, 16);
    assert.equal(s.causalSteps.length, 4);
    assert.equal(s.checkpoints.length, 3);
    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown theoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const ara = IPO_LOCKUP_SCENARIOS.find((s) => s.id === 'ipo-ara-thin-float')!;
  const lockup = IPO_LOCKUP_SCENARIOS.find((s) => s.id === 'ipo-lockup-cliff')!;
  const quality = IPO_LOCKUP_SCENARIOS.find((s) => s.id === 'ipo-quality-turnaround')!;

  const optDecisions = Object.fromEntries(
    ara.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    ara.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  // At H4 (ARA #3), tighter free float produces higher overshoot premium and jebakan_hype verdict
  const tightFloatSum = computeIpoLockupSummary(ara, 3, optDecisions, {
    freeFloatPct: 6,
    unlockPressurePct: 65,
  });
  const wideFloatSum = computeIpoLockupSummary(ara, 3, optDecisions, {
    freeFloatPct: 32,
    unlockPressurePct: 65,
  });
  assert.equal(tightFloatSum.verdict, 'jebakan_hype');
  assert.ok(tightFloatSum.currentPremiumPct > wideFloatSum.currentPremiumPct);
  assert.ok(tightFloatSum.riskScore > wideFloatSum.riskScore);

  // At H9 (unlock day), lock-up cliff flags waspada_unlock with strong tradable surge
  const unlockSum = computeIpoLockupSummary(lockup, 8, {}, lockup.defaultParams);
  assert.equal(unlockSum.verdict, 'waspada_unlock');
  assert.ok(unlockSum.currentUnlockDeltaPct >= 10);

  // Quality IPO at H5 discount shows koreksi_sehat
  const qualitySum = computeIpoLockupSummary(quality, 4, {}, quality.defaultParams);
  assert.equal(qualitySum.verdict, 'koreksi_sehat');
  assert.ok(qualitySum.currentPremiumPct < 0);

  // Optimal outperforms trap
  const optSum = computeIpoLockupSummary(ara, 3, optDecisions, ara.defaultParams);
  const trapSum = computeIpoLockupSummary(ara, 3, trapDecisions, ara.defaultParams);
  assert.equal(optSum.isCompleted, true);
  assert.ok(optSum.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(optSum.disciplineScore > 90 && trapSum.disciplineScore < 20);

  // Local state helpers
  let ipoState = createDefaultIpoLockupLabState();
  assert.equal(ipoState.scenarios[ara.id].playheadIndex, ara.checkpoints[0].periodIndex);

  ipoState = setIpoLockupPlayhead(ipoState, ara.id, 8);
  assert.equal(ipoState.scenarios[ara.id].playheadIndex, 8);

  ipoState = setIpoLockupCausalStep(ipoState, ara.id, 3);
  assert.equal(ipoState.scenarios[ara.id].activeStepOrder, 3);
  assert.deepEqual(ipoState.scenarios[ara.id].visitedStepOrders, [1, 3]);

  const cp0 = ara.checkpoints[0];
  ipoState = recordIpoLockupDecision(ipoState, ara.id, cp0.id, cp0.options[0].id);
  assert.equal(ipoState.scenarios[ara.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  ipoState = updateIpoLockupParams(ipoState, ara.id, {
    freeFloatPct: 8,
    unlockPressurePct: 84,
  });
  assert.equal(ipoState.scenarios[ara.id].params.freeFloatPct, 8);
  assert.equal(ipoState.scenarios[ara.id].params.unlockPressurePct, 84);

  ipoState = updateIpoLockupReflection(
    ipoState,
    ara.id,
    'Wajib cek porsi free float, jadwal lock-up, dan potensi dilusi waran di prospektus.'
  );
  assert.equal(
    ipoState.scenarios[ara.id].reflectionNote,
    'Wajib cek porsi free float, jadwal lock-up, dan potensi dilusi waran di prospektus.'
  );

  ipoState = resetIpoLockupScenario(ipoState, ara.id);
  assert.equal(ipoState.scenarios[ara.id].playheadIndex, ara.checkpoints[0].periodIndex);
  assert.equal(ipoState.scenarios[ara.id].activeStepOrder, 1);
  assert.deepEqual(ipoState.scenarios[ara.id].visitedStepOrders, [1]);
  assert.deepEqual(ipoState.scenarios[ara.id].decisionsByCheckpointId, {});
  assert.equal(ipoState.scenarios[ara.id].params.freeFloatPct, ara.defaultParams.freeFloatPct);
  assert.equal(ipoState.scenarios[ara.id].reflectionNote, '');
});

test('Lab Valuasi Siklikal PE vs PBV Band engine, paradox detection, Gordon P/B, and helpers', () => {
  const theoryById = new Map(ALL_INVESTMENT_THEORIES.map((t) => [t.id, t]));
  assert.equal(CYCLICAL_VALUATION_SCENARIOS.length, 4);

  for (const s of CYCLICAL_VALUATION_SCENARIOS) {
    assert.equal(s.timeline.length, 16);
    assert.equal(s.causalSteps.length, 4);
    assert.equal(s.checkpoints.length, 3);
    assert.ok(s.peBand.lowBand < s.peBand.mean && s.peBand.mean < s.peBand.highBand);
    assert.ok(s.pbvBand.lowBand < s.pbvBand.mean && s.pbvBand.mean < s.pbvBand.highBand);
    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown theoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const coal = CYCLICAL_VALUATION_SCENARIOS.find((s) => s.id === 'cyc-batubara-pe-trap')!;
  const nickel = CYCLICAL_VALUATION_SCENARIOS.find((s) => s.id === 'cyc-nikel-trough-buy')!;

  const optDecisions = Object.fromEntries(
    coal.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    coal.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  // At H6 (peak coal supercycle), PE looks cheap while PBV is high -> jebakan_pe_murah & paradoxDetected
  const coalPeak = computeCyclicalValuationSummary(coal, 5, optDecisions, coal.defaultParams);
  assert.equal(coalPeak.verdict, 'jebakan_pe_murah');
  assert.equal(coalPeak.paradoxDetected, true);
  assert.ok(coalPeak.currentPe < coal.peBand.lowBand && coalPeak.currentPbv > coal.pbvBand.highBand);

  // Lowering CoE raises Gordon Fair P/BV
  const lowCoeSum = computeCyclicalValuationSummary(coal, 5, optDecisions, {
    earningsCyclePct: 20,
    costOfEquityPct: 7,
  });
  const highCoeSum = computeCyclicalValuationSummary(coal, 5, optDecisions, {
    earningsCyclePct: 20,
    costOfEquityPct: 13,
  });
  assert.ok(lowCoeSum.currentFairPbv > highCoeSum.currentFairPbv);

  // At H5 (trough nickel cycle), PE looks expensive while PBV is discounted -> diskon_siklus_nyata
  const nickelTrough = computeCyclicalValuationSummary(nickel, 4, {}, nickel.defaultParams);
  assert.equal(nickelTrough.verdict, 'diskon_siklus_nyata');
  assert.equal(nickelTrough.paradoxDetected, true);
  assert.ok(nickelTrough.currentPe > nickel.peBand.highBand && nickelTrough.currentPbv < nickel.pbvBand.lowBand);

  // Optimal outperforms trap
  const trapSum = computeCyclicalValuationSummary(coal, 5, trapDecisions, coal.defaultParams);
  assert.equal(coalPeak.isCompleted, true);
  assert.ok(coalPeak.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(coalPeak.disciplineScore > 90 && trapSum.disciplineScore < 20);

  // Local state helpers
  let cycState = createDefaultCyclicalValuationLabState();
  assert.equal(cycState.scenarios[coal.id].playheadIndex, coal.checkpoints[0].periodIndex);

  cycState = setCyclicalPlayhead(cycState, coal.id, 11);
  assert.equal(cycState.scenarios[coal.id].playheadIndex, 11);

  cycState = setCyclicalCausalStep(cycState, coal.id, 4);
  assert.equal(cycState.scenarios[coal.id].activeStepOrder, 4);
  assert.deepEqual(cycState.scenarios[coal.id].visitedStepOrders, [1, 4]);

  const cp0 = coal.checkpoints[0];
  cycState = recordCyclicalDecision(cycState, coal.id, cp0.id, cp0.options[0].id);
  assert.equal(cycState.scenarios[coal.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  cycState = updateCyclicalParams(cycState, coal.id, {
    earningsCyclePct: -25,
    costOfEquityPct: 12.5,
  });
  assert.equal(cycState.scenarios[coal.id].params.earningsCyclePct, -25);
  assert.equal(cycState.scenarios[coal.id].params.costOfEquityPct, 12.5);

  cycState = updateCyclicalReflection(
    cycState,
    coal.id,
    'Curigai PE super rendah di puncak komoditas; cek PBV band dan ROE vs CoE.'
  );
  assert.equal(
    cycState.scenarios[coal.id].reflectionNote,
    'Curigai PE super rendah di puncak komoditas; cek PBV band dan ROE vs CoE.'
  );

  cycState = resetCyclicalScenario(cycState, coal.id);
  assert.equal(cycState.scenarios[coal.id].playheadIndex, coal.checkpoints[0].periodIndex);
  assert.equal(cycState.scenarios[coal.id].activeStepOrder, 1);
  assert.deepEqual(cycState.scenarios[coal.id].visitedStepOrders, [1]);
  assert.deepEqual(cycState.scenarios[coal.id].decisionsByCheckpointId, {});
  assert.equal(cycState.scenarios[coal.id].params.earningsCyclePct, coal.defaultParams.earningsCyclePct);
  assert.equal(cycState.scenarios[coal.id].reflectionNote, '');
});

test('Lab Margin Call & Likuidasi Berantai engine, LTV thresholds, cash immunity, and helpers', () => {
  const theoryById = new Map(ALL_INVESTMENT_THEORIES.map((t) => [t.id, t]));
  assert.equal(MARGIN_CALL_SCENARIOS.length, 4);
  assert.equal(MARGIN_CALL_EQUITY_THRESHOLD_PCT, 35);
  assert.equal(FORCED_SELL_EQUITY_THRESHOLD_PCT, 20);

  for (const s of MARGIN_CALL_SCENARIOS) {
    assert.equal(s.timeline.length, 16);
    assert.equal(s.causalSteps.length, 4);
    assert.equal(s.checkpoints.length, 3);
    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown theoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const repo = MARGIN_CALL_SCENARIOS.find((s) => s.id === 'mgn-repo-cascade')!;
  const cashSc = MARGIN_CALL_SCENARIOS.find((s) => s.id === 'mgn-post-capitulation-cash')!;

  const optDecisions = Object.fromEntries(
    repo.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    repo.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  // At H6 (index 5) repo hits margin call or forced sell; at H9 (index 8) forced sell is active
  const repoStart = computeMarginCallSummary(repo, 0, optDecisions, repo.defaultParams);
  assert.equal(repoStart.currentStatus, 'safe');
  assert.ok(repoStart.marginCallPrice > repoStart.forcedSellPrice);
  assert.ok(repoStart.dropToMarginCallPct < repoStart.dropToForcedSellPct);

  const repoCrash = computeMarginCallSummary(repo, 8, optDecisions, repo.defaultParams);
  assert.equal(repoCrash.currentStatus, 'forced_sell');
  assert.equal(repoCrash.verdict, 'likuidasi_paksa');
  assert.ok(repoCrash.firstMarginCallIdx !== null && repoCrash.firstForcedSellIdx !== null);
  assert.ok(repoCrash.firstMarginCallIdx <= repoCrash.firstForcedSellIdx);
  assert.ok(repoCrash.recoveryNeededPct > 100);

  // Higher leverage strictly lowers equity ratio & raises risk score under the same shock
  const lowLev = computeMarginCallSummary(repo, 5, optDecisions, { leverageRatio: 1.5, initialShockPct: 25 });
  const highLev = computeMarginCallSummary(repo, 5, optDecisions, { leverageRatio: 3.0, initialShockPct: 25 });
  assert.ok(highLev.currentEquityRatioPct < lowLev.currentEquityRatioPct);
  assert.equal(highLev.isOverIdxLimit, true);
  assert.equal(lowLev.isOverIdxLimit, false);

  // 1.0x cash account is immune to margin call / forced sell even at deepest trough
  const cashTrough = computeMarginCallSummary(cashSc, 8, {}, { leverageRatio: 1.0, initialShockPct: 45 });
  assert.equal(cashTrough.currentStatus, 'safe');
  assert.equal(cashTrough.currentEquityRatioPct, 100);
  assert.equal(cashTrough.firstMarginCallIdx, null);
  assert.equal(cashTrough.firstForcedSellIdx, null);

  // Optimal outperforms trap
  const trapSum = computeMarginCallSummary(repo, 8, trapDecisions, repo.defaultParams);
  assert.equal(repoCrash.isCompleted, true);
  assert.ok(repoCrash.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(repoCrash.disciplineScore > 90 && trapSum.disciplineScore < 20);

  // Local state helpers
  let mState = createDefaultMarginCallLabState();
  assert.equal(mState.scenarios[repo.id].playheadIndex, repo.checkpoints[0].periodIndex);

  mState = setMarginPlayhead(mState, repo.id, 10);
  assert.equal(mState.scenarios[repo.id].playheadIndex, 10);

  mState = setMarginCausalStep(mState, repo.id, 3);
  assert.equal(mState.scenarios[repo.id].activeStepOrder, 3);
  assert.deepEqual(mState.scenarios[repo.id].visitedStepOrders, [1, 3]);

  const cp0 = repo.checkpoints[0];
  mState = recordMarginDecision(mState, repo.id, cp0.id, cp0.options[0].id);
  assert.equal(mState.scenarios[repo.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  mState = updateMarginParams(mState, repo.id, { leverageRatio: 2.75, initialShockPct: 35 });
  assert.equal(mState.scenarios[repo.id].params.leverageRatio, 2.75);
  assert.equal(mState.scenarios[repo.id].params.initialShockPct, 35);

  mState = updateMarginReflection(mState, repo.id, 'Jangan pakai margin di saham tipis yang rawan ARB.');
  assert.equal(mState.scenarios[repo.id].reflectionNote, 'Jangan pakai margin di saham tipis yang rawan ARB.');

  mState = resetMarginScenario(mState, repo.id);
  assert.equal(mState.scenarios[repo.id].playheadIndex, repo.checkpoints[0].periodIndex);
  assert.equal(mState.scenarios[repo.id].activeStepOrder, 1);
  assert.deepEqual(mState.scenarios[repo.id].visitedStepOrders, [1]);
  assert.deepEqual(mState.scenarios[repo.id].decisionsByCheckpointId, {});
  assert.equal(mState.scenarios[repo.id].params.leverageRatio, repo.defaultParams.leverageRatio);
  assert.equal(mState.scenarios[repo.id].reflectionNote, '');
});

test('Lab Likuiditas Silang & Penetrasi Blok Saham engine, hidden walls, slippage, and helpers', () => {
  const theoryById = new Map(ALL_INVESTMENT_THEORIES.map((t) => [t.id, t]));
  assert.equal(CROSS_LIQUIDITY_SCENARIOS.length, 4);

  for (const s of CROSS_LIQUIDITY_SCENARIOS) {
    assert.equal(s.timeline.length, 16);
    assert.equal(s.causalSteps.length, 4);
    assert.equal(s.checkpoints.length, 3);
    for (const tid of s.relatedTheoryIds) {
      assert.ok(theoryById.has(tid), `Scenario ${s.id} unknown theoryId ${tid}`);
    }
    for (const st of s.causalSteps) {
      assert.ok(theoryById.has(st.linkedTheoryId), `Step ${st.id} unknown theoryId ${st.linkedTheoryId}`);
    }
    for (const cp of s.checkpoints) {
      assert.ok(cp.periodIndex >= 0 && cp.periodIndex < 16);
      assert.equal(cp.options.length, 4);
      assert.equal(cp.options.filter((o) => o.outcome === 'optimal').length, 1);
      assert.equal(cp.options.filter((o) => o.outcome === 'trap').length, 1);
      for (const opt of cp.options) {
        assert.ok(theoryById.has(opt.linkedTheoryId), `Option ${opt.id} unknown theoryId ${opt.linkedTheoryId}`);
      }
    }
  }

  const iceberg = CROSS_LIQUIDITY_SCENARIOS.find((s) => s.id === 'xlq-iceberg-offer-wall')!;
  const vacuum = CROSS_LIQUIDITY_SCENARIOS.find((s) => s.id === 'xlq-thin-bid-vacuum')!;

  const optDecisions = Object.fromEntries(
    iceberg.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'optimal')!.id])
  );
  const trapDecisions = Object.fromEntries(
    iceberg.checkpoints.map((cp) => [cp.id, cp.options.find((o) => o.outcome === 'trap')!.id])
  );

  // Depth ladder always has 10 levels (5 offers + 5 bids) and detects hidden iceberg wall at peak M6 (index 5)
  const iceWall = computeCrossLiquiditySummary(iceberg, 5, optDecisions, iceberg.defaultParams);
  assert.equal(iceWall.depthLadder.length, 10);
  assert.equal(iceWall.depthLadder.filter((r) => r.side === 'offer').length, 5);
  assert.equal(iceWall.depthLadder.filter((r) => r.side === 'bid').length, 5);
  assert.ok(iceWall.currentHiddenOfferLots > iceWall.currentVisibleOfferLots * 2);
  assert.ok(iceWall.currentHiddenSharePct > 40);
  assert.ok(iceWall.verdict === 'tembok_iceberg_terdeteksi' || iceWall.verdict === 'vakum_likuiditas_rawan_slippage');

  const auction = CROSS_LIQUIDITY_SCENARIOS.find((s) => s.id === 'xlq-closing-auction-cross')!;
  const aucPeak = computeCrossLiquiditySummary(auction, 6, {}, auction.defaultParams);
  assert.ok(aucPeak.currentHiddenSharePct > 65);
  assert.equal(aucPeak.verdict, 'tembok_iceberg_terdeteksi');

  // Larger block size strictly raises slippage and Kyle Lambda score
  const smallBlk = computeCrossLiquiditySummary(vacuum, 4, {}, { blockSizeLots: 10000, hiddenWallRatio: 1.0 });
  const largeBlk = computeCrossLiquiditySummary(vacuum, 4, {}, { blockSizeLots: 65000, hiddenWallRatio: 1.0 });
  assert.ok(largeBlk.currentSlippageBps > smallBlk.currentSlippageBps);
  assert.ok(largeBlk.kyleLambdaScore > smallBlk.kyleLambdaScore);
  assert.equal(largeBlk.verdict, 'vakum_likuiditas_rawan_slippage');

  // Raising hidden wall ratio raises hiddenSharePct
  const lowHid = computeCrossLiquiditySummary(iceberg, 5, {}, { blockSizeLots: 30000, hiddenWallRatio: 0.5 });
  const highHid = computeCrossLiquiditySummary(iceberg, 5, {}, { blockSizeLots: 30000, hiddenWallRatio: 4.0 });
  assert.ok(highHid.currentHiddenSharePct > lowHid.currentHiddenSharePct);

  // Optimal outperforms trap
  const trapSum = computeCrossLiquiditySummary(iceberg, 5, trapDecisions, iceberg.defaultParams);
  assert.equal(iceWall.isCompleted, true);
  assert.ok(iceWall.playerNetReturnPct > trapSum.playerNetReturnPct);
  assert.ok(iceWall.disciplineScore > 90 && trapSum.disciplineScore < 20);

  // Local state helpers
  let xState = createDefaultCrossLiquidityLabState();
  assert.equal(xState.scenarios[iceberg.id].playheadIndex, iceberg.checkpoints[0].periodIndex);

  xState = setCrossLiquidityPlayhead(xState, iceberg.id, 9);
  assert.equal(xState.scenarios[iceberg.id].playheadIndex, 9);

  xState = setCrossLiquidityCausalStep(xState, iceberg.id, 4);
  assert.equal(xState.scenarios[iceberg.id].activeStepOrder, 4);
  assert.deepEqual(xState.scenarios[iceberg.id].visitedStepOrders, [1, 4]);

  const cp0 = iceberg.checkpoints[0];
  xState = recordCrossLiquidityDecision(xState, iceberg.id, cp0.id, cp0.options[0].id);
  assert.equal(xState.scenarios[iceberg.id].decisionsByCheckpointId[cp0.id], cp0.options[0].id);

  xState = updateCrossLiquidityParams(xState, iceberg.id, { blockSizeLots: 60000, hiddenWallRatio: 3.5 });
  assert.equal(xState.scenarios[iceberg.id].params.blockSizeLots, 60000);
  assert.equal(xState.scenarios[iceberg.id].params.hiddenWallRatio, 3.5);

  xState = updateCrossLiquidityReflection(xState, iceberg.id, 'Cek apakah HAKA besar benar-benar menggerakkan tick.');
  assert.equal(xState.scenarios[iceberg.id].reflectionNote, 'Cek apakah HAKA besar benar-benar menggerakkan tick.');

  xState = resetCrossLiquidityScenario(xState, iceberg.id);
  assert.equal(xState.scenarios[iceberg.id].playheadIndex, iceberg.checkpoints[0].periodIndex);
  assert.equal(xState.scenarios[iceberg.id].activeStepOrder, 1);
  assert.deepEqual(xState.scenarios[iceberg.id].visitedStepOrders, [1]);
  assert.deepEqual(xState.scenarios[iceberg.id].decisionsByCheckpointId, {});
  assert.equal(xState.scenarios[iceberg.id].params.blockSizeLots, iceberg.defaultParams.blockSizeLots);
  assert.equal(xState.scenarios[iceberg.id].reflectionNote, '');
});








