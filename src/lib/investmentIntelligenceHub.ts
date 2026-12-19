import type { DecisionRecordInput } from './decisionBehaviorAnalytics.ts';
import { buildDecisionBehaviorAnalytics } from './decisionBehaviorAnalytics.ts';

export type ModuleStatus = 'CONNECTED' | 'PROCESSING' | 'UPDATED' | 'STALE' | 'INCOMPLETE' | 'UNAVAILABLE';

export interface ModuleContribution {
  module: string; code: string; status: ModuleStatus; contribution: string; evidence: string; output: string; timestamp: string | null; limitation?: string;
}

export interface CausalNode { id: string; label: string; kind: 'MACRO'|'INDUSTRY'|'COMPANY'|'FINANCIAL'|'VALUATION'|'MARKET'|'STRATEGY'|'PORTFOLIO'|'DECISION'; }
export interface CausalEdge { id: string; source: string; target: string; relation: string; direction: 'POSITIVE'|'NEGATIVE'|'CONDITIONAL'|'UNCERTAIN'; evidence: string; assumption: string; confidence: number; method: 'CAUSAL_HYPOTHESIS'|'CORRELATION'|'OBSERVED_LINK'; asOf: string | null; }

export interface ScenarioModuleResult { module: string; status: 'SUPPORTED'|'NOT_SUPPORTED'|'INSUFFICIENT_DATA'|'MODEL_UNAVAILABLE'; summary: string; metrics?: Array<{ label: string; value: string }>; }
export interface ScenarioPropagation { scenarioId: string; name: string; assumptions: Array<{ variable: string; shock: string }>; asOf: string; results: ScenarioModuleResult[]; }

export interface EvidenceStep { id: string; stage: string; summary: string; source: string; timestamp: string | null; status: 'VALID'|'NEEDS_REVIEW'|'IMPACTED'|'INVALIDATED'|'SUPERSEDED'|'INSUFFICIENT_DATA'; ref?: string; }

export interface Contradiction { id: string; modules: string[]; classification: 'DIRECTIONAL'|'HORIZON'|'ASSUMPTION'|'EVIDENCE'|'DATA'|'MODEL'|'RISK_RETURN'|'OPERATIONAL'; summary: string; evidence: string; resolution: 'UNRESOLVED'|'PARTIALLY_RESOLVED'|'RESOLVED'|'REQUIRES_HUMAN_REVIEW'|'INSUFFICIENT_EVIDENCE'; }

export interface KnowledgeRecord { id: string; title: string; status: 'VALIDATED'|'PARTIALLY_VALIDATED'|'UNVALIDATED_HYPOTHESIS'|'FAILED_HYPOTHESIS'|'OUTDATED'|'CONTRADICTED'; evidence: string; limitation: string; }

function nowIso() { return new Date().toISOString(); }

