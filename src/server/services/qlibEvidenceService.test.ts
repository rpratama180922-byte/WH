import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createQlibSourceProvenance,
  loadLatestQlibAlphaEvidence,
  readQlibSourceProvenance,
  writeQlibSourceProvenance,
} from './qlibEvidenceService.ts';

function withQlibRoot(run: (root: string) => void): void {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wealthrio-qlib-evidence-'));
  try {
    run(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

function writeRun(
  root: string,
  {
    sourceProvenance,
    latestSignalDate = '2025-03-14',
    topPicks = [{ symbol: 'BBCA', rank: 1, predScore: 0.42, signal: 'BUY' }],
  }: {
    sourceProvenance?: unknown;
    latestSignalDate?: string;
    topPicks?: Array<Record<string, unknown>>;
  } = {}
): void {
  const runsDir = path.join(root, 'runs');
  fs.mkdirSync(runsDir, { recursive: true });
  fs.writeFileSync(
    path.join(runsDir, 'test-run-01.json'),
    JSON.stringify({
      ok: true,
      runId: 'test-run-01',
      createdAt: '2025-03-14T10:00:00.000Z',
      config: { selectedSymbols: ['BBCA', 'BBRI'], topk: 5, featureSet: 'Alpha158' },
      dataSummary: { latestSignalDate, universeInstruments: 2 },
      predictionQuality: { testIc: 0.08, testRankIc: 0.11 },
      topPicks,
      ...(sourceProvenance === undefined ? {} : { sourceProvenance }),
    }),
    'utf8'
  );
}

function provenance(lastDate = '2025-03-14') {
  return createQlibSourceProvenance(
    ['BBCA', 'BBRI'],
    ['BBCA', 'BBRI'].map((symbol) => ({
      symbol,
      date: lastDate,
      sourceProvider: 'YAHOO_IDX',
    })),
    '2025-03-14T09:00:00.000Z'
  );
}

test('Qlib alpha reuses only a fresh saved run with complete non-baseline provenance', () => {
  withQlibRoot((root) => {
    const sourceProvenance = provenance();
    writeRun(root, { sourceProvenance });
    const evidence = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root);

    assert.equal(evidence.status, 'COMPLETED');
    assert.equal(evidence.signal, 'BUY');
    assert.equal(evidence.rank, 1);
    assert.equal(evidence.sourceRef, 'QlibRun:test-run-01');
    assert.equal(evidence.testRankIc, 0.11);
  });
});

test('Qlib alpha reports unavailable when saved run lacks source provenance', () => {
  withQlibRoot((root) => {
    writeRun(root);
    const evidence = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root);

    assert.equal(evidence.status, 'UNAVAILABLE');
    assert.match(evidence.unavailableReason ?? '', /provenance/i);
    assert.equal(evidence.signal, null);
  });
});

test('Qlib alpha abstains when the current local price data is historical or incomplete', () => {
  withQlibRoot((root) => {
    const historical = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root, 'HISTORICAL');
    assert.equal(historical.status, 'BLOCKED');
    assert.match(historical.unavailableReason ?? '', /basi/i);
  });
});

test('Qlib alpha blocks stale runs and baseline-backed runs', () => {
  withQlibRoot((root) => {
    writeRun(root, { sourceProvenance: provenance('2025-03-13') });
    const stale = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root);
    assert.equal(stale.status, 'BLOCKED');
    assert.match(stale.unavailableReason ?? '', /tidak cocok/i);
  });

  withQlibRoot((root) => {
    const baseline = createQlibSourceProvenance(
      ['BBCA', 'BBRI'],
      ['BBCA', 'BBRI'].map((symbol) => ({
        symbol,
        date: '2025-03-14',
        sourceProvider: 'IDX_REFERENCE_BASELINE',
      }))
    );
    writeRun(root, { sourceProvenance: baseline });
    const blocked = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root);
    assert.equal(blocked.status, 'BLOCKED');
    assert.match(blocked.unavailableReason ?? '', /baseline/i);
    assert.equal(blocked.signal, null);
  });

  withQlibRoot((root) => {
    const fixtureSource = createQlibSourceProvenance(
      ['BBCA', 'BBRI'],
      ['BBCA', 'BBRI'].map((symbol) => ({
        symbol,
        date: '2025-03-14',
        sourceProvider: 'TEST_OHLCV_FIXTURE',
      }))
    );
    writeRun(root, { sourceProvenance: fixtureSource });
    const blocked = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root);
    assert.equal(blocked.status, 'BLOCKED');
    assert.equal(blocked.signal, null);
  });
});

test('Qlib alpha distinguishes an issuer outside top-K from a missing directional signal', () => {
  withQlibRoot((root) => {
    writeRun(root, {
      sourceProvenance: provenance(),
      topPicks: [{ symbol: 'BBRI', rank: 1, predScore: 0.2, signal: 'BUY' }],
    });
    const evidence = loadLatestQlibAlphaEvidence('BBCA', '2025-03-14', root);

    assert.equal(evidence.status, 'COMPLETED');
    assert.equal(evidence.signal, 'NOT_IN_TOP_K');
    assert.equal(evidence.rank, null);
  });
});

test('Qlib source provenance round-trips coverage and counts baseline rows', () => {
  withQlibRoot((root) => {
    const qlibBinDir = path.join(root, 'qlib_bin');
    const expected = createQlibSourceProvenance(
      ['BBCA'],
      [
        { symbol: 'BBCA', date: '2025-03-13', sourceProvider: 'YAHOO_IDX' },
        { symbol: 'BBCA', date: '2025-03-14', sourceProvider: 'IDX_REFERENCE_BASELINE' },
      ],
      '2025-03-14T09:00:00.000Z'
    );
    writeQlibSourceProvenance(qlibBinDir, expected);

    assert.deepEqual(readQlibSourceProvenance(qlibBinDir), expected);
    assert.equal(expected.coverageBySymbol.BBCA.baselineBars, 1);
  });
});
