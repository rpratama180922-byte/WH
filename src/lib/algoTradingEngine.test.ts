import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditMarketData,
  calculatePositionSizing,
  DEFAULT_ALGO_CONFIG,
  DEFAULT_ALGO_STRATEGIES,
  DEFAULT_RISK_MANDATE,
  DEFAULT_SCREENING_CONFIG,
  evaluateStockSignal,
  getIdxTickSize,
  isPaperBuySignalEligible,
  isTradableEquityTicker,
  roundToIdxTick,
  runAlgoBacktest,
  selectPaperCycleCandidates,
  screenStockUniverse,
} from './algoTradingEngine.ts';
import type { AlgoOhlcvBar, AlgoScreeningItem, AlgoStockInput } from './algoTradingTypes.ts';
import { getDataQualityLabel, signalTone } from '../modules/algo-trading/algoUiTypes.ts';

function buildSyntheticBars(days = 260, startPrice = 5000, drift = 0.0012): AlgoOhlcvBar[] {
  const bars: AlgoOhlcvBar[] = [];
  let price = startPrice;
  const baseDate = new Date();
  baseDate.setUTCHours(0, 0, 0, 0);
  baseDate.setUTCDate(baseDate.getUTCDate() - days + 1);
  for (let i = 0; i < days; i++) {
    const dt = new Date(baseDate.getTime() + i * 86400000);
    const wave = Math.sin(i / 9) * 0.008 + Math.cos(i / 21) * 0.005;
    const ret = drift + wave;
    const open = roundToIdxTick(price);
    const close = roundToIdxTick(Math.max(100, price * (1 + ret)));
    const high = roundToIdxTick(Math.max(open, close) * 1.012);
    const low = roundToIdxTick(Math.min(open, close) * 0.988);
    bars.push({
      date: dt.toISOString().slice(0, 10),
      open,
      high,
      low,
      close,
      volume: 12_000_000 + (i % 7) * 1_500_000,
      adjustedClose: close,
      sourceProvider: 'IDX_TEST_FEED',
    });
    price = close;
  }
  return bars;
}

test('isTradableEquityTicker enforces strict stock-only scope', () => {
  assert.equal(isTradableEquityTicker('BBCA').valid, true);
  assert.equal(isTradableEquityTicker('BMRI').valid, true);
  assert.equal(isTradableEquityTicker('BTCUSDT').valid, false);
  assert.equal(isTradableEquityTicker('EURUSD').valid, false);
  assert.equal(isTradableEquityTicker('^JKSE').valid, false);
  assert.equal(isTradableEquityTicker('XAUUSD').valid, false);
  assert.equal(isTradableEquityTicker('FR0095').valid, false);
});

test('IDX tick-size rounding follows BEI price tiers', () => {
  assert.equal(getIdxTickSize(150), 1);
  assert.equal(getIdxTickSize(350), 2);
  assert.equal(getIdxTickSize(1200), 5);
  assert.equal(getIdxTickSize(3800), 10);
  assert.equal(getIdxTickSize(8500), 25);
  assert.equal(roundToIdxTick(8513), 8525);
  assert.equal(roundToIdxTick(1203), 1205);
});

test('auditMarketData blocks empty/invalid OHLCV and never mislabels EOD as LIVE', () => {
  const emptyAudit = auditMarketData({ ticker: 'BBCA', bars: [], sourceName: 'IDX' });
  assert.equal(emptyAudit.dataStatus, 'INCOMPLETE');
  assert.equal(emptyAudit.isValidForAnalysis, false);

  const bars = buildSyntheticBars(120, 8000, 0.001);
  const validAudit = auditMarketData({ ticker: 'BBCA', bars, sourceName: 'IDX_TEST_FEED' });
  assert.equal(validAudit.isValidForAnalysis, true);
  assert.notEqual(validAudit.dataStatus, 'LIVE');
});

