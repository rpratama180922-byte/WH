export interface DecisionRecordInput {
  decisionId: string;
  symbol: string;
  action: 'BUY' | 'HOLD' | 'TRIM' | 'SELL' | 'WATCH' | string;
  processScore: number;
  expectedReturnPct: number;
  realizedReturnPct: number | null;
  benchmarkReturnPct: number | null;
  decisionDate: string;
  horizonLabel?: string | null;
  conviction?: 'HIGH' | 'MEDIUM' | 'LOW' | string | null;
  rationale?: string | null;
  riskFactors?: string | null;
  evidenceSources?: string[];
}

export type ErrorCategory = 'PREMATURE_ENTRY' | 'PREMATURE_EXIT' | 'DELAYED_EXIT' | 'POSITION_SIZING_ERROR' | 'LIQUIDITY_NEGLIGENCE' | 'NOISE_DRIVEN_DECISION' | 'CONFIRMATION_BIAS' | 'THESIS_INCONSISTENCY' | 'OPPORTUNITY_COST_ERROR' | 'PROCESS_VIOLATION';

export interface RegretCase {
  decisionId: string; symbol: string; category: ErrorCategory; label: string;
  evidence: string; counterfactualMethod: string; estimatedImpactPct: number | null; confidence: 'HIGH'|'MEDIUM'|'LOW'|'INSUFFICIENT_EVIDENCE';
}

export interface CalibrationPoint { decisionId: string; symbol: string; category: string; predictedProbability: number; actualOutcome: 0|1; horizon: string; outcomeDefinition: string; }

export interface ContagionEdge { sourceDecisionId: string; affectedDecisionId: string; dependencyType: string; reason: string; exposureChange: string; riskBudgetImpact: string; confidence: 'HIGH'|'MEDIUM'|'LOW'|'INSUFFICIENT_EVIDENCE'; }

export interface ThesisMutation { decisionId: string; symbol: string; mutationType: string; changedAssumptions: string[]; evidence: string; consistencyScore: number | null; }

export interface FrameworkPortability { frameworkId: string; sourceContext: string; universalComponents: string[]; sectorSpecificComponents: string[]; compatibilityResult: 'COMPATIBLE'|'PARTIAL'|'NOT_COMPATIBLE'|'INSUFFICIENT_EVIDENCE'; adaptationRequirements: string[]; evidenceCount: number; }

const CATEGORY_LABELS: Record<ErrorCategory, string> = {
  PREMATURE_ENTRY: 'Premature Entry', PREMATURE_EXIT: 'Premature Exit', DELAYED_EXIT: 'Delayed Exit', POSITION_SIZING_ERROR: 'Position Sizing Error',
  LIQUIDITY_NEGLIGENCE: 'Liquidity Negligence', NOISE_DRIVEN_DECISION: 'Noise-Driven Decision', CONFIRMATION_BIAS: 'Confirmation Bias',
  THESIS_INCONSISTENCY: 'Thesis Inconsistency', OPPORTUNITY_COST_ERROR: 'Opportunity Cost Error', PROCESS_VIOLATION: 'Process Violation',
};

function clamp(n:number,min:number,max:number){return Math.max(min,Math.min(max,n));}
function num(v: unknown): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }

function convictionToProb(c?: string | null): number | null {
  if (c === 'HIGH') return 0.8; if (c === 'MEDIUM') return 0.6; if (c === 'LOW') return 0.45; return null;
}

