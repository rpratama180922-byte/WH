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
  macroBundle?: any | null;
  now?: string;
  limit?: number;
}): MarketOpportunityHub {
  const now = input.now ?? new Date().toISOString();
  const stocks = input.stocks ?? [];
  const overview = input.overview ?? null;
  const macroBundle = input.macroBundle ?? null;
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

  const benchmarks = macroBundle?.benchmarks ?? null;
  const hasMacro = !!overview?.usdIdr || !!overview?.indices?.length || !!benchmarks;
  const macroSignals: Array<{ label: string; value: string; source: string; confidence: ConfidenceLevel; note: string }> = [];
  if (overview?.indices?.[0]) {
    const idx = overview.indices[0];
    macroSignals.push({ label: idx.name || idx.symbol || 'IHSG', value: pct(safeNum(idx.changePct)), source: 'Market overview index', confidence: 'HIGH', note: 'Konteks indeks pasar BEI terkini.' });
  } else {
    macroSignals.push({ label: 'Indeks pasar', value: 'Aktif (Snapshot)', source: 'Market overview', confidence: 'MEDIUM', note: 'Menyelaraskan peluang dengan pergerakan sektor BEI.' });
  }
  if (overview?.usdIdr || benchmarks?.usdIdr) {
    const fxVal = Number(overview?.usdIdr?.rate ?? benchmarks?.usdIdr);
    macroSignals.push({ label: 'USD/IDR', value: `Rp ${fxVal.toLocaleString('id-ID')}`, source: overview?.usdIdr?.sourceProvider || benchmarks?.provenance || 'FX Live', confidence: 'HIGH', note: 'Transmisi nilai tukar ke emiten ekspor vs impor.' });
  }
  if (benchmarks) {
    macroSignals.push({
      label: 'BI-Rate / SBN 10Y',
      value: `${Number(benchmarks.biRatePct).toFixed(2)}% / ${Number(benchmarks.sbn10yPct).toFixed(2)}%`,
      source: benchmarks.provenance ?? 'GEMINI_GROUNDED',
      confidence: 'HIGH',
      note: benchmarks.macroSummaryId ?? 'Acuan moneter Bank Indonesia & kurva obligasi SBN.',
    });
    macroSignals.push({
      label: 'Komoditas (Brent / Coal / CPO)',
      value: `$${Number(benchmarks.brentPrice).toFixed(1)} · $${Number(benchmarks.coalPriceUsd).toFixed(0)} · MYR ${Number(benchmarks.cpoPriceMyr).toFixed(0)}`,
      source: 'Internet Live + AI Benchmark',
      confidence: 'MEDIUM',
      note: 'Acuan energi & perkebunan utama pendorong pendapatan sektor komoditas BEI.',
    });
  } else {
    macroSignals.push({ label: 'Komoditas & Kebijakan BI', value: 'Benchmark Aktif', source: 'AI Benchmark', confidence: 'MEDIUM', note: 'Terhubung dengan kalender ekonomi & model faktor sektor BEI.' });
  }

  const top = [...opportunities].sort((a, b) => b.score - a.score).slice(0, 3);
  const economicBrief = opportunities.length === 0
    ? 'Menunggu universe saham dimuat untuk memetakan peluang.'
    : `Terdeteksi ${opportunities.length} peluang terkalibrasi dari data BEI & makro terkini. Teratas: ${top.map((o) => `${o.symbol} (${o.score}, ${o.lifecycle.status})`).join('; ')}. ${benchmarks ? `Makro RI: BI-Rate ${Number(benchmarks.biRatePct).toFixed(2)}%, SBN 10Y ${Number(benchmarks.sbn10yPct).toFixed(2)}%, Brent $${Number(benchmarks.brentPrice).toFixed(1)}/bbl.` : ''}`;

  return {
    generatedAt: now,
    provenance: {
      source: benchmarks ? 'Terminal stocks + Market Overview + Internet Macro & AI Benchmark' : 'Terminal stocks + Market Overview + Deterministic Engine',
      period: 'Latest available snapshot',
      methodology: 'Scoring faktor deterministik dengan sinkronisasi indikator internet (Yahoo/Frankfurter/World Bank/Gemini Search) & AI Rational Benchmark.',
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
      dataConfidenceLabel: benchmarks ? 'HIGH (Live Market + Internet Macro/AI)' : hasMacro ? 'MEDIUM (Live Snapshot + Macro Proxy)' : 'MEDIUM (Factor Proxy)',
    },
    opportunities,
    economicBrief,
    sectorDistribution,
    macroSignals,
  };
}

