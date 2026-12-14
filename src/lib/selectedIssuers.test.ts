import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_SELECTED_ISSUERS, normalizeSelectedIssuerSymbols } from './selectedIssuers.ts';

test('normalizes and deduplicates selected issuer symbols', () => {
  assert.deepEqual(normalizeSelectedIssuerSymbols([' bbca.JK ', 'BBCA', 'bbri']), ['BBCA', 'BBRI']);
});

test('caps issuer selections at fifty and ignores invalid values', () => {
  const symbols = Array.from({ length: MAX_SELECTED_ISSUERS + 1 }, (_value, index) => `STK${index}`);
  const selected = normalizeSelectedIssuerSymbols([...symbols, 'INVALID.SYMBOL', 42]);
  assert.equal(selected.length, MAX_SELECTED_ISSUERS);
  assert.equal(selected.at(-1), 'STK49');
});
