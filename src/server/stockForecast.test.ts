import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { modelRegistryEntries, stockForecastRuns } from '../db/schema.ts';

test('stock forecast UI exposes loading, error, empty, result, and table states', () => {
  const file = path.resolve(process.cwd(), 'src/pages/quant/StockForecastPage.tsx');
  const source = fs.readFileSync(file, 'utf8');
  assert.match(source, /Belum ada forecast/);
  assert.match(source, /role="alert"/);
  assert.match(source, /Training LSTM/);
  assert.match(source, /data-testid="forecast-horizons-table"/);
  assert.match(source, /data-testid="forecast-benchmark-table"/);
  assert.match(source, /Walk-Forward Holdout/);
});

test('Stock Forecasting is first in the validation subtab strip', () => {
  const file = path.resolve(process.cwd(), 'src/pages/unified/QuantStrategyModulePage.tsx');
  const source = fs.readFileSync(file, 'utf8');
  const forecastIndex = source.indexOf("{ id: 'forecasting' as const, label: 'Stock Forecasting' }");
  const optimizationIndex = source.indexOf("{ id: 'optimization' as const, label: 'Optimization' }");

  assert.ok(forecastIndex >= 0);
  assert.ok(optimizationIndex >= 0);
  assert.ok(forecastIndex < optimizationIndex, 'Stock Forecasting should be visible before the overflowing tabs.');
});

test('stock forecast persistence has dedicated schema and migration', () => {
  const schema = fs.readFileSync(path.resolve(process.cwd(), 'src/db/schema.ts'), 'utf8');
  const migration = fs.readFileSync(path.resolve(process.cwd(), 'drizzle/0006_stock_forecasting.sql'), 'utf8');
  assert.match(schema, /export const stockForecastRuns/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS stock_forecast_runs/);
  assert.match(migration, /horizons_json/);
  assert.match(migration, /governance_json/);
  assert.match(migration, /model_artifact_json/);
});

test('forecast runs and trained artifacts persist through the app database adapter', async () => {
  const suffix = crypto.randomUUID();
  const runCode = `STOCK-FC-TEST-${suffix}`;
  const modelId = `STOCK_FORECAST_TEST_${suffix}`;
  await db.insert(stockForecastRuns).values({
    userId: '00000000-0000-4000-8000-000000000001',
    runCode,
    symbol: 'BBCA',
    horizonsJson: [{ horizonDays: 1, forecast: 100 }],
    benchmarksJson: { NAIVE: [{ horizonDays: 1, mae: 2 }] },
    scenariosJson: { base: [100] },
    walkForwardJson: [{ fold: 1, trainEnd: '2025-01-01' }],
    governanceJson: { futureLeakage: false },
    dataQualityJson: { bars: 200 },
    modelArtifactJson: { format: 'WEALTHRIO_DIRECT_LSTM_V1', weights: [0.1] },
  });
  await db.insert(modelRegistryEntries).values({
    userId: '00000000-0000-4000-8000-000000000001',
    modelId,
    name: 'Stock Forecast Test',
    category: 'PREDICTIVE',
    owner: 'Quant Trading Lab',
    purpose: 'Persistence test',
    methodology: 'Chronological direct LSTM',
    version: '1.0.0',
    codeRef: 'python/stock_forecast.py',
    lifecycleStatus: 'INTERNAL_TESTING',
    validationStatus: 'PENDING',
    approvalStatus: 'PENDING',
    modelCardJson: { modelId },
  });

  const [run] = await db.select().from(stockForecastRuns).where(eq(stockForecastRuns.runCode, runCode));
  const [model] = await db.select().from(modelRegistryEntries).where(eq(modelRegistryEntries.modelId, modelId));
  assert.equal(run.modelArtifactJson.format, 'WEALTHRIO_DIRECT_LSTM_V1');
  assert.equal(run.horizonsJson[0].horizonDays, 1);
  assert.equal(model.lifecycleStatus, 'INTERNAL_TESTING');
  assert.equal(model.modelCardJson.modelId, modelId);
});
