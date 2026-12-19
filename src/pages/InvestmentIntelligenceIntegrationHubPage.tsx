import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, GitBranch, Link2, Network, ShieldCheck, Workflow } from 'lucide-react';
import { fetchJson } from '../lib/apiClient.ts';
import { buildIntegrationHub } from '../lib/investmentIntelligenceHub.ts';
import type { DecisionRecordInput } from '../lib/decisionBehaviorAnalytics.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';

function statusTone(status: string): 'positive'|'warning'|'negative'|'neutral' {
  if (status === 'CONNECTED' || status === 'UPDATED' || status === 'SUPPORTED' || status === 'VALID' || status === 'VALIDATED' || status === 'RESOLVED') return 'positive';
  if (status === 'INCOMPLETE' || status === 'STALE' || status === 'NEEDS_REVIEW' || status === 'PARTIALLY_VALIDATED' || status === 'PARTIALLY_RESOLVED' || status === 'REQUIRES_HUMAN_REVIEW' || status === 'UNRESOLVED') return 'warning';
  if (status === 'UNAVAILABLE' || status === 'INVALIDATED' || status === 'FAILED_HYPOTHESIS' || status === 'NOT_SUPPORTED' || status === 'MODEL_UNAVAILABLE') return 'negative';
  return 'neutral';
}

