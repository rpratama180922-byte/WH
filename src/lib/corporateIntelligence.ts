/**
 * Corporate Intelligence & Thesis Monitoring — pure deterministic core (Module 02).
 *
 * Five engines over one shared evidence architecture:
 *  1. Corporate Relationship Discovery (entity resolution + graph + link hypotheses)
 *  2. Investment Signal Archaeology (event extraction/dedupe/sequences)
 *  3. Corporate Narrative Divergence (management claims vs financials vs events)
 *  4. Thesis Survival Simulator (condition-based status; index is an
 *     uncalibrated model estimate, never an objective probability)
 *  5. Cross-Company Narrative Contagion (rule-based propagation over the graph)
 *
 * Honesty rules: VERIFIED / INDICATED / HYPOTHESIS are never mixed; proximity
 * and similarity are never presented as commercial/cause facts; sequences do
 * not imply causality; scores are withheld below minimum evidence.
 * Methodology: CITM-CORE-v1.0.0
 */
import type { YearFinancials } from './financialDnaIntelligence.ts';

export const CITM_METHODOLOGY_VERSION = 'CITM-CORE-v1.0.0';

export type RelationshipClassification = 'VERIFIED' | 'INDICATED' | 'HYPOTHESIS';
export type SourceTier = 1 | 2 | 3 | 4;
export type DataMode = 'REAL' | 'SIMULATED';

export interface EvidenceRecordInput {
  id: string;
  label: string;
  source: string;
  tier: SourceTier;
  url?: string | null;
  publishedAt?: string | null;
  excerpt?: string | null;
  /** True when the source explicitly states the relationship/fact. */
  explicit?: boolean;
}

export type EntityType =
  | 'LISTED_COMPANY' | 'PRIVATE_COMPANY' | 'SUBSIDIARY' | 'DIRECTOR' | 'COMMISSIONER'
  | 'SHAREHOLDER' | 'SUPPLIER' | 'CUSTOMER' | 'CONTRACTOR' | 'PROJECT' | 'FACILITY'
  | 'COMMODITY' | 'GOVERNMENT_INSTITUTION';

export interface CorporateEntityInput {
  key: string;
  name: string;
  legalName?: string | null;
  aliases?: string[];
  type: EntityType;
  sector?: string | null;
  ticker?: string | null;
}

export type RelationType =
  | 'OWNS' | 'AFFILIATED_WITH' | 'DIRECTOR_OF' | 'COMMISSIONER_OF' | 'HAS_CONTRACT_WITH'
  | 'SUPPLIES_TO' | 'PURCHASES_FROM' | 'PARTICIPATES_IN_PROJECT' | 'LOCATED_NEAR'
  | 'RELATED_PARTY_TRANSACTION' | 'FORMERLY_CONNECTED_TO';

export interface CorporateRelationshipInput {
  id: string;
  sourceKey: string;
  targetKey: string;
  targetName?: string | null;
  targetType?: EntityType | null;
  relationType: RelationType;
  classification: RelationshipClassification;
  confidence: number | null;
  evidence: EvidenceRecordInput[];
  validFrom?: string | null;
  validUntil?: string | null;
  dataMode?: DataMode;
}

export type EventKind =
  | 'Expansion' | 'New Project' | 'Procurement' | 'Hiring' | 'Licensing'
  | 'Production Capacity' | 'Export / Import' | 'Operational Disruption'
  | 'Acquisition' | 'Contract Announcement' | 'Facility Development'
  | 'Regulatory Change' | 'Other Corporate Event';

export interface CorporateEventInput {
  id: string;
  entityKey: string;
  title: string;
  kind: EventKind;
  eventDate?: string | null;
  publicationDate?: string | null;
  source: string;
  tier?: SourceTier | null;
  sourceUrl?: string | null;
  excerpt: string;
  confidence: number | null;
  verificationStatus: 'VERIFIED' | 'PENDING' | 'DISPUTED';
  financialImplication?: string | null;
  projectTag?: string | null;
  relatedEntityKeys?: string[];
  polarity?: 'POSITIVE' | 'NEGATIVE' | 'MIXED' | 'UNKNOWN';
  dataMode?: DataMode;
}

export interface ManagementClaimInput {
  id: string;
  entityKey: string;
  statement: string;
  category: string;
  speaker?: string | null;
  publicationDate: string;
  reportingPeriod?: string | null;
  sourceDocument: string;
  sourceUrl?: string | null;
}

export interface ThesisConditionInput {
  id: string;
  label: string;
  kind: 'SUPPORTING' | 'WEAKENING' | 'INVALIDATION';
  metricCode?: string | null;
  /** Metric must be >= threshold (or <= when direction DOWN) to trigger. */
  direction?: 'UP' | 'DOWN' | null;
  threshold?: number | null;
  keywords?: string[];
}

export interface ThesisInput {
  id: string;
  title: string;
  statement: string;
  horizon?: string | null;
  conditions: ThesisConditionInput[];
  previousStatus?: ThesisStatus | null;
  history?: Array<{ date: string; index: number; status: string }>;
}

export type ThesisStatus =
  | 'Strongly Supported' | 'Supported' | 'Neutral / Insufficient Evidence'
  | 'Weakening' | 'Invalidated' | 'Insufficient Evidence';

export interface ThesisEvaluation {
  thesisId: string;
  status: ThesisStatus;
  survivalIndex: number | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  supportingMet: string[];
  weakeningTriggered: string[];
  invalidationTriggered: string[];
  explanation: string;
  evidenceUsed: string[];
}

