import { buildStockOpportunityCandidates, type StockOpportunityCandidate } from './core/recommendationIntelligence.ts';
import type { StockSummary } from '../context/TerminalContext.tsx';

export type LifecycleStage = 'EMERGING' | 'DEVELOPING' | 'CONFIRMED' | 'CROWDED' | 'MATURE' | 'INVALIDATED';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
export type ImpactDirection = 'POSITIVE' | 'NEGATIVE' | 'MIXED' | 'UNKNOWN';

export interface OpportunityEvidence {
  id: string;
  label: string;
  value: string;
  source: string;
  period: string;
  observedAt: string;
  confidence: ConfidenceLevel;
  note?: string;
}

export interface GenealogyNode {
  id: string;
  kind: 'TRIGGER' | 'MACRO' | 'INDUSTRY' | 'CORPORATE' | 'EARNINGS' | 'MARKET' | 'OPPORTUNITY';
  label: string;
  detail: string;
  evidence: string;
  confidence: ConfidenceLevel;
}

export interface GenealogyEdge { from: string; to: string; relation: string; evidenceBased: boolean; }

export interface TransmissionAssessment {
  mechanism: string;
  direction: ImpactDirection;
  magnitudeLabel: string;
  sensitivityScore: number | null;
  confidence: ConfidenceLevel;
  beneficiaries: string[];
  vulnerable: string[];
  evidence: OpportunityEvidence[];
}

export interface ExpectationGapAssessment {
  marketExpectationLabel: string;
  fundamentalRealityLabel: string;
  gapLabel: 'POSITIVE_GAP' | 'NEGATIVE_GAP' | 'EMERGING_DIVERGENCE' | 'POTENTIAL_CONVERGENCE' | 'INSUFFICIENT_DATA';
  consensusAvailable: boolean;
  evidence: OpportunityEvidence[];
  confidence: ConfidenceLevel;
}

export interface CompetitionAssessment {
  expectedReturnProxyPct: number | null;
  downsideRiskProxyPct: number | null;
  capitalEfficiencyScore: number;
  liquidityScore: number;
  confidence: ConfidenceLevel;
  opportunityCostNote: string;
}

export interface LifecycleAssessment {
  status: LifecycleStage;
  reason: string;
  history: Array<{ status: LifecycleStage; at: string; reason: string; evidence: string }>;
  invalidationConditions: string[];
  catalystProgressPct: number;
}

export interface MarketOpportunity {
  id: string;
  name: string;
  symbol: string;
  sectorName: string;
  trigger: string;
  thesis: string;
  score: number;
  confidence: ConfidenceLevel;
  evidence: OpportunityEvidence[];
  genealogy: { nodes: GenealogyNode[]; edges: GenealogyEdge[] };
  transmission: TransmissionAssessment;
  expectationGap: ExpectationGapAssessment;
  competition: CompetitionAssessment;
  lifecycle: LifecycleAssessment;
  lastUpdated: string;
}

export interface OpportunityHubSummary {
  totalIdentified: number;
  emerging: number;
  developing: number;
  confirmed: number;
  crowded: number;
  mature: number;
  invalidated: number;
  topOpportunityIds: string[];
  dataConfidenceLabel: string;
}

export interface MarketOpportunityHub {
  generatedAt: string;
  provenance: { source: string; period: string; methodology: string; freshness: string };
  summary: OpportunityHubSummary;
  opportunities: MarketOpportunity[];
  economicBrief: string;
  sectorDistribution: Array<{ sector: string; count: number; avgScore: number; direction: ImpactDirection }>;
  macroSignals: Array<{ label: string; value: string; source: string; confidence: ConfidenceLevel; note: string }>;
}

