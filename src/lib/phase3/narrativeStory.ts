import type { NarrativeIntelligence } from './narrativeIntelligence.ts';

export interface NarrativeStorySynthesis {
  what: string;
  whatEvidenceRefs: string[];
  why: string;
  whyEvidenceRefs: string[];
  soWhat: string;
  soWhatEvidenceRefs: string[];
}

function numericCandidates(token: string): Set<number> {
  const cleaned = token.replace(/[%\s]/g, '');
  const candidates = new Set<number>();
  const direct = Number(cleaned.replace(',', '.'));
  if (Number.isFinite(direct)) candidates.add(direct);
  if (/^[+-]?\d{1,3}(?:[.,]\d{3})+$/.test(cleaned)) {
    const grouped = Number(cleaned.replace(/[.,]/g, ''));
    if (Number.isFinite(grouped)) candidates.add(grouped);
  }
  if (cleaned.includes('.') && cleaned.includes(',')) {
    const decimalSeparator = cleaned.lastIndexOf('.') > cleaned.lastIndexOf(',') ? '.' : ',';
    const grouped = cleaned
      .replace(/[.,]/g, (separator) => separator === decimalSeparator ? '.' : '');
    const parsed = Number(grouped);
    if (Number.isFinite(parsed)) candidates.add(parsed);
  }
  return candidates;
}

function allowedNumbers(
  narrative: Pick<NarrativeIntelligence, 'evidence' | 'relationships'>,
): Set<number> {
  const allowed = new Set<number>();
  for (const finding of narrative.evidence) {
    if (finding.value !== null) {
      for (const candidate of numericCandidates(String(finding.value))) allowed.add(candidate);
      for (const locale of ['id-ID', 'en-US']) {
        const formatted = finding.value.toLocaleString(locale, { maximumFractionDigits: 6 });
        for (const candidate of numericCandidates(formatted)) allowed.add(candidate);
      }
    }
    for (const date of [finding.period?.start, finding.period?.end]) {
      const year = date ? Number(date.slice(0, 4)) : NaN;
      if (Number.isFinite(year)) allowed.add(year);
    }
  }
  for (const relation of narrative.relationships) {
    const addValues = (value: unknown) => {
      if (typeof value === 'number' && Number.isFinite(value)) {
        for (const candidate of numericCandidates(String(value))) allowed.add(candidate);
      } else if (Array.isArray(value)) {
        value.forEach(addValues);
      } else if (value && typeof value === 'object') {
        Object.values(value).forEach(addValues);
      }
    };
    addValues(relation.metrics);
  }
  return allowed;
}

function hasOnlyGroundedNumbers(text: string, allowed: Set<number>): boolean {
  const tokens = text.match(/(?<![A-Za-z0-9])[-+]?\d[\d.,]*(?:\s?%)?/g) ?? [];
  return tokens.every((token) => {
    const candidates = numericCandidates(token);
    return candidates.size > 0 && [...candidates].some((candidate) => allowed.has(candidate));
  });
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function validateNarrativeStorySynthesis(
  input: unknown,
  narrative: Pick<NarrativeIntelligence, 'evidence' | 'relationships'>,
): NarrativeStorySynthesis | null {
  if (!input || typeof input !== 'object') return null;
  const candidate = input as Record<string, unknown>;
  const fields = ['what', 'why', 'soWhat'] as const;
  const evidence = new Set(narrative.evidence.map((finding) => finding.id));
  const allowed = allowedNumbers(narrative);
  const result = {} as NarrativeStorySynthesis;

  for (const field of fields) {
    const text = candidate[field];
    const refs = candidate[`${field}EvidenceRefs`];
    if (typeof text !== 'string' || text.trim().length < 20 || text.length > 1800) return null;
    if (!isStringArray(refs) || refs.length === 0 || refs.some((ref) => !evidence.has(ref))) return null;
    if (!hasOnlyGroundedNumbers(text, allowed)) return null;
    result[field] = text.trim();
    result[`${field}EvidenceRefs`] = [...new Set(refs)];
  }

  if (/\b(menyebabkan|disebabkan|diakibatkan|memicu|mendorong|pasti|dijamin|akan naik|akan turun)\b/i.test(result.why)) {
    return null;
  }
  if (/\b(buy|sell|hold|beli|jual|pegang)\b/i.test(result.soWhat)) return null;
  return result;
}