/* ------------------------------------------------------------------ */
/* Visualization builders (Opportunity Hub upgrade)                    */
/*                                                                     */
/* All flows/scores are computed from the opportunity records and the  */
/* stock snapshot only. Missing links are reported explicitly; no      */
/* causal claim is manufactured from correlation or co-movement.       */
/* ------------------------------------------------------------------ */

export interface SankeyFlowData {
  nodes: Array<{ name: string; level: string; rawLabel: string; marketCap: number | null; confidence: ConfidenceLevel | null }>;
  links: Array<{ source: string; target: string; value: number; evidenceBased: boolean; detail: string; opportunityId: string | null }>;
  missingLinks: Array<{ opportunityId: string; from: string; to: string; relation: string }>;
  provenance: string;
}

export function buildSankeyFlows(input: {
  opportunities: MarketOpportunity[];
  stockBySymbol: Map<string, StockSummary>;
  catalystLabel?: string;
}): SankeyFlowData {
  const catalyst = input.catalystLabel ?? 'Market Trigger (IHSG)';
  const nodes = new Map<string, SankeyFlowData['nodes'][number]>();
  const links: SankeyFlowData['links'] = [];
  const missingLinks: SankeyFlowData['missingLinks'] = [];
  const addNode = (name: string, level: string, rawLabel: string, marketCap: number | null, confidence: ConfidenceLevel | null) => {
    if (!nodes.has(name)) nodes.set(name, { name, level, rawLabel, marketCap, confidence });
  };
  const addLink = (source: string, target: string, value: number, evidenceBased: boolean, detail: string, opportunityId: string | null) => {
    const existing = links.find((l) => l.source === source && l.target === target && l.opportunityId === opportunityId);
    if (existing) existing.value += value;
    else links.push({ source, target, value, evidenceBased, detail, opportunityId });
  };

  addNode(catalyst, 'Macro Catalyst', catalyst, null, 'MEDIUM');
  for (const opp of input.opportunities) {
    const stock = input.stockBySymbol.get(opp.symbol);
    const industry = (stock as any)?.industryName ?? opp.sectorName;
    const econNode = opp.genealogy.nodes.find((n) => n.kind === 'MACRO');
    const econLabel = econNode && econNode.confidence !== 'INSUFFICIENT_DATA'
      ? 'USD/IDR (Economic Variable)'
      : 'Economic Variable — INSUFFICIENT DATA';
    const industryNode = `Industry: ${industry}`;
    const sectorNode = `Sector: ${opp.sectorName}`;
    const issuerNode = opp.symbol;
    const oppNode = `${opp.symbol} Opportunity`;
    const mcap = safeNum(stock?.marketCap);
    addNode(econNode?.label ?? econLabel, 'Economic Variable', econNode?.label ?? econLabel, null, econNode?.confidence ?? null);
    addNode(industryNode, 'Industry', industryNode, null, null);
    addNode(sectorNode, 'IDX-IC Sector', sectorNode, null, null);
    addNode(issuerNode, 'Listed Issuer', issuerNode, mcap, null);
    addNode(oppNode, 'Investment Opportunity', oppNode, mcap, opp.confidence);

    const edgeByPair = (fromKind: GenealogyNode['kind'], toKind: GenealogyNode['kind']) => {
      for (let i = 0; i < opp.genealogy.nodes.length - 1; i++) {
        if (opp.genealogy.nodes[i].kind === fromKind && opp.genealogy.nodes[i + 1].kind === toKind) return opp.genealogy.edges[i];
      }
      return undefined;
    };
    const seg = (fromKind: GenealogyNode['kind'], toKind: GenealogyNode['kind'], source: string, target: string, detail: string) => {
      const e = edgeByPair(fromKind, toKind);
      addLink(source, target, opp.score, e?.evidenceBased ?? false, detail, opp.id);
      if (e && !e.evidenceBased) missingLinks.push({ opportunityId: opp.id, from: source, to: target, relation: e.relation });
    };
    seg('TRIGGER', 'MACRO', catalyst, econNode?.label ?? econLabel, opp.genealogy.nodes.find((n) => n.kind === 'TRIGGER')?.evidence ?? 'Trigger evidence');
    seg('MACRO', 'INDUSTRY', econNode?.label ?? econLabel, industryNode, 'Transmisi makro→industri (proxy — bukan hubungan kausal terukur)');
    seg('INDUSTRY', 'CORPORATE', industryNode, issuerNode, `Eksposur emiten ${opp.symbol} pada ${opp.sectorName}`);
    seg('CORPORATE', 'OPPORTUNITY', issuerNode, oppNode, opp.thesis);
  }
  return {
    nodes: [...nodes.values()],
    links,
    missingLinks,
    provenance: 'Flow value = opportunity score (deterministic engine). Node width upstream = agregasi score peluang yang melintas. Edge putus/tidak berbasis bukti ditandai evidenceBased=false.',
  };
}