export interface EventTransmission {
  eventId: string;
  entityKey: string;
  entityName: string;
  direction: 'Positive Potential' | 'Negative Potential' | 'Mixed' | 'Uncertain';
  channels: string[];
  hops: number;
  path: string[];
  confidence: number | null;
  evidencePath: string;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round2 = (v: number | null): number | null => (v == null ? null : Math.round(v * 100) / 100);

/* ---------------- Entity resolution ---------------- */

export function normalizeEntityName(name: string): string {
  return (name ?? '')
    .toUpperCase()
    .replace(/\bPT\b/g, ' ')
    .replace(/\bTBK\b/g, ' ')
    .replace(/[^A-Z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveEntity(name: string, entities: CorporateEntityInput[]): string | null {
  const target = normalizeEntityName(name);
  if (!target) return null;
  for (const e of entities) {
    const candidates = [e.name, e.legalName ?? '', ...(e.aliases ?? [])].map(normalizeEntityName);
    if (candidates.some((c) => c && c === target)) return e.key;
  }
  // Containment fallback only when unambiguous (exactly one entity matches).
  const hits = entities.filter((e) => {
    const candidates = [e.name, e.legalName ?? '', ...(e.aliases ?? [])].map(normalizeEntityName);
    return candidates.some((c) => c && (c.includes(target) || target.includes(c)));
  });
  return hits.length === 1 ? hits[0].key : null;
}

/* ---------------- Relationship classification ---------------- */

const TIER_CONFIDENCE: Record<number, number> = { 1: 0.95, 2: 0.8, 3: 0.55, 4: 0.25 };

export function classifyRelationshipEvidence(evidence: EvidenceRecordInput[]): {
  classification: RelationshipClassification;
  confidence: number | null;
  rationale: string;
} {
  if (!evidence.length) return { classification: 'HYPOTHESIS', confidence: 0.2, rationale: 'Tanpa evidence record — tidak boleh diklaim sebagai hubungan.' };
  const explicitOfficial = evidence.some((e) => e.explicit && (e.tier === 1 || e.tier === 2));
  if (explicitOfficial) {
    return { classification: 'VERIFIED', confidence: 0.9, rationale: 'Didukung sumber primer resmi yang secara eksplisit menyatakan hubungan.' };
  }
  const bestTier = Math.min(...evidence.map((e) => e.tier));
  if (evidence.length >= 2 || bestTier <= 2) {
    const conf = round2(Math.max(...evidence.map((e) => TIER_CONFIDENCE[e.tier] ?? 0.3)) * 0.85);
    return { classification: 'INDICATED', confidence: conf, rationale: 'Beberapa bukti pendukung, tetapi belum ada pernyataan eksplisit hubungan bisnis langsung.' };
  }
  return { classification: 'HYPOTHESIS', confidence: round2((TIER_CONFIDENCE[bestTier] ?? 0.3) * 0.6), rationale: 'Inferensi/dugaan analitis — memerlukan verifikasi sumber primer. Bukan fakta.' };
}

/* ---------------- Graph ---------------- */

export interface GraphNode {
  key: string;
  name: string;
  type: EntityType;
  depth: number;
  degree: number;
  centrality: number | null;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationType: RelationType;
  classification: RelationshipClassification;
  confidence: number | null;
}

export function buildCorporateGraph(input: {
  entities: CorporateEntityInput[];
  relationships: CorporateRelationshipInput[];
  rootKey: string;
  maxDepth?: number;
}): { nodes: GraphNode[]; edges: GraphEdge[]; candidateLinks: Array<{ a: string; b: string; score: number; basis: string }> } {
  const maxDepth = clamp(Math.round(input.maxDepth ?? 2), 1, 4);
  const byKey = new Map(input.entities.map((e) => [e.key, e]));
  const adjacency = new Map<string, Set<string>>();
  const addAdj = (a: string, b: string) => {
    if (!adjacency.has(a)) adjacency.set(a, new Set());
    adjacency.get(a)!.add(b);
  };
  for (const r of input.relationships) {
    addAdj(r.sourceKey, r.targetKey);
    addAdj(r.targetKey, r.sourceKey);
  }
  // BFS multi-hop from root
  const depth = new Map<string, number>([[input.rootKey, 0]]);
  let frontier = [input.rootKey];
  for (let d = 1; d <= maxDepth; d++) {
    const next: string[] = [];
    for (const k of frontier) {
      for (const nb of adjacency.get(k) ?? []) {
        if (!depth.has(nb)) { depth.set(nb, d); next.push(nb); }
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  const nodes: GraphNode[] = [...depth.entries()].map(([key, dep]) => {
    const ent = byKey.get(key);
    const degree = adjacency.get(key)?.size ?? 0;
    return {
      key,
      name: ent?.name ?? key,
      type: ent?.type ?? 'PRIVATE_COMPANY',
      depth: dep,
      degree,
      centrality: null,
    };
  });
  const maxDeg = Math.max(1, ...nodes.map((n) => n.degree));
  for (const n of nodes) n.centrality = round2(n.degree / maxDeg);

  const edges: GraphEdge[] = input.relationships
    .filter((r) => depth.has(r.sourceKey) && depth.has(r.targetKey))
    .map((r) => ({
      source: r.sourceKey,
      target: r.targetKey,
      relationType: r.relationType,
      classification: r.classification,
      confidence: r.confidence,
    }));

  // Link prediction candidates: common neighbors, NOT directly connected.
  // Always HYPOTHESIS — displayed as inference, never as fact.
  const candidateLinks: Array<{ a: string; b: string; score: number; basis: string }> = [];
  const keys = [...depth.keys()];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i];
      const b = keys[j];
      if ((adjacency.get(a) ?? new Set()).has(b)) continue;
      const na = adjacency.get(a) ?? new Set<string>();
      const nb = adjacency.get(b) ?? new Set<string>();
      const common = [...na].filter((x) => nb.has(x));
      if (!common.length) continue;
      const union = new Set([...na, ...nb]).size;
      candidateLinks.push({
        a, b,
        score: round2(common.length / Math.max(1, union)) as number,
        basis: `Tetangga bersama: ${common.join(', ')} (inferensi graf — HYPOTHESIS, bukan hubungan terbukti)`,
      });
    }
  }
  candidateLinks.sort((x, y) => y.score - x.score);
  return { nodes, edges, candidateLinks: candidateLinks.slice(0, 10) };
}

/* ---------------- Event extraction & sequences ---------------- */

const EVENT_KEYWORDS: Array<{ re: RegExp; kind: EventKind; implication: string }> = [
  { re: /akuisisi|acquisition|mengakuisisi/i, kind: 'Acquisition', implication: 'Potensi perubahan struktur aset/utang dan konsolidasi.' },
  { re: /pengadaan|procurement|tender.*menang|alat berat|mesin produksi/i, kind: 'Procurement', implication: 'Indikasi awal belanja modal — verifikasi capex pada laporan berikutnya.' },
  { re: /lowongan|rekrutmen|hiring|membuka kesempatan kerja|teknisi/i, kind: 'Hiring', implication: 'Indikasi aktivitas operasional/ekspansi yang membutuhkan tenaga kerja.' },
  { re: /izin operasional|persetujuan.*izin|licensing|izin tambang|izin usaha/i, kind: 'Licensing', implication: 'Gerbang regulasi untuk aktivitas/kapasitas baru.' },
  { re: /ekspansi|expansion|kapasitas baru|fasilitas baru|pembangunan/i, kind: 'Expansion', implication: 'Potensi pertumbuhan kapasitas — uji terhadap capex & utilisasi.' },
  { re: /proyek|project/i, kind: 'New Project', implication: 'Potensi pendapatan/capex proyek di periode mendatang.' },
  { re: /kontrak|contract|kesepakatan kerja sama|kerja sama/i, kind: 'Contract Announcement', implication: 'Potensi backlog pendapatan dari mitra/kontraktor.' },
  { re: /ekspor|export|impor|import/i, kind: 'Export / Import', implication: 'Eksposur perdagangan & permintaan eksternal.' },
  { re: /kapasitas produksi|production capacity|volume produksi|produksi meningkat/i, kind: 'Production Capacity', implication: 'Perubahan kapasitas/output yang dapat diverifikasi ke revenue.' },
  { re: /gangguan operasional|operational disruption|berhenti beroperasi|shutdown|kecelakaan/i, kind: 'Operational Disruption', implication: 'Risiko volume/biaya jangka pendek.' },
  { re: /fasilitas|facility|smelter|pabrik|pelabuhan/i, kind: 'Facility Development', implication: 'Investasi fasilitas — uji terhadap fixed asset & capex.' },
  { re: /kebijakan|peraturan|regulasi|regulation/i, kind: 'Regulatory Change', implication: 'Perubahan aturan dapat memengaruhi biaya/akses pasar.' },
];

const EVENT_SEQUENCE_ORDER: EventKind[] = ['Expansion', 'New Project', 'Facility Development', 'Procurement', 'Hiring', 'Licensing', 'Production Capacity'];

export function extractEventsFromText(input: {
  text: string;
  entityKey: string;
  source: string;
  tier?: SourceTier | null;
  sourceUrl?: string | null;
  publishedAt?: string | null;
  documentTitle?: string | null;
  projectTag?: string | null;
  dataMode?: DataMode;
  idPrefix?: string;
}): CorporateEventInput[] {
  const sentences = input.text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length >= 30);
  const seen = new Set<string>();
  const events: CorporateEventInput[] = [];
  for (const sentence of sentences) {
    const hit = EVENT_KEYWORDS.find((k) => k.re.test(sentence));
    if (!hit) continue;
    const dedupeKey = `${input.entityKey}|${hit.kind}|${sentence.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 120)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const yearMatch = sentence.match(/\b(20\d{2})\b/);
    events.push({
      id: `${input.idPrefix ?? 'EXT'}-${events.length + 1}`,
      entityKey: input.entityKey,
      title: sentence.slice(0, 160),
      kind: hit.kind,
      eventDate: yearMatch ? `${yearMatch[1]}-01-01` : input.publishedAt ?? null,
      publicationDate: input.publishedAt ?? null,
      source: input.source,
      tier: input.tier ?? 3,
      sourceUrl: input.sourceUrl ?? null,
      excerpt: sentence.slice(0, 500),
      confidence: input.tier === 1 || input.tier === 2 ? 0.75 : 0.5,
      verificationStatus: 'PENDING',
      financialImplication: hit.implication,
      projectTag: input.projectTag ?? null,
      polarity: /menurun|melemah|gangguan|shutdown|berhenti|turun/i.test(sentence) ? 'NEGATIVE' : /ekspansi|meningkat|tumbuh|menang|disetujui/i.test(sentence) ? 'POSITIVE' : 'UNKNOWN',
      dataMode: input.dataMode ?? 'REAL',
    });
  }
  return events;
}

export function dedupeEvents(events: CorporateEventInput[]): CorporateEventInput[] {
  const seen = new Map<string, CorporateEventInput>();
  for (const e of events) {
    const key = `${e.entityKey}|${e.kind}|${e.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 100)}|${(e.eventDate ?? '').slice(0, 10)}`;
    if (!seen.has(key)) seen.set(key, e);
  }
  return [...seen.values()];
}

export type SequenceType = 'CONFIRMED_SEQUENCE' | 'PROBABLE_SEQUENCE' | 'COINCIDENTAL_SEQUENCE';

export function classifyEventSequences(events: CorporateEventInput[]): Map<string, SequenceType> {
  const out = new Map<string, SequenceType>();
  const dateOf = (e: CorporateEventInput) => Date.parse(e.eventDate ?? e.publicationDate ?? '') || 0;
  const sorted = [...events].sort((a, b) => dateOf(a) - dateOf(b));
  // Confirmed: shared projectTag within same entity.
  const byTag = new Map<string, CorporateEventInput[]>();
  for (const e of sorted) {
    if (e.projectTag) byTag.set(e.projectTag, [...(byTag.get(e.projectTag) ?? []), e]);
  }
  for (const [, group] of byTag) {
    if (group.length >= 2) for (const e of group) out.set(e.id, 'CONFIRMED_SEQUENCE');
  }
  // Probable: ordered kinds within 365 days for same entity, not already confirmed.
  for (const e of sorted) {
    if (out.has(e.id)) continue;
    const idx = EVENT_SEQUENCE_ORDER.indexOf(e.kind);
    const probable = idx > 0 && sorted.some((o) =>
      o.id !== e.id && o.entityKey === e.entityKey && !out.has(o.id) &&
      EVENT_SEQUENCE_ORDER.indexOf(o.kind) >= 0 && EVENT_SEQUENCE_ORDER.indexOf(o.kind) < idx &&
      dateOf(o) <= dateOf(e) && dateOf(e) - dateOf(o) <= 365 * 86_400_000
    );
    out.set(e.id, probable ? 'PROBABLE_SEQUENCE' : 'COINCIDENTAL_SEQUENCE');
  }
  return out;
}

/* ---------------- Narrative divergence ---------------- */

export interface ClaimAssessment {
  claimId: string;
  category: string;
  statement: string;
  financialScore: number | null;
  financialEvidence: string;
  operationalScore: number | null;
  operationalEvidence: string;
  temporalScore: number | null;
  overallScore: number | null;
  verdict: 'CONSISTENT' | 'DIVERGING' | 'UNVERIFIED' | 'INSUFFICIENT DATA';
}

function claimPolarity(text: string): 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' {
  const t = text.toLowerCase();
  const neg = /(menurun|melemah|turun|berkurang|menyusut|buruk)/.test(t);
  const pos = /(meningkat|tumbuh|menguat|membaik|ekspansi|naik|kuat)/.test(t);
  if (pos && !neg) return 'POSITIVE';
  if (neg && !pos) return 'NEGATIVE';
  return 'NEUTRAL';
}

export function analyzeNarratives(input: {
  claims: ManagementClaimInput[];
  years: YearFinancials[];
  events: CorporateEventInput[];
}): {
  assessments: ClaimAssessment[];
  scorecard: { score: number | null; status: 'OK' | 'INSUFFICIENT DATA'; contradictionCount: number; unverifiedCount: number; coveragePct: number };
} {
  const years = input.years;
  const latest = years[years.length - 1];
  const prev = years[years.length - 2];
  const metricChange = (get: (y: YearFinancials) => number | null) =>
    latest && prev ? (() => { const a = get(latest); const b = get(prev); return a != null && b != null ? a - b : null; })() : null;

  const assessments: ClaimAssessment[] = input.claims.map((claim) => {
    const polarity = claimPolarity(claim.statement);
    const cat = claim.category.toLowerCase();
    let finScore: number | null = null;
    let finEvidence = 'Metrik keuangan relevan tidak tersedia untuk kategori ini.';
    const dirFromChange = (change: number | null, positiveIsGood: boolean) => {
      if (change == null || polarity === 'NEUTRAL') return null;
      const favorable = positiveIsGood ? change > 0 : change < 0;
      const adverse = positiveIsGood ? change < 0 : change > 0;
      return favorable ? 85 : adverse ? 15 : 50;
    };
    if (/revenue|pendapatan|demand|market share|pricing/.test(cat)) {
      const ch = latest && prev && latest.revenue != null && prev.revenue != null ? latest.revenue - prev.revenue : null;
      finScore = dirFromChange(ch, true);
      finEvidence = ch != null ? `ΔRevenue FY${latest?.year} vs FY${prev?.year}: ${Math.round(ch)}` : finEvidence;
    } else if (/margin|efficiency|efisiensi|cost|biaya/.test(cat)) {
      const ch = metricChange((y) => y.operatingMarginPct);
      finScore = dirFromChange(ch, true);
      finEvidence = ch != null ? `ΔOperating margin: ${ch.toFixed(1)}pp` : finEvidence;
    } else if (/capex|expansion|ekspansi|production|produksi|capacity|kapasitas|facility|fasilitas/.test(cat)) {
      const ch = latest && prev && latest.capex != null && prev.capex != null ? latest.capex - prev.capex : null;
      finScore = dirFromChange(ch, true);
      finEvidence = ch != null ? `ΔCapex: ${Math.round(ch)}` : finEvidence;
    } else if (/debt|utang|leverage/.test(cat)) {
      const ch = latest && prev && latest.totalDebt != null && prev.totalDebt != null ? latest.totalDebt - prev.totalDebt : null;
      // Claim polarity positive here usually means "debt reduced" handled by wording; treat reduction as favorable for POSITIVE claims.
      finScore = ch != null && polarity !== 'NEUTRAL' ? (polarity === 'POSITIVE' ? (ch < 0 ? 85 : ch > 0 ? 15 : 50) : (ch > 0 ? 85 : 15)) : null;
      finEvidence = ch != null ? `ΔTotalDebt: ${Math.round(ch)}` : finEvidence;
    }

    const relevantKinds: EventKind[] = /expansion|ekspansi|capacity|kapasitas|production|produksi/.test(cat)
      ? ['Expansion', 'New Project', 'Facility Development', 'Production Capacity', 'Procurement', 'Licensing']
      : /demand|market|export|ekspor/.test(cat)
        ? ['Export / Import', 'Contract Announcement', 'Production Capacity', 'Regulatory Change']
        : /cost|efficiency|margin/.test(cat)
          ? ['Operational Disruption', 'Procurement', 'Facility Development']
          : [];
    const relEvents = input.events.filter((e) => relevantKinds.includes(e.kind));
    const supporting = relEvents.filter((e) => (e.polarity ?? 'UNKNOWN') === (polarity === 'NEGATIVE' ? 'NEGATIVE' : 'POSITIVE')).length;
    const contradicting = relEvents.filter((e) => e.polarity && e.polarity !== 'UNKNOWN' && e.polarity !== (polarity === 'NEGATIVE' ? 'NEGATIVE' : 'POSITIVE')).length;
    const opScore = relevantKinds.length && relEvents.length ? (supporting > 0 && contradicting === 0 ? 80 : contradicting > supporting ? 25 : 55) : null;
    const opEvidence = relEvents.length
      ? `${supporting} event mendukung, ${contradicting} bertentangan (${relEvents.map((e) => e.kind).slice(0, 3).join(', ')})`
      : 'Tidak ada event operasional relevan pada timeline.';

    const pubYear = Number((claim.publicationDate ?? '').slice(0, 4));
    const latestYear = latest?.year ?? pubYear;
    const temporalScore = Number.isFinite(pubYear) && latestYear ? (Math.abs(latestYear - pubYear) <= 1 ? 85 : Math.abs(latestYear - pubYear) <= 3 ? 60 : 35) : null;

    const parts = [
      { s: finScore, w: 0.45 },
      { s: opScore, w: 0.35 },
      { s: temporalScore, w: 0.2 },
    ].filter((p) => p.s != null);
    const overall = finScore != null && parts.length >= 2
      ? round2(parts.reduce((a, p) => a + (p.s as number) * p.w, 0) / parts.reduce((a, p) => a + p.w, 0))
      : null;

    return {
      claimId: claim.id,
      category: claim.category,
      statement: claim.statement,
      financialScore: finScore,
      financialEvidence: finEvidence,
      operationalScore: opScore,
      operationalEvidence: opEvidence,
      temporalScore,
      overallScore: overall,
      verdict: overall == null ? 'INSUFFICIENT DATA' : overall >= 65 ? 'CONSISTENT' : overall < 45 ? 'DIVERGING' : 'UNVERIFIED',
    };
  });

  const scored = assessments.filter((a) => a.overallScore != null);
  const score = scored.length ? round2(scored.reduce((a, x) => a + (x.overallScore as number), 0) / scored.length) : null;
  return {
    assessments,
    scorecard: {
      score,
      status: score != null ? 'OK' : 'INSUFFICIENT DATA',
      contradictionCount: assessments.filter((a) => a.verdict === 'DIVERGING').length,
      unverifiedCount: assessments.filter((a) => a.verdict === 'UNVERIFIED' || a.verdict === 'INSUFFICIENT DATA').length,
      coveragePct: assessments.length ? Math.round((scored.length / assessments.length) * 100) : 0,
    },
  };
}

/* ---------------- Thesis survival ---------------- */

export function evaluateThesisSurvival(input: {
  thesis: ThesisInput;
  metrics: Map<string, number | null>;
  events: CorporateEventInput[];
  narrativeScore: number | null;
}): ThesisEvaluation {
  const { thesis, metrics, events, narrativeScore } = input;
  const supportingMet: string[] = [];
  const weakeningTriggered: string[] = [];
  const invalidationTriggered: string[] = [];
  const evidenceUsed: string[] = [];
  let evaluable = 0;

  for (const cond of thesis.conditions) {
    let triggered: boolean | null = null;
    let evidenceText = '';
    if (cond.metricCode) {
      const v = metrics.get(cond.metricCode) ?? null;
      if (v != null && cond.threshold != null) {
        evaluable++;
        triggered = cond.direction === 'DOWN' ? v <= cond.threshold : v >= cond.threshold;
        evidenceText = `${cond.metricCode}=${v} (ambang ${cond.threshold})`;
      }
    }
    if (triggered == null && cond.keywords?.length) {
      const hits = events.filter((e) => cond.keywords!.some((k) => e.title.toLowerCase().includes(k.toLowerCase()) || e.kind.toLowerCase().includes(k.toLowerCase())));
      if (hits.length) {
        evaluable++;
        triggered = cond.kind === 'INVALIDATION' ? hits.length >= 2 : hits.length >= 1;
        if (cond.kind === 'WEAKENING') triggered = hits.some((e) => e.polarity === 'NEGATIVE' || /menurun|berkurang|gagal|tertunda/i.test(e.title));
        evidenceText = hits.slice(0, 2).map((e) => e.title.slice(0, 80)).join(' · ');
      }
    }
    if (triggered == null) continue;
    const label = cond.label;
    if (cond.kind === 'SUPPORTING' && triggered) { supportingMet.push(label); if (evidenceText) evidenceUsed.push(evidenceText); }
    if (cond.kind === 'WEAKENING' && triggered) { weakeningTriggered.push(label); if (evidenceText) evidenceUsed.push(evidenceText); }
    if (cond.kind === 'INVALIDATION' && triggered) { invalidationTriggered.push(label); if (evidenceText) evidenceUsed.push(evidenceText); }
  }

  if (!evaluable) {
    return {
      thesisId: thesis.id,
      status: 'Insufficient Evidence',
      survivalIndex: null,
      confidence: 'LOW',
      supportingMet, weakeningTriggered, invalidationTriggered,
      explanation: 'INSUFFICIENT DATA — tidak ada kondisi thesis yang dapat dievaluasi dari metrik/event yang tersedia.',
      evidenceUsed,
    };
  }

  let status: ThesisStatus;
  if (invalidationTriggered.length) status = 'Invalidated';
  else if (weakeningTriggered.length >= 2 || (weakeningTriggered.length >= 1 && supportingMet.length === 0)) status = 'Weakening';
  else if (supportingMet.length >= 2 && weakeningTriggered.length === 0) status = 'Strongly Supported';
  else if (supportingMet.length >= 1) status = 'Supported';
  else status = 'Neutral / Insufficient Evidence';

  let index = 50 + supportingMet.length * 12 - weakeningTriggered.length * 12 - invalidationTriggered.length * 25;
  if (narrativeScore != null) index += (narrativeScore - 50) / 5;
  index = clamp(index, 0, 100);

  return {
    thesisId: thesis.id,
    status,
    survivalIndex: round2(index),
    confidence: evaluable >= 4 ? 'MEDIUM' : 'LOW',
    supportingMet,
    weakeningTriggered,
    invalidationTriggered,
    explanation: `Status ${status} dari ${supportingMet.length} supporting terpenuhi, ${weakeningTriggered.length} weakening terpicu, ${invalidationTriggered.length} invalidation terpicu. Survival Index ${Math.round(index)}/100 adalah ESTIMASI MODEL yang belum terkalibrasi — bukan probabilitas objektif keberlangsungan thesis.`,
    evidenceUsed,
  };
}

/* ---------------- Cross-company contagion ---------------- */

const CHANNEL_BY_RELATION: Record<string, string[]> = {
  HAS_CONTRACT_WITH: ['Revenue', 'Working Capital'],
  SUPPLIES_TO: ['Supply Availability', 'Revenue', 'Export Exposure'],
  PURCHASES_FROM: ['Revenue', 'Export Exposure'],
  OWNS: ['Revenue', 'Operating Cost'],
  AFFILIATED_WITH: ['Revenue', 'Financing Cost'],
  PARTICIPATES_IN_PROJECT: ['CAPEX', 'Revenue'],
  RELATED_PARTY_TRANSACTION: ['Revenue', 'Financing Cost'],
  DIRECTOR_OF: ['Regulatory Compliance'],
  COMMISSIONER_OF: ['Regulatory Compliance'],
  LOCATED_NEAR: ['Operating Cost'],
  FORMERLY_CONNECTED_TO: ['Revenue'],
};

export function propagateEventImpact(input: {
  event: CorporateEventInput;
  entities: CorporateEntityInput[];
  relationships: CorporateRelationshipInput[];
  maxHops?: number;
}): EventTransmission[] {
  const maxHops = clamp(Math.round(input.maxHops ?? 2), 1, 3);
  const byKey = new Map(input.entities.map((e) => [e.key, e]));
  const out: EventTransmission[] = [];
  const origin = input.event.entityKey;
  const polarity = input.event.polarity ?? 'UNKNOWN';
  const baseDirection: EventTransmission['direction'] =
    polarity === 'POSITIVE' ? 'Positive Potential' : polarity === 'NEGATIVE' ? 'Negative Potential' : polarity === 'MIXED' ? 'Mixed' : 'Uncertain';

  const visited = new Map<string, { hops: number; path: string[]; via?: CorporateRelationshipInput; fromDirected?: boolean }>();
  visited.set(origin, { hops: 0, path: [origin] });
  let frontier: string[] = [origin];
  for (let hop = 1; hop <= maxHops; hop++) {
    const next: string[] = [];
    for (const cur of frontier) {
      for (const r of input.relationships) {
        let neighbor: string | null = null;
        let directed = false;
        if (r.sourceKey === cur) { neighbor = r.targetKey; directed = true; }
        else if (r.targetKey === cur) { neighbor = r.sourceKey; directed = false; }
        if (!neighbor || visited.has(neighbor)) continue;
        visited.set(neighbor, { hops: hop, path: [...(visited.get(cur)?.path ?? [cur]), neighbor], via: r, fromDirected: directed });
        next.push(neighbor);
        const ent = byKey.get(neighbor);
        let direction = baseDirection;
        // Supplier disruption logic: if origin SUPPLIES_TO neighbor and event is negative, neighbor faces supply risk (negative potential) — same sign here; if neighbor SUPPLIES_TO origin and origin expands, supplier benefits.
        if (r.relationType === 'SUPPLIES_TO' && !directed && polarity === 'POSITIVE') direction = 'Positive Potential';
        if (r.relationType === 'LOCATED_NEAR') direction = 'Uncertain';
        out.push({
          eventId: input.event.id,
          entityKey: neighbor,
          entityName: ent?.name ?? neighbor,
          direction,
          channels: CHANNEL_BY_RELATION[r.relationType] ?? ['Revenue'],
          hops: hop,
          path: visited.get(neighbor)?.path ?? [cur, neighbor],
          confidence: round2((input.event.confidence ?? 0.5) * Math.pow(0.85, hop - 1)),
          evidencePath: `${r.relationType} · ${r.evidence[0]?.source ?? 'tanpa evidence'} · ${r.classification}`,
        });
      }
    }
    frontier = next;
    if (!frontier.length) break;
  }
  return out.sort((a, b) => a.hops - b.hops || (b.confidence ?? 0) - (a.confidence ?? 0));
}

/* ---------------- Orchestrator ---------------- */

export interface CorporateIntelligenceResult {
  generatedAt: string;
  methodologyVersion: string;
  symbol: string;
  companyName: string;
  sector: string | null;
  dataMode: DataMode;
  guards: string[];
  provenance: { source: string; method: string; period: string };
  kpis: {
    connectedEntities: number;
    verifiedRelationships: number;
    emergingEvents: number;
    narrativeDivergences: number;
    activeTheses: number;
    potentialCrossExposures: number;
  };
  graph: ReturnType<typeof buildCorporateGraph>;
  events: Array<CorporateEventInput & { sequenceType: SequenceType }>;
  sequences: Array<{ type: SequenceType; label: string }>;
  narratives: ReturnType<typeof analyzeNarratives>;
  thesisEvaluations: ThesisEvaluation[];
  transmissions: EventTransmission[];
  timeline: Array<{ date: string; kind: string; label: string; detail: string }>;
  implications: {
    beneficiaries: string[];
    developments: string[];
    contradictions: string[];
    weakeningSignals: string[];
    exposures: string[];
    hypotheses: string[];
  };
  conclusion: {
    whatHappened: string;
    whyItMatters: string;
    whoAffected: string[];
    whatToMonitor: string[];
    whatCouldInvalidate: string[];
  };
}

export function buildCorporateIntelligence(input: {
  symbol: string;
  companyName?: string;
  sector?: string | null;
  entities: CorporateEntityInput[];
  relationships: CorporateRelationshipInput[];
  events: CorporateEventInput[];
  claims: ManagementClaimInput[];
  years: YearFinancials[];
  theses?: ThesisInput[];
  metrics?: Map<string, number | null>;
  contagionEventId?: string | null;
  maxDepth?: number;
  dataMode?: DataMode;
  now?: string;
}): CorporateIntelligenceResult {
  const now = input.now ?? new Date().toISOString();
  const symbol = (input.symbol || '').toUpperCase();
  const rootKey = input.entities.find((e) => e.ticker === symbol)?.key ?? symbol;
  const graph = buildCorporateGraph({ entities: input.entities, relationships: input.relationships, rootKey, maxDepth: input.maxDepth ?? 2 });
  const deduped = dedupeEvents(input.events);
  const seqMap = classifyEventSequences(deduped);
  const events = deduped.map((e) => ({ ...e, sequenceType: seqMap.get(e.id) ?? 'COINCIDENTAL_SEQUENCE' as SequenceType }));
  const narratives = analyzeNarratives({ claims: input.claims, years: input.years, events: deduped });

  const metrics = input.metrics ?? new Map<string, number | null>();
  const thesisEvaluations = (input.theses ?? []).map((t) =>
    evaluateThesisSurvival({ thesis: t, metrics, events: deduped, narrativeScore: narratives.scorecard.score })
  );

  const contagionEvent = deduped.find((e) => e.id === input.contagionEventId) ?? deduped[0] ?? null;
  const transmissions = contagionEvent
    ? propagateEventImpact({ event: contagionEvent, entities: input.entities, relationships: input.relationships })
    : [];

  const cutoff = new Date(now).getTime() - 180 * 86_400_000;
  const emergingEvents = deduped.filter((e) => {
    const t = Date.parse(e.eventDate ?? e.publicationDate ?? '');
    return Number.isFinite(t) && t >= cutoff && e.verificationStatus !== 'DISPUTED';
  }).length;

  const timeline = [
    ...deduped.map((e) => ({ date: (e.eventDate ?? e.publicationDate ?? '').slice(0, 10), kind: e.kind, label: e.title, detail: `${e.source} · ${e.verificationStatus}` })),
    ...input.relationships.filter((r) => r.validFrom).map((r) => ({ date: String(r.validFrom).slice(0, 10), kind: r.relationType, label: `${r.sourceKey} → ${r.targetKey}`, detail: r.classification })),
    ...input.claims.map((c) => ({ date: c.publicationDate.slice(0, 10), kind: 'Management Claim', label: c.statement.slice(0, 120), detail: c.sourceDocument })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const implications = {
    beneficiaries: transmissions.filter((t) => t.direction === 'Positive Potential').map((t) => `${t.entityName} (${t.channels.join(', ')})`),
    developments: deduped.filter((e) => e.kind === 'Expansion' || e.kind === 'New Project' || e.kind === 'Procurement').map((e) => e.title.slice(0, 120)),
    contradictions: narratives.assessments.filter((a) => a.verdict === 'DIVERGING').map((a) => a.statement.slice(0, 120)),
    weakeningSignals: thesisEvaluations.flatMap((e) => e.weakeningTriggered.map((w) => `${e.thesisId}: ${w}`)),
    exposures: transmissions.filter((t) => t.direction === 'Negative Potential' || t.direction === 'Mixed').map((t) => `${t.entityName} (${t.channels.join(', ')})`),
    hypotheses: graph.candidateLinks.slice(0, 5).map((c) => `${c.a} × ${c.b}: ${c.basis}`),
  };

  const divergences = narratives.assessments.filter((a) => a.verdict === 'DIVERGING');
  const conclusion = {
    whatHappened: [
      deduped.length ? `${deduped.length} corporate event terdeteksi (${emergingEvents} emerging 180 hari terakhir).` : 'Tidak ada corporate event terverifikasi pada periode ini.',
      input.claims.length ? `${input.claims.length} klaim manajemen dinilai; ${divergences.length} divergen.` : 'Belum ada klaim manajemen tercatat.',
    ].join(' '),
    whyItMatters: thesisEvaluations.length
      ? `Thesis survival: ${thesisEvaluations.map((e) => `${e.thesisId} ${e.status}`).join('; ')}.`
      : 'Perkembangan korporasi dapat mendahului dampaknya di laporan keuangan — monitor bukti operasional sebelum angka tahunan terbit.',
    whoAffected: Array.from(new Set(transmissions.map((t) => t.entityName))).slice(0, 8),
    whatToMonitor: [
      ...deduped.filter((e) => e.kind === 'Procurement' || e.kind === 'Licensing').slice(0, 3).map((e) => `Verifikasi realisasi: ${e.title.slice(0, 80)}`),
      ...thesisEvaluations.flatMap((e) => e.weakeningTriggered.slice(0, 2).map((w) => `Condition melemah terpicu: ${w}`)),
      'Capex & working capital pada laporan berikutnya sebagai konfirmasi aktivitas.',
    ].slice(0, 6),
    whatCouldInvalidate: [
      ...thesisEvaluations.flatMap((e) => e.invalidationTriggered),
      ...divergences.map((a) => a.statement.slice(0, 100)),
      'Bukti primer yang membatalkan relasi/event yang saat ini berstatus INDICATED/HYPOTHESIS.',
    ].slice(0, 6),
  };

  const guards = [
    'VERIFIED/INDICATED/HYPOTHESIS tidak dicampur; prediksi relasi selalu berlabel hipotesis.',
    'Urutan event ≠ kausalitas; kedekatan graf ≠ dampak aktual.',
    'Survival Index adalah estimasi model belum terkalibrasi, bukan probabilitas objektif dan bukan rekomendasi investasi.',
    'Skor narasi ditahan (INSUFFICIENT DATA) bila bukti keuangan tidak tersedia.',
  ];
  if (input.dataMode === 'SIMULATED') guards.push('SIMULATION — NOT REAL CORPORATE RELATIONSHIP. Seluruh entitas, relasi, dan event pada mode ini adalah fiktif.');

  return {
    generatedAt: now,
    methodologyVersion: CITM_METHODOLOGY_VERSION,
    symbol,
    companyName: input.companyName ?? symbol,
    sector: input.sector ?? null,
    dataMode: input.dataMode ?? 'REAL',
    guards,
    provenance: {
      source: deduped[0] ? `${deduped[0].source} (+${deduped.length - 1} sumber event lain)` : 'Belum ada sumber event terhubung',
      method: CITM_METHODOLOGY_VERSION,
      period: input.years.length ? `FY${input.years[0].year}–FY${input.years[input.years.length - 1].year}` : 'INSUFFICIENT DATA',
    },
    kpis: {
      connectedEntities: graph.nodes.length,
      verifiedRelationships: graph.edges.filter((e) => e.classification === 'VERIFIED').length,
      emergingEvents,
      narrativeDivergences: narratives.scorecard.contradictionCount,
      activeTheses: thesisEvaluations.filter((e) => e.status !== 'Invalidated').length,
      potentialCrossExposures: new Set(transmissions.map((t) => t.entityKey)).size,
    },
    graph,
    events,
    sequences: [
      { type: 'CONFIRMED_SEQUENCE', label: 'Shared project tag pada dokumen yang sama' },
      { type: 'PROBABLE_SEQUENCE', label: 'Rantai jenis event berurutan dalam 365 hari (bukan bukti sebab-akibat)' },
      { type: 'COINCIDENTAL_SEQUENCE', label: 'Tidak ada pola berurutan yang terdeteksi' },
    ],
    narratives,
    thesisEvaluations,
    transmissions,
    timeline,
    implications,
    conclusion,
  };
}

/* ---------------- Simulated ecosystem (fictional only) ---------------- */

export function buildSimulatedCorporateDataset(): {
  entities: CorporateEntityInput[];
  relationships: CorporateRelationshipInput[];
  events: CorporateEventInput[];
  claims: ManagementClaimInput[];
  theses: ThesisInput[];
} {
  const sim = 'SIMULATED' as DataMode;
  const entities: CorporateEntityInput[] = [
    { key: 'ARN', name: 'PT Aruna Mineral Tbk (fiktif)', aliases: ['Aruna Mineral'], type: 'LISTED_COMPANY', sector: 'Tambang', ticker: 'ARN' },
    { key: 'BORN', name: 'PT Borneo Kontraktor (fiktif)', aliases: ['Borneo Kontraktor'], type: 'CONTRACTOR', sector: 'Jasa Tambang' },
    { key: 'TRANS', name: 'PT TransLog Nusantara (fiktif)', aliases: ['TransLog'], type: 'SUPPLIER', sector: 'Logistik' },
    { key: 'PROCMIN', name: 'PT Proses Mineral (fiktif)', aliases: ['Proses Mineral'], type: 'CUSTOMER', sector: 'Pengolahan Mineral' },
    { key: 'DIR-01', name: 'Direksi Simulasi (fiktif)', type: 'DIRECTOR' },
    { key: 'KOM-01', name: 'Komisaris Simulasi (fiktif)', type: 'COMMISSIONER' },
    { key: 'NICKEL', name: 'Nikel (komoditas simulasi)', type: 'COMMODITY' },
    { key: 'ESDM', name: 'Kementerian Energi (simulasi)', type: 'GOVERNMENT_INSTITUTION' },
  ];
  const ev = (id: string, label: string, tier: SourceTier, explicit: boolean): EvidenceRecordInput => ({
    id, label, source: 'Simulasi disclosure', tier, explicit, excerpt: label,
  });
  const relationships: CorporateRelationshipInput[] = [
    {
      id: 'SIM-R1', sourceKey: 'BORN', targetKey: 'ARN', targetName: 'PT Aruna Mineral Tbk (fiktif)', targetType: 'LISTED_COMPANY',
      relationType: 'HAS_CONTRACT_WITH', classification: 'VERIFIED', confidence: 0.9,
      evidence: [ev('SIM-EV1', 'Kontrak jasa penambangan ARN–Borneo disebut eksplisit (simulasi).', 1, true)],
      validFrom: '2025-01-01', dataMode: sim,
    },
    {
      id: 'SIM-R2', sourceKey: 'ARN', targetKey: 'PROCMIN', targetName: 'PT Proses Mineral (fiktif)', targetType: 'CUSTOMER',
      relationType: 'SUPPLIES_TO', classification: 'VERIFIED', confidence: 0.9,
      evidence: [ev('SIM-EV2', 'Perjanjian offtake nikel ARN→Proses Mineral (simulasi).', 1, true)],
      validFrom: '2024-06-01', dataMode: sim,
    },
    {
      id: 'SIM-R3', sourceKey: 'TRANS', targetKey: 'ARN', targetName: 'PT Aruna Mineral Tbk (fiktif)', targetType: 'LISTED_COMPANY',
      relationType: 'SUPPLIES_TO', classification: 'INDICATED', confidence: 0.55,
      evidence: [ev('SIM-EV3', 'Armada TransLog terlihat di area tambang ARN (simulasi, tidak eksplisit kontrak).', 3, false)],
      validFrom: '2025-03-01', dataMode: sim,
    },
    {
      id: 'SIM-R4', sourceKey: 'KOM-01', targetKey: 'ARN', targetName: 'PT Aruna Mineral Tbk (fiktif)', targetType: 'LISTED_COMPANY',
      relationType: 'COMMISSIONER_OF', classification: 'VERIFIED', confidence: 0.9,
      evidence: [ev('SIM-EV4', 'Komisaris simulasi menjabat di ARN (simulasi).', 1, true)], dataMode: sim,
    },
    {
      id: 'SIM-R5', sourceKey: 'KOM-01', targetKey: 'PROCMIN', targetName: 'PT Proses Mineral (fiktif)', targetType: 'CUSTOMER',
      relationType: 'COMMISSIONER_OF', classification: 'VERIFIED', confidence: 0.9,
      evidence: [ev('SIM-EV5', 'Komisaris yang sama menjabat di Proses Mineral (simulasi).', 1, true)], dataMode: sim,
    },
    {
      id: 'SIM-R6', sourceKey: 'ARN', targetKey: 'NICKEL', targetName: 'Nikel (komoditas simulasi)', targetType: 'COMMODITY',
      relationType: 'PARTICIPATES_IN_PROJECT', classification: 'VERIFIED', confidence: 0.9,
      evidence: [ev('SIM-EV6', 'ARN memproduksi nikel (simulasi).', 1, true)], dataMode: sim,
    },
  ];
  const mkEvent = (e: Omit<CorporateEventInput, 'dataMode'>): CorporateEventInput => ({ ...e, dataMode: sim });
  const events: CorporateEventInput[] = [
    mkEvent({ id: 'SIM-X1', entityKey: 'ARN', title: 'ARN mengumumkan ekspansi tambang nikel tahap 2 (simulasi)', kind: 'Expansion', eventDate: '2026-01-15', publicationDate: '2026-01-16', source: 'Simulasi public expose', tier: 1, excerpt: 'Ekspansi tambang nikel tahap 2 diumumkan manajemen (simulasi).', confidence: 0.9, verificationStatus: 'VERIFIED', financialImplication: 'Potensi capex dan kapasitas baru.', projectTag: 'EXP2', relatedEntityKeys: ['BORN', 'PROCMIN'], polarity: 'POSITIVE' }),
    mkEvent({ id: 'SIM-X2', entityKey: 'ARN', title: 'Pengadaan alat berat untuk pit baru ARN (lelang dimenangkan kontraktor)', kind: 'Procurement', eventDate: '2026-03-02', publicationDate: '2026-03-05', source: 'Simulasi pengumuman pengadaan', tier: 2, excerpt: 'Pengadaan alat berat pit baru (simulasi).', confidence: 0.8, verificationStatus: 'VERIFIED', financialImplication: 'Indikasi awal belanja modal — verifikasi capex pada laporan berikutnya.', projectTag: 'EXP2', relatedEntityKeys: ['BORN'], polarity: 'POSITIVE' }),
    mkEvent({ id: 'SIM-X3', entityKey: 'ARN', title: 'Rekrutmen 240 teknisi tambang untuk pit baru (simulasi)', kind: 'Hiring', eventDate: '2026-05-20', publicationDate: '2026-05-21', source: 'Simulasi situs perusahaan', tier: 3, excerpt: 'Lowongan teknisi tambang dipublikasikan (simulasi).', confidence: 0.6, verificationStatus: 'PENDING', financialImplication: 'Aktivitas operasional meningkat mendahului laporan keuangan.', projectTag: 'EXP2', polarity: 'POSITIVE' }),
    mkEvent({ id: 'SIM-X4', entityKey: 'ARN', title: 'Izin operasional pit baru diterbitkan (simulasi)', kind: 'Licensing', eventDate: '2026-08-10', publicationDate: '2026-08-12', source: 'Simulasi portal perizinan', tier: 1, excerpt: 'Izin operasional pit baru (simulasi).', confidence: 0.9, verificationStatus: 'VERIFIED', financialImplication: 'Gerbang produksi kapasitas baru.', projectTag: 'EXP2', polarity: 'POSITIVE' }),
    mkEvent({ id: 'SIM-X5', entityKey: 'ARN', title: 'Kebijakan ekspor mineral diperketat (simulasi)', kind: 'Regulatory Change', eventDate: '2026-10-01', publicationDate: '2026-10-02', source: 'Simulasi pengumuman regulator', tier: 1, excerpt: 'Kebijakan ekspor mineral diperketat (simulasi).', confidence: 0.9, verificationStatus: 'VERIFIED', financialImplication: 'Eksposur ekspor dan rantai pasok berubah.', relatedEntityKeys: ['PROCMIN', 'TRANS'], polarity: 'NEGATIVE' }),
    mkEvent({ id: 'SIM-X6', entityKey: 'BORN', title: 'Borneo Kontraktor menambah armada hauling (simulasi)', kind: 'Procurement', eventDate: '2026-04-11', publicationDate: '2026-04-12', source: 'Simulasi rilis perusahaan', tier: 3, excerpt: 'Penambahan armada hauling (simulasi).', confidence: 0.55, verificationStatus: 'PENDING', financialImplication: 'Kapasitas kontraktor mengikuti ekspansi klien.', relatedEntityKeys: ['ARN'], polarity: 'POSITIVE' }),
  ];
  const claims: ManagementClaimInput[] = [
    { id: 'SIM-N1', entityKey: 'ARN', statement: 'Ekspansi tambang berjalan sesuai rencana dan pengadaan alat berat telah selesai.', category: 'Expansion / Capacity', speaker: 'Direktur Operasi (simulasi)', publicationDate: '2026-06-01', reportingPeriod: 'H1-2026', sourceDocument: 'Simulasi public expose' },
    { id: 'SIM-N2', entityKey: 'ARN', statement: 'Produksi meningkat signifikan pada kuartal ini.', category: 'Production', speaker: 'Direktur Produksi (simulasi)', publicationDate: '2026-09-15', reportingPeriod: 'Q3-2026', sourceDocument: 'Simulasi earnings call' },
    { id: 'SIM-N3', entityKey: 'ARN', statement: 'Permintaan ekspor tetap kuat.', category: 'Demand / Export', speaker: 'Direktur Komersial (simulasi)', publicationDate: '2026-10-20', reportingPeriod: 'Q4-2026', sourceDocument: 'Simulasi wawancara media' },
  ];
  const theses: ThesisInput[] = [
    {
      id: 'SIM-T1',
      title: 'Ekspansi nikel ARN meningkatkan volume & margin (simulasi)',
      statement: 'Ekspansi pit baru ARN meningkatkan volume penjualan dan margin operasi melalui utilisasi kapasitas.',
      horizon: '12–24 bulan',
      previousStatus: 'Supported',
      history: [
        { date: '2026-02-01', index: 62, status: 'Supported' },
        { date: '2026-06-01', index: 68, status: 'Supported' },
      ],
      conditions: [
        { id: 'SIM-C1', label: 'Pengadaan alat berat terealisasi', kind: 'SUPPORTING', keywords: ['pengadaan alat berat'] },
        { id: 'SIM-C2', label: 'Izin operasional terbit', kind: 'SUPPORTING', keywords: ['izin operasional'] },
        { id: 'SIM-C3', label: 'Gangguan operasional menghambat produksi', kind: 'WEAKENING', keywords: ['gangguan', 'pengadaan alat berat'] },
        { id: 'SIM-C4', label: 'Divergensi narasi produksi berulang', kind: 'INVALIDATION', keywords: ['produksi meningkat'] },
      ],
    },
  ];
  return { entities, relationships, events, claims, theses };
}
