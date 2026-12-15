import assert from 'node:assert/strict';
import test from 'node:test';
import type { NarrativeIntelligence } from './narrativeIntelligence.ts';
import { validateNarrativeStorySynthesis } from './narrativeStory.ts';

const evidence: NarrativeIntelligence['evidence'] = [{
  id: 'finding_revenue',
  sourceModule: 'FINANCIAL_STATEMENTS',
  metric: 'revenue',
  value: 100,
  text: null,
  unit: 'IDR bn',
  currency: 'IDR',
  period: { start: '2024-01-01', end: '2024-12-31' },
  source: {
    recordId: 'financial-record-2024',
    analysisId: null,
    timestamp: '2025-03-01T00:00:00Z',
    method: 'Reported statement value',
    quality: 'VERIFIED',
    label: 'Laporan keuangan · FY2024',
  },
  calculation: null,
  quality: 'VERIFIED',
  limitations: [],
}];

const narrative = {
  evidence,
  relationships: [],
} satisfies Pick<NarrativeIntelligence, 'evidence' | 'relationships'>;

const groundedStory = {
  what: 'Pendapatan tercatat Rp 100 miliar pada FY2024.',
  whatEvidenceRefs: ['finding_revenue'],
  why: 'Angka ini menggambarkan pendapatan pada periode laporan; data ini tidak mengungkap penyebab perubahannya.',
  whyEvidenceRefs: ['finding_revenue'],
  soWhat: 'Gunakan angka tersebut sebagai konteks historis, bukan sebagai proyeksi.',
  soWhatEvidenceRefs: ['finding_revenue'],
};

test('accepts a structured Indonesian story with source-backed references and numbers', () => {
  assert.deepEqual(validateNarrativeStorySynthesis(groundedStory, narrative), groundedStory);
});

test('rejects invented numeric claims and references absent from the source context', () => {
  assert.equal(
    validateNarrativeStorySynthesis(
      { ...groundedStory, what: 'Pendapatan naik menjadi Rp 999 miliar pada FY2024.' },
      narrative,
    ),
    null,
  );
  assert.equal(
    validateNarrativeStorySynthesis(
      { ...groundedStory, whyEvidenceRefs: ['unverified-finding'] },
      narrative,
    ),
    null,
  );
});

test('rejects unsupported causal and transactional assertions', () => {
  assert.equal(
    validateNarrativeStorySynthesis(
      { ...groundedStory, why: 'Kenaikan pendapatan menyebabkan laba meningkat pada FY2024.' },
      narrative,
    ),
    null,
  );
  assert.equal(
    validateNarrativeStorySynthesis(
      { ...groundedStory, soWhat: 'Investor sebaiknya beli saham ini sekarang.' },
      narrative,
    ),
    null,
  );
});