test('data quality labels use explicit completeness thresholds', () => {
  assert.equal(getDataQualityLabel(85), 'BAGUS');
  assert.equal(getDataQualityLabel(60), 'CUKUP');
  assert.equal(getDataQualityLabel(59), 'LEMAH');
  assert.equal(signalTone('BUY'), 'positive');
  assert.equal(signalTone('HOLD'), 'info');
  assert.equal(signalTone('RISK BLOCKED'), 'negative');
  assert.equal(signalTone('DATA INSUFFICIENT'), 'warning');
});

test('calculatePositionSizing applies Section 7.4 formula and 100-share IDX lot rounding', () => {
  const sizing = calculatePositionSizing({
    capitalIdr: 100_000_000,
    maxRiskPerTradePct: 1,
    maxSingleStockExposurePct: 15,
    entryPrice: 5000,
    stopLossPrice: 4750,
    idxLotSize: 100,
  });
  assert.equal(sizing.valid, true);
  assert.equal(sizing.riskBudgetIdr, 1_000_000);
  assert.equal(sizing.riskPerShareIdr, 250);
  // Raw shares by risk = 4000, capped by maxPosition (15M / 5000 = 3000 shares = 30 lots)
  assert.equal(sizing.lots, 30);
  assert.equal(sizing.cappedShares, 3000);
  assert.equal(sizing.positionValueIdr, 15_000_000);

  const invalidStop = calculatePositionSizing({
    capitalIdr: 100_000_000,
    maxRiskPerTradePct: 1,
    maxSingleStockExposurePct: 15,
    entryPrice: 5000,
    stopLossPrice: 5200,
  });
  assert.equal(invalidStop.valid, false);
  assert.equal(invalidStop.lots, 0);
  assert.equal(invalidStop.cappedShares, 0);
});

test('evaluateStockSignal enforces Kill Switch and outputs Section 9.2 JSON structure', () => {
  const bars = buildSyntheticBars(180, 7500, 0.0018);
  const last = bars[bars.length - 1];
  const stock: AlgoStockInput = {
    ticker: 'BBCA',
    name: 'Bank Central Asia Tbk',
    exchange: 'IDX (BEI)',
    sector: 'Keuangan',
    assetType: 'STOCK',
    listingStatus: 'ACTIVE',
    close: last.close,
    prevClose: bars[bars.length - 2].close,
    changePct: 1.1,
    volume: last.volume,
    tradingValue: last.close * last.volume,
    marketCap: 1_000_000_000_000_000,
    priceDate: last.date,
    sourceProvider: 'IDX_TEST_FEED',
    bars,
  };
  const strategy = DEFAULT_ALGO_STRATEGIES[0];

  const normal = evaluateStockSignal({
    stock,
    bars,
    strategy,
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: false },
    currentPortfolioExposurePct: 10,
    currentSectorExposurePct: 5,
    currentDrawdownPct: -2,
    oosCalibration: null,
  });
  assert.equal(normal.signal.ticker, 'BBCA');
  assert.equal(normal.signal.exchange, 'IDX (BEI)');
  assert.equal(normal.signal.confidence.score, null);
  assert.equal(normal.signal.risk.gate_steps.length, 8);

  const blocked = evaluateStockSignal({
    stock,
    bars,
    strategy,
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: true, killSwitchReason: 'Test Kill Switch' },
    currentPortfolioExposurePct: 10,
    currentSectorExposurePct: 5,
    currentDrawdownPct: -2,
    oosCalibration: { winRatePct: 62, sampleSize: 40, verdict: 'PASS FOR PAPER TRADING' },
  });
  assert.equal(blocked.signal.signal, 'RISK BLOCKED');
  assert.equal(blocked.signal.risk.risk_gate, 'RISK_BLOCKED');
});