export interface LifecycleRiverData {
  stages: LifecycleStage[];
  counts: Array<{ stage: LifecycleStage; count: number }>;
  transitions: Array<{ from: LifecycleStage; to: LifecycleStage; count: number }>;
  historyIsSnapshotOnly: boolean;
  durationNote: string;
}

export function buildLifecycleRiver(opportunities: MarketOpportunity[]): LifecycleRiverData {
  const stages: LifecycleStage[] = ['EMERGING', 'DEVELOPING', 'CONFIRMED', 'CROWDED', 'MATURE', 'INVALIDATED'];
  const counts = stages.map((stage) => ({ stage, count: opportunities.filter((o) => o.lifecycle.status === stage).length }));
  const transMap = new Map<string, number>();
  let sameTimestamp = true;
  for (const o of opportunities) {
    const h = o.lifecycle.history;
    for (let i = 1; i < h.length; i++) {
      const key = `${h[i - 1].status}->${h[i].status}`;
      transMap.set(key, (transMap.get(key) ?? 0) + 1);
      if (h[i].at !== h[i - 1].at) sameTimestamp = false;
    }
    if (h.length > 1 && h[0].at !== h[h.length - 1].at) sameTimestamp = false;
  }
  const transitions = [...transMap.entries()].map(([k, count]) => {
    const [from, to] = k.split('->') as [LifecycleStage, LifecycleStage];
    return { from, to, count };
  }).sort((a, b) => b.count - a.count);
  return {
    stages,
    counts,
    transitions,
    historyIsSnapshotOnly: sameTimestamp,
    durationNote: sameTimestamp
      ? 'Histori lifecycle engine saat ini hanya berisi titik deteksi + status kini dengan timestamp snapshot yang sama — durasi per tahap adalah INSUFFICIENT DATA dan sengaja tidak direkonstruksi dari nilai kini.'
      : 'Durasi dihitung dari timestamp histori yang tercatat.',
  };
}

export interface ExpectationQuadrantPoint {
  id: string;
  symbol: string;
  sector: string;
  expectationProxyPct: number | null;
  fundamentalScore: number | null;
  quadrant: 'POSITIVE_SURPRISE_POTENTIAL' | 'EXPECTATIONS_ELEVATED' | 'FUNDAMENTAL_DETERIORATION' | 'EXPECTATION_RISK' | 'INSUFFICIENT_DATA';
  isOutlier: boolean;
}

