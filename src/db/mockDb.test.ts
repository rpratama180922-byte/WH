import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { eq } from 'drizzle-orm';
import { financialPeriods, financialStatementItems, financialStatements } from './schema.ts';
import { mockDb, writeMockDbSnapshotAtomically } from './mockDb.ts';

test('local database snapshot atomically replaces the previous file under the write budget', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'wealthrio-mockdb-'));
  const snapshotPath = path.join(directory, 'snapshot.json');

  try {
    await fs.writeFile(snapshotPath, JSON.stringify({ previous: true }), 'utf8');
    const startedAt = performance.now();
    await writeMockDbSnapshotAtomically(snapshotPath, { market_prices: [{ symbol: 'BBCA', close: 9500 }] });
    const elapsedMs = performance.now() - startedAt;
    const persisted = JSON.parse(await fs.readFile(snapshotPath, 'utf8')) as {
      market_prices: Array<{ symbol: string; close: number }>;
    };

    assert.ok(elapsedMs < 500, `snapshot persistence took ${elapsedMs.toFixed(1)} ms`);
    assert.deepEqual(persisted.market_prices, [{ symbol: 'BBCA', close: 9500 }]);
    assert.deepEqual(await fs.readdir(directory), ['snapshot.json']);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('failed snapshot serialization leaves the previous database file untouched', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'wealthrio-mockdb-failure-'));
  const snapshotPath = path.join(directory, 'snapshot.json');
  const lastGoodSnapshot = JSON.stringify({ market_prices: [{ symbol: 'BBCA', close: 9500 }] });
  const circular: { self?: unknown } = {};
  circular.self = circular;

  try {
    await fs.writeFile(snapshotPath, lastGoodSnapshot, 'utf8');
    await assert.rejects(
      writeMockDbSnapshotAtomically(snapshotPath, { market_prices: [circular] }),
      /circular/i
    );
    assert.equal(await fs.readFile(snapshotPath, 'utf8'), lastGoodSnapshot);
    assert.deepEqual(await fs.readdir(directory), ['snapshot.json']);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('mock database transaction rolls back failed financial statement replacement', async () => {
  const assetId = `asset-${crypto.randomUUID()}`;
  const oldStatementId = `statement-${crypto.randomUUID()}`;
  const newStatementId = `statement-${crypto.randomUUID()}`;
  const oldStatement = {
    id: oldStatementId,
    assetId,
    periodId: `period-${crypto.randomUUID()}`,
    statementType: 'INCOME',
    publicationDate: '2024-12-31',
    sourceProvider: 'YAHOO_FUNDAMENTALS',
  };
  const oldItem = {
    id: `item-${crypto.randomUUID()}`,
    statementId: oldStatementId,
    lineCode: 'NET_INCOME',
    lineName: 'Net income',
    amount: '100',
    displayOrder: 1,
  };

  await mockDb.insert(financialStatements).values(oldStatement);
  await mockDb.insert(financialStatementItems).values(oldItem);

  try {
    await assert.rejects(
      mockDb.transaction(async (tx) => {
        await tx.delete(financialStatementItems).where(eq(financialStatementItems.statementId, oldStatementId));
        await tx.delete(financialStatements).where(eq(financialStatements.assetId, assetId));
        await tx.insert(financialStatements).values({ ...oldStatement, id: newStatementId });
        await tx.insert(financialStatementItems).values({
          ...oldItem,
          id: `item-${crypto.randomUUID()}`,
          statementId: newStatementId,
          amount: '200',
        });
        throw new Error('injected financial statement write failure');
      }),
      /injected financial statement write failure/
    );

    const statements = await mockDb.select().from(financialStatements).where(eq(financialStatements.assetId, assetId));
    const items = await mockDb
      .select()
      .from(financialStatementItems)
      .where(eq(financialStatementItems.statementId, oldStatementId));
    assert.deepEqual(statements.map((statement) => statement.id), [oldStatementId]);
    assert.deepEqual(items.map((item) => item.id), [oldItem.id]);
  } finally {
    await mockDb.delete(financialStatementItems).where(eq(financialStatementItems.statementId, oldStatementId));
    await mockDb.delete(financialStatements).where(eq(financialStatements.assetId, assetId));
  }
});

test('concurrent mock database transactions merge independent company updates', async () => {
  let releaseFirst: (() => void) | undefined;
  const firstWait = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const firstAssetId = `asset-${crypto.randomUUID()}`;
  const secondAssetId = `asset-${crypto.randomUUID()}`;
  const makeStatement = (assetId: string) => ({
    id: `statement-${crypto.randomUUID()}`,
    assetId,
    periodId: `period-${crypto.randomUUID()}`,
    statementType: 'INCOME',
    publicationDate: '2024-12-31',
    sourceProvider: 'YAHOO_FUNDAMENTALS',
  });

  const first = mockDb.transaction(async (tx) => {
    await tx.insert(financialStatements).values(makeStatement(firstAssetId));
    await firstWait;
  });
  const second = mockDb.transaction(async (tx) => {
    await tx.insert(financialStatements).values(makeStatement(secondAssetId));
  });

  try {
    await second;
    releaseFirst?.();
    await first;
    const rows = await mockDb.select().from(financialStatements);
    assert.ok(rows.some((row) => row.assetId === firstAssetId));
    assert.ok(rows.some((row) => row.assetId === secondAssetId));
  } finally {
    releaseFirst?.();
    await first.catch(() => undefined);
    await mockDb.delete(financialStatements).where(eq(financialStatements.assetId, firstAssetId));
    await mockDb.delete(financialStatements).where(eq(financialStatements.assetId, secondAssetId));
  }
});

test('conflicting concurrent mock period inserts abort without creating duplicate periods', async () => {
  let releaseFirst: (() => void) | undefined;
  const firstWait = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });
  const fiscalYear = 3000 + Math.floor(Math.random() * 1000);
  const makePeriod = () => ({
    id: `period-${crypto.randomUUID()}`,
    fiscalYear,
    fiscalQuarter: 0,
    periodType: 'ANNUAL',
    periodEndDate: `${fiscalYear}-12-31`,
    label: `FY ${fiscalYear}`,
  });
  const first = mockDb.transaction(async (tx) => {
    await tx.insert(financialPeriods).values(makePeriod());
    await firstWait;
  });
  const second = mockDb.transaction(async (tx) => {
    await tx.insert(financialPeriods).values(makePeriod());
  });

  try {
    await second;
    releaseFirst?.();
    await assert.rejects(first, /unique-key conflict/);
    const periods = await mockDb.select().from(financialPeriods).where(eq(financialPeriods.fiscalYear, fiscalYear));
    assert.equal(periods.length, 1);
  } finally {
    releaseFirst?.();
    await first.catch(() => undefined);
    await mockDb.delete(financialPeriods).where(eq(financialPeriods.fiscalYear, fiscalYear));
  }
});
