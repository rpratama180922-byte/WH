import test from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import express from 'express';
import { healthRouter } from './routes/health.ts';
import { marketRouter } from './routes/market.ts';
import { portfolioRouter } from './routes/portfolio.ts';
import { intelligenceRouter } from './routes/intelligence.ts';
import { algoTradingRouter } from './routes/algoTrading.ts';

function startCoreTestServer() {
  const app = express();
  app.use(express.json());
  app.use('/api', healthRouter);
  app.use('/api/market', marketRouter);
  app.use('/api', portfolioRouter);
  app.use('/api/v1/intelligence', intelligenceRouter);
  app.use('/api/algo-trading', algoTradingRouter);

  return new Promise<{ server: Server; baseUrl: string }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function closeCoreTestServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
    server.closeAllConnections();
  });
}

test('Core HTTP flow: health check, multi-portfolio CRUD + ledger BUY reconciliation, and IHSG benchmark history', async () => {
  const { db } = await import('../db/index.ts');
  const { users } = await import('../db/schema.ts');
  const { eq } = await import('drizzle-orm');

  const { server, baseUrl } = await startCoreTestServer();
  const wsUser = `core_flow_${Date.now()}`;

  try {
    // 1. Health & Market Overview + IHSG History
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);

    const ihsgRes = await fetch(`${baseUrl}/api/market/indices/%5EJKSE/history`);
    assert.equal(ihsgRes.status, 200);
    const ihsgJson = await ihsgRes.json();
    assert.ok(Array.isArray(ihsgJson.bars) && ihsgJson.bars.length >= 20);

    // 2. Unauthenticated request blocked with 401
    const unauthRes = await fetch(`${baseUrl}/api/portfolios`);
    assert.equal(unauthRes.status, 401);

    // 3. Create second portfolio with initial cash and record a BUY transaction
    const listInit = await fetch(`${baseUrl}/api/portfolios`, {
      headers: { 'X-Workspace-User': wsUser, 'X-Workspace-Name': 'Core%20Tester' },
    });
    assert.equal(listInit.status, 200);
    const initData = await listInit.json();
    assert.equal(initData.portfolios.length, 1);

    const createRes = await fetch(`${baseUrl}/api/portfolios`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Workspace-User': wsUser,
        'X-Workspace-Name': 'Core%20Tester',
      },
      body: JSON.stringify({
        name: 'Portofolio Komparasi IDX',
        strategyType: 'MOMENTUM',
        costBasisMethod: 'FIFO',
        initialCash: 100_000_000,
      }),
    });
    assert.equal(createRes.status, 201);
    const createdPort = await createRes.json();

    const buyRes = await fetch(`${baseUrl}/api/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Workspace-User': wsUser,
      },
      body: JSON.stringify({
        portfolioId: createdPort.id,
        symbol: 'BBCA',
        txType: 'BUY',
        txDate: '2026-11-15',
        units: 1000,
        price: 9500,
        feeAmount: 14250,
        taxAmount: 0,
      }),
    });
    assert.equal(buyRes.status, 201);

    // 4. Reload portfolios and verify cash & equity ledger reconciliation
    const afterRes = await fetch(`${baseUrl}/api/portfolios`, {
      headers: { 'X-Workspace-User': wsUser },
    });
    assert.equal(afterRes.status, 200);
    const afterJson = await afterRes.json();
    assert.equal(afterJson.portfolios.length, 2);

    const target = afterJson.portfolios.find((p: { id: string }) => p.id === createdPort.id);
    assert.ok(target);
    assert.equal(target.summary.holdings.length, 1);
    assert.equal(target.summary.holdings[0].symbol, 'BBCA');
    assert.equal(target.summary.holdings[0].units, 1000);
    assert.equal(target.summary.cashBalance, 100_000_000 - (1000 * 9500 + 14250));
  } finally {
    await db.delete(users).where(eq(users.uid, `ws:${wsUser}`));
    await closeCoreTestServer(server);
  }
});

test('Intelligence Narrative Diagnosis route validates inputs and returns deterministic analysis when Gemini key is absent', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const { server, baseUrl } = await startCoreTestServer();
  try {
    // 1. Invalid domain returns 400 validation error
    const badRes = await fetch(`${baseUrl}/api/v1/intelligence/narrative-diagnosis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: 'INVALID_DOMAIN',
        subjectLabel: 'Test',
        metrics: {},
      }),
    });
    assert.equal(badRes.status, 400);

    // 2. Valid RISK_DOCTOR & MONTE_CARLO return structured diagnosis cleanly
    const riskRes = await fetch(`${baseUrl}/api/v1/intelligence/narrative-diagnosis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: 'RISK_DOCTOR',
        subjectLabel: 'Perbandingan Multi-Portofolio vs IHSG (6M)',
        metrics: {
          healthScore: 84,
          topSectorWeightPct: 35,
          cashPct: 18.5,
          activePortfolioAlphaPct: 3.4,
        },
        highlights: ['Core Growth: Alpha +3.40% vs IHSG'],
      }),
    });
    assert.equal(riskRes.status, 200);
    const riskJson = await riskRes.json();
    assert.equal(riskJson.source, 'DETERMINISTIC_FALLBACK');
    assert.ok(riskJson.diagnosis.headline.length > 10);
    assert.ok(Array.isArray(riskJson.diagnosis.keyDrivers) && riskJson.diagnosis.keyDrivers.length >= 2);
    assert.ok(Array.isArray(riskJson.diagnosis.actionableSteps) && riskJson.diagnosis.actionableSteps.length >= 2);
    assert.equal(riskJson.diagnosis.confidenceTag, 'TINGGI');

    const mcRes = await fetch(`${baseUrl}/api/v1/intelligence/narrative-diagnosis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: 'MONTE_CARLO',
        subjectLabel: 'Krisis Skenario 2020',
        metrics: { maxDrawdownPct: -22.5, survivalProbabilityPct: 88.2 },
      }),
    });
    assert.equal(mcRes.status, 200);
    const mcJson = await mcRes.json();
    assert.ok(mcJson.diagnosis.headline.includes('88.2%'));
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
    await closeCoreTestServer(server);
  }
});