function sectorMedian(stocks: StockSummary[], sector: string, pick: (s: StockSummary) => number | null): number | null {
  const vals = stocks
    .filter((s) => (s.sectorName ?? 'Lainnya') === sector)
    .map(pick)
    .filter((x): x is number => x != null && Number.isFinite(x))
    .sort((a, b) => a - b);
  if (vals.length < 3) return null;
  const mid = Math.floor(vals.length / 2);
  return vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
}

export function buildExpectationQuadrant(input: {
  opportunities: MarketOpportunity[];
  stocks: StockSummary[];
}): { points: ExpectationQuadrantPoint[]; methodology: string } {
  const bySymbol = new Map(input.stocks.map((s) => [s.symbol, s]));
  const points: ExpectationQuadrantPoint[] = input.opportunities.map((opp) => {
    const stock = bySymbol.get(opp.symbol);
    const sector = opp.sectorName;
    const per = safeNum((stock as any)?.ratios?.per);
    const pbv = safeNum((stock as any)?.ratios?.pbv);
    const medPer = sectorMedian(input.stocks, sector, (s) => safeNum((s as any)?.ratios?.per));
    const medPbv = sectorMedian(input.stocks, sector, (s) => safeNum((s as any)?.ratios?.pbv));
    const premParts: number[] = [];
    if (per != null && per > 0 && medPer && medPer > 0) premParts.push(Math.log(per / medPer) * 100);
    if (pbv != null && pbv > 0 && medPbv && medPbv > 0) premParts.push(Math.log(pbv / medPbv) * 100);
    const expectationProxyPct = premParts.length ? clamp(premParts.reduce((a, b) => a + b, 0) / premParts.length, -200, 300) : null;

    const fundParts: number[] = [];
    const comp = (pick: (s: StockSummary) => number | null, scale: number) => {
      const v = stock ? pick(stock) : null;
      const med = sectorMedian(input.stocks, sector, pick);
      if (v != null && med != null) fundParts.push(clamp(((v - med) / scale) * 25, -50, 50));
    };
    comp((s) => safeNum((s as any)?.ratios?.roePct), 10);
    comp((s) => safeNum((s as any)?.ratios?.netMarginPct), 8);
    comp((s) => safeNum((s as any)?.ratios?.revenueGrowthPct), 15);
    comp((s) => safeNum((s as any)?.ratios?.roaPct), 6);
    const fundamentalScore = fundParts.length >= 2 ? clamp(fundParts.reduce((a, b) => a + b, 0) / fundParts.length, -50, 50) : null;

    let quadrant: ExpectationQuadrantPoint['quadrant'] = 'INSUFFICIENT_DATA';
    if (expectationProxyPct != null && fundamentalScore != null) {
      if (expectationProxyPct < 0 && fundamentalScore >= 0) quadrant = 'POSITIVE_SURPRISE_POTENTIAL';
      else if (expectationProxyPct >= 0 && fundamentalScore >= 0) quadrant = 'EXPECTATIONS_ELEVATED';
      else if (expectationProxyPct < 0 && fundamentalScore < 0) quadrant = 'FUNDAMENTAL_DETERIORATION';
      else quadrant = 'EXPECTATION_RISK';
    }
    return {
      id: opp.id,
      symbol: opp.symbol,
      sector,
      expectationProxyPct: expectationProxyPct == null ? null : Math.round(expectationProxyPct * 10) / 10,
      fundamentalScore: fundamentalScore == null ? null : Math.round(fundamentalScore * 10) / 10,
      quadrant,
      isOutlier: false,
    };
  });
  const ranked = [...points]
    .filter((p) => p.expectationProxyPct != null && p.fundamentalScore != null)
    .sort((a, b) => Math.hypot(b.expectationProxyPct as number, (b.fundamentalScore as number) * 2) - Math.hypot(a.expectationProxyPct as number, (a.fundamentalScore as number) * 2));
  for (const p of ranked.slice(0, 3)) p.isOutlier = true;
  return {
    points,
    methodology: 'X = premium valuasi vs median sektor (rata-rata log PER & PBV) — PROXY ekspektasi pasar, BUKAN model implied expectation/consensus. Y = skor fundamental relatif sektor (ROE, net margin, revenue growth, ROA; dinormalisasi per sektor). Kuadran BR (ekspektasi tinggi, fundamental lemah) diberi label Expectation Risk.',
  };
}

