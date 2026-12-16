import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import type { Server } from 'node:http';
import express from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { assets, exchanges, marketPrices } from '../db/schema.ts';
import type { AlgoIntelligenceReview } from '../lib/algoTradingTypes.ts';
import { algoTradingRouter } from './routes/algoTrading.ts';
import {
  buildCompanyAnomalyEvidence,
  buildMarketSurveillanceEvidence,
  evaluateChiefIntelligenceDecision,
  getAlgoOverviewService,
  reconcilePaperAccountService,
  resetPaperAccountService,
} from './services/algoTradingService.ts';
import { shutdownPythonQuantWorkers } from './services/pythonQuantRunner.ts';
import { ensureMarketMasterSeeded } from '../services/marketData/syncService.ts';

function closeTestServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

test('Algorithmic Trading overview preserves research-only and disabled-broker defaults', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/algo-trading', algoTradingRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/algo-trading/overview`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.config.executionMode, 'RESEARCH_ONLY');
    assert.equal(body.config.brokerIntegration, 'DISABLED');
    assert.equal(body.config.liveTradingEnabled, false);
    assert.ok(Array.isArray(body.paperTrading.reconciliationHistory));
  } finally {
    await closeTestServer(server);
  }
});

test('Paper proposal, decision, reset, and reconciliation routes require authentication', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/algo-trading', algoTradingRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  try {
    for (const [path, method, body] of [
      ['/api/algo-trading/paper/proposals', 'POST', { ticker: 'BBCA', strategyId: 'STRAT_TREND_01', side: 'BUY' }],
      ['/api/algo-trading/paper/proposals/PROP-TEST/decide', 'POST', { decision: 'APPROVE' }],
      ['/api/algo-trading/paper/reset', 'POST', {}],
      ['/api/algo-trading/paper/reconcile', 'POST', {}],
      ['/api/algo-trading/paper/cycle', 'POST', { maxCandidates: 15 }],
    ] as const) {
      const res: Response = await fetch(`http://127.0.0.1:${address.port}${path}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(res.status, 401, `${method} ${path}`);
    }
  } finally {
    await closeTestServer(server);
  }
});

test('Module 08 integrated review route is reachable and abstains on out-of-scope input', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/algo-trading', algoTradingRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/algo-trading/intelligence/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticker: 'BTC-USD' }),
    });
    assert.equal(res.status, 200);
    const review = await res.json();
    assert.equal(review.decision, 'BLOCKED');
    assert.equal(review.hardRiskVeto, true);
    assert.equal(review.dataQuality.status, 'BLOCKED');
    assert.equal(review.physics.status, 'UNAVAILABLE');
    assert.equal(review.forecast.status, 'UNAVAILABLE');
    assert.equal(review.agents.length, 10);
    assert.equal(review.executionBoundary, 'PAPER_ONLY_HUMAN_APPROVAL_REQUIRED');

    const overviewResponse = await fetch(`http://127.0.0.1:${address.port}/api/algo-trading/overview`);
    const overview = await overviewResponse.json();
    assert.equal(overview.recentIntelligenceReviews[0].reviewId, review.reviewId);
  } finally {
    await closeTestServer(server);
  }
});

