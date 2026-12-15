import { z } from 'zod';

export const NARRATIVE_MODULES = [
  'EQUITY_RESEARCH',
  'FINANCIAL_STATEMENTS',
  'EARNINGS_QUALITY',
  'VALUATION',
  'QUANTITATIVE_RESEARCH',
  'SMART_MONEY',
  'MARKET_OPPORTUNITY',
  'PORTFOLIO_RISK',
  'MACRO_INTELLIGENCE',
] as const;

export const NARRATIVE_MODES = [
  'SINGLE_MODULE_ANALYSIS',
  'MULTI_MODULE_ANALYSIS',
  'FULL_COMPANY_INTELLIGENCE',
] as const;

export const narrativeFindingSchema = z.object({
  id: z.string(),
  sourceModule: z.enum(NARRATIVE_MODULES).nullable(),
  metric: z.string().nullable(),
  value: z.number().finite().nullable(),
  text: z.string().nullable(),
  unit: z.string().nullable(),
  currency: z.string().nullable(),
  period: z.object({ start: z.string(), end: z.string() }).nullable(),
  source: z.object({
    recordId: z.string().nullable(),
    analysisId: z.string().nullable(),
    timestamp: z.string().nullable(),
    method: z.string().nullable(),
    quality: z.enum(['VERIFIED', 'PARTIAL', 'PROXY', 'STALE', 'UNAVAILABLE', 'INVALID']),
    label: z.string().nullable().optional(),
  }),
  calculation: z.record(z.string(), z.unknown()).nullable(),
  quality: z.enum(['VERIFIED', 'PARTIAL', 'PROXY', 'STALE', 'UNAVAILABLE', 'INVALID']),
  limitations: z.array(z.string()),
});

const narrativeStoryClaimSchema = z.object({
  text: z.string(),
  evidenceRefs: z.array(z.string()),
  quality: z.string(),
});

const narrativeStoryChapterSchema = z.object({
  module: z.enum(NARRATIVE_MODULES),
  title: z.string(),
  what: z.array(narrativeStoryClaimSchema),
  why: z.array(narrativeStoryClaimSchema),
  soWhat: z.array(narrativeStoryClaimSchema),
  assumptions: z.array(z.string()),
  evidenceRefs: z.array(z.string()),
  limitations: z.array(z.string()),
});

const narrativeStorySchema = z.object({
  framework: z.literal('WHAT_WHY_SO_WHAT'),
  executiveOverview: z.object({
    what: z.array(narrativeStoryClaimSchema),
    why: z.array(narrativeStoryClaimSchema),
    soWhat: z.array(narrativeStoryClaimSchema),
  }),
  chapters: z.array(narrativeStoryChapterSchema),
});

export const narrativeIntelligenceSchema = z.object({
  schemaVersion: z.literal('narrative-intelligence.v1'),
  executiveNarrative: z.string().optional(),
  detailedNarrative: z.string().optional(),
  metadata: z.object({
    symbol: z.string(),
    name: z.string(),
    ticker: z.string(),
    mode: z.enum(NARRATIVE_MODES),
    selectedModules: z.array(z.enum(NARRATIVE_MODULES)),
    period: z.object({ start: z.string(), end: z.string() }).nullable(),
    generatedAt: z.string(),
    sourceTimestamp: z.string().nullable(),
    moduleCoverage: z.array(z.object({
      module: z.enum(NARRATIVE_MODULES),
      status: z.enum(['AVAILABLE', 'UNAVAILABLE']),
      findingCount: z.number().int().nonnegative(),
    })),
    dataQualitySummary: z.object({
      verified: z.number().int().nonnegative(),
      partial: z.number().int().nonnegative(),
      proxy: z.number().int().nonnegative(),
      stale: z.number().int().nonnegative(),
      unavailable: z.number().int().nonnegative(),
      invalid: z.number().int().nonnegative(),
    }),
    narrativeVersion: z.string(),
  }),
  status: z.enum(['COMPLETED', 'PARTIAL']),
  story: narrativeStorySchema,
  sections: z.array(z.object({
    id: z.string(),
    title: z.string(),
    executiveNarrative: z.string(),
    detailedNarrative: z.string(),
    keyFindings: z.array(z.object({
      id: z.string(),
      type: z.string(),
      claim: z.string(),
      evidenceRefs: z.array(z.string()),
      quality: z.string(),
    })),
    story: narrativeStorySchema.optional(),
    metrics: z.array(narrativeFindingSchema),
    charts: z.array(z.unknown()),
    relatedModules: z.array(z.string()),
    evidenceRefs: z.array(z.string()),
    implications: z.array(z.string()),
    risks: z.array(z.string()),
    assumptions: z.array(z.string()),
    limitations: z.array(z.string()),
    confidence: z.string(),
  })),
  relationships: z.array(z.object({
    id: z.string(),
    kind: z.string(),
    primaryFindingId: z.string(),
    supportingFindingIds: z.array(z.string()),
    sourceModules: z.array(z.string()),
    metrics: z.record(z.string(), z.unknown()),
    method: z.string(),
    evidenceRefs: z.array(z.string()),
    interpretation: z.string(),
    implication: z.string(),
    confidence: z.string(),
    limitations: z.array(z.string()),
  })),
  contradictions: z.array(z.object({
    id: z.string(),
    kind: z.string(),
    primaryFindingId: z.string(),
    supportingFindingIds: z.array(z.string()),
    sourceModules: z.array(z.string()),
    metrics: z.record(z.string(), z.unknown()),
    method: z.string(),
    evidenceRefs: z.array(z.string()),
    interpretation: z.string(),
    implication: z.string(),
    confidence: z.string(),
    limitations: z.array(z.string()),
  })),
  evidence: z.array(narrativeFindingSchema),
  missingModules: z.array(z.string()),
  narrativeContext: z.string(),
  validation: z.object({
    valid: z.boolean(),
    invalidFindingIds: z.array(z.string()),
    allClaimsHaveEvidence: z.boolean(),
  }),
});

export type NarrativeMode = (typeof NARRATIVE_MODES)[number];
export type NarrativeModule = (typeof NARRATIVE_MODULES)[number];
export type NarrativeIntelligence = z.infer<typeof narrativeIntelligenceSchema>;
