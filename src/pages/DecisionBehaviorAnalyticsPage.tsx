import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Brain, GitBranch, History, Network, Scale, Target } from 'lucide-react';
import { fetchJson } from '../lib/apiClient.ts';
import { buildDecisionBehaviorAnalytics, type DecisionRecordInput } from '../lib/decisionBehaviorAnalytics.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialDonutChart } from '../components/charts/index.ts';

type TabId = 'regret' | 'calibration' | 'contagion' | 'mutation' | 'portability';
const TABS: Array<{ id: TabId; label: string; icon: React.ElementType }> = [
  { id: 'regret', label: 'Regret Forensics', icon: AlertTriangle },
  { id: 'calibration', label: 'Belief Calibration', icon: Target },
  { id: 'contagion', label: 'Decision Contagion', icon: Network },
  { id: 'mutation', label: 'Thesis Mutation', icon: GitBranch },
  { id: 'portability', label: 'Decision Portability', icon: Scale },
];

function pct(v: number | null | undefined, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(v)) return 'INSUFFICIENT DATA';
  return `${v.toFixed(digits)}%`;
}

function Conf({ method, source, sample }: { method: string; source: string; sample: string }) {
  return <div className="mt-2 pt-2 border-t border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)] flex flex-wrap gap-x-3 gap-y-1"><span><span className="text-[var(--wt-text-muted)]">Metode:</span> {method}</span><span><span className="text-[var(--wt-text-muted)]">Sumber:</span> {source}</span><span><span className="text-[var(--wt-text-muted)]">Sampel:</span> {sample}</span></div>;
}