export function classifyRegret(decisions: DecisionRecordInput[]): RegretCase[] {
  const cases: RegretCase[] = [];
  for (const d of decisions) {
    const realized = num(d.realizedReturnPct);
    const expected = num(d.expectedReturnPct);
    const bench = num(d.benchmarkReturnPct);
    const process = num(d.processScore) ?? 0;
    const conviction = String(d.conviction ?? '').toUpperCase();
    const rationale = (d.rationale ?? '').toLowerCase();
    const risk = (d.riskFactors ?? '').toLowerCase();
    const hasOutcome = realized !== null;

    const push = (category: ErrorCategory, evidence: string, impact: number | null, conf: RegretCase['confidence']) => {
      cases.push({ decisionId: d.decisionId, symbol: d.symbol, category, label: CATEGORY_LABELS[category], evidence, counterfactualMethod: 'Perbandingan realized vs expected/benchmark (proxy, bukan kepastian kontrafaktual).', estimatedImpactPct: impact, confidence: conf });
    };

    if (process < 60) push('PROCESS_VIOLATION', `Process score ${process} < 60.`, hasOutcome ? realized : null, 'MEDIUM');
    if (hasOutcome && realized < 0 && conviction === 'HIGH' && process < 75) push('CONFIRMATION_BIAS', `Conviction HIGH namun realized ${realized.toFixed(2)}% dan process ${process}.`, realized, 'LOW');
    if (hasOutcome && realized < 0 && expected !== null && expected > 10 && process < 70) push('PREMATURE_ENTRY', `Expected ${expected.toFixed(2)}% tapi realized ${realized.toFixed(2)}% dengan proses lemah.`, realized, 'LOW');
    if (hasOutcome && realized > 0 && expected !== null && expected > 0 && realized < expected * 0.4 && d.action === 'SELL') push('PREMATURE_EXIT', `Realized ${realized.toFixed(2)}% jauh di bawah expected ${expected.toFixed(2)}% pada aksi SELL.`, Number((realized - expected).toFixed(2)), 'LOW');
    if (hasOutcome && bench !== null && realized < bench - 5) push('OPPORTUNITY_COST_ERROR', `Realized ${realized.toFixed(2)}% di bawah benchmark ${bench.toFixed(2)}%.`, Number((realized - bench).toFixed(2)), 'MEDIUM');
    if (d.action === 'BUY' && risk.length < 20) push('THESIS_INCONSISTENCY', 'Risk factors sangat singkat/kurang spesifik untuk aksi BUY.', null, 'LOW');
    if (/fomo|ikut|ramai|viral|noise/.test(rationale)) push('NOISE_DRIVEN_DECISION', 'Rationale mengandung sinyal noise/FOMO.', hasOutcome ? realized : null, 'MEDIUM');
  }
  return cases;
}

export function calibrationMetrics(decisions: DecisionRecordInput[]) {
  const points: CalibrationPoint[] = [];
  for (const d of decisions) {
    const p = convictionToProb(d.conviction);
    const realized = num(d.realizedReturnPct);
    if (p === null || realized === null) continue;
    points.push({ decisionId: d.decisionId, symbol: d.symbol, category: 'Thesis Outcome (proxy)', predictedProbability: p, actualOutcome: realized >= 0 ? 1 : 0, horizon: d.horizonLabel || 'unspecified', outcomeDefinition: 'Realized return >= 0% (proxy outcome; bukan probabilitas tesis asli).' });
  }
  const n = points.length;
  const brier = n ? points.reduce((s, p) => s + Math.pow(p.predictedProbability - p.actualOutcome, 2), 0) / n : null;
  const buckets = [
    { label: '45-55%', min: 0.45, max: 0.55 },
    { label: '56-70%', min: 0.56, max: 0.70 },
    { label: '71-85%', min: 0.71, max: 0.85 },
    { label: '86-100%', min: 0.86, max: 1.0 },
  ].map((b) => {
    const inb = points.filter((p) => p.predictedProbability >= b.min && p.predictedProbability <= b.max);
    const avgPred = inb.length ? inb.reduce((s,p)=>s+p.predictedProbability,0)/inb.length : null;
    const actualFreq = inb.length ? inb.reduce((s,p)=>s+p.actualOutcome,0)/inb.length : null;
    return { bucket: b.label, count: inb.length, avgPredicted: avgPred, actualFrequency: actualFreq };
  });
  const avgPred = n ? points.reduce((s,p)=>s+p.predictedProbability,0)/n : null;
  const actualRate = n ? points.reduce((s,p)=>s+p.actualOutcome,0)/n : null;
  const bias = (avgPred !== null && actualRate !== null) ? avgPred - actualRate : null;
  return { points, brierScore: brier, buckets, sampleSize: n, bias, biasLabel: bias === null ? 'INSUFFICIENT_EVIDENCE' : bias > 0.1 ? 'OVERCONFIDENCE' : bias < -0.1 ? 'UNDERCONFIDENCE' : 'CALIBRATED' };
}