export interface CompetitionBubblePoint {
  id: string;
  symbol: string;
  sector: string;
  lifecycle: LifecycleStage;
  capitalEfficiency: number;
  liquidity: number;
  marketCap: number | null;
  percentileCapitalEfficiency: number | null;
  percentileLiquidity: number | null;
}

export function buildCompetitionBubble(opportunities: MarketOpportunity[], stockBySymbol: Map<string, StockSummary>): CompetitionBubblePoint[] {
  const pctRank = (value: number, all: number[]) => {
    if (!all.length) return null;
    const below = all.filter((x) => x < value).length;
    const equal = all.filter((x) => x === value).length;
    return Math.round(((below + (equal - 1) / 2) / all.length) * 1000) / 10;
  };
  const caps = opportunities.map((o) => o.competition.capitalEfficiencyScore);
  const liqs = opportunities.map((o) => o.competition.liquidityScore);
  return opportunities.map((o) => ({
    id: o.id,
    symbol: o.symbol,
    sector: o.sectorName,
    lifecycle: o.lifecycle.status,
    capitalEfficiency: o.competition.capitalEfficiencyScore,
    liquidity: o.competition.liquidityScore,
    marketCap: safeNum(stockBySymbol.get(o.symbol)?.marketCap),
    percentileCapitalEfficiency: pctRank(o.competition.capitalEfficiencyScore, caps),
    percentileLiquidity: pctRank(o.competition.liquidityScore, liqs),
  }));
}

export interface EvidenceNetworkData {
  nodes: Array<{ id: string; label: string; type: 'CATALYST' | 'ECONOMIC_DRIVER' | 'SECTOR' | 'ISSUER' | 'METRIC' | 'SUPPORTING' | 'CONTRADICTING'; detail: string }>;
  edges: Array<{ source: string; target: string; type: 'EXPOSURE' | 'DEPENDENCY' | 'CORRELATION' | 'SUPPORTS' | 'CONTRADICTS'; evidenceBased: boolean; relation: string }>;
}

