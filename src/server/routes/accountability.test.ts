import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { getTableColumns } from 'drizzle-orm';
import { accountabilitySnapshots, intelligenceAuditLogs, managementCommitments } from '../../db/schema.ts';
import { accountabilityRouter } from './accountability.ts';
import { heuristicExtract } from './accountability.ts';

test('Phase B tables exist in schema with accountability fields', () => {
  const commitmentCols = Object.keys(getTableColumns(managementCommitments));
  for (const col of ['statement', 'sourceDocument', 'targetMetric', 'targetValue', 'targetDeadline', 'sourceType', 'needsReview', 'reviewStatus']) {
    assert.ok(commitmentCols.includes(col), `managementCommitments.${col} missing`);
  }
  const snapshotCols = Object.keys(getTableColumns(accountabilitySnapshots));
  for (const col of ['credibilityScore', 'credibilityStatus', 'componentsJson', 'kpisJson', 'methodologyVersion']) {
    assert.ok(snapshotCols.includes(col), `accountabilitySnapshots.${col} missing`);
  }
  const auditCols = Object.keys(getTableColumns(intelligenceAuditLogs));
  for (const col of ['action', 'entityType', 'entityId', 'detailJson']) {
    assert.ok(auditCols.includes(col), `intelligenceAuditLogs.${col} missing`);
  }
});

test('migration 0007 creates the three accountability tables idempotently', () => {
  const sqlPath = path.resolve(process.cwd(), 'drizzle', '0007_accountability_center.sql');
  assert.ok(fs.existsSync(sqlPath), 'drizzle/0007_accountability_center.sql missing');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  for (const table of ['management_commitments', 'accountability_snapshots', 'intelligence_audit_logs']) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS ${table}`), `${table} in migration missing`);
  }
});

test('router exposes commitments, snapshots, audit, extract and python evaluation', () => {
  const stack = (accountabilityRouter as any).stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>;
  const routes = stack.filter((l) => l.route).map((l) => `${Object.keys(l.route!.methods).join(',').toUpperCase()} ${l.route!.path}`);
  for (const expected of [
    'GET /commitments/:symbol',
    'POST /commitments/:symbol',
    'POST /commitments/:symbol/:id/review',
    'POST /snapshots/:symbol',
    'GET /snapshots/:symbol',
    'GET /audit/:symbol',
    'POST /audit/:symbol',
    'POST /extract',
    'POST /evaluate-python',
  ]) {
    assert.ok(routes.includes(expected), `missing route ${expected}; have ${routes.join(' | ')}`);
  }
});

test('heuristic extraction only emits verbatim sentences with intent, and never invents a numeric target', () => {
  const drafts = heuristicExtract([
    {
      title: 'Simulated public expose',
      url: 'https://example.invalid/expose',
      publishedAt: '2026-03-15',
      text: [
        'Manajemen menargetkan pertumbuhan pendapatan sebesar 20% pada tahun 2027.',
        'Manajemen menargetkan ekspansi kapasitas selesai pada tahun 2027.',
        'Cuaca di akhir pekan diperkirakan cerah dengan suhu 31 derajat.',
        'Perusahaan membukukan laba bersih yang solid sepanjang tahun berjalan.',
      ].join(' '),
    },
  ]);
  assert.equal(drafts.length, 2);
  const first = drafts[0];
  assert.equal(first.targetValue, 20);
  assert.equal(first.targetUnit, '%');
  assert.equal(first.targetDeadline, '2027-12-31');
  assert.equal(first.needsReview, true);
  // Second sentence has a year but no measurable numeric target: target stays null.
  const second = drafts[1];
  assert.equal(second.targetValue, null);
  assert.equal(second.targetDeadline, '2027-12-31');
  for (const d of drafts) {
    assert.ok(String(d.statement).length >= 10);
    assert.equal(d.sourceDocument, 'Simulated public expose');
  }
});
