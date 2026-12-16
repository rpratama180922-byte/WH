import assert from 'node:assert/strict';
import test from 'node:test';
import { isSnapshotPersistedTable } from './mockDb.ts';

test('local snapshots include cached market prices, indices, statistics, and FX rates', () => {
  for (const tableName of ['market_prices', 'index_prices', 'market_statistics', 'fx_rates']) {
    assert.equal(isSnapshotPersistedTable(tableName), true, `${tableName} should survive an offline restart`);
  }
});