export function buildIntegrationHub(input: {
  contextLabel: string;
  decisions: DecisionRecordInput[];
  lineage: Array<{ lineageId?: string; datasetId?: string; source?: string; updatedAt?: string; status?: string }>;
  digitalTwin?: any;
  now?: string;
}) {
  const ts = input.now ?? nowIso();
  const decisions = input.decisions ?? [];
  const lineage = input.lineage ?? [];
  const behavior = buildDecisionBehaviorAnalytics(decisions);
  const hasDt = !!input.digitalTwin;

  const modules: ModuleContribution[] = [
    { module: 'Market Opportunity Intelligence', code: 'M01', status: 'CONNECTED', contribution: 'Konteks pasar/sektor & peluang', evidence: 'Market overview/stocks data (existing)', output: 'Opportunity signals', timestamp: ts },
    { module: 'Equity Research & Valuation Workbench', code: 'M02', status: decisions.length ? 'CONNECTED' : 'INCOMPLETE', contribution: 'Fundamental/valuation context keputusan', evidence: decisions.length ? 'Decision records + research context' : 'No decision/research context loaded', output: 'Thesis & valuation assumptions', timestamp: ts, limitation: decisions.length ? undefined : 'INSUFFICIENT DATA: belum ada record keputusan/riset terhubung.' },
    { module: 'Quantitative Strategy & Trading Lab', code: 'M03', status: 'INCOMPLETE', contribution: 'Validasi kuantitatif/strategy sensitivity', evidence: 'No direct quant result bound to this context', output: 'NOT COMPUTABLE in this view', timestamp: ts, limitation: 'INSUFFICIENT DATA: hasil backtest/quant belum diikat ke Analysis Context ini.' },
    { module: 'Smart Money & Market Microstructure', code: 'M04', status: 'INCOMPLETE', contribution: 'Respons pasar/likuiditas/order flow', evidence: 'No microstructure snapshot bound', output: 'NOT COMPUTABLE in this view', timestamp: ts, limitation: 'INSUFFICIENT DATA: snapshot microstructure belum terhubung.' },
    { module: 'Portfolio & Risk Office', code: 'M05', status: 'INCOMPLETE', contribution: 'Eksposur/konsentrasi/drawdown', evidence: 'Portfolio context not attached to this hub run', output: 'NOT COMPUTABLE in this view', timestamp: ts, limitation: 'INSUFFICIENT DATA: konteks portofolio aktif belum dipilih/diikat.' },
    { module: 'Investment Decision & AI Command Center', code: 'M06', status: decisions.length ? 'UPDATED' : 'INCOMPLETE', contribution: 'Decision ledger, behavioral analytics, orchestration', evidence: `${decisions.length} decision records`, output: 'Decision quality & governance signals', timestamp: ts },
    { module: 'Data & Model Governance Center', code: 'M07', status: lineage.length ? 'CONNECTED' : 'INCOMPLETE', contribution: 'Data lineage, freshness, governance', evidence: lineage.length ? `${lineage.length} lineage records` : 'No lineage records loaded', output: 'Provenance status', timestamp: ts, limitation: lineage.length ? undefined : 'INSUFFICIENT DATA: lineage records belum dimuat.' },
    { module: 'Autonomous Trading Intelligence', code: 'M08', status: 'UNAVAILABLE', contribution: 'Execution permission/constraints', evidence: 'No execution binding in this context', output: 'NOT SUPPORTED', timestamp: ts, limitation: 'MODEL/EXECUTION UNAVAILABLE: tidak ada binding eksekusi pada konteks analisis ini.' },
  ];

  const causalNodes: CausalNode[] = [
    { id: 'macro', label: 'Macro / Commodity', kind: 'MACRO' },
    { id: 'industry', label: 'Industry / Sector', kind: 'INDUSTRY' },
    { id: 'company', label: 'Company / Issuer', kind: 'COMPANY' },
    { id: 'financial', label: 'Financial Performance', kind: 'FINANCIAL' },
    { id: 'valuation', label: 'Valuation', kind: 'VALUATION' },
    { id: 'market', label: 'Market Price', kind: 'MARKET' },
    { id: 'strategy', label: 'Strategy', kind: 'STRATEGY' },
    { id: 'portfolio', label: 'Portfolio', kind: 'PORTFOLIO' },
    { id: 'decision', label: 'Investment Decision', kind: 'DECISION' },
  ];
  const causalEdges: CausalEdge[] = [
    { id: 'e1', source: 'macro', target: 'industry', relation: 'transmisi biaya/permintaan (hipotesis)', direction: 'CONDITIONAL', evidence: 'Konteks makro tersedia parsial; eksposur spesifik emiten perlu data.', assumption: 'Arah tergantung struktur biaya/pendapatan.', confidence: 0.45, method: 'CAUSAL_HYPOTHESIS', asOf: ts },
    { id: 'e2', source: 'industry', target: 'company', relation: 'eksposur sektor', direction: 'CONDITIONAL', evidence: 'Mapping sektor emiten tersedia.', assumption: 'Emiten dalam sektor sama terdampak tidak identik.', confidence: 0.6, method: 'OBSERVED_LINK', asOf: ts },
    { id: 'e3', source: 'company', target: 'financial', relation: 'pendapatan/biaya -> margin/laba', direction: 'CONDITIONAL', evidence: 'Laporan keuangan/rasio tersedia pada modul riset bila dimuat.', assumption: 'Perubahan harga/volume diteruskan sesuai kontrak & pricing power.', confidence: 0.55, method: 'CAUSAL_HYPOTHESIS', asOf: ts },
    { id: 'e4', source: 'financial', target: 'valuation', relation: 'earnings/cash flow -> valuasi', direction: 'POSITIVE', evidence: 'Model valuasi existing (DCF/DDM/multiple) di Modul 02.', assumption: 'Asumsi model konsisten.', confidence: 0.7, method: 'OBSERVED_LINK', asOf: ts },
    { id: 'e5', source: 'valuation', target: 'market', relation: 'repricing/ekspektasi pasar', direction: 'UNCERTAIN', evidence: 'Harga pasar tersedia; gap ekspektasi penuh sering INSUFFICIENT DATA.', assumption: 'Pasar dapat lag/overreact.', confidence: 0.4, method: 'CORRELATION', asOf: ts },
    { id: 'e6', source: 'market', target: 'strategy', relation: 'sinyal/likuiditas -> strategi', direction: 'CONDITIONAL', evidence: 'Data strategi/microstructure belum terikat penuh.', assumption: 'Strategi sensitif terhadap regime/liquidity.', confidence: 0.35, method: 'CAUSAL_HYPOTHESIS', asOf: ts },
    { id: 'e7', source: 'strategy', target: 'portfolio', relation: 'posisi/sizing -> eksposur portofolio', direction: 'CONDITIONAL', evidence: 'Portofolio/risk engine existing; konteks belum diikat.', assumption: 'Batas risiko dipatuhi.', confidence: 0.5, method: 'CAUSAL_HYPOTHESIS', asOf: ts },
    { id: 'e8', source: 'portfolio', target: 'decision', relation: 'risiko/return -> keputusan investasi', direction: 'CONDITIONAL', evidence: `${decisions.length} decision records; decision ledger existing.`, assumption: 'Keputusan mengikuti governance.', confidence: decisions.length ? 0.65 : 0.3, method: 'OBSERVED_LINK', asOf: ts },
  ];

  const scenario: ScenarioPropagation = {
    scenarioId: `scn-${ts.slice(0,10).replace(/-/g,'')}-context`,
    name: 'Contoh Skenario (template, belum dieksekusi lintas modul)',
    assumptions: [
      { variable: 'BI Rate', shock: '+100 bps' },
      { variable: 'USD/IDR', shock: '-5% (IDR melemah)' },
      { variable: 'Harga komoditas', shock: '+/- sesuai sektor (butuh input)' },
      { variable: 'IHSG', shock: '-10%' },
    ],
    asOf: ts,
    results: [
      { module: 'M01', status: 'INSUFFICIENT_DATA', summary: 'Butuh sensitivitas sektor/emiten terkalibrasi untuk skenario ini.' },
      { module: 'M02', status: 'INSUFFICIENT_DATA', summary: 'Butuh rerun valuasi dengan asumsi skenario per emiten.' },
      { module: 'M03', status: 'NOT_SUPPORTED', summary: 'Belum ada orchestrator eksekusi strategi untuk scenario ID ini.' },
      { module: 'M04', status: 'NOT_SUPPORTED', summary: 'Model microstructure propagation belum terikat.' },
      { module: 'M05', status: 'INSUFFICIENT_DATA', summary: 'Butuh konteks portofolio aktif + risk model run.' },
      { module: 'M06', status: 'SUPPORTED', summary: 'Dampak keputusan dapat ditinjau melalui Decision Ledger/Behavioral Analytics.', metrics: [{ label: 'Decision records', value: String(decisions.length) }, { label: 'Conflicts (proxy)', value: String(behavior.summary.activeConflicts) }] },
      { module: 'M07', status: lineage.length ? 'SUPPORTED' : 'INSUFFICIENT_DATA', summary: lineage.length ? 'Lineage tersedia untuk audit provenance.' : 'Lineage belum dimuat.', metrics: [{ label: 'Lineage records', value: String(lineage.length) }] },
      { module: 'M08', status: 'MODEL_UNAVAILABLE', summary: 'Execution permission engine tidak di-bind pada skenario ini.' },
    ],
  };

  const evidenceChain: EvidenceStep[] = [];
  for (const l of lineage.slice(0, 8)) {
    evidenceChain.push({ id: String(l.lineageId ?? l.datasetId ?? Math.random()), stage: 'Data Source / Lineage', summary: `${l.datasetId ?? 'dataset'} · ${l.source ?? 'source'}`, source: String(l.source ?? 'data lineage'), timestamp: l.updatedAt ?? null, status: 'VALID', ref: l.lineageId });
  }
  for (const d of decisions.slice(0, 8)) {
    evidenceChain.push({ id: `dec-${d.decisionId}`, stage: 'Decision / Outcome', summary: `${d.symbol} ${d.action} · conviction ${d.conviction ?? 'N/A'} · realized ${d.realizedReturnPct ?? 'N/A'}`, source: 'Decision ledger / intelligence decisions API', timestamp: d.decisionDate, status: d.realizedReturnPct == null ? 'NEEDS_REVIEW' : 'VALID', ref: d.decisionId });
  }
  if (evidenceChain.length === 0) evidenceChain.push({ id: 'empty', stage: 'Evidence Chain', summary: 'INSUFFICIENT DATA: belum ada lineage/decision record yang dimuat.', source: 'N/A', timestamp: null, status: 'INSUFFICIENT_DATA' });

  const contradictions: Contradiction[] = [];
  if (behavior.summary.activeConflicts > 0) {
    contradictions.push({ id: 'ctr-decisions', modules: ['M06'], classification: 'RISK_RETURN', summary: `${behavior.summary.activeConflicts} konflik/dependensi keputusan terdeteksi (proxy).`, evidence: 'Decision behavior analytics', resolution: 'REQUIRES_HUMAN_REVIEW' });
  }
  if (behavior.calibration.biasLabel === 'OVERCONFIDENCE') {
    contradictions.push({ id: 'ctr-calibration', modules: ['M06', 'M07'], classification: 'EVIDENCE', summary: 'Confidence cenderung lebih tinggi dari outcome proxy (overconfidence).', evidence: 'Calibration proxy / Brier', resolution: 'UNRESOLVED' });
  }
  if (contradictions.length === 0) {
    contradictions.push({ id: 'ctr-none', modules: [], classification: 'DATA', summary: 'Tidak ada konflik material terdeteksi dari data yang tersedia. Ini bukan bukti tidak ada konflik.', evidence: 'Available module outputs', resolution: 'INSUFFICIENT_EVIDENCE' });
  }

  const knowledge: KnowledgeRecord[] = decisions.slice(0, 8).map((d) => {
    const realized = typeof d.realizedReturnPct === 'number' ? d.realizedReturnPct : null;
    const status: KnowledgeRecord['status'] = realized === null ? 'UNVALIDATED_HYPOTHESIS' : realized >= 0 ? 'PARTIALLY_VALIDATED' : 'FAILED_HYPOTHESIS';
    return { id: `kn-${d.decisionId}`, title: `${d.symbol} ${d.action} (${d.horizonLabel ?? 'n/a'})`, status, evidence: `Expected ${d.expectedReturnPct}%, realized ${realized ?? 'N/A'}%, process ${d.processScore}.`, limitation: 'Sampel per keputusan terbatas; bukan bukti universal lintas regime/sektor.' };
  });
  if (knowledge.length === 0) knowledge.push({ id: 'kn-empty', title: 'Belum ada knowledge record', status: 'UNVALIDATED_HYPOTHESIS', evidence: 'INSUFFICIENT DATA.', limitation: 'Butuh decision/outcome records.' });

  return {
    contextId: `ctx-${Math.abs(hashCode(input.contextLabel + ts)).toString(16)}`,
    contextLabel: input.contextLabel,
    generatedAt: ts,
    modules,
    causal: { nodes: causalNodes, edges: causalEdges },
    scenario,
    evidenceChain,
    contradictions,
    knowledge,
    overview: {
      connected: modules.filter((m)=>m.status==='CONNECTED'||m.status==='UPDATED').length,
      incomplete: modules.filter((m)=>m.status==='INCOMPLETE'||m.status==='UNAVAILABLE'||m.status==='STALE').length,
      evidenceCoveragePct: Math.round((evidenceChain.filter(e=>e.status!=='INSUFFICIENT_DATA').length / Math.max(1, evidenceChain.length)) * 100),
      unresolvedConflicts: contradictions.filter((c)=>c.resolution==='UNRESOLVED'||c.resolution==='REQUIRES_HUMAN_REVIEW').length,
      knowledgeRecords: knowledge.filter(k=>k.id!=='kn-empty').length,
    },
  };
}

function hashCode(s: string) { let h=0; for (let i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i); h|=0;} return h; }
