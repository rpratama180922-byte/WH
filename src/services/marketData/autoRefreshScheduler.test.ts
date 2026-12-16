import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { MarketAutoRefreshScheduler } from './autoRefreshScheduler.ts';

test('daily schedule persists idempotently and offline runs preserve the cached dataset', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'wealthrio-market-sync-'));
  const configPath = path.join(directory, 'market-auto-refresh.json');
  let reachabilityChecks = 0;
  const scheduler = new MarketAutoRefreshScheduler(configPath, async () => {
    reachabilityChecks += 1;
    return false;
  });

  try {
    await scheduler.updateConfig({
      enabled: true,
      intervalMinutes: 1440,
      symbols: ['BBCA', 'BBRI'],
    });
    const run = await scheduler.triggerRefresh('SCHEDULED');
    assert.equal(run.status, 'FAILED');
    assert.match(run.message, /cache lokal terakhir dipertahankan/);
    assert.equal(run.updatedSymbols, 0);

    const persisted = JSON.parse(await fs.readFile(configPath, 'utf8')) as {
      enabled: boolean;
      intervalMinutes: number;
      symbols: string[];
      lastScheduledAt: string | null;
      recentRuns: Array<{ status: string }>;
    };
    assert.equal(persisted.enabled, true);
    assert.equal(persisted.intervalMinutes, 1440);
    assert.deepEqual(persisted.symbols, ['BBCA', 'BBRI']);
    assert.ok(persisted.lastScheduledAt);
    assert.equal(persisted.recentRuns[0]?.status, 'FAILED');

    await scheduler.initialize();
    await scheduler.initialize();
    assert.equal(reachabilityChecks, 1, 're-initialization must not repeat the daily run');
  } finally {
    scheduler.dispose();
    await fs.rm(directory, { recursive: true, force: true });
  }
});