test('evaluateStockSignal applies hard drawdown and exposure vetoes', () => {
  const bars = buildSyntheticBars(180, 7500, 0.0018);
  const last = bars[bars.length - 1];
  const stock: AlgoStockInput = {
    ticker: 'BBCA',
    name: 'Bank Central Asia Tbk',
    exchange: 'IDX (BEI)',
    sector: 'Keuangan',
    assetType: 'STOCK',
    listingStatus: 'ACTIVE',
    close: last.close,
    prevClose: bars[bars.length - 2].close,
    changePct: 1.1,
    volume: last.volume,
    tradingValue: last.close * last.volume,
    marketCap: 1_000_000_000_000_000,
    priceDate: last.date,
    sourceProvider: 'IDX_TEST_FEED',
    bars,
  };

  const drawdownBlocked = evaluateStockSignal({
    stock,
    bars,
    strategy: DEFAULT_ALGO_STRATEGIES[0],
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: false },
    currentPortfolioExposurePct: 10,
    currentSectorExposurePct: 5,
    currentDrawdownPct: -20,
  });

  assert.equal(
    drawdownBlocked.signal.risk.gate_steps.some((step) => step.name.includes('Drawdown') && step.severity === 'BLOCK'),
    true
  );

  const exposureBlocked = evaluateStockSignal({
    stock,
    bars,
    strategy: DEFAULT_ALGO_STRATEGIES[0],
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: false },
    currentPortfolioExposurePct: 61,
    currentSectorExposurePct: 31,
    currentDrawdownPct: -1,
  });
  assert.equal(
    exposureBlocked.signal.risk.gate_steps.some((step) => step.name.includes('Exposure') && step.severity === 'BLOCK'),
    true
  );
});

test('evaluateStockSignal abstains when cached market data is stale', () => {
  const freshBars = buildSyntheticBars(180, 7500, 0.0018);
  const staleBars = freshBars.map((bar) => ({
    ...bar,
    date: new Date(Date.parse(bar.date) - 30 * 86_400_000).toISOString().slice(0, 10),
  }));
  const last = staleBars[staleBars.length - 1];
  const stock: AlgoStockInput = {
    ticker: 'BBCA',
    name: 'Bank Central Asia Tbk',
    exchange: 'IDX (BEI)',
    sector: 'Keuangan',
    assetType: 'STOCK',
    listingStatus: 'ACTIVE',
    close: last.close,
    prevClose: staleBars[staleBars.length - 2].close,
    changePct: 1.1,
    volume: last.volume,
    tradingValue: last.close * last.volume,
    marketCap: 1_000_000_000_000_000,
    priceDate: last.date,
    sourceProvider: 'IDX_TEST_FEED',
    bars: staleBars,
  };

  const result = evaluateStockSignal({
    stock,
    bars: staleBars,
    strategy: DEFAULT_ALGO_STRATEGIES[0],
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: false },
  });

  assert.equal(result.audit.dataStatus, 'HISTORICAL');
  assert.equal(result.audit.qualityScore, 90);
  assert.equal(result.signal.signal, 'DATA INSUFFICIENT');
  assert.equal(result.signal.risk.risk_gate, 'DATA_BLOCKED');
  assert.equal(result.signal.decision, 'FIX_DATA_FIRST');

  const incompleteBars = freshBars.slice(-20);
  const incompleteStock = { ...stock, bars: incompleteBars, priceDate: incompleteBars.at(-1)?.date ?? null };
  const incompleteResult = evaluateStockSignal({
    stock: incompleteStock,
    bars: incompleteBars,
    strategy: DEFAULT_ALGO_STRATEGIES[0],
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: false },
  });
  assert.equal(incompleteResult.audit.dataStatus, 'INCOMPLETE');
  assert.equal(incompleteResult.audit.qualityScore, 40);
  assert.equal(incompleteResult.signal.signal, 'DATA INSUFFICIENT');
  assert.equal(incompleteResult.signal.risk.risk_gate, 'DATA_BLOCKED');
});

