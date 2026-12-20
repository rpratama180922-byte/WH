import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { getTableColumns } from 'drizzle-orm';
import { financialDnaRuns } from '../../db/schema.ts';
import { financialDnaRouter } from './financialDna.ts';

test('financial_dna_runs table exists with run identity fields', () => {
  const cols = Object.keys(getTableColumns(financialDnaRuns));
  for (const col of ['symbol', 'periodLabel', 'engineVersion', 'modelVersion', 'inputRefJson', 'outputJson', 'confidence', 'limitationsJson']) {
    assert.ok(cols.includes(col), `financialDnaRuns.${col} missing`);
  }
});

test('migration 0008 creates financial_dna_runs idempotently', () => {
  const sqlPath = path.resolve(process.cwd(), 'drizzle', '0008_financial_dna_runs.sql');
  assert.ok(fs.existsSync(sqlPath), 'drizzle/0008_financial_dna_runs.sql missing');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(sql.includes('CREATE TABLE IF NOT EXISTS financial_dna_runs'));
});

test('router exposes runs CRUD summary and python evaluation', () => {
  const stack = (financialDnaRouter as any).stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>;
  const routes = stack.filter((l) => l.route).map((l) => `${Object.keys(l.route!.methods).join(',').toUpperCase()} ${l.route!.path}`);
  for (const expected of ['POST /runs/:symbol', 'GET /runs/:symbol', 'GET /runs/:symbol/:id', 'POST /evaluate-python']) {
    assert.ok(routes.includes(expected), `missing route ${expected}`);
  }
});
