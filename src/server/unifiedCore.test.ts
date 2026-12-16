import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { unifiedCoreRouter } from './routes/unifiedCore.ts';

function startUnifiedCoreTestServer() {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/core', unifiedCoreRouter);
  return new Promise<{ server: ReturnType<typeof app.listen>; baseUrl: string }>((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

test('GET /api/v1/core/architecture returns 8 unified modules and 12 shared core services', async () => {
  const { server, baseUrl } = await startUnifiedCoreTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/v1/core/architecture`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.success, true);
    assert.equal(data.moduleCount, 8);
    assert.equal(data.sharedCoreServiceCount, 12);
    assert.equal(data.quantEngineCount, 6);
    assert.equal(data.modules.length, 8);
    assert.equal(data.modules[7].id, 'MOD_08_AUTONOMOUS_TRADING');
    assert.equal(data.modules[7].basePath, '/autonomous-trading');
    assert.equal(data.modules[2].basePath, '/quant-studio');
    assert.notEqual(data.modules[2].basePath, data.modules[7].basePath);
    assert.ok(data.modules[7].subTabs.some((tab: { id: string }) => tab.id === 'intelligence-command'));
    assert.equal(data.sharedCoreServices.length, 12);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});

test('GET /api/v1/core/opportunities rejects invalid perspective cleanly', async () => {
  const { server, baseUrl } = await startUnifiedCoreTestServer();
  try {
    const badRes = await fetch(`${baseUrl}/api/v1/core/opportunities?perspective=INVALID_MODE`);
    assert.equal(badRes.status, 400);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});

test('POST /api/v1/core/quant/validate-gate enforces execution & OOS/MC gate rules', async () => {
  const { server, baseUrl } = await startUnifiedCoreTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/v1/core/quant/validate-gate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        adapterId: 'QUANT_ENGINE_V2',
        strategyName: 'Momentum Test',
        universe: 'LQ45',
        totalReturnPct: 19.5,
        cagrPct: 14.8,
        sharpeRatio: 1.15,
        sortinoRatio: 1.5,
        maxDrawdownPct: -12.4,
        winRatePct: 54,
        numTrades: 30,
        outOfSampleSharpe: 0.72,
        walkForwardEfficiencyPct: 62,
        monteCarloRuinProbPct: 4.5,
      }),
    });
    assert.equal(res.status, 200);
    const payload = await res.json();
    assert.equal(payload.success, true);
    assert.equal(payload.gateResult.gateStatus, 'PASSED');
    assert.equal(payload.gateResult.approvedForPaperDeployment, true);
  } finally {
    server.closeAllConnections?.();
    server.close();
  }
});
