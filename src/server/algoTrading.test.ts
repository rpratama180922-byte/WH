import test from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import express from 'express';
import { algoTradingRouter } from './routes/algoTrading.ts';
import { reconcilePaperAccountService, resetPaperAccountService } from './services/algoTradingService.ts';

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

test('Paper reconciliation persists a truthful mark-to-market snapshot', async () => {
  resetPaperAccountService('TEST_RECONCILIATION');
  const snapshot = await reconcilePaperAccountService('TEST_RECONCILIATION');
  assert.equal(snapshot.positions.length, 0);
  assert.equal(snapshot.totalEquityIdr, 100_000_000);
  assert.equal(snapshot.positionsValueIdr, 0);
  assert.equal(snapshot.totalExposurePct, 0);
  assert.equal(typeof snapshot.sectorExposurePct, 'object');
});