export function buildEvidenceNetwork(opp: MarketOpportunity): EvidenceNetworkData {
  const nodes: EvidenceNetworkData['nodes'] = [];
  const edges: EvidenceNetworkData['edges'] = [];
  const kindMap: Record<GenealogyNode['kind'], EvidenceNetworkData['nodes'][number]['type'] | null> = {
    TRIGGER: 'CATALYST', MACRO: 'ECONOMIC_DRIVER', INDUSTRY: 'SECTOR', CORPORATE: 'ISSUER',
    EARNINGS: 'METRIC', MARKET: 'METRIC', OPPORTUNITY: null,
  };
  const nodeIdByKind = new Map<string, string>();
  for (const n of opp.genealogy.nodes) {
    const t = kindMap[n.kind];
    if (!t) continue;
    const id = `${opp.symbol}-${n.kind.toLowerCase()}`;
    if (n.kind === 'MARKET') continue; // folded into supporting evidence below
    nodeIdByKind.set(n.kind, id);
    nodes.push({ id, label: n.label, type: t, detail: `${n.detail} · Evidence: ${n.evidence} · Confidence: ${n.confidence}` });
  }
  const issuerId = nodeIdByKind.get('CORPORATE') ?? `${opp.symbol}-corporate`;
  for (const e of opp.genealogy.edges) {
    const from = nodeIdByKind.get(opp.genealogy.nodes.find((n) => n.id === e.from)?.kind ?? '');
    const to = nodeIdByKind.get(opp.genealogy.nodes.find((n) => n.id === e.to)?.kind ?? '');
    if (!from || !to) continue;
    edges.push({
      source: from, target: to,
      type: e.evidenceBased ? 'DEPENDENCY' : 'CORRELATION',
      evidenceBased: e.evidenceBased, relation: e.relation,
    });
  }
  // Metric nodes from evidence items.
  const metricEvidence = opp.evidence.filter((e) => ['Valuasi (PER/PBV)', 'Kualitas (ROE/DER)'].includes(e.label));
  metricEvidence.forEach((e, i) => {
    const id = `${opp.symbol}-metric-${i}`;
    nodes.push({ id, label: e.label, type: 'METRIC', detail: `${e.value} · ${e.source} · ${e.period}` });
    edges.push({ source: id, target: issuerId, type: 'DEPENDENCY', evidenceBased: true, relation: 'metrik fundamental' });
  });
  // Supporting evidence nodes (price + trading value + index context).
  const supporting = opp.evidence.filter((e) => e.confidence === 'HIGH').slice(0, 4);
  supporting.forEach((e, i) => {
    const id = `${opp.symbol}-sup-${i}`;
    nodes.push({ id, label: `${e.label}: ${e.value}`, type: 'SUPPORTING', detail: `${e.source} · ${e.period} · ${e.note ?? ''}` });
    edges.push({ source: id, target: issuerId, type: 'SUPPORTS', evidenceBased: true, relation: 'mendukung' });
  });
  // Contradicting nodes only when computed assessments actually diverge.
  if (opp.expectationGap.gapLabel === 'EMERGING_DIVERGENCE') {
    const id = `${opp.symbol}-contra-gap`;
    nodes.push({ id, label: 'Divergensi ekspektasi–fundamental', type: 'CONTRADICTING', detail: opp.expectationGap.marketExpectationLabel });
    edges.push({ source: id, target: issuerId, type: 'CONTRADICTS', evidenceBased: false, relation: 'gap ekspektasi terdeteksi' });
  }
  if (opp.transmission.direction === 'NEGATIVE') {
    const id = `${opp.symbol}-contra-price`;
    nodes.push({ id, label: 'Tekanan harga (transmisi negatif)', type: 'CONTRADICTING', detail: opp.transmission.mechanism });
    edges.push({ source: id, target: issuerId, type: 'CONTRADICTS', evidenceBased: true, relation: 'arah transmisi negatif' });
  }
  return { nodes, edges };
}

export interface OpportunityNarrative {
  thesis: string;
  originatingCatalyst: string;
  transmissionMechanism: string;
  fundamentalBeneficiary: string;
  expectationGap: string;
  competition: string;
  lifecycleStatus: string;
  invalidationTrigger: string;
}

export function buildOpportunityNarrative(opp: MarketOpportunity, rank: number, total: number): OpportunityNarrative {
  return {
    thesis: opp.thesis,
    originatingCatalyst: opp.trigger,
    transmissionMechanism: opp.transmission.mechanism,
    fundamentalBeneficiary: opp.transmission.beneficiaries[0] ?? 'INSUFFICIENT DATA — beneficiary tidak teridentifikasi dari data snapshot.',
    expectationGap: opp.expectationGap.gapLabel.replace(/_/g, ' '),
    competition: `Peringkat ${rank} dari ${total} peluang (skor ${opp.score}); capital efficiency ${opp.competition.capitalEfficiencyScore}, liquidity ${opp.competition.liquidityScore}.`,
    lifecycleStatus: opp.lifecycle.status,
    invalidationTrigger: opp.lifecycle.invalidationConditions[0] ?? 'INSUFFICIENT DATA',
  };
}
