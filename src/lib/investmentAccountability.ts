/**
 * Investment Intelligence & Accountability Center — pure deterministic core.
 *
 * Three engines share one contract (blueprint §10): management promise vs
 * reality verification + credibility scoring, cross-source evidence
 * asymmetry detection, and investment thesis decay/resurrection evaluation.
 *
 * Honesty rules enforced here:
 * - No score is produced when evidence is below the minimum sample
 *   (status INSUFFICIENT_EVIDENCE, score null — never 0-filled).
 * - Management statements are never invented: commitments only exist when
 *   supplied by the caller (user records / stored evidence / demo dataset).
 * - Semantic/topic links are hypotheses, never causal claims.
 * Methodology version: IAC-CORE-v1.0.0
 */

export const IAC_METHODOLOGY_VERSION = 'IAC-CORE-v1.0.0';
export const IAC_INSUFFICIENT = 'INSUFFICIENT DATA';

export type DataClassification =
  | 'LIVE'
  | 'HISTORICAL'
  | 'DERIVED'
  | 'MODEL-ESTIMATED'
  | 'SIMULATED'
  | 'UNVERIFIED'
  | 'UNAVAILABLE';

export type CommitmentCategory =
  | 'REVENUE_GROWTH_TARGET'
  | 'PROFITABILITY_TARGET'
  | 'MARGIN_IMPROVEMENT'
  | 'CAPEX_COMMITMENT'
  | 'PRODUCTION_EXPANSION'
  | 'CAPACITY_EXPANSION'
  | 'MARKET_EXPANSION'
  | 'EXPORT_TARGET'
  | 'DEBT_REDUCTION'
  | 'DIVIDEND_COMMITMENT'
  | 'OPERATIONAL_EFFICIENCY'
  | 'NEW_PRODUCT_LAUNCH'
  | 'ACQUISITION_OR_PARTNERSHIP'
  | 'SUSTAINABILITY_COMMITMENT'
  | 'OTHER_STRATEGIC';

export type CommitmentType =
  | 'EXPLICIT'
  | 'GUIDANCE'
  | 'STRATEGIC_INTENTION'
  | 'CONDITIONAL'
  | 'ASPIRATIONAL';

export type CommitmentStatus =
  | 'NOT_YET_DUE'
  | 'ON_TRACK'
  | 'PARTIALLY_FULFILLED'
  | 'FULFILLED'
  | 'MISSED'
  | 'DELAYED'
  | 'REVISED'
  | 'CANCELLED'
  | 'UNVERIFIABLE'
  | 'NEEDS_REVIEW';

export interface ManagementCommitment {
  id: string;
  symbol: string;
  companyName?: string;
  statement: string;
  sourceDocument: string;
  sourceUrl?: string | null;
  publicationDate: string;
  statementDate?: string | null;
  speaker?: string | null;
  category: CommitmentCategory;
  commitmentType: CommitmentType;
  /** Code matched against reality metrics, e.g. REVENUE_GROWTH, OPERATING_MARGIN. */
  targetMetric?: string | null;
  baselineValue?: number | null;
  targetValue?: number | null;
  targetUnit?: string | null;
  targetDeadline?: string | null;
  confidenceLanguage?: string | null;
  verificationMethod?: string | null;
  expectedImpact?: string | null;
  revisionCount?: number | null;
  revised?: boolean;
  cancelled?: boolean;
  delayed?: boolean;
  dataClassification?: DataClassification;
}

export interface RealityMetric {
  code: string;
  label: string;
  value: number | null;
  unit?: string | null;
  period?: string | null;
  source: string;
  classification: DataClassification;
}

export interface CommitmentVerdict {
  commitmentId: string;
  status: CommitmentStatus;
  achievementRatio: number | null;
  actualValue: number | null;
  targetValue: number | null;
  due: boolean | null;
  explanation: string;
  evidenceStatus: 'VERIFIED' | 'PARTIAL' | 'MISSING' | 'UNVERIFIABLE';
}

export const CREDIBILITY_WEIGHTS = {
  guidanceAccuracy: 0.25,
  commitmentFulfillment: 0.25,
  targetConsistency: 0.15,
  executionTimeliness: 0.15,
  disclosureTransparency: 0.1,
  revisionFrequency: 0.1,
} as const;

export type CredibilityComponentKey = keyof typeof CREDIBILITY_WEIGHTS;

export interface CredibilityComponent {
  key: CredibilityComponentKey;
  label: string;
  score: number | null;
  weight: number;
  detail: string;
}

export interface ManagementCredibility {
  score: number | null;
  status: 'OK' | 'INSUFFICIENT_EVIDENCE';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  components: CredibilityComponent[];
  verifiableCount: number;
  totalCommitments: number;
  smallSampleCapApplied: boolean;
  notes: string[];
}

export type EvidenceKind =
  | 'FILING'
  | 'FINANCIAL_METRIC'
  | 'NEWS'
  | 'MANAGEMENT_STATEMENT'
  | 'MARKET'
  | 'MACRO'
  | 'INDUSTRY'
  | 'THESIS'
  | 'COMMITMENT';

export type EvidenceClassification =
  | 'VERIFIED'
  | 'SUPPORTED'
  | 'CONTRADICTED'
  | 'UNCONFIRMED'
  | 'EMERGING'
  | 'STALE'
  | 'INSUFFICIENT DATA';

export interface EvidenceInput {
  id: string;
  label: string;
  kind: EvidenceKind;
  source: string;
  sourceUrl?: string | null;
  publishedAt?: string | null;
  period?: string | null;
  topic?: string | null;
  /** Analyst/system stance. Topic similarity alone NEVER implies causality. */
  stance?: 'SUPPORTS' | 'CONTRADICTS' | 'NEUTRAL' | 'UNKNOWN';
  verificationStatus?: 'VERIFIED' | 'PENDING' | 'DISPUTED' | 'STALE';
  confidence?: number | null;
  materiality?: number | null;
  reliability?: number | null;
  novelty?: number | null;
  relatedId?: string | null;
  dataClassification?: DataClassification;
}

export interface EvidenceAssessment extends EvidenceInput {
  classification: EvidenceClassification;
  impactScore: number | null;
  impactComponents: Array<{ key: string; score: number | null; weight: number }>;
}

export interface EvidenceGraphNode {
  id: string;
  type: 'COMPANY' | 'THESIS' | 'COMMITMENT' | 'EVIDENCE' | 'METRIC';
  label: string;
  classification: EvidenceClassification | DataClassification | 'NEUTRAL';
  refId: string;
}

export interface EvidenceGraphEdge {
  source: string;
  target: string;
  type: 'SUPPORTS' | 'CONTRADICTS' | 'RELATED_TO' | 'STATES' | 'MEASURES' | 'PART_OF_THESIS';
  strength: number;
  confidence: number | null;
  note: string;
}

export type ThesisStatus =
  | 'VALID'
  | 'STABLE'
  | 'STRENGTHENING'
  | 'WEAKENING'
  | 'AT_RISK'
  | 'INVALIDATED'
  | 'RESURRECTED'
  | 'POTENTIAL_RESURRECTION'
  | 'INSUFFICIENT DATA';

export type ThesisDriverCategory =
  | 'OPERATIONAL'
  | 'COMMODITY'
  | 'FINANCIAL'
  | 'MACRO'
  | 'EVIDENCE'
  | 'CATALYST';

export interface ThesisDriver {
  id: string;
  name: string;
  category: ThesisDriverCategory;
  currentValue: number | null;
  previousValue?: number | null;
  baselineValue?: number | null;
  targetValue?: number | null;
  expectedDirection: 'UP' | 'DOWN';
  threshold?: number | null;
  sensitivity?: number | null;
  source: string;
  unit?: string | null;
}

export interface ThesisInput {
  id: string;
  title: string;
  statement: string;
  previousStatus?: ThesisStatus | null;
  previousScore?: number | null;
  drivers: ThesisDriver[];
  history?: Array<{ date: string; score: number; status: string }>;
}

export interface ThesisEvaluation {
  thesisId: string;
  status: ThesisStatus;
  previousStatus: ThesisStatus | null;
  strengthScore: number | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  categoryScores: Array<{ category: ThesisDriverCategory; score: number | null; driverCount: number }>;
  driverAlerts: Array<{ driverId: string; name: string; severity: 'HIGH' | 'MEDIUM' | 'LOW'; trigger: string; supportingEvidence: string }>;
  improvingDrivers: number;
  measurableDrivers: number;
  explanation: string;
  lifecycle: Array<{ date?: string; event: string; detail: string }>;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const mean = (xs: number[]): number | null => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const round1 = (v: number | null): number | null => (v == null ? null : Math.round(v * 10) / 10);

function parseDate(v?: string | null): Date | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d : null;
}

function ageDays(from: Date | null, now: Date): number | null {
  if (!from) return null;
  return Math.floor((now.getTime() - from.getTime()) / 86_400_000);
}

/* ------------------------------------------------------------------ */
/* Engine 1 — Commitment verification                                  */
/* ------------------------------------------------------------------ */

/**
 * Achievement ratio with direction-aware progress:
 * preferred = (actual - baseline) / (target - baseline) when baseline known;
 * fallback = actual/target for positive targets, target/actual proximity for
 * reduction targets expressed without baseline. Always clamped to [0, 1.25].
 */
export function achievementRatio(input: {
  actual: number;
  target: number;
  baseline?: number | null;
  direction?: 'UP' | 'DOWN';
}): number | null {
  const { actual, target } = input;
  const baseline = num(input.baseline);
  if (!Number.isFinite(actual) || !Number.isFinite(target)) return null;
  if (baseline != null && Number.isFinite(baseline) && target !== baseline) {
    return clamp((actual - baseline) / (target - baseline), 0, 1.25);
  }
  if (target === 0) return null;
  if (input.direction === 'DOWN' && actual !== 0) {
    // No baseline: proximity only. Explicitly NOT a progress measure.
    return clamp(target / actual, 0, 1.25);
  }
  return clamp(actual / target, 0, 1.25);
}