export function contagionEdges(decisions: DecisionRecordInput[]): ContagionEdge[] {
  const edges: ContagionEdge[] = [];
  for (let i=0;i<decisions.length;i++) {
    for (let j=i+1;j<decisions.length;j++) {
      const a = decisions[i], b = decisions[j];
      if (a.symbol === b.symbol) {
        edges.push({ sourceDecisionId: a.decisionId, affectedDecisionId: b.decisionId, dependencyType: 'SAME_SYMBOL_EXPOSURE', reason: `${a.symbol} muncul di dua keputusan; perubahan posisi memengaruhi eksposur & risk budget yang sama.`, exposureChange: 'Exposure terkonsentrasi pada simbol yang sama', riskBudgetImpact: 'INSUFFICIENT DATA (risk budget numerik tidak tersedia)', confidence: 'HIGH' });
      }
      if (a.action === 'BUY' && b.action === 'BUY' && a.symbol !== b.symbol) {
        // same horizon as weak proxy of portfolio allocation conflict
        if ((a.horizonLabel || '') === (b.horizonLabel || '') && a.horizonLabel) {
          edges.push({ sourceDecisionId: a.decisionId, affectedDecisionId: b.decisionId, dependencyType: 'CAPITAL_ALLOCATION_CONFLICT_PROXY', reason: `Dua keputusan BUY pada horizon sama (${a.horizonLabel}) berpotensi bersaing pada modal/risk budget.`, exposureChange: 'Kemungkinan peningkatan utilisasi modal', riskBudgetImpact: 'INSUFFICIENT DATA (nominal alokasi tidak tersedia)', confidence: 'LOW' });
        }
      }
    }
  }
  return edges;
}

export function thesisMutations(decisions: DecisionRecordInput[]): ThesisMutation[] {
  // Proxy from decision records: detect changed rationale/risk patterns across same symbol decisions
  const bySymbol = new Map<string, DecisionRecordInput[]>();
  for (const d of decisions) { const arr = bySymbol.get(d.symbol) ?? []; arr.push(d); bySymbol.set(d.symbol, arr); }
  const out: ThesisMutation[] = [];
  for (const [symbol, arr] of bySymbol.entries()) {
    const sorted = [...arr].sort((a,b)=>a.decisionDate.localeCompare(b.decisionDate));
    for (let i=1;i<sorted.length;i++) {
      const prev = sorted[i-1], cur = sorted[i];
      const prevR = (prev.rationale||'').trim(); const curR = (cur.rationale||'').trim();
      const prevRisk = (prev.riskFactors||'').trim(); const curRisk = (cur.riskFactors||'').trim();
      const changed: string[] = [];
      if (prevR !== curR) changed.push('Rationale berubah');
      if (prevRisk !== curRisk) changed.push('Risk factors berubah');
      if (prev.conviction !== cur.conviction) changed.push(`Conviction ${prev.conviction ?? 'N/A'} -> ${cur.conviction ?? 'N/A'}`);
      if (prev.action !== cur.action) changed.push(`Action ${prev.action} -> ${cur.action}`);
      const mutationType = changed.length === 0 ? 'MINOR_REFINEMENT' : (changed.length >= 3 ? 'THESIS_REPLACEMENT_PROXY' : 'ASSUMPTION_REVISION_PROXY');
      const consistencyScore = changed.length === 0 ? 100 : clamp(100 - changed.length * 20, 10, 90);
      out.push({ decisionId: cur.decisionId, symbol, mutationType, changedAssumptions: changed.length ? changed : ['Tidak ada perubahan terdeteksi dari field tersedia.'], evidence: `Perbandingan decision ${prev.decisionId} -> ${cur.decisionId} (ledger/journal fields).`, consistencyScore });
    }
    if (sorted.length === 1) {
      out.push({ decisionId: sorted[0].decisionId, symbol, mutationType: 'BASELINE_ONLY', changedAssumptions: ['Belum ada versi pembanding.'], evidence: 'Hanya satu record keputusan tersedia.', consistencyScore: null });
    }
  }
  return out;
}

