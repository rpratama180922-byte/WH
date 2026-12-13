import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeCorrelationRmtAndNetwork,
  analyzeDistributionAndStylizedFacts,
  analyzeMicrostructureProxies,
  analyzeScalingAndComplexity,
  auditEconophysicsData,
  buildSingleStockEconophysicsReport,
  calculateOrderBookImbalance,
  computeReturnSeries,
  isEconophysicsEquityTicker,
  runAgentBasedSimulation,
} from './econophysicsEngine.ts';
import type { EconoOhlcvBar, EconoStockSeriesInput } from './econophysicsTypes.ts';

function generateDeterministicStockBars(
  count: number,
  seed: number,
  basePrice = 4500,
  marketSeries?: number[]
): EconoOhlcvBar[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const randNorm = () => {
    const u1 = Math.max(1e-9, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const bars: EconoOhlcvBar[] = [];
  let price = basePrice;
  let sigma = 0.015;
  const start = new Date('2025-01-02T00:00:00Z');

  for (let i = 0; i < count; i++) {
    const dt = new Date(start.getTime() + i * 86_400_000);
    const date = dt.toISOString().slice(0, 10);
    const shock = randNorm();
    // Inject volatility clustering + occasional fat-tail shock
    const tailJump = i % 37 === 0 ? (shock >= 0 ? 0.045 : -0.052) : 0;
    const mkt = marketSeries ? (marketSeries[i] ?? 0) * 0.65 : 0;
    const ret = 0.0003 + mkt + sigma * shock + tailJump;
    sigma = Math.min(0.06, Math.max(0.008, 0.004 + 0.72 * sigma + 0.24 * Math.abs(ret)));

    const open = price;
    const close = Math.max(50, Number((open * Math.exp(ret)).toFixed(2)));
    const high = Number((Math.max(open, close) * (1 + 0.006 + rand() * 0.01)).toFixed(2));
    const low = Number((Math.min(open, close) * (1 - 0.006 - rand() * 0.01)).toFixed(2));
    const volume = Math.round(12_000_000 * (0.6 + Math.abs(ret) * 40 + rand()));

    bars.push({
      date,
      open,
      high,
      low,
      close,
      adjustedClose: close,
      volume,
      sourceProvider: 'TEST_IDX_EOD',
    });
    price = close;
  }
  return bars;
}

test('1. Equity-only guard blocks crypto, forex, commodities, bonds, and rejects index unless benchmark allowed', () => {
  assert.equal(isEconophysicsEquityTicker('BBCA').valid, true);
  assert.equal(isEconophysicsEquityTicker('BBRI.JK').valid, true);
  assert.equal(isEconophysicsEquityTicker('BTCUSDT').valid, false);
  assert.equal(isEconophysicsEquityTicker('EURUSD').valid, false);
  assert.equal(isEconophysicsEquityTicker('XAUUSD').valid, false);
  assert.equal(isEconophysicsEquityTicker('FR0095').valid, false);
  assert.equal(isEconophysicsEquityTicker('^JKSE', undefined, false).valid, false);
  assert.equal(isEconophysicsEquityTicker('^JKSE', undefined, true).valid, true);
});

test('2. Data audit marks empty bars as INCOMPLETE and valid historical bars as DELAYED/HISTORICAL', () => {
  const emptyStock: EconoStockSeriesInput = {
    ticker: 'BBCA',
    name: 'Bank Central Asia',
    exchange: 'IDX (BEI)',
    sector: 'Keuangan',
    bars: [],
  };
  const emptyAudit = auditEconophysicsData({ stock: emptyStock });
  assert.equal(emptyAudit.dataStatus, 'INCOMPLETE');
  assert.equal(emptyAudit.isFitForResearch, false);

  const validBars = generateDeterministicStockBars(180, 101);
  const validAudit = auditEconophysicsData({ stock: { ...emptyStock, bars: validBars } });
  assert.ok(validAudit.dataStatus === 'DELAYED' || validAudit.dataStatus === 'HISTORICAL');
  assert.equal(validAudit.isFitForResearch, true);
  assert.equal(validAudit.totalBars, 180);
  assert.ok(validAudit.unavailableDatasets.some((d) => d.toLowerCase().includes('order book')));
});

test('3. Distribution & stylized facts compute log/simple returns, moments, KS, QQ, ACF, and aggregational Gaussianity', () => {
  const bars = generateDeterministicStockBars(220, 202);
  const logRet = computeReturnSeries(bars, 'LOG');
  const simpRet = computeReturnSeries(bars, 'SIMPLE');
  assert.equal(logRet.returns.length, 219);
  assert.equal(simpRet.returns.length, 219);

  const dist = analyzeDistributionAndStylizedFacts(bars, 'LOG');
  assert.equal(dist.sampleSize, 219);
  assert.ok(dist.histogram.length > 5);
  assert.ok(dist.qqPlot.length > 10);
  assert.ok(dist.acfSeries.length >= 10);
  assert.equal(dist.aggregationalGaussianity.length, 3);
  assert.ok(Number.isFinite(dist.excessKurtosis));
  assert.ok(Number.isFinite(dist.ksDistanceNormal));
  assert.ok(dist.volatilityClustering.rollingVolSeries.length > 100);
});

test('4. Scaling, MF-DFA surrogate, and entropy complexity metrics compute cleanly', () => {
  const bench = generateDeterministicStockBars(220, 303, 7200);
  const bars = generateDeterministicStockBars(220, 404, 5200);
  const sc = analyzeScalingAndComplexity({ bars, benchmarkBars: bench, returnType: 'LOG' });
  assert.ok(sc.hurstDfa !== null && sc.hurstDfa > 0.05 && sc.hurstDfa < 1.2);
  assert.ok(sc.hurstDma !== null);
  assert.ok(sc.hurstRs !== null);
  assert.ok(sc.hurstConsensus !== null);
  assert.ok(sc.scalingPoints.length >= 4);
  assert.equal(sc.multifractal.enabled, true);
  assert.ok(sc.multifractal.points.length >= 5);
  assert.ok(sc.entropy.permutationEntropyOrder3 !== null);
  assert.ok(sc.entropy.shannonEntropyBits !== null);
  assert.ok(sc.entropy.lempelZivComplexity !== null);
  assert.ok(sc.caveats.length >= 2);
});

test('5. Correlation matrix, Jacobi RMT Marchenko-Pastur, network topology, and CSAD herding', () => {
  const marketFactor: number[] = [];
  for (let i = 0; i < 160; i++) {
    marketFactor.push(Math.sin(i * 0.25) * 0.012);
  }
  const stocks: EconoStockSeriesInput[] = [
    { ticker: 'BBCA', name: 'BCA', exchange: 'IDX', sector: 'Keuangan', bars: generateDeterministicStockBars(160, 11, 9000, marketFactor) },
    { ticker: 'BBRI', name: 'BRI', exchange: 'IDX', sector: 'Keuangan', bars: generateDeterministicStockBars(160, 22, 4800, marketFactor) },
    { ticker: 'BMRI', name: 'Mandiri', exchange: 'IDX', sector: 'Keuangan', bars: generateDeterministicStockBars(160, 33, 6200, marketFactor) },
    { ticker: 'TLKM', name: 'Telkom', exchange: 'IDX', sector: 'Infrastruktur', bars: generateDeterministicStockBars(160, 44, 3100, marketFactor) },
    { ticker: 'ASII', name: 'Astra', exchange: 'IDX', sector: 'Perindustrian', bars: generateDeterministicStockBars(160, 55, 5100, marketFactor) },
    { ticker: 'UNVR', name: 'Unilever', exchange: 'IDX', sector: 'Konsumer', bars: generateDeterministicStockBars(160, 66, 2600, marketFactor) },
  ];

  const res = analyzeCorrelationRmtAndNetwork({
    stocks,
    corrMethod: 'PEARSON',
    edgeThreshold: 0.25,
    rollingWindow: 40,
    returnType: 'LOG',
  });

  assert.equal(res.universeCount, 6);
  assert.equal(res.correlationMatrix.length, 6);
  assert.equal(res.rmt.eigenSpectrum.length, 6);
  assert.ok(res.rmt.lambdaMaxMp > res.rmt.lambdaMinMp);
  assert.ok(res.rmt.mpDensityCurve.length > 5);
  assert.equal(res.network.nodes.length, 6);
  assert.ok(res.network.thresholdSensitivity.length >= 3);
  assert.ok(res.network.causationWarning.length > 20);
  assert.ok(res.herding.series.length > 10);
});

test('6. Microstructure honestly reports Order Book L2 NOT_AVAILABLE and OBI calculator computes exact formula', () => {
  const bars = generateDeterministicStockBars(120, 707);
  const micro = analyzeMicrostructureProxies(bars);
  assert.equal(micro.orderBookAvailable, false);
  assert.equal(micro.orderBookStatus, 'NOT_AVAILABLE');
  assert.ok(micro.amihudIlliquidity.medianIlliqPerBillionIdr !== null);
  assert.ok(micro.amihudIlliquidity.series.length > 20);

  const obiValid = calculateOrderBookImbalance(1500, 500);
  assert.equal(obiValid.valid, true);
  assert.equal(obiValid.obi, 0.5);

  const obiEmpty = calculateOrderBookImbalance(0, 0);
  assert.equal(obiEmpty.valid, false);
  assert.equal(obiEmpty.obi, null);
});

test('7. Seeded 6-agent ABM is reproducible and single-stock report enforces RESEARCH_ONLY honesty', () => {
  const run1 = runAgentBasedSimulation({ steps: 180, seed: 2026 });
  const run2 = runAgentBasedSimulation({ steps: 180, seed: 2026 });

  assert.equal(run1.dataLabel, 'SIMULASI_ABM_BUKAN_DATA_AKTUAL');
  assert.equal(run1.agentSummary.length, 6);
  assert.deepEqual(run1.series, run2.series);

  const stock: EconoStockSeriesInput = {
    ticker: 'BBCA',
    name: 'Bank Central Asia Tbk',
    exchange: 'IDX (BEI)',
    sector: 'Keuangan',
    bars: generateDeterministicStockBars(180, 909),
  };
  const bench = generateDeterministicStockBars(180, 910, 7100);
  const report = buildSingleStockEconophysicsReport({ stock, benchmarkBars: bench, returnType: 'LOG' });

  assert.equal(report.dataLabel, 'DATA_AKTUAL_RISET');
  assert.ok(typeof report.experimentId === 'string' && report.experimentId.length > 5);
  assert.ok(report.structuredTextReport.includes('NOT AVAILABLE'));
  assert.ok(report.structuredTextReport.includes('STATISTICAL PROFILE'));
});