export function InvestmentIntelligenceIntegrationHubPage() {
  const [context, setContext] = useState('Market-wide');
  const [decisions, setDecisions] = useState<DecisionRecordInput[]>([]);
  const [lineage, setLineage] = useState<any[]>([]);
  const [digitalTwin, setDigitalTwin] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      fetchJson<any>('/api/intelligence/decisions').catch(() => null),
      fetchJson<any>('/api/v1/data-center/lineage').catch(() => null),
      fetchJson<any>('/api/digital-twin').catch(() => null),
    ]).then(([decRes, linRes, dtRes]) => {
      if (!alive) return;
      setDecisions(Array.isArray(decRes?.decisions) ? decRes.decisions : []);
      setLineage(Array.isArray(linRes?.lineage) ? linRes.lineage : Array.isArray(linRes) ? linRes : []);
      setDigitalTwin(dtRes);
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const hub = useMemo(() => buildIntegrationHub({ contextLabel: context, decisions, lineage, digitalTwin }), [context, decisions, lineage, digitalTwin]);

  return (
    <div className="space-y-4" data-testid="investment-intelligence-integration-hub">
      <Panel title="Investment Intelligence Integration Hub" subtitle="Cross-module intelligence environment — causality, scenario propagation, evidence chain, contradiction resolution, and knowledge compounding (single context)."
        actions={<div className="flex items-center gap-2"><span className="text-[10px] text-[var(--wt-muted)]">Context</span><select className="wt-input py-1 px-2 text-[11px] w-[160px]" value={context} onChange={(e)=>setContext(e.target.value)}><option>Market-wide</option><option>Sector</option><option>Issuer</option><option>Portfolio</option><option>Investment Thesis</option></select></div>}>
        <div className="p-4 space-y-4">
          {loading && <div className="text-sm text-[var(--wt-muted)]">Memuat konteks lintas modul...</div>}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Analysis Context" value={hub.contextId.slice(0,10)} subValue={hub.contextLabel} />
            <KpiMetric label="Modules Connected" value={`${hub.overview.connected}/8`} subValue={`${hub.overview.incomplete} incomplete/unavailable`} tone={hub.overview.connected >= 4 ? 'positive' : 'warning'} />
            <KpiMetric label="Evidence Coverage" value={`${hub.overview.evidenceCoveragePct}%`} subValue="Records dengan status evidence" />
            <KpiMetric label="Unresolved Conflicts" value={String(hub.overview.unresolvedConflicts)} subValue="Butuh review manusia" tone={hub.overview.unresolvedConflicts > 0 ? 'warning' : 'positive'} />
            <KpiMetric label="Knowledge Records" value={String(hub.overview.knowledgeRecords)} subValue="Dari decision/outcome" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {hub.modules.map((m) => (
              <div key={m.code} className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
                <div className="flex items-center justify-between gap-2"><div className="text-[10px] font-mono text-[var(--wt-gold-text)]">{m.code}</div><StatusTextBadge label={m.status} tone={statusTone(m.status)} /></div>
                <div className="text-[11px] font-medium text-[var(--wt-text)] mt-1">{m.module}</div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1">{m.contribution}</div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1">Evidence: {m.evidence}</div>
                {m.limitation && <div className="text-[10px] text-[var(--wt-warning)] mt-1">{m.limitation}</div>}
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Panel title="1. Investment Causality Network" subtitle="Directed relationships (causal hypothesis vs observed/correlation) — evidence & confidence labeled.">
          <div className="p-4 space-y-3">
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3 overflow-x-auto">
              <svg viewBox="0 0 920 260" className="min-w-[760px] w-full h-[260px]">
                <defs><marker id="ih-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L6,3 z" fill="var(--wt-gold-500)" /></marker></defs>
                {hub.causal.nodes.map((n, i) => {
                  const x = 60 + (i % 5) * 190; const y = i < 5 ? 70 : 190;
                  return <g key={n.id}><rect x={x-52} y={y-22} rx={10} width={104} height={44} fill="var(--wt-elevated)" stroke="var(--wt-gold-border)" /><text x={x} y={y-2} textAnchor="middle" fontSize="9" fill="var(--wt-muted)">{n.kind}</text><text x={x} y={y+12} textAnchor="middle" fontSize="10" fill="var(--wt-text)" fontWeight="600">{n.label.split(' / ')[0]}</text></g>;
                })}
                {/* simple chain lines */}
                {[ [60,70,250,70],[250,70,440,70],[440,70,630,70],[630,70,820,70],[820,70,820,150],[820,190,630,190],[630,190,440,190],[440,190,250,190] ].map((p,i)=>(<line key={i} x1={p[0]+52*(i===4?0:0)} y1={p[1]+(i===4?22:0)} x2={p[2]-(i===5||i===6||i===7? -52:52)} y2={p[3]+(i===4?-22:0)} stroke="var(--wt-gold-500)" strokeWidth="1.5" markerEnd="url(#ih-arrow)" opacity="0.8" />))}
              </svg>
            </div>
            <div className="space-y-2 max-h-[260px] overflow-auto">
              {hub.causal.edges.map((e) => (
                <div key={e.id} className="rounded-lg border border-[var(--wt-border)] p-2.5 text-[10px]">
                  <div className="flex items-center justify-between gap-2"><span className="font-medium text-[var(--wt-text)]">{e.source} → {e.target}</span><StatusTextBadge label={e.method} tone={e.method==='OBSERVED_LINK'?'positive':e.method==='CORRELATION'?'warning':'neutral'} /></div>
                  <div className="text-[var(--wt-muted)] mt-1">{e.relation} · Direction: {e.direction} · Confidence: {(e.confidence*100).toFixed(0)}%</div>
                  <div className="text-[var(--wt-muted)] mt-1">Evidence: {e.evidence}</div>
                  <div className="text-[var(--wt-muted)]">Assumption: {e.assumption}</div>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title="2. Scenario Propagation Workspace" subtitle="Satu Scenario ID / konteks; hasil per modul jujur (supported / insufficient / unavailable).">
          <div className="p-4 space-y-3">
            <div className="rounded-xl border border-[var(--wt-border)] p-3">
              <div className="flex items-center justify-between gap-2"><div className="text-xs font-semibold text-[var(--wt-text)]">{hub.scenario.name}</div><span className="text-[10px] font-mono text-[var(--wt-muted)]">{hub.scenario.scenarioId}</span></div>
              <div className="mt-2 flex flex-wrap gap-2">{hub.scenario.assumptions.map((a,i)=>(<span key={i} className="px-2 py-1 rounded-md bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)]">{a.variable}: <span className="text-[var(--wt-text)]">{a.shock}</span></span>))}</div>
            </div>
            <div className="space-y-2">
              {hub.scenario.results.map((r) => (
                <div key={r.module} className="rounded-lg border border-[var(--wt-border)] p-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="text-[11px] font-medium text-[var(--wt-text)]">{r.module}</div><div className="text-[10px] text-[var(--wt-muted)] mt-0.5">{r.summary}</div>{r.metrics && <div className="text-[10px] text-[var(--wt-muted)] mt-1">{r.metrics.map(m=>`${m.label}: ${m.value}`).join(' · ')}</div>}</div>
                  <StatusTextBadge label={r.status} tone={statusTone(r.status)} />
                </div>
              ))}
            </div>
            <div className="text-[10px] text-[var(--wt-muted)]">Catatan: propagation lintas 8 modul penuh butuh orchestrator+model per modul dengan snapshot konsisten. Halaman ini menampilkan status nyata tanpa angka sintetis.</div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="3. Evidence-to-Action Chain" subtitle="Lineage/decision trace (reuse existing records).">
          <div className="p-4 space-y-2 max-h-[420px] overflow-auto">
            {hub.evidenceChain.map((e) => (
              <div key={e.id} className="border-l-2 border-[var(--wt-gold-border)] pl-2.5 py-1">
                <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-[var(--wt-text)]">{e.stage}</span><StatusTextBadge label={e.status} tone={statusTone(e.status)} /></div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-0.5">{e.summary}</div>
                <div className="text-[10px] text-[var(--wt-muted)]">Source: {e.source} · {e.timestamp ?? 'timestamp N/A'}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="4. Cross-Module Contradiction Resolution" subtitle="Konflik diklasifikasikan; unresolved tetap tampil.">
          <div className="p-4 space-y-2">
            {hub.contradictions.map((c) => (
              <div key={c.id} className="rounded-xl border border-[var(--wt-border)] p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-[var(--wt-text)]">{c.classification}</span><StatusTextBadge label={c.resolution} tone={statusTone(c.resolution)} /></div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1">{c.summary}</div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1">Modules: {c.modules.length ? c.modules.join(', ') : 'N/A'} · Evidence: {c.evidence}</div>
              </div>
            ))}
            <div className="text-[10px] text-[var(--wt-muted)]">AI tidak memaksakan kesimpulan tunggal; konflik unresolved butuh human review.</div>
          </div>
        </Panel>

        <Panel title="5. Investment Knowledge Compounding" subtitle="Validated/failed/unvalidated dipisah; bukan auto-valid.">
          <div className="p-4 space-y-2 max-h-[420px] overflow-auto">
            {hub.knowledge.map((k) => (
              <div key={k.id} className="rounded-xl border border-[var(--wt-border)] p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-[11px] font-medium text-[var(--wt-text)]">{k.title}</span><StatusTextBadge label={k.status} tone={statusTone(k.status)} /></div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1">{k.evidence}</div>
                <div className="text-[10px] text-[var(--wt-warning)] mt-1">Limit: {k.limitation}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Decision Context / Governance" subtitle="Reuse existing modules; no auto-approval.">
        <div className="p-4 flex flex-wrap gap-2 text-[11px] text-[var(--wt-muted)]">
          <span className="inline-flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-[var(--wt-gold-500)]" />Point-in-time/provenance harus diverifikasi sebelum keputusan material.</span>
          <span className="inline-flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)]" />Hasil NOT SUPPORTED/INSUFFICIENT DATA tidak boleh diperlakukan sebagai sinyal.</span>
          <span className="inline-flex items-center gap-1"><Workflow className="w-3.5 h-3.5 text-[var(--wt-gold-500)]" />Gunakan Decision Ledger / Digital Twin / Knowledge Graph / Learning Loop existing untuk deep-dive.</span>
        </div>
      </Panel>
    </div>
  );
}