test('evaluateStockSignal does not treat reference baseline bars as actual market data', () => {
  const bars = buildSyntheticBars(180, 7500, 0.0018).map((bar) => ({
    ...bar,
    sourceProvider: 'IDX_REFERENCE_BASELINE',
  }));
  const last = bars[bars.length - 1];
  const stock: AlgoStockInput = {
    ticker: 'BBCA',
    name: 'Bank Central Asia Tbk',
    exchange: 'IDX (BEI)',
    sector: 'Keuangan',
    assetType: 'STOCK',
    listingStatus: 'ACTIVE',
    close: last.close,
    prevClose: bars[bars.length - 2].close,
    changePct: 1.1,
    volume: last.volume,
    tradingValue: last.close * last.volume,
    marketCap: 1_000_000_000_000_000,
    priceDate: last.date,
    sourceProvider: 'IDX_REFERENCE_BASELINE',
    bars,
  };
  const result = evaluateStockSignal({
    stock,
    bars,
    strategy: DEFAULT_ALGO_STRATEGIES[0],
    mandate: DEFAULT_RISK_MANDATE,
    moduleConfig: { ...DEFAULT_ALGO_CONFIG, killSwitchActive: false },
  });

  assert.equal(result.audit.dataStatus, 'INCOMPLETE');
  assert.equal(result.audit.qualityScore, 40);
  assert.equal(getDataQualityLabel(result.audit.qualityScore), 'LEMAH');
  assert.equal(result.signal.signal, 'DATA INSUFFICIENT');
  assert.equal(result.signal.risk.risk_gate, 'DATA_BLOCKED');
});

test('screenStockUniverse classifies stocks into the 6 blueprint buckets', () => {
  const barsGood = buildSyntheticBars(120, 6000, 0.0025);
  const barsIlliquid = buildSyntheticBars(120, 60, -0.001).map((b) => ({ ...b, volume: 1000 }));
  const stocks: AlgoStockInput[] = [
    {
      ticker: 'BMRI',
      name: 'Bank Mandiri Tbk',
      exchange: 'IDX (BEI)',
      sector: 'Keuangan',
      assetType: 'STOCK',
      listingStatus: 'ACTIVE',
      close: barsGood[barsGood.length - 1].close,
      prevClose: barsGood[barsGood.length - 2].close,
      changePct: 1.5,
      volume: barsGood[barsGood.length - 1].volume,
      tradingValue: barsGood[barsGood.length - 1].close * barsGood[barsGood.length - 1].volume,
      marketCap: 500_000_000_000_000,
      priceDate: barsGood[barsGood.length - 1].date,
      sourceProvider: 'IDX_TEST_FEED',
      bars: barsGood,
    },
    {
      ticker: 'ILLQ',
      name: 'Emiten Tidak Likuid Tbk',
      exchange: 'IDX (BEI)',
      sector: 'Lainnya',
      assetType: 'STOCK',
      listingStatus: 'ACTIVE',
      close: 60,
      prevClose: 61,
      changePct: -1.6,
      volume: 1000,
      tradingValue: 60_000,
      marketCap: 50_000_000_000,
      priceDate: barsIlliquid[barsIlliquid.length - 1].date,
      sourceProvider: 'IDX_TEST_FEED',
      bars: barsIlliquid,
    },
  ];
  const res = screenStockUniverse({
    stocks,
    benchmarkBars: buildSyntheticBars(120, 7000, 0.0005),
    config: DEFAULT_SCREENING_CONFIG,
  });

  test('paper signal cycle selects only eligible, OOS-validated candidates and respects its cap', () => {
    const screeningItem = (
      ticker: string,
      listType: AlgoScreeningItem['listType'],
      recommendedStrategyId: string | null
    ): AlgoScreeningItem => ({
      ticker,
      name: ticker,
      exchange: 'IDX (BEI)',
      sector: 'Keuangan',
      bucket: 'Strong Trend',
      listType,
      timeframe: '1D',
      close: 1000,
      changePct: 0,
      avgDailyValueIdr: 5_000_000_000,
      avgVolume: 1_000_000,
      annualizedVolPct: 25,
      rsi14: 55,
      adx14: 25,
      ma20: 1000,
      ma50: 900,
      ret20dPct: 5,
      relativeStrengthPct: 3,
      zScore20: 1,
      atrPct: 2,
      dataStatus: 'DELAYED',
      priceDate: '2026-12-15',
      sourceProvider: 'IDX_TEST',
      passedReasons: [],
      riskNotes: [],
      exclusionReasons: [],
      recommendedStrategyId,
    });

    const result = selectPaperCycleCandidates({
      items: [
        screeningItem('BBCA', 'ELIGIBLE', 'STRAT_TREND_01'),
        screeningItem('BMRI', 'ELIGIBLE', 'STRAT_TREND_01'),
        screeningItem('WATCH', 'WATCHLIST', 'STRAT_TREND_01'),
      ],
      validatedExperiments: [
        { ticker: 'BBCA', strategyId: 'STRAT_TREND_01', verdict: 'PASS FOR PAPER TRADING', oosTrades: 8 },
        { ticker: 'BMRI', strategyId: 'STRAT_TREND_01', verdict: 'NEEDS MORE VALIDATION', oosTrades: 12 },
      ],
      limit: 1,
    });

    assert.deepEqual(result.candidates, [{ ticker: 'BBCA', strategyId: 'STRAT_TREND_01' }]);
    assert.equal(result.skipped.length, 1);
    assert.equal(result.skipped[0].ticker, 'BMRI');
  });

  test('paper BUY proposals require BUY, complete data, and an approved Risk Gate', () => {
    assert.equal(
      isPaperBuySignalEligible({
        signal: 'BUY',
        risk: { risk_gate: 'APPROVED_FOR_PROPOSAL' },
        data_status: 'DELAYED',
      }),
      true
    );
    assert.equal(
      isPaperBuySignalEligible({
        signal: 'HOLD',
        risk: { risk_gate: 'APPROVED_FOR_PROPOSAL' },
        data_status: 'VALID',
      }),
      false
    );
    assert.equal(
      isPaperBuySignalEligible({
        signal: 'BUY',
        risk: { risk_gate: 'NOT_APPROVED' },
        data_status: 'VALID',
      }),
      false
    );
    assert.equal(
      isPaperBuySignalEligible({
        signal: 'BUY',
        risk: { risk_gate: 'APPROVED_FOR_PROPOSAL' },
        data_status: 'INCOMPLETE',
      }),
      false
    );
  });
  assert.equal(res.summary.totalScanned, 2);
  const illqRow = res.items.find((x) => x.ticker === 'ILLQ');
  assert.equal(illqRow?.listType, 'EXCLUDED');
  assert.ok(illqRow?.bucket === 'Excluded' || illqRow?.bucket === 'High Risk / Low Liquidity');
});