test('Algo Trading Order Simulator: creates LIMIT proposal, executes fill on approval, sweeps Stop-Loss bracket, and resets cleanly', async () => {
  const { server, baseUrl } = await startCoreTestServer();
  const authHeaders = {
    'Content-Type': 'application/json',
    'X-Workspace-User': `algo_sim_${Date.now()}`,
  };

  try {
    // 1. Reset paper account
    const resetInit = await fetch(`${baseUrl}/api/algo-trading/paper/reset`, {
      method: 'POST',
      headers: authHeaders,
    });
    assert.equal(resetInit.status, 200);

    // 2. Submit manual simulator BUY LIMIT order with SL/TP brackets
    const createRes = await fetch(`${baseUrl}/api/algo-trading/paper/proposals`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        ticker: 'BBCA',
        strategyId: 'STRAT_TREND_01',
        side: 'BUY',
        manualTicket: {
          orderType: 'LIMIT',
          lots: 5,
          limitPrice: 9500,
          stopLoss: 8900,
          targetPrice: 10800,
          note: 'Integration test simulator ticket',
        },
      }),
    });
    assert.equal(createRes.status, 201);
    const prop = await createRes.json();
    assert.equal(prop.status, 'PENDING_APPROVAL');
    assert.equal(prop.orderType, 'LIMIT');
    assert.equal(prop.quantityLots, 5);

    // 3. Approve proposal on Human Approval Gate
    const approveRes = await fetch(
      `${baseUrl}/api/algo-trading/paper/proposals/${encodeURIComponent(prop.proposalId)}/decide`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ decision: 'APPROVE', note: 'Approved by test' }),
      }
    );
    assert.equal(approveRes.status, 200);
    const filled = await approveRes.json();
    assert.equal(filled.status, 'APPROVED_EXECUTED');
    assert.ok(filled.fillPrice > 0);

    // 4. Trigger Stop-Loss bracket sweep with simulated price override below SL
    const bracketRes = await fetch(`${baseUrl}/api/algo-trading/paper/simulate-brackets`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ priceOverrides: { BBCA: 8800 } }),
    });
    assert.equal(bracketRes.status, 200);
    const bracketJson = await bracketRes.json();
    assert.equal(bracketJson.triggeredCount, 1);
    assert.equal(bracketJson.triggeredProposals[0].side, 'SELL');
    assert.equal(bracketJson.triggeredProposals[0].status, 'PENDING_APPROVAL');

    // 5. Reject pending bracket exit via batch-decide and reset paper account cleanly
    const batchRes = await fetch(`${baseUrl}/api/algo-trading/paper/proposals/batch-decide`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ decision: 'REJECT', note: 'Cleanup test' }),
    });
    assert.equal(batchRes.status, 200);
    const batchJson = await batchRes.json();
    assert.equal(batchJson.processedCount, 1);

    await fetch(`${baseUrl}/api/algo-trading/paper/reset`, {
      method: 'POST',
      headers: authHeaders,
    });
  } finally {
    await closeCoreTestServer(server);
  }
});