export function frameworkPortability(decisions: DecisionRecordInput[]): FrameworkPortability[] {
  const byAction = new Map<string, DecisionRecordInput[]>();
  for (const d of decisions) { const k = d.action || 'UNKNOWN'; byAction.set(k, [...(byAction.get(k) ?? []), d]); }
  const out: FrameworkPortability[] = [];
  for (const [action, arr] of byAction.entries()) {
    const withOutcome = arr.filter((d)=>num(d.realizedReturnPct) !== null);
    const wins = withOutcome.filter((d)=> (num(d.realizedReturnPct) ?? 0) >= 0).length;
    const sectors = new Set(arr.map((d)=>d.symbol.slice(0,2))); // proxy only
    const universal = ['Process score dicatat', 'Rationale & risk factors wajib', 'Horizon dinyatakan'];
    const sectorSpecific = ['Eksposur sektor/komoditas (INSUFFICIENT DATA)', 'Struktur modal/likuiditas emiten spesifik'];
    const result = withOutcome.length < 3 ? 'INSUFFICIENT_EVIDENCE' : (wins / withOutcome.length >= 0.6 ? 'PARTIAL' : 'NOT_COMPATIBLE');
    out.push({ frameworkId: `framework-${action.toLowerCase()}`, sourceContext: `Aksi ${action} (${arr.length} keputusan)`, universalComponents: universal, sectorSpecificComponents: sectorSpecific, compatibilityResult: result, adaptationRequirements: ['Butuh outcome lebih banyak', 'Butuh pemisahan konteks sektor/regime yang eksplisit', 'Butuh definisi probabilitas & horizon yang konsisten'], evidenceCount: withOutcome.length });
  }
  return out;
}

export function buildDecisionBehaviorAnalytics(decisions: DecisionRecordInput[]) {
  const regrets = classifyRegret(decisions);
  const calibration = calibrationMetrics(decisions);
  const contagion = contagionEdges(decisions);
  const mutations = thesisMutations(decisions);
  const portability = frameworkPortability(decisions);

  const total = decisions.length;
  const withOutcome = decisions.filter((d)=>num(d.realizedReturnPct) !== null).length;
  const regretRate = total ? (new Set(regrets.map((r)=>r.decisionId)).size / total) * 100 : null;
  const avgProcess = total ? decisions.reduce((s,d)=>s+(num(d.processScore)??0),0)/total : null;
  const discipline = avgProcess === null ? null : clamp(avgProcess,0,100);
  const conflicts = contagion.filter((c)=>c.dependencyType.includes('CONFLICT') || c.dependencyType.includes('SAME_SYMBOL')).length;

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalDecisions: total,
      decisionsWithOutcome: withOutcome,
      regretRatePct: regretRate,
      calibrationBrier: calibration.brierScore,
      calibrationBias: calibration.biasLabel,
      decisionDisciplineScore: discipline,
      thesisMutationCount: mutations.filter((m)=>m.mutationType !== 'BASELINE_ONLY').length,
      frameworkCount: portability.length,
      activeConflicts: conflicts,
      unresolvedRisks: regrets.filter((r)=>r.confidence !== 'INSUFFICIENT_EVIDENCE').length,
    },
    regrets,
    calibration,
    contagion,
    mutations,
    portability,
    timeline: [...decisions].sort((a,b)=>a.decisionDate.localeCompare(b.decisionDate)).map((d)=>({
      decisionId: d.decisionId, date: d.decisionDate, symbol: d.symbol, action: d.action,
      conviction: d.conviction ?? 'N/A', processScore: d.processScore,
      expectedReturnPct: d.expectedReturnPct, realizedReturnPct: d.realizedReturnPct,
      status: num(d.realizedReturnPct) === null ? 'OPEN' : (num(d.realizedReturnPct)! >= 0 ? 'POSITIVE_OUTCOME' : 'NEGATIVE_OUTCOME'),
      evidenceCount: d.evidenceSources?.length ?? 0,
    })),
  };
}