export function verifyCommitment(
  commitment: ManagementCommitment,
  realityByCode: Map<string, RealityMetric>,
  nowIso: string
): CommitmentVerdict {
  const now = parseDate(nowIso) ?? new Date();
  const metric = commitment.targetMetric ? realityByCode.get(commitment.targetMetric) ?? null : null;
  const actual = metric ? num(metric.value) : null;
  const target = num(commitment.targetValue);
  const deadline = parseDate(commitment.targetDeadline);
  const due = deadline ? now.getTime() >= deadline.getTime() : null;

  const base = {
    commitmentId: commitment.id,
    actualValue: actual,
    targetValue: target,
    due,
  };

  if (commitment.cancelled) {
    return { ...base, status: 'CANCELLED', achievementRatio: null, explanation: 'Komitmen dibatalkan menurut catatan. Tidak dinilai sebagai gagal/berhasil.', evidenceStatus: 'UNVERIFIABLE' };
  }
  if (!commitment.statement?.trim() || !commitment.sourceDocument?.trim()) {
    return { ...base, status: 'NEEDS_REVIEW', achievementRatio: null, explanation: 'Pernyataan atau sumber dokumen kosong — perlu review manual sebelum diverifikasi.', evidenceStatus: 'MISSING' };
  }
  if (target == null || !commitment.targetMetric) {
    // Non-quantitative commitments need milestone evidence, which this engine
    // cannot observe by itself. Never infer fulfilment from repetition.
    return {
      ...base,
      status: 'UNVERIFIABLE',
      achievementRatio: null,
      explanation: 'Komitmen non-kuantitatif/tanpa target numerik: verifikasi milestone berbasis bukti tidak tersedia otomatis.',
      evidenceStatus: 'UNVERIFIABLE',
    };
  }
  if (actual == null) {
    return {
      ...base,
      status: due ? 'UNVERIFIABLE' : 'NOT_YET_DUE',
      achievementRatio: null,
      explanation: metric
        ? `Metrik ${metric.label} tidak tersedia pada sumber realita (${metric.source}).`
        : `Tidak ada metrik realita untuk kode ${commitment.targetMetric}.`,
      evidenceStatus: 'MISSING',
    };
  }

  const direction = commitment.category === 'DEBT_REDUCTION' ? 'DOWN' : 'UP';
  const ratio = achievementRatio({ actual, target, baseline: commitment.baselineValue, direction });
  if (ratio == null) {
    return { ...base, status: 'UNVERIFIABLE', achievementRatio: null, explanation: 'Target/baseline tidak memungkinkan perhitungan achievement yang bermakna.', evidenceStatus: 'UNVERIFIABLE' };
  }

  let status: CommitmentStatus;
  if (commitment.revised) status = 'REVISED';
  else if (commitment.delayed && ratio < 0.95) status = 'DELAYED';
  else if (due === false) status = ratio >= 0.85 ? 'ON_TRACK' : ratio >= 0.5 ? 'NOT_YET_DUE' : 'NOT_YET_DUE';
  else if (due === true) status = ratio >= 0.95 ? 'FULFILLED' : ratio >= 0.6 ? 'PARTIALLY_FULFILLED' : 'MISSED';
  else status = ratio >= 0.95 ? 'FULFILLED' : ratio >= 0.6 ? 'PARTIALLY_FULFILLED' : 'ON_TRACK';

  const pct = Math.round(ratio * 100);
  return {
    ...base,
    status,
    achievementRatio: round1(ratio),
    explanation: `Aktual ${actual} vs target ${target} (${commitment.targetUnit ?? commitment.targetMetric}) → achievement ${pct}%. Deadline ${commitment.targetDeadline ?? 'tidak ditetapkan'}; status evaluasi ${due == null ? 'tanpa deadline terstruktur' : due ? 'sudah jatuh tempo' : 'belum jatuh tempo'}.`,
    evidenceStatus: 'VERIFIED',
  };
}

const CREDIBILITY_LABELS: Record<CredibilityComponentKey, string> = {
  guidanceAccuracy: 'Guidance Accuracy',
  commitmentFulfillment: 'Commitment Fulfillment',
  targetConsistency: 'Target Consistency',
  executionTimeliness: 'Execution Timeliness',
  disclosureTransparency: 'Disclosure Transparency',
  revisionFrequency: 'Revision Frequency',
};

export const CREDIBILITY_MIN_VERIFIABLE = 3;

export function computeManagementCredibility(
  commitments: ManagementCommitment[],
  verdicts: CommitmentVerdict[],
  weights: Partial<Record<CredibilityComponentKey, number>> = {}
): ManagementCredibility {
  const verdictById = new Map(verdicts.map((v) => [v.commitmentId, v]));
  const measurable = commitments.filter((c) => {
    const v = verdictById.get(c.id);
    return v && v.achievementRatio != null;
  });
  const due = measurable.filter((c) => verdictById.get(c.id)?.due === true);

  const ratios = measurable.map((c) => verdictById.get(c.id)!.achievementRatio!);
  const guidanceAccuracy = mean(ratios.map((r) => clamp(r, 0, 1) * 100));

  const fulfillmentScore = mean(
    due.map((c) => {
      const v = verdictById.get(c.id)!;
      if (v.status === 'FULFILLED') return 100;
      return clamp(v.achievementRatio ?? 0, 0, 1) * 100;
    })
  );

  const revKnown = commitments.filter((c) => c.revisionCount != null);
  const revisedShare = revKnown.length
    ? revKnown.filter((c) => (c.revisionCount ?? 0) > 0 || c.revised).length / revKnown.length
    : null;
  const targetConsistency = revisedShare == null ? null : (1 - revisedShare) * 100;
  const avgRevisions = revKnown.length ? revKnown.reduce((a, c) => a + (c.revisionCount ?? 0), 0) / revKnown.length : null;
  const revisionFrequency = avgRevisions == null ? null : clamp(100 - avgRevisions * 50, 0, 100);

  const timelinessBase = measurable.filter((c) => {
    const v = verdictById.get(c.id)!;
    return v.due === true || v.status === 'ON_TRACK' || v.status === 'DELAYED';
  });
  const executionTimeliness = timelinessBase.length
    ? (timelinessBase.filter((c) => {
        const s = verdictById.get(c.id)!.status;
        return s === 'FULFILLED' || s === 'ON_TRACK';
      }).length /
        timelinessBase.length) *
      100
    : null;

  const disclosureTransparency = commitments.length
    ? (commitments.filter((c) => c.sourceDocument?.trim() && (c.sourceUrl?.trim() || c.publicationDate)).length / commitments.length) * 100
    : null;

  const rawScores: Record<CredibilityComponentKey, number | null> = {
    guidanceAccuracy,
    commitmentFulfillment: fulfillmentScore,
    targetConsistency,
    executionTimeliness,
    disclosureTransparency,
    revisionFrequency,
  };
  const effWeights = { ...CREDIBILITY_WEIGHTS, ...weights };
  const components: CredibilityComponent[] = (Object.keys(CREDIBILITY_WEIGHTS) as CredibilityComponentKey[]).map((key) => ({
    key,
    label: CREDIBILITY_LABELS[key],
    score: round1(rawScores[key]),
    weight: effWeights[key] ?? CREDIBILITY_WEIGHTS[key],
    detail: componentDetail(key, rawScores[key], measurable.length),
  }));

  const notes: string[] = [];
  if (measurable.length < CREDIBILITY_MIN_VERIFIABLE) {
    notes.push(
      `Komitmen terverifikasi kuantitatif hanya ${measurable.length} (minimum ${CREDIBILITY_MIN_VERIFIABLE}). Skor tidak diberikan agar tidak tampak akurat secara semu.`
    );
    return {
      score: null,
      status: 'INSUFFICIENT_EVIDENCE',
      confidence: 'LOW',
      components,
      verifiableCount: measurable.length,
      totalCommitments: commitments.length,
      smallSampleCapApplied: false,
      notes,
    };
  }

  const available = components.filter((c) => c.score != null);
  const wSum = available.reduce((a, c) => a + c.weight, 0);
  let score = wSum > 0 ? available.reduce((a, c) => a + (c.score! * c.weight) / wSum, 0) : null;
  let capped = false;
  if (score != null && measurable.length < 6 && score > 74) {
    score = 74;
    capped = true;
    notes.push('Sampel kecil (<6 komitmen terverifikasi): skor dibatasi maksimum 74.');
  }
  if (capped === false && measurable.length < 6) notes.push('Sampel kecil (<6): interpretasikan skor dengan kehati-hatian.');
  notes.push(`Bobot dinormalisasi ulang atas ${available.length} komponen yang tersedia. Skor bukan probabilitas.`);
  return {
    score: round1(score),
    status: score == null ? 'INSUFFICIENT_EVIDENCE' : 'OK',
    confidence: measurable.length >= 12 ? 'HIGH' : measurable.length >= 6 ? 'MEDIUM' : 'LOW',
    components,
    verifiableCount: measurable.length,
    totalCommitments: commitments.length,
    smallSampleCapApplied: capped,
    notes,
  };
}

function componentDetail(key: CredibilityComponentKey, score: number | null, n: number): string {
  if (score == null) return 'Komponen tidak dapat dihitung dari data tersedia.';
  switch (key) {
    case 'guidanceAccuracy':
      return `Rata-rata achievement ${n} komitmen terukur (dibatasi 100%).`;
    case 'commitmentFulfillment':
      return 'Penilaian hanya atas komitmen yang sudah jatuh tempo.';
    case 'targetConsistency':
      return 'Berbasis pangsa komitmen yang direvisi.';
    case 'executionTimeliness':
      return 'Pangsa komitmen jatuh tempo/on-track yang selesai tepat waktu.';
    case 'disclosureTransparency':
      return 'Pangsa komitmen dengan dokumen sumber + URL/tanggal publikasi.';
    case 'revisionFrequency':
      return 'Berbasis rata-rata jumlah revisi per komitmen.';
  }
}

/* ------------------------------------------------------------------ */
/* Reality metrics from financial statements                           */
/* ------------------------------------------------------------------ */

export interface StatementLike {
  statementType: string;
  fiscalYear: number;
  periodLabel?: string;
  periodEndDate?: string;
  publicationDate?: string;
  sourceProvider?: string;
  items?: Array<{ lineCode: string; lineName?: string; amount: number }>;
}

const LINE_ALIASES: Record<string, string[]> = {
  REVENUE: ['REVENUE', 'TOTAL_REVENUE', 'NET_REVENUE'],
  GROSS_PROFIT: ['GROSS_PROFIT'],
  OPERATING_INCOME: ['OPERATING_INCOME', 'OPERATING_PROFIT', 'EBIT'],
  NET_INCOME: ['NET_INCOME', 'NET_PROFIT'],
  OPERATING_CASH_FLOW: ['OPERATING_CASH_FLOW', 'CFO'],
  CAPEX: ['CAPEX', 'CAPITAL_EXPENDITURE'],
  TOTAL_DEBT: ['TOTAL_DEBT', 'SHORT_AND_LONG_DEBT', 'TOTAL_LIABILITIES'],
  RECEIVABLES: ['RECEIVABLES', 'ACCOUNTS_RECEIVABLE'],
  INVENTORY: ['INVENTORY'],
  TOTAL_ASSETS: ['TOTAL_ASSETS'],
};

function statementMap(statements: StatementLike[], type: string, year: number): Map<string, number> | null {
  const s = statements.find((x) => x.statementType === type && x.fiscalYear === year);
  if (!s) return null;
  const m = new Map<string, number>();
  for (const it of s.items ?? []) m.set(it.lineCode, Number(it.amount));
  return m;
}

function lineValue(map: Map<string, number> | null, canonical: string): number | null {
  if (!map) return null;
  for (const code of LINE_ALIASES[canonical] ?? [canonical]) {
    const v = map.get(code);
    if (v != null && Number.isFinite(v)) return v;
  }
  return null;
}