test('runAlgoBacktest executes Event-Driven & Vectorized modes with OOS split and costs', () => {
  const bars = buildSyntheticBars(300, 4000, 0.0014);
  const bench = buildSyntheticBars(300, 7000, 0.0006);
  const strategy = DEFAULT_ALGO_STRATEGIES[0];

  const eventRes = runAlgoBacktest({
    ticker: 'BBCA',
    bars,
    benchmarkBars: bench,
    strategy,
    mandate: DEFAULT_RISK_MANDATE,
    simulationMode: 'EVENT_DRIVEN',
    inSampleRatio: 0.7,
    embargoDays: 5,
  });

  const vecRes = runAlgoBacktest({
    ticker: 'BBCA',
    bars,
    benchmarkBars: bench,
    strategy,
    mandate: DEFAULT_RISK_MANDATE,
    simulationMode: 'VECTORIZED',
    inSampleRatio: 0.7,
    embargoDays: 5,
  });

  assert.equal(eventRes.simulationMode, 'EVENT_DRIVEN');
  assert.equal(vecRes.simulationMode, 'VECTORIZED');
  assert.ok(eventRes.reproducibilityHash.length > 0);
  assert.ok(eventRes.equityCurve.some((pt) => pt.segment === 'IN_SAMPLE'));
  assert.ok(eventRes.equityCurve.some((pt) => pt.segment === 'OUT_OF_SAMPLE'));
  assert.ok(eventRes.stressTests.length >= 2);
  assert.ok(eventRes.biasAudit.length >= 4);
  assert.ok(eventRes.executionAssumptions.fillTiming.toLowerCase().includes('open'));
});