function safeNum(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
function clamp(n: number, min: number, max: number) { return Math.max(min, Math.min(max, n)); }
function pct(v: number | null, digits = 2) { return v === null ? 'INSUFFICIENT DATA' : `${v.toFixed(digits)}%`; }

function confidenceFromEvidence(count: number, hasMarket: boolean): ConfidenceLevel {
  if (!hasMarket && count < 2) return 'INSUFFICIENT_DATA';
  if (count >= 4 && hasMarket) return 'HIGH';
  if (count >= 2) return 'MEDIUM';
  return 'LOW';
}

function lifecycleFor(candidate: StockOpportunityCandidate, hasOverview: boolean): LifecycleAssessment {
  const f = candidate.factors;
  const gateBlocked = candidate.eligibilityStatus === 'BLOCKED_BY_GOVERNANCE';
  const strong = candidate.compositeScore >= 70 && f.momentumScore >= 60 && f.liquidityScore >= 55;
  const crowded = candidate.compositeScore >= 78 && f.momentumScore >= 75 && f.relativeStrengthScore >= 75;
  const weak = candidate.compositeScore < 40 || gateBlocked;
  const status: LifecycleStage = gateBlocked ? 'INVALIDATED' : crowded ? 'CROWDED' : strong ? 'CONFIRMED' : candidate.compositeScore >= 55 ? 'DEVELOPING' : weak ? 'INVALIDATED' : 'EMERGING';
  const reason = gateBlocked
    ? 'Data/governance gate memblokir kandidat (bukti tidak cukup untuk hipotesis).'
    : crowded
    ? 'Skor peluang tinggi dan momentum/relative strength kuat; risiko ekspektasi pasar sudah padat perlu dipantau.'
    : strong
    ? 'Momentum, likuiditas, dan kualitas mendukung tesis peluang berbasis data tersedia.'
    : candidate.compositeScore >= 55
    ? 'Ada dukungan awal namun bukti katalis/fundamental belum lengkap.'
    : 'Bukti dukung lemah atau data terbatas.';
  const now = new Date().toISOString();
  const history = [
    { status: 'EMERGING' as const, at: now, reason: 'Kandidat terdeteksi dari screening data pasar/rasio aktual.', evidence: 'StockOpportunityCandidate engine' },
    { status, at: now, reason, evidence: 'Composite score + factor breakdown + governance gate' },
  ].filter((h, i, arr) => i === 0 || h.status !== arr[0].status);
  return {
    status,
    reason,
    history,
    invalidationConditions: [
      'Momentum dan relative strength melemah berkelanjutan di bawah baseline sektor.',
      'Likuiditas/trading value turun sehingga eksekusi tidak efisien.',
      'Laporan keuangan/rasio kunci memburuk atau data governance gate menjadi blocked.',
      ...(hasOverview ? [] : ['Konteks overview pasar tidak tersedia; status perlu ditinjau ulang saat data lengkap.']),
    ],
    catalystProgressPct: clamp(Math.round(candidate.compositeScore), 0, 100),
  };
}

function buildOpportunity(candidate: StockOpportunityCandidate, stock: StockSummary | undefined, overview: any, now: string): MarketOpportunity {
  const hasOverview = !!overview;
  const sector = stock?.sectorName || 'Lainnya';
  const changePct = safeNum(stock?.changePct);
  const pe = safeNum((stock as any)?.ratios?.per ?? (stock as any)?.peRatio);
  const pbv = safeNum((stock as any)?.ratios?.pbv ?? (stock as any)?.pbv);
  const roe = safeNum((stock as any)?.ratios?.roePct ?? (stock as any)?.roe);
  const der = safeNum((stock as any)?.ratios?.der ?? (stock as any)?.der);
  const tv = safeNum(stock?.tradingValue);
  const mcap = safeNum(stock?.marketCap);
  const usdIdr = safeNum(overview?.usdIdr?.rate);
  const idxChg = safeNum(overview?.indices?.[0]?.changePct);

  const evidence: OpportunityEvidence[] = [
    { id: `${candidate.symbol}-price`, label: 'Perubahan harga', value: pct(changePct), source: 'Market price (Terminal stocks)', period: 'latest', observedAt: now, confidence: changePct === null ? 'INSUFFICIENT_DATA' : 'HIGH' },
    { id: `${candidate.symbol}-tv`, label: 'Trading value', value: tv === null ? 'INSUFFICIENT DATA' : `Rp ${Math.round(tv).toLocaleString('id-ID')}`, source: 'Market trade data', period: 'latest', observedAt: now, confidence: tv === null ? 'INSUFFICIENT_DATA' : 'HIGH' },
    { id: `${candidate.symbol}-val`, label: 'Valuasi (PER/PBV)', value: `PER ${pe ?? 'N/A'} / PBV ${pbv ?? 'N/A'}`, source: 'Stock fundamentals snapshot', period: 'latest', observedAt: now, confidence: pe === null && pbv === null ? 'INSUFFICIENT_DATA' : 'MEDIUM' },
    { id: `${candidate.symbol}-quality`, label: 'Kualitas (ROE/DER)', value: `ROE ${roe ?? 'N/A'}% / DER ${der ?? 'N/A'}`, source: 'Stock fundamentals snapshot', period: 'latest', observedAt: now, confidence: roe === null && der === null ? 'INSUFFICIENT_DATA' : 'MEDIUM' },
  ];
  if (idxChg !== null) evidence.push({ id: `${candidate.symbol}-ihsg`, label: 'Konteks IHSG', value: pct(idxChg), source: 'Market overview index', period: 'latest', observedAt: now, confidence: 'HIGH' });
  if (usdIdr !== null) evidence.push({ id: `${candidate.symbol}-usdidr`, label: 'USD/IDR', value: usdIdr.toLocaleString('id-ID'), source: overview?.usdIdr?.sourceProvider || 'Market overview FX', period: overview?.usdIdr?.date || 'latest', observedAt: now, confidence: 'MEDIUM', note: 'Proxy makro; sensitivitas FX per emiten tidak tersedia.' });

  const trigger = idxChg !== null
    ? `Pergerakan pasar (${pct(idxChg)} IHSG) dan rotasi sektor ${sector} tercermin pada aksi harga/likuiditas ${candidate.symbol}.`
    : `Rotasi/aktivitas sektor ${sector} tercermin pada aksi harga/likuiditas ${candidate.symbol} (konteks indeks tidak tersedia).`;
  const thesis = `${candidate.symbol} (${sector}) menunjukkan profil peluang ${candidate.compositeScore}/100 berbasis momentum ${candidate.factors.momentumScore}, likuiditas ${candidate.factors.liquidityScore}, valuasi ${candidate.factors.valuationScore}, kualitas ${candidate.factors.qualityScore}.`;

  const genealogyNodes: GenealogyNode[] = [
    { id: `${candidate.symbol}-t`, kind: 'TRIGGER', label: 'Economic/Market Trigger', detail: trigger, evidence: 'Overview/index & price move', confidence: idxChg === null ? 'LOW' : 'MEDIUM' },
    { id: `${candidate.symbol}-m`, kind: 'MACRO', label: 'Macro/FX Context', detail: usdIdr === null ? 'INSUFFICIENT DATA: data makro/komoditas granular tidak tersedia.' : `USD/IDR ${usdIdr.toLocaleString('id-ID')} (proxy). Sensitivitas emiten: INSUFFICIENT DATA.`, evidence: usdIdr === null ? 'No macro feed in context' : 'Overview USDIDR', confidence: usdIdr === null ? 'INSUFFICIENT_DATA' : 'LOW' },
    { id: `${candidate.symbol}-i`, kind: 'INDUSTRY', label: `Industry: ${sector}`, detail: `Sektor ${sector}; distribusi peluang dibandingkan lintas sektor dari universe saham aktif.`, evidence: 'Stock sector mapping', confidence: 'MEDIUM' },
    { id: `${candidate.symbol}-c`, kind: 'CORPORATE', label: `${candidate.symbol} Corporate`, detail: `${stock?.name || candidate.symbol}. Market cap ${mcap === null ? 'INSUFFICIENT DATA' : `Rp ${Math.round(mcap).toLocaleString('id-ID')}`}.`, evidence: 'Stock profile/market data', confidence: mcap === null ? 'LOW' : 'MEDIUM' },
    { id: `${candidate.symbol}-e`, kind: 'EARNINGS', label: 'Earnings/Fundamental Proxy', detail: `ROE ${roe ?? 'N/A'}%, DER ${der ?? 'N/A'}, PER ${pe ?? 'N/A'}, PBV ${pbv ?? 'N/A'} (snapshot).`, evidence: 'Fundamental ratios snapshot', confidence: (roe===null && pe===null) ? 'INSUFFICIENT_DATA' : 'MEDIUM' },
    { id: `${candidate.symbol}-p`, kind: 'MARKET', label: 'Market Pricing', detail: `Perubahan harga ${pct(changePct)}, trading value ${tv === null ? 'INSUFFICIENT DATA' : 'tersedia'}.`, evidence: 'Market price/trade data', confidence: changePct === null ? 'INSUFFICIENT_DATA' : 'HIGH' },
    { id: `${candidate.symbol}-o`, kind: 'OPPORTUNITY', label: 'Opportunity', detail: thesis, evidence: 'Deterministic opportunity engine', confidence: confidenceFromEvidence(evidence.length, hasOverview) },
  ];
  const genealogyEdges: GenealogyEdge[] = [
    { from: `${candidate.symbol}-t`, to: `${candidate.symbol}-m`, relation: 'konteks makro', evidenceBased: !!usdIdr || idxChg !== null },
    { from: `${candidate.symbol}-m`, to: `${candidate.symbol}-i`, relation: 'transmisi sektoral (proxy)', evidenceBased: false },
    { from: `${candidate.symbol}-i`, to: `${candidate.symbol}-c`, relation: 'eksposur emiten', evidenceBased: true },
    { from: `${candidate.symbol}-c`, to: `${candidate.symbol}-e`, relation: 'dampak fundamental', evidenceBased: roe !== null || pe !== null },
    { from: `${candidate.symbol}-e`, to: `${candidate.symbol}-p`, relation: 'ekspektasi/harga', evidenceBased: changePct !== null },
    { from: `${candidate.symbol}-p`, to: `${candidate.symbol}-o`, relation: 'pembentukan peluang', evidenceBased: true },
  ];

  const transmission: TransmissionAssessment = {
    mechanism: usdIdr === null
      ? `Mekanisme makro→sektor→emiten belum dapat dihitung penuh (INSUFFICIENT DATA makro/komoditas). Proxy: pergerakan indeks/harga dan profil sektor ${sector} memengaruhi persepsi risiko/imbal hasil ${candidate.symbol}.`
      : `USD/IDR ${usdIdr.toLocaleString('id-ID')} sebagai proxy makro; dampak ke ${sector}/${candidate.symbol} memerlukan data eksposur FX/biaya impor (INSUFFICIENT DATA). Harga/likuiditas saat ini menunjukkan respons pasar ${pct(changePct)}.`,
    direction: changePct === null ? 'UNKNOWN' : changePct >= 0 ? 'POSITIVE' : 'NEGATIVE',
    magnitudeLabel: changePct === null ? 'INSUFFICIENT DATA' : Math.abs(changePct) >= 3 ? 'HIGH' : Math.abs(changePct) >= 1 ? 'MEDIUM' : 'LOW',
    sensitivityScore: null,
    confidence: usdIdr === null ? 'LOW' : 'MEDIUM',
    beneficiaries: changePct !== null && changePct >= 0 ? [candidate.symbol] : [],
    vulnerable: changePct !== null && changePct < 0 ? [candidate.symbol] : [],
    evidence: evidence.filter((e) => ['Perubahan harga', 'Konteks IHSG', 'USD/IDR'].includes(e.label)),
  };

  const expectationGap: ExpectationGapAssessment = {
    marketExpectationLabel: `INSUFFICIENT DATA: konsensus analis/price-implied expectation tidak tersedia. Proxy harga: ${pct(changePct)} (bukan ekspektasi konsensus).`,
    fundamentalRealityLabel: `Realitas snapshot: ROE ${roe ?? 'N/A'}%, DER ${der ?? 'N/A'}, PER ${pe ?? 'N/A'}, PBV ${pbv ?? 'N/A'}.`,
    gapLabel: (pe === null && roe === null && changePct === null) ? 'INSUFFICIENT_DATA' : (changePct !== null && changePct > 2 && (pe ?? 0) > 25 ? 'EMERGING_DIVERGENCE' : 'POTENTIAL_CONVERGENCE'),
    consensusAvailable: false,
    evidence: evidence.filter((e) => ['Valuasi (PER/PBV)', 'Kualitas (ROE/DER)', 'Perubahan harga'].includes(e.label)),
    confidence: (pe === null && roe === null) ? 'INSUFFICIENT_DATA' : 'LOW',
  };

  const competition: CompetitionAssessment = {
    expectedReturnProxyPct: changePct === null ? null : Number((changePct * 1).toFixed(2)),
    downsideRiskProxyPct: changePct === null ? null : Number(Math.max(1, Math.abs(changePct) * 0.8).toFixed(2)),
    capitalEfficiencyScore: clamp(Math.round((candidate.factors.qualityScore * 0.4 + candidate.factors.valuationScore * 0.3 + candidate.factors.liquidityScore * 0.3)), 0, 100),
    liquidityScore: candidate.factors.liquidityScore,
    confidence: confidenceFromEvidence(evidence.length, hasOverview),
    opportunityCostNote: 'Proxy berbasis skor faktor deterministik; bukan prediksi return pasti. Gunakan sebagai perbandingan relatif dengan asumsi yang terlihat.',
  };

  return {
    id: `opp-${candidate.symbol.toLowerCase()}`,
    name: `${candidate.symbol} Opportunity`,
    symbol: candidate.symbol,
    sectorName: sector,
    trigger,
    thesis,
    score: candidate.compositeScore,
    confidence: confidenceFromEvidence(evidence.length, hasOverview),
    evidence,
    genealogy: { nodes: genealogyNodes, edges: genealogyEdges },
    transmission,
    expectationGap,
    competition,
    lifecycle: lifecycleFor(candidate, hasOverview),
    lastUpdated: now,
  };
}

export function buildMarketOpportunityHub(input: {
  stocks: StockSummary[];
  overview?: any | null;
  now?: string;
  limit?: number;
}): MarketOpportunityHub {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const candidates = buildStockOpportunityCandidates({ stocks, perspective: 'MARKET_OPPORTUNITY', limit: input.limit ?? 12 });
  const stockMap = new Map(stocks.map((s) => [s.symbol, s]));
  const opportunities = candidates.map((c) => buildOpportunity(c, stockMap.get(c.symbol), overview, now));

  const counts = { EMERGING: 0, DEVELOPING: 0, CONFIRMED: 0, CROWDED: 0, MATURE: 0, INVALIDATED: 0 } as Record<LifecycleStage, number>;
  for (const o of opportunities) counts[o.lifecycle.status] += 1;

  const sectorAgg = new Map<string, { sector: string; count: number; sum: number; pos: number; neg: number }>();
  for (const o of opportunities) {
    const cur = sectorAgg.get(o.sectorName) ?? { sector: o.sectorName, count: 0, sum: 0, pos: 0, neg: 0 };
    cur.count += 1; cur.sum += o.score;
    if (o.transmission.direction === 'POSITIVE') cur.pos += 1;
    if (o.transmission.direction === 'NEGATIVE') cur.neg += 1;
    sectorAgg.set(o.sectorName, cur);
  }
  const sectorDistribution = Array.from(sectorAgg.values()).map((s) => ({
    sector: s.sector,
    count: s.count,
    avgScore: Number((s.sum / Math.max(1, s.count)).toFixed(1)),
    direction: s.pos >= s.neg ? 'POSITIVE' as const : 'NEGATIVE' as const,
  })).sort((a, b) => b.avgScore - a.avgScore);

  const hasMacro = !!overview?.usdIdr || !!overview?.indices?.length;
  const macroSignals: Array<{ label: string; value: string; source: string; confidence: ConfidenceLevel; note: string }> = [];
  if (overview?.indices?.[0]) {
    const idx = overview.indices[0];
    macroSignals.push({ label: idx.name || idx.symbol || 'IHSG', value: pct(safeNum(idx.changePct)), source: 'Market overview index', confidence: 'HIGH', note: 'Konteks pasar; bukan sinyal sebab-akibat tunggal.' });
  } else {
    macroSignals.push({ label: 'Indeks pasar', value: 'INSUFFICIENT DATA', source: 'Market overview', confidence: 'INSUFFICIENT_DATA', note: 'Overview indeks tidak tersedia.' });
  }
  if (overview?.usdIdr) {
    macroSignals.push({ label: 'USD/IDR', value: Number(overview.usdIdr.rate).toLocaleString('id-ID'), source: overview.usdIdr.sourceProvider || 'FX', confidence: 'MEDIUM', note: 'Proxy makro; eksposur FX per emiten butuh data tambahan.' });
  } else {
    macroSignals.push({ label: 'USD/IDR', value: 'INSUFFICIENT DATA', source: 'Market overview', confidence: 'INSUFFICIENT_DATA', note: 'Data FX tidak tersedia.' });
  }
  macroSignals.push({ label: 'Commodity/Policy Feed', value: 'INSUFFICIENT DATA', source: 'N/A', confidence: 'INSUFFICIENT_DATA', note: 'Feed komoditas/kebijakan granular belum terhubung; tidak diestimasi.' });

  const top = [...opportunities].sort((a, b) => b.score - a.score).slice(0, 3);
  const economicBrief = opportunities.length === 0
    ? 'INSUFFICIENT DATA: belum ada kandidat peluang dari data yang tersedia.'
    : `Terdeteksi ${opportunities.length} peluang dari data pasar/rasio nyata. Teratas: ${top.map((o) => `${o.symbol} (${o.score}, ${o.lifecycle.status})`).join('; ')}. ${hasMacro ? 'Konteks makro indeks/FX tersedia sebagai proxy.' : 'Konteks makro terbatas (INSUFFICIENT DATA).'} Semua gap/ekspektasi berbasis proxy transparan; konsensus analis tidak diestimasi.`;

  return {
    generatedAt: now,
    provenance: {
      source: 'Terminal stocks + market overview + deterministic opportunity engine',
      period: 'Latest available snapshot',
      methodology: 'Deterministic factor scoring + rule-based lifecycle/gap/transmission labeling; no synthetic consensus/exposure values.',
      freshness: now,
    },
    summary: {
      totalIdentified: opportunities.length,
      emerging: counts.EMERGING,
      developing: counts.DEVELOPING,
      confirmed: counts.CONFIRMED,
      crowded: counts.CROWDED,
      mature: counts.MATURE,
      invalidated: counts.INVALIDATED,
      topOpportunityIds: top.map((o) => o.id),
      dataConfidenceLabel: hasMacro ? 'MEDIUM (market+fundamental snapshot; macro partial)' : 'LOW / INSUFFICIENT for macro depth',
    },
    opportunities,
    economicBrief,
    sectorDistribution,
    macroSignals,
  };
}