export function DecisionBehaviorAnalyticsPage() {
  const [tab, setTab] = useState<TabId>('regret');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [decisions, setDecisions] = useState<DecisionRecordInput[]>([]);

  useEffect(() => {
    let alive = true;
    setLoading(true); setError(null);
    fetchJson<any>('/api/intelligence/decisions')
      .then((res) => { if (!alive) return; setDecisions(Array.isArray(res?.decisions) ? res.decisions : []); })
      .catch((e: any) => { if (alive) setError(e?.message ?? 'Gagal memuat data keputusan.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const a = useMemo(() => buildDecisionBehaviorAnalytics(decisions), [decisions]);

  const regretByCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of a.regrets) m.set(r.label, (m.get(r.label) ?? 0) + 1);
    return Array.from(m.entries()).map(([name, value]) => ({ name, value }));
  }, [a.regrets]);

  const calibrationBars = useMemo(() => a.calibration.buckets.map((b) => ({ bucket: b.bucket, avgPredicted: b.avgPredicted == null ? 0 : Number((b.avgPredicted * 100).toFixed(1)), actual: b.actualFrequency == null ? 0 : Number((b.actualFrequency * 100).toFixed(1)), count: b.count })), [a.calibration.buckets]);

  return (
    <div className="space-y-4" data-testid="decision-behavior-analytics-page">
      <Panel title="Decision Intelligence & Behavioral Analytics" subtitle="Evaluasi kualitas proses keputusan, kalibrasi keyakinan, kontaminasi antar-keputusan, mutasi tesis, dan portabilitas framework — berbasis bukti.">
        <div className="p-4 space-y-4">
          {loading && <div className="text-sm text-[var(--wt-muted)]">Memuat data keputusan...</div>}
          {error && <div className="text-sm text-[var(--wt-negative)]">{error}</div>}

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
            <KpiMetric label="Decisions" value={String(a.summary.totalDecisions)} subValue="Total dianalisis" />
            <KpiMetric label="Regret Rate" value={a.summary.regretRatePct == null ? 'INSUFFICIENT DATA' : pct(a.summary.regretRatePct)} subValue="Keputusan dengan error terdeteksi" tone={a.summary.regretRatePct != null && a.summary.regretRatePct > 40 ? 'warning' : 'neutral'} />
            <KpiMetric label="Brier Score" value={a.summary.calibrationBrier == null ? 'INSUFFICIENT DATA' : a.summary.calibrationBrier.toFixed(3)} subValue="Lebih rendah lebih baik" tone={a.summary.calibrationBrier != null && a.summary.calibrationBrier <= 0.2 ? 'positive' : 'neutral'} />
            <KpiMetric label="Calibration Bias" value={a.summary.calibrationBias} subValue="Proxy dari conviction vs outcome" tone={a.summary.calibrationBias === 'OVERCONFIDENCE' ? 'warning' : a.summary.calibrationBias === 'CALIBRATED' ? 'positive' : 'neutral'} />
            <KpiMetric label="Discipline" value={a.summary.decisionDisciplineScore == null ? 'INSUFFICIENT DATA' : pct(a.summary.decisionDisciplineScore, 0)} subValue="Rata-rata process score" />
            <KpiMetric label="Thesis Mutations" value={String(a.summary.thesisMutationCount)} subValue="Perubahan terdeteksi" />
            <KpiMetric label="Conflicts" value={String(a.summary.activeConflicts)} subValue="Dependency/conflict proxy" tone={a.summary.activeConflicts > 0 ? 'warning' : 'positive'} />
            <KpiMetric label="Unresolved Risks" value={String(a.summary.unresolvedRisks)} subValue="Regret cases aktif" tone={a.summary.unresolvedRisks > 0 ? 'warning' : 'positive'} />
          </div>

          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
              <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'}`}>
                <Icon className="w-3.5 h-3.5" />{t.label}
              </button>
            ); })}
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-[1.5fr_1fr] gap-4">
        <Panel title={TABS.find((t)=>t.id===tab)?.label ?? 'Analysis'} subtitle="Domain analitis (satu halaman, bukti dapat ditelusuri).">
          <div className="p-4 space-y-3">
            {tab === 'regret' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Regret Taxonomy Distribution</div>
                    {regretByCat.length ? <FinancialDonutChart slices={regretByCat.map((x,i)=>({ name:x.name, value:x.value, color:['#EF4444','#F59E0B','#3B82F6','#22C55E','#A78BFA','#F97316'][i%6] }))} height={240} innerRadius="45%" outerRadius="72%" /> : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT EVIDENCE: belum ada pola regret terdeteksi dari data keputusan.</div>}
                  </div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Aturan Klasifikasi (transparan)</div>
                    <ul className="text-[11px] text-[var(--wt-muted)] space-y-1.5 list-disc pl-4">
                      <li>Process Violation: process score &lt; 60.</li>
                      <li>Opportunity Cost: realized jauh di bawah benchmark.</li>
                      <li>Noise/FOMO: kata sinyal noise pada rationale.</li>
                      <li>Premature Entry / Confirmation Bias: proxy dari conviction tinggi + outcome negatif + proses lemah.</li>
                      <li>Counterfactual adalah estimasi proxy, bukan kepastian.</li>
                    </ul>
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                  <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Decision</th><th className="text-left p-2">Symbol</th><th className="text-left p-2">Category</th><th className="text-left p-2">Evidence</th><th className="text-right p-2">Impact</th><th className="text-left p-2">Confidence</th></tr></thead>
                    <tbody>{a.regrets.length ? a.regrets.map((r,i)=>(<tr key={i} className="border-b border-[var(--wt-border)]"><td className="p-2 font-mono">{r.decisionId.slice(0,8)}</td><td className="p-2">{r.symbol}</td><td className="p-2">{r.label}</td><td className="p-2 text-[var(--wt-muted)]">{r.evidence}</td><td className="p-2 text-right font-mono">{r.estimatedImpactPct==null?'N/A':pct(r.estimatedImpactPct)}</td><td className="p-2">{r.confidence}</td></tr>)) : <tr><td className="p-3 text-[var(--wt-muted)]" colSpan={6}>INSUFFICIENT EVIDENCE / tidak ada regret case terdeteksi.</td></tr>}</tbody></table>
                </div>
                <Conf method="Rule-based taxonomy + realized/expected/benchmark/process proxy" source="GET /api/intelligence/decisions (Decision Ledger/Audit)" sample={`${a.summary.totalDecisions} keputusan, ${a.summary.decisionsWithOutcome} dengan outcome`} />
              </>
            )}

            {tab === 'calibration' && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <KpiMetric label="Brier Score" value={a.calibration.brierScore == null ? 'INSUFFICIENT DATA' : a.calibration.brierScore.toFixed(4)} subValue="0 sempurna, 1 buruk" />
                  <KpiMetric label="Sample Size" value={String(a.calibration.sampleSize)} subValue="Prediksi dengan outcome proxy" />
                  <KpiMetric label="Bias" value={a.calibration.biasLabel} subValue={a.calibration.bias == null ? 'Butuh outcome & confidence' : `Bias ${(a.calibration.bias*100).toFixed(1)} pp`} />
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Calibration Curve (proxy)</div>
                  {a.calibration.sampleSize > 0 ? <FinancialBarChart categories={calibrationBars.map(b=>b.bucket)} series={[{name:'Avg Predicted %', values: calibrationBars.map(b=>b.avgPredicted), color:'#3B82F6'},{name:'Actual Frequency %', values: calibrationBars.map(b=>b.actual), color:'#22C55E'}]} height={280} /> : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT EVIDENCE: butuh keputusan dengan confidence + outcome yang terdefinisi.</div>}
                </div>
                <div className="rounded-xl border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 p-3 text-[11px] text-[var(--wt-muted)]">
                  <span className="font-semibold text-[var(--wt-warning)]">Catatan metodologi:</span> Confidence HIGH/MEDIUM/LOW dipetakan ke probabilitas proxy (0.8/0.6/0.45) dan outcome diproxy dari realized return &gt;= 0%. Ini <b>bukan</b> probabilitas forecast asli. Brier Score valid penuh hanya bila prediksi probabilistik + outcome definition tersimpan eksplisit.
                </div>
                <Conf method="Brier Score pada proxy probability vs proxy outcome" source="Decision records (conviction, realizedReturnPct)" sample={`${a.calibration.sampleSize} observasi`} />
              </>
            )}

            {tab === 'contagion' && (
              <>
                <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                  <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Source</th><th className="text-left p-2">Affected</th><th className="text-left p-2">Dependency</th><th className="text-left p-2">Reason</th><th className="text-left p-2">Risk Budget Impact</th><th className="text-left p-2">Confidence</th></tr></thead>
                    <tbody>{a.contagion.length ? a.contagion.map((e,i)=>(<tr key={i} className="border-b border-[var(--wt-border)]"><td className="p-2 font-mono">{e.sourceDecisionId.slice(0,8)}</td><td className="p-2 font-mono">{e.affectedDecisionId.slice(0,8)}</td><td className="p-2">{e.dependencyType}</td><td className="p-2 text-[var(--wt-muted)]">{e.reason}</td><td className="p-2 text-[var(--wt-muted)]">{e.riskBudgetImpact}</td><td className="p-2">{e.confidence}</td></tr>)) : <tr><td className="p-3 text-[var(--wt-muted)]" colSpan={6}>INSUFFICIENT EVIDENCE: belum ada dependensi antar-keputusan yang terdeteksi.</td></tr>}</tbody></table>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3 text-[11px] text-[var(--wt-muted)]">Graph dependensi penuh (sektor/komoditas/kurs/risk budget nominal) membutuhkan data eksposur portofolio terstruktur. Saat ini sistem menampilkan dependensi yang dapat dibuktikan dari record keputusan (simbol/horizon/action) dan menandai sisanya sebagai INSUFFICIENT DATA.</div>
                <Conf method="Rule-based dependency detection (same symbol / allocation conflict proxy)" source="Decision records" sample={`${a.contagion.length} edge terdeteksi`} />
              </>
            )}

            {tab === 'mutation' && (
              <>
                <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                  <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Symbol</th><th className="text-left p-2">Decision</th><th className="text-left p-2">Mutation</th><th className="text-left p-2">Changed</th><th className="text-right p-2">Consistency</th><th className="text-left p-2">Evidence</th></tr></thead>
                    <tbody>{a.mutations.length ? a.mutations.map((m,i)=>(<tr key={i} className="border-b border-[var(--wt-border)]"><td className="p-2 font-medium">{m.symbol}</td><td className="p-2 font-mono">{m.decisionId.slice(0,8)}</td><td className="p-2">{m.mutationType}</td><td className="p-2 text-[var(--wt-muted)]">{m.changedAssumptions.join('; ')}</td><td className="p-2 text-right font-mono">{m.consistencyScore==null?'N/A':`${m.consistencyScore}%`}</td><td className="p-2 text-[var(--wt-muted)]">{m.evidence}</td></tr>)) : <tr><td className="p-3 text-[var(--wt-muted)]" colSpan={6}>INSUFFICIENT EVIDENCE: belum ada riwayat tesis/keputusan untuk dibandingkan.</td></tr>}</tbody></table>
                </div>
                <Conf method="Version diff proxy dari field rationale/risk/conviction/action antar keputusan simbol sama" source="Decision Ledger/Journal records" sample={`${a.mutations.length} mutation record`} />
              </>
            )}

            {tab === 'portability' && (
              <>
                <div className="space-y-2">
                  {a.portability.length ? a.portability.map((f) => (
                    <div key={f.frameworkId} className="rounded-xl border border-[var(--wt-border)] p-3">
                      <div className="flex items-center justify-between gap-2"><div className="text-xs font-semibold text-[var(--wt-text)]">{f.frameworkId} <span className="text-[var(--wt-muted)] font-normal">· {f.sourceContext}</span></div><StatusTextBadge label={f.compatibilityResult} tone={f.compatibilityResult==='PARTIAL'?'warning':f.compatibilityResult==='NOT_COMPATIBLE'?'negative':'neutral'} /></div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-2 text-[11px]">
                        <div><div className="text-[var(--wt-muted)] mb-1">Universal components</div><div className="text-[var(--wt-text)]">{f.universalComponents.join(' • ')}</div></div>
                        <div><div className="text-[var(--wt-muted)] mb-1">Sector-specific / constraints</div><div className="text-[var(--wt-text)]">{f.sectorSpecificComponents.join(' • ')}</div></div>
                      </div>
                      <div className="mt-2 text-[10px] text-[var(--wt-muted)]">Adaptation: {f.adaptationRequirements.join('; ')} · Evidence count: {f.evidenceCount}</div>
                    </div>
                  )) : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT EVIDENCE: belum ada framework yang dapat dievaluasi.</div>}
                </div>
                <Conf method="Framework extraction proxy dari aksi keputusan + outcome rate" source="Decision records" sample={`${a.portability.length} framework`} />
              </>
            )}
          </div>
        </Panel>

        <Panel title="Cross-Engine Intelligence & Timeline" subtitle="Gabungan temuan lintas domain + riwayat keputusan.">
          <div className="p-4 space-y-3">
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="flex items-center gap-2 mb-2"><Brain className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Cross-Engine Narrative (evidence-linked)</div></div>
              <div className="text-[11px] text-[var(--wt-muted)] leading-relaxed space-y-1.5">
                <p>Regret: {a.regrets.length ? `${a.regrets.length} kasus terdeteksi (${Array.from(new Set(a.regrets.map(r=>r.label))).slice(0,3).join(', ')}).` : 'belum ada kasus regret yang cukup bukti.'}</p>
                <p>Calibration: {a.calibration.brierScore == null ? 'INSUFFICIENT EVIDENCE (butuh outcome/probability terdefinisi).' : `Brier ${a.calibration.brierScore.toFixed(3)}, bias ${a.calibration.biasLabel}.`}</p>
                <p>Contagion: {a.contagion.length ? `${a.contagion.length} dependensi/konflik proxy terdeteksi.` : 'tidak ada dependensi terbukti dari data tersedia.'}</p>
                <p>Thesis mutation: {a.summary.thesisMutationCount} perubahan terdeteksi; konsistensi perlu ditinjau pada simbol dengan perubahan berulang.</p>
                <p>Portability: {a.portability.filter(p=>p.compatibilityResult==='INSUFFICIENT_EVIDENCE').length} framework belum cukup bukti; jangan digeneralisasi lintas sektor tanpa evidence tambahan.</p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="flex items-center gap-2 mb-2"><History className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Decision Timeline</div></div>
              <div className="space-y-2 max-h-[420px] overflow-auto">
                {a.timeline.length ? a.timeline.map((t) => (
                  <div key={t.decisionId} className="border-l-2 border-[var(--wt-gold-border)] pl-2.5 py-1">
                    <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-[var(--wt-text)]">{t.symbol} · {t.action}</span><span className="text-[10px] font-mono text-[var(--wt-muted)]">{t.date}</span></div>
                    <div className="text-[10px] text-[var(--wt-muted)]">Conviction {t.conviction} · Process {t.processScore} · Exp {pct(t.expectedReturnPct)} · Real {t.realizedReturnPct == null ? 'INSUFFICIENT DATA' : pct(t.realizedReturnPct)} · Evidence {t.evidenceCount}</div>
                    <div className="text-[10px] text-[var(--wt-muted)]">Status: {t.status}</div>
                  </div>
                )) : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA: belum ada keputusan tercatat.</div>}
              </div>
            </div>
            <Conf method="Agregasi lintas engine deterministik" source="Decision Ledger / intelligence decisions API" sample={`${a.summary.totalDecisions} keputusan`} />
          </div>
        </Panel>
      </div>
    </div>
  );
}