test('Module 08 integrates real Python engines with a valid local OHLCV fixture', async () => {
  await ensureMarketMasterSeeded();
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 3).toUpperCase();
  const ticker = `Q${suffix}`;
  const [exchange] = await db.select().from(exchanges).where(eq(exchanges.code, 'IDX')).limit(1);
  assert.ok(exchange);
  const assetId = crypto.randomUUID();
  let server: Server | null = null;
  const today = new Date();
  const tradingDates: string[] = [];
  for (
    let cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
    tradingDates.length < 150;
    cursor.setUTCDate(cursor.getUTCDate() - 1)
  ) {
    const weekday = cursor.getUTCDay();
    if (weekday !== 0 && weekday !== 6) tradingDates.push(cursor.toISOString().slice(0, 10));
  }
  tradingDates.reverse();

  try {
    await db.insert(assets).values({
      id: assetId,
      exchangeId: exchange.id,
      symbol: ticker,
      yahooSymbol: `${ticker}.JK`,
      name: 'Module 08 Test Fixture',
      assetType: 'EQUITY',
      board: 'MAIN',
      currency: 'IDR',
      lotSize: 100,
      listingStatus: 'ACTIVE',
    });
    await db.insert(marketPrices).values(
      tradingDates.map((priceDate, index) => {
        const close = 400 + index * 1.1 + Math.sin(index / 4) * 2;
        return {
          assetId,
          priceDate,
          open: String(close * 0.995),
          high: String(close * 1.015),
          low: String(close * 0.985),
          close: String(close),
          adjClose: String(close),
          volume: '1000000',
          tradingValue: String(close * 1_000_000),
          sourceProvider: 'TEST_OHLCV_FIXTURE',
        };
      })
    );

    const app = express();
    app.use(express.json());
    app.use('/api/algo-trading', algoTradingRouter);
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server!.once('listening', resolve));
    const address = server.address();
    assert.ok(address && typeof address === 'object');
    const response = await fetch(`http://127.0.0.1:${address.port}/api/algo-trading/intelligence/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticker }),
    });
    assert.equal(response.status, 200);
    const review = (await response.json()) as AlgoIntelligenceReview;
    assert.ok(review);
    assert.equal(review.dataQuality.status, 'PASS');
    assert.equal(review.dataQuality.bars, 150);
    assert.equal(review.physics.status, 'COMPLETED', review.physics.unavailableReason ?? undefined);
    assert.equal(review.forecast.status, 'COMPLETED', review.forecast.unavailableReason ?? undefined);
    assert.deepEqual(review.forecast.horizons.map(({ horizonDays }) => horizonDays), [1, 3, 5, 10]);
    assert.ok(review.marketSurveillance);
    assert.equal(review.agents.find((agent) => agent.agentNumber === 1)?.status, review.marketSurveillance.status);
    assert.equal(review.agents.find((agent) => agent.agentNumber === 2)?.status, 'UNAVAILABLE');
    assert.equal(review.crossSectionalAlpha?.status, 'UNAVAILABLE');
    assert.equal(review.agents.find((agent) => agent.agentNumber === 6)?.status, 'UNAVAILABLE');
    assert.match(review.agents.find((agent) => agent.agentNumber === 2)?.limitation ?? '', /terverifikasi|OHLCV/i);
    assert.ok(review.agents.find((agent) => agent.agentNumber === 2)?.executionRef);
    assert.ok(review.agents.find((agent) => agent.agentNumber === 2)?.executedAt);
    assert.notEqual(review.decision, 'PAPER_CANDIDATE', 'a fixture without OOS validation cannot create a paper candidate');
  } finally {
    if (server) await closeTestServer(server);
    await db.delete(marketPrices).where(eq(marketPrices.assetId, assetId));
    await db.delete(assets).where(eq(assets.id, assetId));
    shutdownPythonQuantWorkers();
  }
});

test('Module 08 surveillance engines use verified fresh OHLCV and abstain on baseline/test inputs', () => {
  const bars = Array.from({ length: 41 }, (_unused, index) => {
    const close = index === 40 ? 140 : 100 + index * 0.1;
    return {
      date: new Date(Date.UTC(2025, 0, index + 1)).toISOString().slice(0, 10),
      open: close,
      high: close * 1.01,
      low: close * 0.99,
      close,
      adjustedClose: close,
      volume: 100_000,
      sourceProvider: 'YAHOO_IDX',
    };
  });
  const latestDate = bars[bars.length - 1].date;
  const market = buildMarketSurveillanceEvidence(bars, latestDate);
  const company = buildCompanyAnomalyEvidence(bars, 'BBCA', 'YAHOO_IDX', latestDate);

  assert.equal(market.status, 'COMPLETED');
  assert.ok(market.anomaly);
  assert.equal(company.status, 'COMPLETED');
  assert.equal(company.signal, 'ANOMALY_DETECTED');
  assert.ok(company.sourceRef?.includes('BBCA'));

  const stale = buildMarketSurveillanceEvidence(bars, '2025-02-11');
  assert.equal(stale.status, 'BLOCKED');
  assert.equal(buildMarketSurveillanceEvidence(bars, latestDate, 'HISTORICAL').status, 'BLOCKED');
  assert.equal(
    buildCompanyAnomalyEvidence(bars, 'BBCA', 'YAHOO_IDX', latestDate, 'HISTORICAL').status,
    'UNAVAILABLE'
  );

  const testFixture = bars.map((bar) => ({ ...bar, sourceProvider: 'TEST_OHLCV_FIXTURE' }));
  assert.equal(buildMarketSurveillanceEvidence(testFixture, latestDate).status, 'UNAVAILABLE');
  assert.equal(
    buildCompanyAnomalyEvidence(testFixture, 'BBCA', 'TEST_OHLCV_FIXTURE', latestDate).status,
    'UNAVAILABLE'
  );
});

test('Chief decision hard-vetoes risk failures despite bullish evidence', () => {
  const result = evaluateChiefIntelligenceDecision({
    dataValid: true,
    killSwitchActive: false,
    signal: 'BUY',
    riskGate: 'RISK_BLOCKED',
    physicsSignal: 'HIGH_CONVICTION',
    forecastHorizonResults: [1, 3, 5, 10].map((horizonDays) => ({
      horizonDays,
      predictedClose: 110,
      predictedReturnPct: 10,
      lowerP10: 105,
      medianP50: 110,
      upperP90: 115,
      holdoutMetrics: {},
    })),
    strategyVerdict: 'PASS FOR PAPER TRADING',
  });
  assert.equal(result.decision, 'BLOCKED');
  assert.equal(result.hardRiskVeto, true);
});

test('Chief decision requires actual four-horizon forecast, Physics confirmation and OOS validation', () => {
  const result = evaluateChiefIntelligenceDecision({
    dataValid: true,
    killSwitchActive: false,
    signal: 'BUY',
    riskGate: 'APPROVED_FOR_PROPOSAL',
    physicsSignal: 'CONFIRMED',
    forecastHorizonResults: [1, 3, 5, 10].map((horizonDays) => ({
      horizonDays,
      predictedClose: 110,
      predictedReturnPct: 10,
      lowerP10: 105,
      medianP50: 110,
      upperP90: 115,
      holdoutMetrics: {},
    })),
    strategyVerdict: 'PASS FOR PAPER TRADING',
  });
  assert.equal(result.decision, 'PAPER_CANDIDATE');
  assert.equal(result.hardRiskVeto, false);

  const incomplete = evaluateChiefIntelligenceDecision({
    dataValid: true,
    killSwitchActive: false,
    signal: 'BUY',
    riskGate: 'APPROVED_FOR_PROPOSAL',
    physicsSignal: null,
    forecastHorizonResults: [],
    strategyVerdict: null,
  });
  assert.equal(incomplete.decision, 'WATCH');
});

test('Paper reconciliation persists a truthful mark-to-market snapshot', async () => {
  resetPaperAccountService('TEST_RECONCILIATION');
  const snapshot = await reconcilePaperAccountService('TEST_RECONCILIATION');
  assert.equal(snapshot.positions.length, 0);
  assert.equal(snapshot.totalEquityIdr, 100_000_000);
  assert.equal(snapshot.positionsValueIdr, 0);
  assert.equal(snapshot.totalExposurePct, 0);
  assert.equal(typeof snapshot.sectorExposurePct, 'object');
});