/** Build latest-period reality metrics (DERIVED) from statements + optional ratios. */
export function buildRealityMetrics(input: {
  statements?: StatementLike[] | null;
  ratios?: Array<Record<string, any>> | null;
  classification?: DataClassification;
}): RealityMetric[] {
  const statements = input.statements ?? [];
  const classification = input.classification ?? 'DERIVED';
  const years = Array.from(new Set(statements.map((s) => s.fiscalYear).filter(Boolean))).sort((a, b) => a - b);
  const latest = years[years.length - 1] ?? null;
  const prev = years[years.length - 2] ?? null;
  const src = (y: number | null) => {
    const s = statements.find((x) => x.fiscalYear === y);
    return `${s?.sourceProvider ?? 'Laporan keuangan'} · FY${y ?? '-'}${s?.periodEndDate ? ` · ${s.periodEndDate}` : ''}`;
  };
  const get = (type: string, y: number | null, code: string) =>
    y == null ? null : lineValue(statementMap(statements, type, y), code);

  const revL = get('INCOME', latest, 'REVENUE');
  const revP = get('INCOME', prev, 'REVENUE');
  const gpL = get('INCOME', latest, 'GROSS_PROFIT');
  const opL = get('INCOME', latest, 'OPERATING_INCOME');
  const niL = get('INCOME', latest, 'NET_INCOME');
  const niP = get('INCOME', prev, 'NET_INCOME');
  const ratios = [...(input.ratios ?? [])].sort((a, b) => Number(a.fiscalYear ?? 0) - Number(b.fiscalYear ?? 0));
  const rL = ratios[ratios.length - 1] ?? null;
  const ratioVal = (...keys: string[]): number | null => {
    for (const k of keys) {
      const v = rL ? num(rL[k]) : null;
      if (v != null) return v;
    }
    return null;
  };
  const growth = (cur: number | null, prv: number | null) => (cur != null && prv != null && prv !== 0 ? ((cur - prv) / Math.abs(prv)) * 100 : null);
  const margin = (numv: number | null, den: number | null) => (numv != null && den != null && den !== 0 ? (numv / den) * 100 : null);

  const metrics: RealityMetric[] = [
    { code: 'REVENUE', label: 'Revenue (latest FY)', value: revL, unit: 'IDR', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'REVENUE_GROWTH', label: 'Revenue growth (YoY)', value: growth(revL, revP) ?? ratioVal('revenueGrowthPct', 'revenue_growth_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'GROSS_MARGIN', label: 'Gross margin', value: margin(gpL, revL) ?? ratioVal('grossMarginPct', 'gross_margin_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'OPERATING_MARGIN', label: 'Operating margin', value: margin(opL, revL) ?? ratioVal('operatingMarginPct', 'operating_margin_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'NET_MARGIN', label: 'Net margin', value: margin(niL, revL) ?? ratioVal('netMarginPct', 'net_margin_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'NET_INCOME_GROWTH', label: 'Net income growth (YoY)', value: growth(niL, niP) ?? ratioVal('netIncomeGrowthPct', 'net_income_growth_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'OPERATING_CASH_FLOW', label: 'Operating cash flow (latest FY)', value: get('CASHFLOW', latest, 'OPERATING_CASH_FLOW'), unit: 'IDR', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'CAPEX', label: 'CAPEX (latest FY, nilai belanja positif)', value: (() => { const v = get('CASHFLOW', latest, 'CAPEX'); return v == null ? null : Math.abs(v); })(), unit: 'IDR', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'TOTAL_DEBT', label: 'Total debt (latest FY)', value: get('BALANCE', latest, 'TOTAL_DEBT'), unit: 'IDR', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'DER', label: 'DER', value: ratioVal('der'), unit: 'x', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'ROE', label: 'ROE', value: ratioVal('roePct', 'roe_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'RECEIVABLES', label: 'Receivables (latest FY)', value: get('BALANCE', latest, 'RECEIVABLES'), unit: 'IDR', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'INVENTORY', label: 'Inventory (latest FY)', value: get('BALANCE', latest, 'INVENTORY'), unit: 'IDR', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'DIVIDEND_YIELD', label: 'Dividend yield', value: ratioVal('dividendYieldPct', 'dividend_yield_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
    { code: 'PAYOUT_RATIO', label: 'Dividend payout ratio', value: ratioVal('payoutRatioPct', 'payout_ratio_pct'), unit: '%', period: latest ? `FY${latest}` : null, source: src(latest), classification },
  ];
  return metrics;
}

/* ------------------------------------------------------------------ */
/* Engine 2 — Evidence classification, impact, graph                   */
/* ------------------------------------------------------------------ */

export function classifyEvidence(e: EvidenceInput, nowIso: string): EvidenceClassification {
  const now = parseDate(nowIso) ?? new Date();
  const age = ageDays(parseDate(e.publishedAt), now);
  if (!e.source?.trim() || !parseDate(e.publishedAt)) return IAC_INSUFFICIENT as EvidenceClassification;
  if (e.verificationStatus === 'STALE' || (e.verificationStatus === 'PENDING' && age != null && age > 540)) return 'STALE';
  if (e.verificationStatus === 'DISPUTED' || e.stance === 'CONTRADICTS') return 'CONTRADICTED';
  if (e.verificationStatus === 'VERIFIED') return 'VERIFIED';
  if (e.stance === 'SUPPORTS' && (e.confidence ?? 0) >= 0.5) return 'SUPPORTED';
  if (age != null && age <= 90 && (e.novelty ?? 0) >= 0.6) return 'EMERGING';
  if (e.verificationStatus === 'PENDING' || e.stance === 'UNKNOWN') return 'UNCONFIRMED';
  return 'UNCONFIRMED';
}

const IMPACT_WEIGHTS = [
  { key: 'materiality', weight: 0.3 },
  { key: 'reliability', weight: 0.2 },
  { key: 'novelty', weight: 0.15 },
  { key: 'recency', weight: 0.15 },
  { key: 'crossConfirmation', weight: 0.1 },
  { key: 'fundamentalRelevance', weight: 0.1 },
] as const;

export function assessEvidence(e: EvidenceInput, all: EvidenceInput[], nowIso: string): EvidenceAssessment {
  const now = parseDate(nowIso) ?? new Date();
  const classification = classifyEvidence(e, nowIso);
  const age = ageDays(parseDate(e.publishedAt), now);
  const sameTopic = e.topic ? all.filter((x) => x.id !== e.id && x.topic === e.topic).length : 0;
  const comps: Record<string, number | null> = {
    materiality: num(e.materiality),
    reliability: e.reliability != null ? clamp(e.reliability, 0, 1) * 100 : null,
    novelty: e.novelty != null ? clamp(e.novelty, 0, 1) * 100 : null,
    recency: age == null ? null : clamp(100 - (age / 730) * 100, 0, 100),
    crossConfirmation: e.topic ? (sameTopic >= 2 ? 85 : sameTopic === 1 ? 60 : 35) : 35,
    fundamentalRelevance:
      e.kind === 'FINANCIAL_METRIC' || e.kind === 'FILING' ? 90 : e.kind === 'MARKET' ? 55 : e.kind === 'NEWS' ? 65 : 70,
  };
  let impactScore: number | null = null;
  if (comps.materiality != null) {
    const available = IMPACT_WEIGHTS.filter((w) => comps[w.key] != null);
    const wSum = available.reduce((a, w) => a + w.weight, 0);
    impactScore = wSum > 0 ? available.reduce((a, w) => a + ((comps[w.key] as number) * w.weight) / wSum, 0) : null;
  }
  return {
    ...e,
    classification,
    impactScore: round1(impactScore),
    impactComponents: IMPACT_WEIGHTS.map((w) => ({ key: w.key, score: round1(comps[w.key]), weight: w.weight })),
  };
}

export function buildEvidenceGraph(input: {
  symbol: string;
  companyName?: string;
  commitments?: ManagementCommitment[];
  evidence?: EvidenceInput[];
  reality?: RealityMetric[];
  thesisTitles?: string[];
}): { nodes: EvidenceGraphNode[]; edges: EvidenceGraphEdge[]; contradictions: Array<{ a: string; b: string; topic: string; explanation: string }> } {
  const nodes: EvidenceGraphNode[] = [];
  const edges: EvidenceGraphEdge[] = [];
  const companyId = `COMPANY:${input.symbol}`;
  nodes.push({ id: companyId, type: 'COMPANY', label: input.companyName ?? input.symbol, classification: 'NEUTRAL', refId: input.symbol });

  for (const t of input.thesisTitles ?? []) {
    const id = `THESIS:${t.slice(0, 40)}`;
    nodes.push({ id, type: 'THESIS', label: t, classification: 'NEUTRAL', refId: t });
    edges.push({ source: companyId, target: id, type: 'PART_OF_THESIS', strength: 0.5, confidence: null, note: 'Thesis pengguna atas emiten ini.' });
  }
  for (const c of input.commitments ?? []) {
    const id = `COMMITMENT:${c.id}`;
    nodes.push({ id, type: 'COMMITMENT', label: c.statement.slice(0, 90), classification: c.dataClassification ?? 'UNVERIFIED', refId: c.id });
    edges.push({ source: companyId, target: id, type: 'STATES', strength: 0.8, confidence: null, note: `Pernyataan ${c.commitmentType} · ${c.sourceDocument}` });
  }
  for (const m of (input.reality ?? []).filter((x) => x.value != null)) {
    const id = `METRIC:${m.code}`;
    nodes.push({ id, type: 'METRIC', label: `${m.label}: ${m.value}`, classification: m.classification, refId: m.code });
    edges.push({ source: companyId, target: id, type: 'MEASURES', strength: 1, confidence: 1, note: `${m.source} · ${m.period ?? ''}` });
  }

  const evidence = input.evidence ?? [];
  for (const e of evidence) {
    nodes.push({ id: `EVIDENCE:${e.id}`, type: 'EVIDENCE', label: e.label.slice(0, 90), classification: e.dataClassification ?? 'UNVERIFIED', refId: e.id });
    if (e.relatedId) {
      const rel = e.relatedId.startsWith('COMMITMENT:') || e.relatedId.startsWith('EVIDENCE:')
        ? e.relatedId
        : e.relatedId.startsWith('METRIC:')
          ? e.relatedId
          : null;
      if (rel && nodes.some((n) => n.id === rel)) {
        edges.push({
          source: `EVIDENCE:${e.id}`,
          target: rel,
          type: e.stance === 'CONTRADICTS' ? 'CONTRADICTS' : e.stance === 'SUPPORTS' ? 'SUPPORTS' : 'RELATED_TO',
          strength: e.confidence ?? 0.5,
          confidence: e.confidence ?? null,
          note: 'Relasi dari input evidence yang terhubung.',
        });
      }
    }
  }

  const contradictions: Array<{ a: string; b: string; topic: string; explanation: string }> = [];
  const byTopic = new Map<string, EvidenceInput[]>();
  for (const e of evidence) if (e.topic) byTopic.set(e.topic, [...(byTopic.get(e.topic) ?? []), e]);
  for (const [topic, items] of byTopic.entries()) {
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const opposite =
          (a.stance === 'SUPPORTS' && b.stance === 'CONTRADICTS') ||
          (a.stance === 'CONTRADICTS' && b.stance === 'SUPPORTS') ||
          (a.verificationStatus === 'VERIFIED' && b.verificationStatus === 'DISPUTED') ||
          (a.verificationStatus === 'DISPUTED' && b.verificationStatus === 'VERIFIED');
        if (opposite) {
          contradictions.push({
            a: a.id,
            b: b.id,
            topic,
            explanation: `Topik "${topic}" memiliki evidence berlawanan: "${a.label}" vs "${b.label}". Perlu pemeriksaan sumber primer — bukan kesimpulan kausal.`,
          });
          edges.push({
            source: `EVIDENCE:${a.id}`,
            target: `EVIDENCE:${b.id}`,
            type: 'CONTRADICTS',
            strength: Math.min(a.confidence ?? 0.5, b.confidence ?? 0.5),
            confidence: Math.min(a.confidence ?? 0.5, b.confidence ?? 0.5),
            note: `Kontradiksi topik ${topic}.`,
          });
        }
      }
    }
  }
  return { nodes, edges, contradictions };
}

/* ------------------------------------------------------------------ */
/* Engine 3 — Thesis survival                                          */
/* ------------------------------------------------------------------ */

export function driverSupport(d: ThesisDriver, valueOverride?: number | null): number | null {
  const current = valueOverride === undefined ? num(d.currentValue) : num(valueOverride);
  if (current == null) return null;
  const baseline = num(d.baselineValue);
  const target = num(d.targetValue) ?? num(d.threshold);
  if (target == null) return null;
  const ratio = achievementRatio({ actual: current, target, baseline, direction: d.expectedDirection });
  if (ratio == null) return null;
  return clamp(ratio, 0, 1) * 100;
}

export function evaluateThesis(thesis: ThesisInput): ThesisEvaluation {
  const measurable = thesis.drivers.filter((d) => driverSupport(d) != null);
  const categories = Array.from(new Set(thesis.drivers.map((d) => d.category)));
  const categoryScores = categories.map((category) => {
    const ds = measurable.filter((d) => d.category === category);
    if (!ds.length) return { category, score: null, driverCount: 0 };
    let wSum = 0;
    let acc = 0;
    for (const d of ds) {
      const w = clamp(num(d.sensitivity) ?? 0.5, 0.05, 1);
      acc += (driverSupport(d) as number) * w;
      wSum += w;
    }
    return { category, score: round1(wSum ? acc / wSum : null), driverCount: ds.length };
  });

  const availCats = categoryScores.filter((c) => c.score != null);
  const strength = availCats.length >= 1 && measurable.length >= 2 ? round1(mean(availCats.map((c) => c.score as number))) : null;

  const improvingDrivers = thesis.drivers.filter((d) => {
    const cur = driverSupport(d);
    const prev = driverSupport(d, d.previousValue ?? null);
    return cur != null && prev != null && cur > prev + 2;
  }).length;
  const improvingCategories = new Set(
    thesis.drivers
      .filter((d) => {
        const cur = driverSupport(d);
        const prev = driverSupport(d, d.previousValue ?? null);
        return cur != null && prev != null && cur > prev + 2;
      })
      .map((d) => d.category)
  ).size;

  const prevOverall = thesis.previousScore != null
    ? thesis.previousScore
    : measurable.length >= 2
      ? (() => {
          const prevSupports = thesis.drivers
            .map((d) => driverSupport(d, d.previousValue ?? null))
            .filter((x): x is number => x != null);
          return prevSupports.length >= 2 ? mean(prevSupports) : null;
        })()
      : null;

  let status: ThesisStatus;
  if (strength == null) status = (IAC_INSUFFICIENT as ThesisStatus);
  else if (thesis.previousStatus === 'INVALIDATED' && strength >= 65 && improvingDrivers >= 3) status = 'RESURRECTED';
  else if (
    (thesis.previousStatus === 'WEAKENING' || thesis.previousStatus === 'AT_RISK' || thesis.previousStatus === 'INVALIDATED') &&
    strength >= 55 &&
    improvingCategories >= 2 &&
    (prevOverall == null || strength - prevOverall >= 8)
  )
    status = 'POTENTIAL_RESURRECTION';
  else if (strength >= 75) status = 'STRENGTHENING';
  else if (strength >= 60) status = 'VALID';
  else if (strength >= 45) status = 'STABLE';
  else if (strength >= 35) status = 'WEAKENING';
  else if (strength >= 20) status = 'AT_RISK';
  else status = 'INVALIDATED';

  const driverAlerts = thesis.drivers
    .map((d) => {
      const s = driverSupport(d);
      if (s == null || s >= 35) return null;
      const sens = num(d.sensitivity) ?? 0.5;
      return {
        driverId: d.id,
        name: d.name,
        severity: (sens >= 0.7 ? 'HIGH' : sens >= 0.4 ? 'MEDIUM' : 'LOW') as 'HIGH' | 'MEDIUM' | 'LOW',
        trigger: `Driver "${d.name}" support ${Math.round(s)}/100 (di bawah ambang 35). Nilai kini ${d.currentValue ?? IAC_INSUFFICIENT} ${d.unit ?? ''}; arah diharapkan ${d.expectedDirection}.`,
        supportingEvidence: `${d.source}${d.previousValue != null ? ` · nilai sebelumnya ${d.previousValue}` : ''}`,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x != null);

  const lifecycle = [
    ...(thesis.history ?? []).map((h) => ({ date: h.date, event: h.status, detail: `Strength ${h.score}/100.` })),
    {
      date: undefined as string | undefined,
      event: status,
      detail:
        strength == null
          ? 'Evaluasi tidak cukup data.'
          : `Strength ${strength}/100 dari ${measurable.length} driver terukur${prevOverall != null ? ` (sebelumnya ${Math.round(prevOverall)}/100)` : ''}.`,
    },
  ];

  const explanation =
    strength == null
      ? 'INSUFFICIENT DATA — kurang dari 2 driver terukur untuk mengevaluasi thesis.'
      : status === 'POTENTIAL_RESURRECTION'
        ? `POTENTIAL RESURRECTION: strength pulih ke ${strength}/100 dengan perbaikan di ${improvingCategories} kategori driver. Bukan konfirmasi pulih — satu indikator tidak cukup.`
        : status === 'RESURRECTED'
          ? `RESURRECTED: strength ${strength}/100 setelah sebelumnya ${thesis.previousStatus ?? 'lemah'}, dengan ${improvingDrivers} driver membaik.`
          : `Strength ${strength}/100 dari ${measurable.length}/${thesis.drivers.length} driver terukur. Status ${status} berdasarkan pita skor IAC-CORE-v1. Bukan probabilitas keberhasilan investasi.`;

  return {
    thesisId: thesis.id,
    status,
    previousStatus: thesis.previousStatus ?? null,
    strengthScore: strength,
    confidence: measurable.length >= 6 ? 'HIGH' : measurable.length >= 3 ? 'MEDIUM' : 'LOW',
    categoryScores,
    driverAlerts,
    improvingDrivers,
    measurableDrivers: measurable.length,
    explanation,
    lifecycle,
  };
}

/* ------------------------------------------------------------------ */
/* Engine result contract + unified verdict                            */
/* ------------------------------------------------------------------ */

export interface EngineResult {
  engine_id: string;
  engine_name: string;
  ticker: string;
  company_name: string;
  analysis_id: string;
  observation_period: string;
  generated_at: string;
  data_classification: DataClassification;
  source_references: string[];
  result_status: string;
  score: number | null;
  confidence: string;
  materiality: string;
  findings: string[];
  supporting_evidence: string[];
  contradictory_evidence: string[];
  limitations: string[];
  methodology_version: string;
}

export interface InvestmentVerdict {
  managementAssessment: string;
  evidenceIntegrityAssessment: string;
  thesisHealthAssessment: string;
  keyPositiveDevelopments: string[];
  keyNegativeDevelopments: string[];
  criticalContradictions: string[];
  unresolvedQuestions: string[];
  potentialCatalysts: string[];
  invalidationTriggers: string[];
}

export function buildInvestmentVerdict(input: {
  credibility: ManagementCredibility;
  contradictions: Array<{ explanation: string }>;
  thesisEvaluations: ThesisEvaluation[];
  verdicts: CommitmentVerdict[];
  commitments: ManagementCommitment[];
}): InvestmentVerdict {
  const { credibility, verdicts } = input;
  const fulfilled = verdicts.filter((v) => v.status === 'FULFILLED').length;
  const missed = verdicts.filter((v) => v.status === 'MISSED' || v.status === 'PARTIALLY_FULFILLED').length;
  const managementAssessment =
    credibility.status === 'INSUFFICIENT_EVIDENCE'
      ? `INSUFFICIENT EVIDENCE — komitmen terverifikasi kuantitatif baru ${credibility.verifiableCount}; credibility score tidak diterbitkan.`
      : `Management Credibility ${credibility.score}/100 (confidence ${credibility.confidence}) dari ${credibility.verifiableCount} komitmen terverifikasi.`;
  const evidenceIntegrityAssessment =
    input.contradictions.length > 0
      ? `${input.contradictions.length} kontradiksi evidence terdeteksi pada topik yang sama — perlu pemeriksaan sumber primer.`
      : 'Tidak ditemukan kontradiksi evidence berpasangan pada data yang tersedia (bukan bukti ketiadaan kontradiksi secara umum).';
  const atRisk = input.thesisEvaluations.filter((t) => ['WEAKENING', 'AT_RISK', 'INVALIDATED', 'POTENTIAL_RESURRECTION', 'RESURRECTED'].includes(t.status));
  const thesisHealthAssessment = input.thesisEvaluations.length
    ? input.thesisEvaluations.map((t) => `${t.thesisId}: ${t.status}${t.strengthScore != null ? ` (${t.strengthScore}/100)` : ''}`).join('; ')
    : 'Belum ada investment thesis yang dievaluasi.';

  return {
    managementAssessment,
    evidenceIntegrityAssessment,
    thesisHealthAssessment,
    keyPositiveDevelopments: [
      ...(fulfilled > 0 ? [`${fulfilled} komitmen berstatus FULFILLED berdasarkan realisasi terukur.`] : []),
      ...input.thesisEvaluations.filter((t) => t.status === 'STRENGTHENING' || t.status === 'RESURRECTED').map((t) => `Thesis ${t.thesisId} menguat kembali (${t.status}).`),
    ],
    keyNegativeDevelopments: [
      ...(missed > 0 ? [`${missed} komitmen MISSED/PARTIALLY_FULFILLED pada evaluasi terbaru.`] : []),
      ...atRisk.map((t) => `Thesis ${t.thesisId} berstatus ${t.status} — lihat driver alerts.`),
    ],
    criticalContradictions: input.contradictions.map((c) => c.explanation),
    unresolvedQuestions: [
      ...(credibility.status === 'INSUFFICIENT_EVIDENCE' ? ['Butuh lebih banyak komitmen terukur untuk menerbitkan Management Credibility Score.'] : []),
      ...input.commitments.filter((c) => c.commitmentType === 'ASPIRATIONAL').map((c) => `Pernyataan aspiratif belum terukur: "${c.statement.slice(0, 80)}…"`),
      'Komitmen non-kuantitatif memerlukan bukti milestone manual.',
    ],
    potentialCatalysts: input.thesisEvaluations.flatMap((t) =>
      t.lifecycle.filter((l) => l.event.includes('RESURRECT')).map((l) => `Pemulihan thesis ${t.thesisId}: ${l.detail}`)
    ),
    invalidationTriggers: input.thesisEvaluations.flatMap((t) => t.driverAlerts.map((a) => a.trigger)),
  };
}

/* ------------------------------------------------------------------ */
/* Orchestrator                                                        */
/* ------------------------------------------------------------------ */

export interface AccountabilityCenterResult {
  generatedAt: string;
  methodologyVersion: string;
  symbol: string;
  companyName: string;
  dataClassification: DataClassification;
  guards: string[];
  engine1: EngineResult & { verdicts: CommitmentVerdict[]; credibility: ManagementCredibility; commitments: ManagementCommitment[] };
  engine2: EngineResult & { assessments: EvidenceAssessment[]; graph: ReturnType<typeof buildEvidenceGraph> };
  engine3: EngineResult & { evaluations: ThesisEvaluation[] };
  verdict: InvestmentVerdict;
  integrations: CrossEngineFinding[];
  categoryPerformance: CategoryPerformance[];
  guidanceByType: ReturnType<typeof guidanceAccuracyByType>;
  kpiDeltas: Record<string, number | null>;
  kpis: {
    credibilityIndex: number | null;
    verifiedCommitments: number;
    unfulfilledCommitments: number;
    evidenceContradictions: number;
    activeTheses: number;
    thesisAtRisk: number;
    thesisResurrected: number;
  };
}

export function buildInvestmentAccountabilityCenter(input: {
  symbol: string;
  companyName?: string;
  commitments?: ManagementCommitment[];
  reality?: RealityMetric[];
  evidence?: EvidenceInput[];
  theses?: ThesisInput[];
  credibilityWeights?: Partial<Record<CredibilityComponentKey, number>>;
  previousKpis?: AccountabilityCenterResult['kpis'] | null;
  dataClassification?: DataClassification;
  now?: string;
}): AccountabilityCenterResult {
  const now = input.now ?? new Date().toISOString();
  const symbol = (input.symbol || '').toUpperCase();
  const companyName = input.companyName ?? symbol;
  const commitments = input.commitments ?? [];
  const reality = input.reality ?? [];
  const evidence = input.evidence ?? [];
  const theses = input.theses ?? [];
  const classification = input.dataClassification ?? 'UNVERIFIED';
  const analysisId = `${symbol}-${now.slice(0, 10)}`;
  const realityByCode = new Map(reality.map((m) => [m.code, m]));

  const verdicts = commitments.map((c) => verifyCommitment(c, realityByCode, now));
  const credibility = computeManagementCredibility(commitments, verdicts, input.credibilityWeights);
  const assessments = evidence.map((e) => assessEvidence(e, evidence, now));
  const graph = buildEvidenceGraph({
    symbol,
    companyName,
    commitments,
    evidence,
    reality: reality.filter((m) => m.value != null),
    thesisTitles: theses.map((t) => t.title),
  });
  const evaluations = theses.map((t) => evaluateThesis(t));
  const verdict = buildInvestmentVerdict({ credibility, contradictions: graph.contradictions, thesisEvaluations: evaluations, verdicts, commitments });
  const integrations = buildCrossEngineIntegrations({
    commitments,
    verdicts,
    assessments,
    contradictions: graph.contradictions,
    theses,
    evaluations,
  });
  const categoryPerformance = commitmentPerformanceByCategory(commitments, verdicts);
  const guidanceByType = guidanceAccuracyByType(commitments, verdicts);

  const verified = verdicts.filter((v) => v.status === 'FULFILLED').length;
  const unfulfilled = verdicts.filter((v) => v.status === 'MISSED' || v.status === 'PARTIALLY_FULFILLED' || v.status === 'DELAYED').length;
  const atRisk = evaluations.filter((t) => ['WEAKENING', 'AT_RISK', 'INVALIDATED'].includes(t.status)).length;
  const resurrected = evaluations.filter((t) => t.status === 'RESURRECTED' || t.status === 'POTENTIAL_RESURRECTION').length;

  const sourceRefs = Array.from(new Set([
    ...commitments.map((c) => `${c.sourceDocument} (${c.publicationDate})`),
    ...reality.filter((m) => m.value != null).map((m) => `${m.source} · ${m.period ?? ''}`),
    ...evidence.map((e) => `${e.source}${e.publishedAt ? ` · ${e.publishedAt}` : ''}`),
  ])).slice(0, 12);

  const guards: string[] = [
    'Skor bukan probabilitas keberhasilan investasi.',
    'Hubungan topik/semantik adalah hipotesis analitis, bukan kausalitas terbukti.',
    'AI tidak menjadi satu-satunya penentu: status dihitung deterministik dari input terverifikasi.',
  ];
  if (classification !== 'SIMULATED') guards.push('Mode data aktual: komitmen hanya dari catatan pengguna/sumber tersimpan — tidak ada pernyataan manajemen yang dikarang sistem.');
  else guards.push('SIMULATED DATA — NOT ACTUAL MARKET INFORMATION. Perusahaan dan angka demo adalah fiktif.');

  const base = {
    ticker: symbol,
    company_name: companyName,
    analysis_id: analysisId,
    observation_period: reality.find((m) => m.period)?.period ?? 'latest available',
    generated_at: now,
    data_classification: classification,
    source_references: sourceRefs,
    methodology_version: IAC_METHODOLOGY_VERSION,
  };

  const maxImpact = assessments.reduce<number | null>((acc, a) => (a.impactScore != null ? (acc == null ? a.impactScore : Math.max(acc, a.impactScore)) : acc), null);

  return {
    generatedAt: now,
    methodologyVersion: IAC_METHODOLOGY_VERSION,
    symbol,
    companyName,
    dataClassification: classification,
    guards,
    engine1: {
      ...base,
      engine_id: 'E01_PROMISE_VS_REALITY',
      engine_name: 'Corporate Promise vs Reality Intelligence',
      result_status: credibility.status === 'OK' ? 'OK' : 'INSUFFICIENT_EVIDENCE',
      score: credibility.score,
      confidence: credibility.confidence,
      materiality: credibility.verifiableCount > 0 ? 'TERUKUR' : 'INSUFFICIENT DATA',
      findings: verdicts.map((v) => `${v.commitmentId}: ${v.status} — ${v.explanation}`),
      supporting_evidence: verdicts.filter((v) => v.evidenceStatus === 'VERIFIED').map((v) => v.commitmentId),
      contradictory_evidence: verdicts.filter((v) => v.status === 'MISSED').map((v) => v.commitmentId),
      limitations: credibility.notes,
      verdicts,
      credibility,
      commitments,
    },
    engine2: {
      ...base,
      engine_id: 'E02_INFORMATION_ASYMMETRY',
      engine_name: 'Information Asymmetry Discovery Engine',
      result_status: graph.contradictions.length ? 'CONTRADICTIONS_FOUND' : evidence.length ? 'OK' : 'INSUFFICIENT_DATA',
      score: maxImpact,
      confidence: evidence.length >= 5 ? 'MEDIUM' : 'LOW',
      materiality: maxImpact != null ? `max impact ${maxImpact}/100` : IAC_INSUFFICIENT,
      findings: [
        `${assessments.length} evidence dinilai; ${graph.contradictions.length} pasang kontradiksi topik.`,
        `${assessments.filter((a) => a.classification === 'EMERGING').length} emerging, ${assessments.filter((a) => a.classification === 'UNCONFIRMED').length} unconfirmed.`,
      ],
      supporting_evidence: assessments.filter((a) => a.classification === 'VERIFIED' || a.classification === 'SUPPORTED').map((a) => a.id),
      contradictory_evidence: graph.contradictions.map((c) => `${c.a} vs ${c.b}`),
      limitations: ['Klasifikasi berbasis stance/verifikasi/sumber yang diberikan; tidak ada inferensi kausal dari kemiripan semantik.'],
      assessments,
      graph,
    },
    engine3: {
      ...base,
      engine_id: 'E03_THESIS_SURVIVAL',
      engine_name: 'Investment Thesis Decay & Resurrection Engine',
      result_status: evaluations.length ? 'EVALUATED' : 'INSUFFICIENT_DATA',
      score: evaluations.length ? round1(mean(evaluations.map((e) => e.strengthScore).filter((x): x is number => x != null))) : null,
      confidence: evaluations.length && evaluations.every((e) => e.confidence !== 'LOW') ? 'MEDIUM' : 'LOW',
      materiality: evaluations.some((e) => e.driverAlerts.some((a) => a.severity === 'HIGH')) ? 'HIGH' : 'TERUKUR',
      findings: evaluations.map((e) => `${e.thesisId}: ${e.status} — ${e.explanation}`),
      supporting_evidence: evaluations.filter((e) => e.strengthScore != null && e.strengthScore >= 60).map((e) => e.thesisId),
      contradictory_evidence: evaluations.flatMap((e) => e.driverAlerts.map((a) => a.driverId)),
      limitations: ['Thesis Strength bukan probabilitas keberhasilan; bobot kategori sama antar-kategori yang terukur.'],
      evaluations,
    },
    verdict,
    integrations,
    categoryPerformance,
    guidanceByType,
    kpiDeltas: kpiDeltas(
      {
        credibilityIndex: credibility.score,
        verifiedCommitments: verified,
        unfulfilledCommitments: unfulfilled,
        evidenceContradictions: graph.contradictions.length,
        activeTheses: evaluations.filter((e) => e.status !== 'INVALIDATED' && e.status !== (IAC_INSUFFICIENT as ThesisStatus)).length,
        thesisAtRisk: atRisk,
        thesisResurrected: resurrected,
      },
      input.previousKpis ?? null
    ),
    kpis: {
      credibilityIndex: credibility.score,
      verifiedCommitments: verified,
      unfulfilledCommitments: unfulfilled,
      evidenceContradictions: graph.contradictions.length,
      activeTheses: evaluations.filter((e) => e.status !== 'INVALIDATED' && e.status !== (IAC_INSUFFICIENT as ThesisStatus)).length,
      thesisAtRisk: atRisk,
      thesisResurrected: resurrected,
    },
  };
}

export interface CrossEngineFinding {
  id: string;
  integration: 'A_PROMISE_TO_THESIS' | 'B_EVIDENCE_TO_ACCOUNTABILITY' | 'C_EVIDENCE_TO_THESIS';
  severity: 'HIGH' | 'MEDIUM' | 'LOW';
  title: string;
  detail: string;
  suggestedAction: string;
  relatedCommitmentIds: string[];
  relatedThesisIds: string[];
  relatedEvidenceIds: string[];
}

function normalizeKey(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function driverMatchesMetric(d: ThesisDriver, metricCode: string): boolean {
  const code = normalizeKey(metricCode);
  const mc = normalizeKey(String((d as any).metricCode ?? ''));
  if (mc && mc === code) return true;
  const name = normalizeKey(d.name ?? '');
  return !!code && (name.includes(code) || code.includes(name) && name.length >= 6);
}

/**
 * Explicit cross-engine integrations (blueprint §6):
 * A — missed/revised promises reaching thesis drivers on the same metric;
 * B — contradictory evidence tied to a management commitment;
 * C — material emerging/contradicting evidence tied to thesis drivers.
 * Findings are review prompts, never automated conclusions.
 */
export function buildCrossEngineIntegrations(input: {
  commitments: ManagementCommitment[];
  verdicts: CommitmentVerdict[];
  assessments: EvidenceAssessment[];
  contradictions: Array<{ a: string; b: string; topic: string; explanation: string }>;
  theses: ThesisInput[];
  evaluations: ThesisEvaluation[];
}): CrossEngineFinding[] {
  const findings: CrossEngineFinding[] = [];
  const commitmentById = new Map(input.commitments.map((c) => [c.id, c]));
  const evaluationById = new Map(input.evaluations.map((e) => [e.thesisId, e]));

  // A — Promise -> Thesis
  for (const v of input.verdicts) {
    if (!['MISSED', 'PARTIALLY_FULFILLED', 'DELAYED', 'REVISED'].includes(v.status)) continue;
    const c = commitmentById.get(v.commitmentId);
    if (!c?.targetMetric) continue;
    for (const t of input.theses) {
      const matched = t.drivers.filter((d) => driverMatchesMetric(d, c.targetMetric!));
      if (!matched.length) continue;
      const ev = evaluationById.get(t.id);
      findings.push({
        id: `A-${c.id}-${t.id}`,
        integration: 'A_PROMISE_TO_THESIS',
        severity: v.status === 'MISSED' ? 'HIGH' : 'MEDIUM',
        title: `Komitmen ${v.status} menyentuh driver thesis "${t.title}"`,
        detail: `Komitmen ${c.id} (${v.status}, achievement ${v.achievementRatio != null ? `${Math.round(v.achievementRatio * 100)}%` : 'INSUFFICIENT DATA'}) memengaruhi asumsi thesis melalui driver ${matched.map((d) => d.name).join(', ')}. Status thesis kini ${ev?.status ?? 'INSUFFICIENT DATA'}.`,
        suggestedAction: 'Tinjau ulang asumsi thesis pada driver terkait; jangan ubah status thesis hanya dari satu komitmen.',
        relatedCommitmentIds: [c.id],
        relatedThesisIds: [t.id],
        relatedEvidenceIds: [],
      });
    }
  }

  // B — Evidence discovery -> Accountability
  const contradictedIds = new Set<string>();
  for (const con of input.contradictions) { contradictedIds.add(con.a); contradictedIds.add(con.b); }
  for (const a of input.assessments) {
    const linkedCommitmentId = a.relatedId?.startsWith('COMMITMENT:') ? a.relatedId.slice('COMMITMENT:'.length) : null;
    const topicCommitment = !linkedCommitmentId && a.topic
      ? input.commitments.find((c) => c.targetMetric && normalizeKey(c.targetMetric) === normalizeKey(a.topic!))
      : undefined;
    const cid = linkedCommitmentId ?? topicCommitment?.id;
    if (!cid) continue;
    if (!(a.classification === 'CONTRADICTED' || contradictedIds.has(a.id))) continue;
    findings.push({
      id: `B-${a.id}-${cid}`,
      integration: 'B_EVIDENCE_TO_ACCOUNTABILITY',
      severity: (a.impactScore ?? 0) >= 70 ? 'HIGH' : 'MEDIUM',
      title: `Evidence bertentangan terkait komitmen ${cid}`,
      detail: `"${a.label}" (${a.classification}) terhubung ke komitmen "${commitmentById.get(cid)?.statement.slice(0, 120) ?? cid}". Periksa sumber primer kedua belah pihak.`,
      suggestedAction: 'Buka dokumen sumber commitment & evidence; tetapkan CONFIRMED/DISPUTED secara manual.',
      relatedCommitmentIds: [cid],
      relatedThesisIds: [],
      relatedEvidenceIds: [a.id],
    });
  }

  // C — Evidence discovery -> Thesis survival
  for (const a of input.assessments) {
    if (a.impactScore == null || a.impactScore < 70) continue;
    if (!['EMERGING', 'CONTRADICTED'].includes(a.classification)) continue;
    const metricCode = a.relatedId?.startsWith('METRIC:') ? a.relatedId.slice('METRIC:'.length) : a.topic;
    if (!metricCode) continue;
    for (const t of input.theses) {
      if (!t.drivers.some((d) => driverMatchesMetric(d, metricCode))) continue;
      findings.push({
        id: `C-${a.id}-${t.id}`,
        integration: 'C_EVIDENCE_TO_THESIS',
        severity: a.impactScore >= 85 ? 'HIGH' : 'MEDIUM',
        title: `Evidence material berdampak pada thesis "${t.title}"`,
        detail: `"${a.label}" (impact ${a.impactScore}/100, ${a.classification}) terhubung ke metrik thesis ${metricCode}. Masukkan ke evaluasi thesis survival berikutnya.`,
        suggestedAction: 'Evaluasi ulang driver terkait pada siklus monitoring thesis berikutnya.',
        relatedCommitmentIds: [],
        relatedThesisIds: [t.id],
        relatedEvidenceIds: [a.id],
      });
    }
  }
  return findings;
}

export interface CategoryPerformance {
  category: string;
  commitments: number;
  measurable: number;
  meanAchievementPct: number | null;
  fulfilled: number;
  missedOrPartial: number;
}

export function commitmentPerformanceByCategory(
  commitments: ManagementCommitment[],
  verdicts: CommitmentVerdict[]
): CategoryPerformance[] {
  const byId = new Map(verdicts.map((v) => [v.commitmentId, v]));
  const groups = new Map<string, ManagementCommitment[]>();
  for (const c of commitments) groups.set(c.category, [...(groups.get(c.category) ?? []), c]);
  return [...groups.entries()]
    .map(([category, cs]) => {
      const vs = cs.map((c) => byId.get(c.id)).filter((v): v is CommitmentVerdict => !!v);
      const ratios = vs.filter((v) => v.achievementRatio != null).map((v) => Math.min(1, v.achievementRatio as number) * 100);
      return {
        category,
        commitments: cs.length,
        measurable: ratios.length,
        meanAchievementPct: round1(mean(ratios)),
        fulfilled: vs.filter((v) => v.status === 'FULFILLED').length,
        missedOrPartial: vs.filter((v) => v.status === 'MISSED' || v.status === 'PARTIALLY_FULFILLED').length,
      };
    })
    .sort((a, b) => b.commitments - a.commitments);
}

export function guidanceAccuracyByType(
  commitments: ManagementCommitment[],
  verdicts: CommitmentVerdict[]
): Array<{ type: string; measurable: number; meanAchievementPct: number | null }> {
  const byId = new Map(verdicts.map((v) => [v.commitmentId, v]));
  const groups = new Map<string, number[]>();
  for (const c of commitments) {
    const v = byId.get(c.id);
    if (v?.achievementRatio != null) groups.set(c.commitmentType, [...(groups.get(c.commitmentType) ?? []), Math.min(1, v.achievementRatio) * 100]);
  }
  return [...groups.entries()].map(([type, vals]) => ({
    type,
    measurable: vals.length,
    meanAchievementPct: round1(mean(vals)),
  }));
}

export type AccountabilityKpis = AccountabilityCenterResult['kpis'];

export function kpiDeltas(
  current: AccountabilityKpis,
  previous: AccountabilityKpis | null | undefined
): Record<keyof AccountabilityKpis, number | null> {
  const keys = Object.keys(current) as Array<keyof AccountabilityKpis>;
  const out = {} as Record<keyof AccountabilityKpis, number | null>;
  for (const k of keys) {
    const cur = current[k];
    const prev = previous?.[k];
    out[k] = cur != null && prev != null ? round1(cur - prev) : null;
  }
  return out;
}

export const SOURCE_REGISTRY: Array<{
  key: string;
  label: string;
  reliability: 'HIGH' | 'MEDIUM' | 'LOW';
  example: string;
}> = [
  { key: 'IDX_DISCLOSURE', label: 'Keterbukaan informasi BEI', reliability: 'HIGH', example: 'Disclosure emiten via BEI/OJK' },
  { key: 'FINANCIAL_STATEMENTS', label: 'Laporan keuangan (audited bila tersedia)', reliability: 'HIGH', example: 'Statements + sourceProvider pada API pasar' },
  { key: 'COMPANY_PROFILE', label: 'Profil & aksi korporasi emiten', reliability: 'HIGH', example: 'companyProfiles / corporateActions' },
  { key: 'MARKET_SNAPSHOT', label: 'Snapshot harga & rasio terminal', reliability: 'MEDIUM', example: 'OHLCV snapshot, rasio agregat provider' },
  { key: 'WORKBENCH_EVIDENCE', label: 'Evidence Research Workbench (user-scoped)', reliability: 'MEDIUM', example: 'thesisEvidence terverifikasi pengguna' },
  { key: 'RSS_NEWS', label: 'News RSS (belum diverifikasi)', reliability: 'LOW', example: 'Feed media ekonomi; wajib cek sumber primer' },
  { key: 'MACRO_PROXY', label: 'Proxy makro (IHSG/USD-IDR)', reliability: 'LOW', example: 'Bukan seri BI/BPS resmi' },
  { key: 'USER_INPUT', label: 'Input manual pengguna', reliability: 'LOW', example: 'Commitment record & thesis buatan pengguna' },
  { key: 'SIMULATED', label: 'Simulasi demo', reliability: 'LOW', example: 'PT Nusantara Mineral Energi (fiktif)' },
];

/* ------------------------------------------------------------------ */
/* Simulated demonstration dataset (fictional company only)            */
/* ------------------------------------------------------------------ */

export function buildSimulatedAccountabilityDataset(): {
  commitments: ManagementCommitment[];
  reality: RealityMetric[];
  evidence: EvidenceInput[];
  theses: ThesisInput[];
  credibilityHistory: Array<{ period: string; score: number }>;
} {
  const sim = 'SIMULATED' as DataClassification;
  const src = 'Simulasi internal (PT Nusantara Mineral Energi fiktif)';
  const commitments: ManagementCommitment[] = [
    {
      id: 'SIM-C1', symbol: 'NME', companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
      statement: 'Pendapatan tumbuh 20% pada FY2026 didorong kenaikan volume nikel.',
      sourceDocument: 'Simulated public expose FY2025', publicationDate: '2026-03-15', speaker: 'Direktur Utama (simulasi)',
      category: 'REVENUE_GROWTH_TARGET', commitmentType: 'EXPLICIT', targetMetric: 'REVENUE_GROWTH',
      baselineValue: 0, targetValue: 20, targetUnit: '%', targetDeadline: '2026-12-31', revisionCount: 0,
      dataClassification: sim,
    },
    {
      id: 'SIM-C2', symbol: 'NME', companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
      statement: 'Margin operasi mencapai 15% setelah smelter beroperasi penuh.',
      sourceDocument: 'Simulated earnings release Q4 FY2025', publicationDate: '2026-02-20', speaker: 'Direktur Keuangan (simulasi)',
      category: 'MARGIN_IMPROVEMENT', commitmentType: 'GUIDANCE', targetMetric: 'OPERATING_MARGIN',
      baselineValue: 8, targetValue: 15, targetUnit: '%', targetDeadline: '2026-12-31', revisionCount: 1, revised: true,
      dataClassification: sim,
    },
    {
      id: 'SIM-C3', symbol: 'NME', companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
      statement: 'Ekspansi kapasitas smelter selesai dan beroperasi komersial pada 2026.',
      sourceDocument: 'Simulated keterbukaan informasi', publicationDate: '2026-01-10', speaker: 'Direktur Operasi (simulasi)',
      category: 'CAPACITY_EXPANSION', commitmentType: 'STRATEGIC_INTENTION', targetMetric: 'CAPEX',
      baselineValue: 0, targetValue: 2_000_000_000_000, targetUnit: 'IDR', targetDeadline: '2026-12-31', revisionCount: 0,
      dataClassification: sim,
    },
    {
      id: 'SIM-C4', symbol: 'NME', companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
      statement: 'Utang bank diturunkan dari Rp5,0 T menjadi Rp4,0 T pada akhir 2026.',
      sourceDocument: 'Simulated investor presentation', publicationDate: '2025-11-05', speaker: 'Direktur Keuangan (simulasi)',
      category: 'DEBT_REDUCTION', commitmentType: 'EXPLICIT', targetMetric: 'TOTAL_DEBT',
      baselineValue: 5_000_000_000_000, targetValue: 4_000_000_000_000, targetUnit: 'IDR', targetDeadline: '2026-12-31', revisionCount: 0,
      dataClassification: sim,
    },
    {
      id: 'SIM-C5', symbol: 'NME', companyName: 'PT Nusantara Mineral Energi Tbk (fiktif)',
      statement: 'Kami berkomitmen menjadi pemimpin ESG industri nikel regional.',
      sourceDocument: 'Simulated annual report FY2025', publicationDate: '2026-04-01', speaker: 'Manajemen (simulasi)',
      category: 'SUSTAINABILITY_COMMITMENT', commitmentType: 'ASPIRATIONAL', targetMetric: null,
      targetValue: null, revisionCount: 0, dataClassification: sim,
    },
  ];

  const reality: RealityMetric[] = [
    { code: 'REVENUE_GROWTH', label: 'Revenue growth (simulasi FY2026 YTD)', value: 15, unit: '%', period: 'FY2026', source: src, classification: sim },
    { code: 'OPERATING_MARGIN', label: 'Operating margin (simulasi)', value: 11.2, unit: '%', period: 'FY2026', source: src, classification: sim },
    { code: 'CAPEX', label: 'CAPEX terealisasi (simulasi)', value: 1_560_000_000_000, unit: 'IDR', period: 'FY2026', source: src, classification: sim },
    { code: 'TOTAL_DEBT', label: 'Total debt (simulasi)', value: 4_500_000_000_000, unit: 'IDR', period: 'FY2026', source: src, classification: sim },
    { code: 'OPERATING_CASH_FLOW', label: 'Operating cash flow (simulasi)', value: 620_000_000_000, unit: 'IDR', period: 'FY2026', source: src, classification: sim },
    { code: 'RECEIVABLES', label: 'Receivables (simulasi)', value: 880_000_000_000, unit: 'IDR', period: 'FY2026', source: src, classification: sim },
    { code: 'INVENTORY', label: 'Inventory (simulasi)', value: 1_240_000_000_000, unit: 'IDR', period: 'FY2026', source: src, classification: sim },
  ];

  const evidence: EvidenceInput[] = [
    {
      id: 'SIM-E1', label: 'Manajemen: ekspansi smelter berjalan sesuai jadwal.', kind: 'MANAGEMENT_STATEMENT',
      source: 'Simulated public expose', publishedAt: '2026-06-10', topic: 'EXPANSION_PROGRESS', stance: 'SUPPORTS',
      verificationStatus: 'PENDING', confidence: 0.55, materiality: 85, reliability: 0.6, novelty: 0.7,
      relatedId: 'COMMITMENT:SIM-C3', dataClassification: sim,
    },
    {
      id: 'SIM-E2', label: 'Keterbukaan informasi (simulasi): commissioning smelter tertunda dua kuartal karena pasokan listrik.', kind: 'FILING',
      source: 'Simulated IDX disclosure', publishedAt: '2026-09-02', topic: 'EXPANSION_PROGRESS', stance: 'CONTRADICTS',
      verificationStatus: 'VERIFIED', confidence: 0.9, materiality: 95, reliability: 0.95, novelty: 0.85,
      relatedId: 'COMMITMENT:SIM-C3', dataClassification: sim,
    },
    {
      id: 'SIM-E3', label: 'CAPEX terealisasi Rp1,56 T (78% target) dengan utilisasi awal 61%.', kind: 'FINANCIAL_METRIC',
      source: 'Simulated quarterly report', publishedAt: '2026-10-05', topic: 'CAPEX_EXECUTION', stance: 'SUPPORTS',
      verificationStatus: 'VERIFIED', confidence: 0.95, materiality: 90, reliability: 0.95, novelty: 0.4,
      relatedId: 'COMMITMENT:SIM-C3', dataClassification: sim,
    },
    {
      id: 'SIM-E4', label: 'Harga nikel LME pulih 12% dalam 90 hari terakhir (simulasi).', kind: 'INDUSTRY',
      source: 'Simulated commodity feed', publishedAt: '2026-11-20', topic: 'NICKEL_PRICE', stance: 'SUPPORTS',
      verificationStatus: 'PENDING', confidence: 0.6, materiality: 75, reliability: 0.7, novelty: 0.9,
      dataClassification: sim,
    },
    {
      id: 'SIM-E5', label: 'Piutang naik 34% YoY melampaui pertumbuhan pendapatan 15% (simulasi).', kind: 'FINANCIAL_METRIC',
      source: 'Simulated financial statements', publishedAt: '2026-10-05', topic: 'WORKING_CAPITAL', stance: 'CONTRADICTS',
      verificationStatus: 'VERIFIED', confidence: 0.9, materiality: 70, reliability: 0.9, novelty: 0.5,
      dataClassification: sim,
    },
    {
      id: 'SIM-E6', label: 'Arus kas operasi membaik dua kuartal beruntun (simulasi).', kind: 'FINANCIAL_METRIC',
      source: 'Simulated financial statements', publishedAt: '2026-11-01', topic: 'CASH_FLOW', stance: 'SUPPORTS',
      verificationStatus: 'PENDING', confidence: 0.65, materiality: 80, reliability: 0.8, novelty: 0.75,
      dataClassification: sim,
    },
  ];

  const theses: ThesisInput[] = [
    {
      id: 'SIM-T1',
      title: 'Ekspansi nikel meningkatkan profitabilitas NME (simulasi)',
      statement: 'Perusahaan memperoleh keuntungan dari ekspansi smelter nikel karena kapasitas naik dan permintaan baterai tumbuh.',
      previousStatus: 'WEAKENING',
      previousScore: 38,
      history: [
        { date: '2026-01-15', score: 66, status: 'VALID' },
        { date: '2026-05-15', score: 52, status: 'STABLE' },
        { date: '2026-09-15', score: 38, status: 'WEAKENING' },
      ],
      drivers: [
        { id: 'SIM-D1', name: 'Utilisasi smelter', category: 'OPERATIONAL', currentValue: 74, previousValue: 61, baselineValue: 0, targetValue: 85, expectedDirection: 'UP', sensitivity: 0.9, source: src, unit: '%' },
        { id: 'SIM-D2', name: 'Harga nikel', category: 'COMMODITY', currentValue: 16800, previousValue: 15200, baselineValue: 14000, targetValue: 17500, expectedDirection: 'UP', sensitivity: 0.85, source: src, unit: 'USD/t' },
        { id: 'SIM-D3', name: 'Margin operasi', category: 'FINANCIAL', currentValue: 11.2, previousValue: 9.6, baselineValue: 5, targetValue: 15, expectedDirection: 'UP', sensitivity: 0.9, source: src, unit: '%' },
        { id: 'SIM-D4', name: 'Utang/EBITDA', category: 'FINANCIAL', currentValue: 3.4, previousValue: 3.9, baselineValue: 4.5, targetValue: 2.5, expectedDirection: 'DOWN', sensitivity: 0.7, source: src, unit: 'x' },
        { id: 'SIM-D5', name: 'Arus kas operasi', category: 'FINANCIAL', currentValue: 620, previousValue: 410, baselineValue: 0, targetValue: 800, expectedDirection: 'UP', sensitivity: 0.8, source: src, unit: 'Rp M' },
        { id: 'SIM-D6', name: 'Biaya energi', category: 'MACRO', currentValue: 118, previousValue: 126, baselineValue: 140, targetValue: 100, expectedDirection: 'DOWN', sensitivity: 0.6, source: src, unit: 'indeks' },
      ],
    },
  ];

  return {
    commitments,
    reality,
    evidence,
    theses,
    credibilityHistory: [
      { period: '2024', score: 58 },
      { period: '2025-Q2', score: 64 },
      { period: '2025-Q4', score: 61 },
      { period: '2026-Q3', score: 69 },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Forensic visualization builders                                     */
/* ------------------------------------------------------------------ */

export interface CommitmentVarianceWaterfall {
  steps: Array<{ label: string; value: number; kind: 'start' | 'delta' | 'total'; meta?: string }>;
  commitment: ManagementCommitment;
  verdict: CommitmentVerdict;
  achievementPct: number;
  variancePct: number;
  unresolvedVariancePct: number;
  identifiedExplanation: string;
  byType: Array<{ type: CommitmentType; measurable: number; meanAchievementPct: number | null }>;
  excludedAspirational: number;
  excludedNonQuantitative: number;
}

export function buildCommitmentVarianceWaterfall(input: {
  commitments: ManagementCommitment[];
  verdicts: CommitmentVerdict[];
  selectedId?: string | null;
}): CommitmentVarianceWaterfall | null {
  const verdictById = new Map(input.verdicts.map((v) => [v.commitmentId, v]));
  const measurable = input.commitments.filter((c) => {
    const v = verdictById.get(c.id);
    return v && v.achievementRatio != null && c.commitmentType !== 'ASPIRATIONAL';
  });
  const selected = measurable.find((c) => c.id === input.selectedId) ?? measurable[0] ?? null;
  if (!selected) return null;
  const verdict = verdictById.get(selected.id)!;
  const achievementPct = Math.round(Math.min(1.25, verdict.achievementRatio as number) * 1000) / 10;
  const variancePct = Math.round((achievementPct - 100) * 10) / 10;
  const byType = (['EXPLICIT', 'GUIDANCE', 'CONDITIONAL'] as CommitmentType[]).map((type) => {
    const ratios = measurable.filter((c) => c.commitmentType === type).map((c) => Math.min(1, verdictById.get(c.id)!.achievementRatio as number) * 100);
    return { type, measurable: ratios.length, meanAchievementPct: ratios.length ? Math.round((ratios.reduce((a, b) => a + b, 0) / ratios.length) * 10) / 10 : null };
  });
  return {
    steps: [
      { label: 'Original commitment (target = 100)', value: 100, kind: 'start', meta: `${selected.targetMetric ?? ''} target ${selected.targetValue ?? '—'} ${selected.targetUnit ?? ''}` },
      { label: 'Variance vs actual', value: variancePct, kind: 'delta', meta: verdict.explanation },
      { label: 'Achievement', value: achievementPct, kind: 'total', meta: `Aktual ${verdict.actualValue ?? 'INSUFFICIENT DATA'} vs target ${verdict.targetValue ?? '—'}` },
    ],
    commitment: selected,
    verdict,
    achievementPct,
    variancePct,
    unresolvedVariancePct: Math.max(0, Math.round((100 - achievementPct) * 10) / 10),
    identifiedExplanation: verdict.explanation,
    byType,
    excludedAspirational: input.commitments.filter((c) => c.commitmentType === 'ASPIRATIONAL').length,
    excludedNonQuantitative: input.commitments.filter((c) => c.targetValue == null || !c.targetMetric).length,
  };
}

export type MatrixCellState = 'VERIFIED SUPPORT' | 'PARTIAL SUPPORT' | 'CONTRADICTION' | 'NOT AVAILABLE' | 'PENDING REVIEW';

export interface ContradictionMatrix {
  rows: Array<{ id: string; label: string }>;
  columns: Array<{ id: string; label: string }>;
  cells: Array<{ rowId: string; columnId: string; state: MatrixCellState; evidenceIds: string[]; summary: string }>;
}

const MATRIX_ROWS: Array<{ id: string; label: string; commitmentMatch: (c: ManagementCommitment) => boolean; evidenceMatch: (a: EvidenceAssessment, commitmentIds: Set<string>) => boolean }> = [
  {
    id: 'management-statements', label: 'Management Statements',
    commitmentMatch: (c) => c.commitmentType === 'EXPLICIT' || c.commitmentType === 'GUIDANCE',
    evidenceMatch: (a, ids) => a.kind === 'MANAGEMENT_STATEMENT' || a.kind === 'COMMITMENT' || linkedTo(a, ids),
  },
  {
    id: 'revenue-claims', label: 'Revenue Claims',
    commitmentMatch: (c) => (c.targetMetric ?? '').includes('REVENUE') && !(c.targetMetric ?? '').includes('GROWTH'),
    evidenceMatch: (a, ids) => linkedTo(a, ids) || /revenue|pendapatan/i.test(`${a.topic ?? ''} ${a.label}`),
  },
  {
    id: 'margin-claims', label: 'Margin Claims',
    commitmentMatch: (c) => (c.targetMetric ?? '').includes('MARGIN') || c.category === 'MARGIN_IMPROVEMENT',
    evidenceMatch: (a, ids) => linkedTo(a, ids) || /margin/i.test(`${a.topic ?? ''} ${a.label}`),
  },
  {
    id: 'capex-claims', label: 'Capital Expenditure Claims',
    commitmentMatch: (c) => c.targetMetric === 'CAPEX' || c.category === 'CAPEX_COMMITMENT',
    evidenceMatch: (a, ids) => linkedTo(a, ids) || /capex|belanja modal/i.test(`${a.topic ?? ''} ${a.label}`),
  },
  {
    id: 'growth-commitments', label: 'Growth Commitments',
    commitmentMatch: (c) => (c.targetMetric ?? '').includes('GROWTH') || c.category === 'REVENUE_GROWTH_TARGET',
    evidenceMatch: (a, ids) => linkedTo(a, ids) || /growth|pertumbuhan/i.test(`${a.topic ?? ''} ${a.label}`),
  },
  {
    id: 'operational-milestones', label: 'Operational Milestones',
    commitmentMatch: (c) => ['CAPACITY_EXPANSION', 'PRODUCTION_EXPANSION', 'OPERATIONAL_EFFICIENCY'].includes(c.category),
    evidenceMatch: (a, ids) => linkedTo(a, ids) || /expansion|ekspansi|capacity|kapasitas|production|produksi/i.test(`${a.topic ?? ''} ${a.label}`),
  },
];

function linkedTo(a: EvidenceAssessment, ids: Set<string>): boolean {
  if (!a.relatedId) return false;
  const rid = a.relatedId.includes(':') ? a.relatedId.split(':').pop() as string : a.relatedId;
  return ids.has(rid) || ids.has(a.relatedId);
}

const MATRIX_COLUMNS: Array<{ id: string; label: string; match: (a: EvidenceAssessment) => boolean }> = [
  { id: 'annual-reports', label: 'Annual Reports', match: (a) => a.kind === 'FILING' && /annual|laporan tahunan/i.test(a.source) },
  { id: 'financial-statements', label: 'Financial Statements', match: (a) => a.kind === 'FINANCIAL_METRIC' },
  { id: 'public-expose', label: 'Public Expose', match: (a) => /expose/i.test(a.source) },
  { id: 'corporate-disclosures', label: 'Corporate Disclosures', match: (a) => a.kind === 'FILING' && !/annual|laporan tahunan/i.test(a.source) },
  { id: 'news-sources', label: 'News Sources', match: (a) => a.kind === 'NEWS' },
  { id: 'market-data', label: 'Market Data', match: (a) => a.kind === 'MARKET' },
];

export function buildContradictionMatrix(input: {
  commitments: ManagementCommitment[];
  assessments: EvidenceAssessment[];
}): ContradictionMatrix {
  const cells: ContradictionMatrix['cells'] = [];
  for (const row of MATRIX_ROWS) {
    const rowCommitments = input.commitments.filter(row.commitmentMatch);
    const ids = new Set(rowCommitments.map((c) => c.id));
    const rowEvidence = input.assessments.filter((a) => row.evidenceMatch(a, ids));
    for (const col of MATRIX_COLUMNS) {
      const items = rowEvidence.filter(col.match);
      let state: MatrixCellState = 'NOT AVAILABLE';
      let summary = 'Tidak ada evidence pada sumber ini untuk baris klaim ini.';
      if (items.some((a) => a.classification === 'CONTRADICTED')) {
        state = 'CONTRADICTION';
        summary = items.filter((a) => a.classification === 'CONTRADICTED').map((a) => a.label).join(' · ');
      } else if (items.some((a) => a.classification === 'VERIFIED')) {
        state = 'VERIFIED SUPPORT';
        summary = items.filter((a) => a.classification === 'VERIFIED').map((a) => `${a.label} (${a.source})`).join(' · ');
      } else if (items.some((a) => a.classification === 'SUPPORTED')) {
        state = 'PARTIAL SUPPORT';
        summary = items.filter((a) => a.classification === 'SUPPORTED').map((a) => a.label).join(' · ');
      } else if (items.length) {
        state = 'PENDING REVIEW';
        summary = items.map((a) => `${a.label} — ${a.classification}`).join(' · ');
      }
      cells.push({ rowId: row.id, columnId: col.id, state, evidenceIds: items.map((a) => a.id), summary });
    }
  }
  return {
    rows: MATRIX_ROWS.map((r) => ({ id: r.id, label: r.label })),
    columns: MATRIX_COLUMNS.map((c) => ({ id: c.id, label: c.label })),
    cells,
  };
}

export interface KaplanMeierSubject {
  id: string;
  createdAt: string;
  eventAt: string | null;
  censoredAt: string | null;
}

export interface KaplanMeierResult {
  status: 'OK' | 'INSUFFICIENT DATA';
  points: Array<{ days: number; survival: number; ciLow: number; ciHigh: number; atRisk: number; events: number; censoredHere: number }>;
  sampleSize: number;
  eventCount: number;
  censoredCount: number;
  reason: string;
}

export function buildKaplanMeier(input: { subjects: KaplanMeierSubject[]; now: string }): KaplanMeierResult {
  const nowMs = Date.parse(input.now);
  const subs = input.subjects.map((s) => {
    const start = Date.parse(s.createdAt);
    const eventMs = s.eventAt ? Date.parse(s.eventAt) : null;
    const censMs = s.censoredAt ? Date.parse(s.censoredAt) : nowMs;
    const isEvent = eventMs != null && Number.isFinite(eventMs) && eventMs >= start && eventMs <= nowMs;
    const end = isEvent ? (eventMs as number) : (Number.isFinite(censMs) ? Math.min(censMs, nowMs) : nowMs);
    return {
      id: s.id,
      failed: isEvent,
      days: Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.round((end - start) / 86_400_000)) : null,
    };
  }).filter((s) => s.days != null);
  const events = subs.filter((s) => s.failed).length;
  const censored = subs.length - events;
  if (subs.length < 8 || events < 3) {
    return {
      status: 'INSUFFICIENT DATA',
      points: [],
      sampleSize: subs.length,
      eventCount: events,
      censoredCount: censored,
      reason: `Kurva Kaplan-Meier ditahan: kohort n=${subs.length} (minimum 8) dengan ${events} event invalidasi (minimum 3). Analisis survival tidak diimplementasikan pada sampel tidak memadai.`,
    };
  }
  const eventTimes = [...new Set(subs.filter((s) => s.failed).map((s) => s.days as number))].sort((a, b) => a - b);
  let survival = 1;
  let greenwood = 0;
  const points: KaplanMeierResult['points'] = [{ days: 0, survival: 1, ciLow: 1, ciHigh: 1, atRisk: subs.length, events: 0, censoredHere: 0 }];
  for (const t of eventTimes) {
    const atRisk = subs.filter((s) => (s.days as number) >= t).length;
    const d = subs.filter((s) => s.failed && s.days === t).length;
    const censoredHere = subs.filter((s) => !s.failed && s.days === t).length;
    if (atRisk > 0 && d > 0) {
      survival *= 1 - d / atRisk;
      if (atRisk > d) greenwood += d / (atRisk * (atRisk - d));
    }
    const se = survival * Math.sqrt(Math.max(0, greenwood));
    points.push({
      days: t,
      survival: Math.round(survival * 1000) / 1000,
      ciLow: Math.round(clamp(survival - 1.96 * se, 0, 1) * 1000) / 1000,
      ciHigh: Math.round(clamp(survival + 1.96 * se, 0, 1) * 1000) / 1000,
      atRisk,
      events: d,
      censoredHere,
    });
  }
  return {
    status: 'OK',
    points,
    sampleSize: subs.length,
    eventCount: events,
    censoredCount: censored,
    reason: `Event = thesis pertama berstatus INVALIDATED pada histori tercatatnya; censoring = thesis masih aktif / akhir observasi (${input.now.slice(0, 10)}). Interval memakai Greenwood plain (bukan log-log).`,
  };
}

export function buildSimulatedThesisCohort(now: string): KaplanMeierSubject[] {
  const base = Date.parse('2024-01-15');
  const day = 86_400_000;
  const mk = (i: number, eventDays: number | null): KaplanMeierSubject => ({
    id: `SIM-KM-${i + 1}`,
    createdAt: new Date(base + i * 45 * day).toISOString(),
    eventAt: eventDays != null ? new Date(base + i * 45 * day + eventDays * day).toISOString() : null,
    censoredAt: now,
  });
  return [
    mk(0, 210), mk(1, 320), mk(2, null), mk(3, 540), mk(4, null), mk(5, 150),
    mk(6, null), mk(7, 430), mk(8, null), mk(9, null), mk(10, 610), mk(11, null),
  ];
}

export interface AttributionNetworkData {
  nodes: Array<{ id: string; label: string; type: 'THESIS' | 'DRIVER' | 'METRIC' | 'SUPPORTING' | 'CONTRADICTING' | 'INVALIDATION' }>;
  edges: Array<{ source: string; target: string; weight: number | null; label: string }>;
}

export function buildThesisAttributionNetwork(input: {
  thesis: ThesisInput;
  evaluation: ThesisEvaluation;
  assessments: EvidenceAssessment[];
}): AttributionNetworkData {
  const nodes: AttributionNetworkData['nodes'] = [{ id: 'thesis', label: input.thesis.title, type: 'THESIS' }];
  const edges: AttributionNetworkData['edges'] = [];
  const driverSupportById = new Map<string, number | null>();
  for (const d of input.thesis.drivers) {
    const support = driverSupport(d);
    driverSupportById.set(d.id, support);
    const driverId = `driver-${d.id}`;
    nodes.push({ id: driverId, label: d.name, type: 'DRIVER' });
    edges.push({
      source: 'thesis', target: driverId,
      weight: d.sensitivity != null ? Math.round(d.sensitivity * 100) / 100 : null,
      label: `sensitivity ${d.sensitivity ?? 'INSUFFICIENT DATA'}`,
    });
    const metricId = `metric-${d.id}`;
    nodes.push({ id: metricId, label: `${d.name} = ${d.currentValue ?? 'INSUFFICIENT DATA'}`, type: 'METRIC' });
    edges.push({
      source: driverId, target: metricId,
      weight: support != null ? Math.round(support) / 100 : null,
      label: support != null ? `support ${Math.round(support)}/100` : 'support tidak terukur',
    });
    // Evidence matched to this driver by topic/label tokens.
    const tokens = d.name.toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4);
    const matched = input.assessments.filter((a) =>
      (a.topic && (d as any).metricCode && a.topic.toLowerCase().includes(String((d as any).metricCode).toLowerCase())) ||
      tokens.some((tok) => a.label.toLowerCase().includes(tok))
    );
    matched.slice(0, 3).forEach((a, i) => {
      const contra = a.classification === 'CONTRADICTED';
      const eid = `ev-${d.id}-${i}`;
      nodes.push({ id: eid, label: a.label.slice(0, 60), type: contra ? 'CONTRADICTING' : 'SUPPORTING' });
      edges.push({ source: eid, target: driverId, weight: null, label: contra ? 'contradicts (tanpa bobot terukur)' : 'supports (tanpa bobot terukur)' });
    });
  }
  // Invalidation conditions from evaluation (triggered or all conditions if evaluation lacks detail).
  const triggeredInv = (input.evaluation as any).invalidationTriggered as string[] | undefined;
  const invLabels: string[] = triggeredInv?.length
    ? triggeredInv
    : input.evaluation.driverAlerts.filter((a) => a.severity === 'HIGH').map((a) => a.trigger).length
      ? input.evaluation.driverAlerts.filter((a) => a.severity === 'HIGH').map((a) => a.trigger)
      : ((input.thesis as any).conditions ?? []).filter((c: any) => c.kind === 'INVALIDATION').map((c: any) => c.label);
  invLabels.slice(0, 3).forEach((label, i) => {
    const id = `inv-${i}`;
    nodes.push({ id, label, type: 'INVALIDATION' });
    edges.push({ source: 'thesis', target: id, weight: null, label: 'invalidation condition' });
  });
  return { nodes, edges };
}

export interface ForensicInsight {
  credibilityChange: string;
  materialFailures: string[];
  contradictions: number;
  thesisDecay: string[];
  thesisResurrected: string[];
  unresolvedRisks: string[];
}

export function buildForensicInsight(input: {
  credibilityHistory: Array<{ period: string; score: number }>;
  verdicts: CommitmentVerdict[];
  commitments: ManagementCommitment[];
  contradictionCount: number;
  thesisEvaluations: ThesisEvaluation[];
}): ForensicInsight {
  const hist = input.credibilityHistory;
  const credChange = hist.length >= 2
    ? `${hist[hist.length - 1].score - hist[0].score >= 0 ? '+' : ''}${Math.round((hist[hist.length - 1].score - hist[0].score) * 10) / 10} poin (${hist[0].period} → ${hist[hist.length - 1].period})`
    : 'INSUFFICIENT DATA — histori credibility < 2 titik';
  const byId = new Map(input.commitments.map((c) => [c.id, c]));
  const materialFailures = input.verdicts
    .filter((v) => v.status === 'MISSED')
    .map((v) => `${v.commitmentId} (${byId.get(v.commitmentId)?.targetMetric ?? '—'}): ${v.explanation}`);
  return {
    credibilityChange: credChange,
    materialFailures,
    contradictions: input.contradictionCount,
    thesisDecay: input.thesisEvaluations.filter((e) => ['WEAKENING', 'AT_RISK', 'INVALIDATED'].includes(e.status)).map((e) => `${e.thesisId}: ${e.status}`),
    thesisResurrected: input.thesisEvaluations.filter((e) => ['RESURRECTED', 'POTENTIAL_RESURRECTION'].includes(e.status)).map((e) => `${e.thesisId}: ${e.status}`),
    unresolvedRisks: [
      ...input.verdicts.filter((v) => v.status === 'UNVERIFIABLE' || v.status === 'NEEDS_REVIEW').map((v) => `${v.commitmentId}: ${v.status}`),
      ...input.commitments.filter((c) => c.commitmentType === 'ASPIRATIONAL').map((c) => `Aspirational (tidak terukur): ${c.id}`),
    ].slice(0, 8),
  };
}
