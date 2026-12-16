import assert from 'node:assert/strict';
import test from 'node:test';
import { ensureLivePricesFresh, getLatestPricesMap } from './syncService.ts';
import {
  MarketAutoRefreshScheduler,
  type PythonCollectorPayload,
} from './autoRefreshScheduler.ts';

function buildCollectorPayload(price: number): PythonCollectorPayload {
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  const bars = Array.from({ length: 30 }, (_value, index) => {
    const close = price - (29 - index);
    const date = new Date(now.getTime() - (29 - index) * 86_400_000).toISOString().slice(0, 10);
    return {
      date,
      open: close,
      high: close + 5,
      low: close - 5,
      close,
      adjClose: close,
      volume: 100_000,
    };
  });
  return {
    sources: ['Fixture market feed'],
    quotes: {
      BBCA: {
        ok: true,
        symbol: 'BBCA',
        price,
        latestDate: bars[bars.length - 1].date,
        latestVolume: 100_000,
        bars,
      },
    },
  };
}

test('offline market reads return the local cache without attempting a network request', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls++;
    throw new Error('network must not be used by a cached read');
  }) as typeof fetch;

  try {
    await ensureLivePricesFresh();
    const { prices } = await getLatestPricesMap();
    assert.ok(prices.BBCA, 'seeded local BBCA prices should be readable');
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('manual sync updates local cache and a failed run preserves the last good prices', async () => {
  const successfulSync = new MarketAutoRefreshScheduler(async () => buildCollectorPayload(6_750));
  const success = await successfulSync.triggerRefresh('MANUAL', { symbols: ['BBCA'], range: '1y' });
  const cachedAfterSuccess = (await getLatestPricesMap()).prices.BBCA;

  assert.equal(success.status, 'SUCCESS');
  assert.equal(success.engine, 'PYTHON_MULTI_SOURCE');
  assert.equal(cachedAfterSuccess.close, 6_750);
  assert.ok((await successfulSync.getStatus()).lastSuccessfulSyncAt);

  const failedSync = new MarketAutoRefreshScheduler(async () => ({
    sources: [],
    quotes: { BBCA: { ok: false, symbol: 'BBCA' } },
  }));
  const failure = await failedSync.triggerRefresh('MANUAL', { symbols: ['BBCA'], range: '1y' });
  const cachedAfterFailure = (await getLatestPricesMap()).prices.BBCA;

  assert.equal(failure.status, 'FAILED');
  assert.equal(cachedAfterFailure.close, cachedAfterSuccess.close);
  assert.equal(cachedAfterFailure.priceDate, cachedAfterSuccess.priceDate);

  const invalidSync = new MarketAutoRefreshScheduler(async () => ({
    sources: ['Fixture market feed'],
    quotes: {
      BBCA: {
        ok: true,
        symbol: 'BBCA',
        price: 1,
        latestDate: new Date().toISOString().slice(0, 10),
        bars: [
          {
            date: new Date().toISOString().slice(0, 10),
            open: 0,
            high: 0,
            low: 0,
            close: 0,
            adjClose: 0,
            volume: 0,
          },
        ],
      },
    },
  }));
  const invalidResult = await invalidSync.triggerRefresh('MANUAL', { symbols: ['BBCA'], range: '1y' });
  const cachedAfterInvalidPayload = (await getLatestPricesMap()).prices.BBCA;

  assert.equal(invalidResult.status, 'FAILED');
  assert.equal(cachedAfterInvalidPayload.close, cachedAfterSuccess.close);
  assert.equal(cachedAfterInvalidPayload.priceDate, cachedAfterSuccess.priceDate);
});
