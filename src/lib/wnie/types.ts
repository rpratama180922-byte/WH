/**
 * WealthRio Narrative Infographic Engine (WNIE) — shared schemas.
 *
 * Every value that reaches an infographic must be traceable: a MetricRef
 * carries its period, unit, source, quality status and calculation method.
 * Numbers are never fabricated at this layer; unavailable data stays null.
 */

export type MetricQuality = 'actual' | 'estimated' | 'forecast' | 'unavailable';

export interface MetricComparison {
  /** Human-readable comparison label, e.g. "FY2024" or "Industri". */
  label: string;
  value: number | null;
}

export interface MetricRef {
  id: string;
  label: string;
  /** Raw numeric value in `unit`. Null when unavailable — never synthesized. */
  value: number | null;
  unit: string;
  currency?: string;
  periodLabel: string;
  fiscalYear?: number;
  source: string;
  quality: MetricQuality;
  comparison?: MetricComparison;
  /** Percent change vs comparison, computed by the metric engine (not AI). */
  changePct?: number | null;
  method?: string;
}

export type FindingSeverity = 'positive' | 'negative' | 'warning' | 'neutral';

export interface InsightFinding {
  kind:
    | 'growth-acceleration'
    | 'growth-deceleration'
    | 'margin-expansion'
    | 'margin-compression'
    | 'earnings-divergence'
    | 'operating-leverage'
    | 'leverage-pressure'
    | 'leverage-conservative'
    | 'cash-conversion'
    | 'profitability'
    | 'data-limitation';
  title: string;
  detail: string;
  severity: FindingSeverity;
  metricIds: string[];
}

/** SCQA + WHAT/WHY/SO WHAT/NOW WHAT narrative object (§5-6 of the WNIE brief). */
export interface NarrativeObject {
  headline: string;
  situation: string;
  complication: string;
  question: string;
  answer: string;
  what: string;
  why: string;
  soWhat: string;
  nowWhat: string;
  evidence: string[];
  limitations: string[];
}

export type InfographicKind =
  | 'kpi-strip'
  | 'comparison'
  | 'driver-chain'
  | 'trend'
  | 'composition'
  | 'hierarchy'
  | 'swot';

export interface SeriesPoint {
  label: string;
  value: number;
}

export interface WnieSpec {
  title: string;
  subtitle?: string;
  kind: InfographicKind;
  templateId: string;
  metrics: MetricRef[];
  narrative: NarrativeObject;
  findings: InsightFinding[];
  /** Ordered points for trend/composition kinds. */
  series?: SeriesPoint[];
  /** Hierarchy root for hierarchy kind. */
  hierarchyRoot?: { label: string; children?: Array<{ label: string; value?: number }> };
  sourceNote: string;
  periodLabel: string;
}
