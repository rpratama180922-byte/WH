import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { getTableColumns } from 'drizzle-orm';
import {
  corporateEvents,
  corporateIntelligenceRuns,
  corporateRelationships,
  managementNarratives,
} from '../../db/schema.ts';
import { corporateIntelligenceRouter } from './corporateIntelligence.ts';

test('corporate intelligence tables exist with shared evidence fields', () => {
  const relCols = Object.keys(getTableColumns(corporateRelationships));
  for (const col of ['symbol', 'sourceKey', 'targetKey', 'relationType', 'classification', 'confidence', 'evidenceJson', 'validFrom']) {
    assert.ok(relCols.includes(col), `corporateRelationships.${col} missing`);
  }
  const evCols = Object.keys(getTableColumns(corporateEvents));
  for (const col of ['entityKey', 'title', 'kind', 'eventDate', 'publicationDate', 'sourceName', 'excerpt', 'verificationStatus', 'projectTag', 'polarity', 'dataMode']) {
    assert.ok(evCols.includes(col), `corporateEvents.${col} missing`);
  }
  const narrCols = Object.keys(getTableColumns(managementNarratives));
  for (const col of ['statement', 'category', 'speaker', 'publicationDate', 'reportingPeriod', 'sourceDocument']) {
    assert.ok(narrCols.includes(col), `managementNarratives.${col} missing`);
  }
  const runCols = Object.keys(getTableColumns(corporateIntelligenceRuns));
  for (const col of ['mode', 'engineVersion', 'inputRefJson', 'outputJson', 'confidence', 'limitationsJson']) {
    assert.ok(runCols.includes(col), `corporateIntelligenceRuns.${col} missing`);
  }
});

test('migration 0009 creates the four corporate intelligence tables idempotently', () => {
  const sqlPath = path.resolve(process.cwd(), 'drizzle', '0009_corporate_intelligence.sql');
  assert.ok(fs.existsSync(sqlPath), 'drizzle/0009_corporate_intelligence.sql missing');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  for (const table of ['corporate_relationships', 'corporate_events', 'management_narratives', 'corporate_intelligence_runs']) {
    assert.ok(sql.includes(`CREATE TABLE IF NOT EXISTS ${table}`), `${table} in migration missing`);
  }
});

test('router exposes workspace, relationships, events, narratives, runs and python evaluation', () => {
  const stack = (corporateIntelligenceRouter as any).stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>;
  const routes = stack.filter((l) => l.route).map((l) => `${Object.keys(l.route!.methods).join(',').toUpperCase()} ${l.route!.path}`);
  for (const expected of [
    'GET /workspace/:symbol',
    'POST /relationships/:symbol',
    'POST /events/:symbol',
    'POST /narratives/:symbol',
    'POST /runs/:symbol',
    'POST /evaluate-python',
  ]) {
    assert.ok(routes.includes(expected), `missing route ${expected}; have ${routes.join(' | ')}`);
  }
});
