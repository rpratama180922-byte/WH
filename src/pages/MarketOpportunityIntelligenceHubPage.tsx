import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, Compass, GitBranch, Radar, TrendingUp } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { buildMarketOpportunityHub, type MarketOpportunity, type LifecycleStage } from '../lib/marketOpportunityHub.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart, FinancialDonutChart, FinancialScatterChart } from '../components/charts/index.ts';

type TabId = 'genealogy' | 'transmission' | 'expectation' | 'competition' | 'lifecycle';
const TABS: Array<{ id: TabId; label: string; icon: React.ElementType }> = [
  { id: 'genealogy', label: 'Opportunity Genealogy', icon: GitBranch },
  { id: 'transmission', label: 'Economic Transmission', icon: Radar },
  { id: 'expectation', label: 'Expectation Gap', icon: Compass },
  { id: 'competition', label: 'Opportunity Competition', icon: TrendingUp },
  { id: 'lifecycle', label: 'Opportunity Lifecycle', icon: Clock3 },
];

function stageTone(s: LifecycleStage) {
  if (s === 'CONFIRMED') return 'positive';
  if (s === 'CROWDED' || s === 'DEVELOPING' || s === 'EMERGING') return 'warning';
  if (s === 'INVALIDATED') return 'negative';
  return 'neutral';
}
function stageLabel(s: LifecycleStage) {
  const m: Record<LifecycleStage, string> = { EMERGING: 'Emerging', DEVELOPING: 'Developing', CONFIRMED: 'Confirmed', CROWDED: 'Crowded', MATURE: 'Mature', INVALIDATED: 'Invalidated' };
  return m[s];
}

function Provenance({ source, period, confidence, note }: { source: string; period: string; confidence: string; note?: string }) {
  return (
    <div className="mt-2 text-[10px] text-[var(--wt-muted)] border-t border-[var(--wt-border)] pt-2 flex flex-wrap gap-x-3 gap-y-1">
      <span><span className="text-[var(--wt-text-muted)]">Source:</span> {source}</span>
      <span><span className="text-[var(--wt-text-muted)]">Period:</span> {period}</span>
      <span><span className="text-[var(--wt-text-muted)]">Confidence:</span> {confidence}</span>
      {note && <span className="text-[var(--wt-warning)]">{note}</span>}
    </div>
  );
}

function GenealogyGraph({ opp }: { opp: MarketOpportunity }) {
  const nodes = opp.genealogy.nodes;
  const w = 860; const h = 220;
  const cols = nodes.length;
  const pos = new Map(nodes.map((n, i) => [n.id, { x: 70 + i * ((w - 140) / Math.max(1, cols - 1)), y: h / 2 }]));
  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="min-w-[720px] w-full h-[220px]">
        <defs>
          <marker id="og-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L6,3 z" fill="var(--wt-gold-500)" /></marker>
        </defs>
        {opp.genealogy.edges.map((e, i) => {
          const a = pos.get(e.from); const b = pos.get(e.to); if (!a || !b) return null;
          return <g key={i}><line x1={a.x + 52} y1={a.y} x2={b.x - 52} y2={b.y} stroke={e.evidenceBased ? 'var(--wt-gold-500)' : 'var(--wt-border-strong)'} strokeWidth={e.evidenceBased ? 2 : 1.5} strokeDasharray={e.evidenceBased ? undefined : '5 4'} markerEnd="url(#og-arrow)" /><text x={(a.x+b.x)/2} y={a.y - 10} textAnchor="middle" fontSize="9" fill="var(--wt-muted)">{e.relation}</text></g>;
        })}
        {nodes.map((n) => {
          const p = pos.get(n.id)!;
          const color = n.confidence === 'INSUFFICIENT_DATA' ? 'var(--wt-muted)' : n.kind === 'OPPORTUNITY' ? 'var(--wt-gold-500)' : 'var(--wt-blue-text)';
          return <g key={n.id}><rect x={p.x - 52} y={p.y - 28} rx={10} ry={10} width={104} height={56} fill="var(--wt-surface)" stroke={color} strokeWidth={1.5} /><text x={p.x} y={p.y - 6} textAnchor="middle" fontSize="9" fill="var(--wt-muted)">{n.kind}</text><text x={p.x} y={p.y + 10} textAnchor="middle" fontSize="10" fill="var(--wt-text)" fontWeight="600">{n.label.length > 14 ? n.label.slice(0, 14) + '…' : n.label}</text></g>;
        })}
      </svg>
    </div>
  );
}

export function MarketOpportunityIntelligenceHubPage() {
  const { stocks, overview } = useTerminal();
  const [tab, setTab] = useState<TabId>('genealogy');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const hub = useMemo(() => buildMarketOpportunityHub({ stocks, overview, limit: 10 }), [stocks, overview]);
  const selected = hub.opportunities.find((o) => o.id === selectedId) ?? hub.opportunities[0] ?? null;

  const lifecycleDonut = useMemo(() => {
    const s = hub.summary;
    return [
      { name: 'Emerging', value: s.emerging, color: '#60A5FA' },
      { name: 'Developing', value: s.developing, color: '#F59E0B' },
      { name: 'Confirmed', value: s.confirmed, color: '#22C55E' },
      { name: 'Crowded', value: s.crowded, color: '#FB923C' },
      { name: 'Mature', value: s.mature, color: '#94A3B8' },
      { name: 'Invalidated', value: s.invalidated, color: '#EF4444' },
    ].filter((x) => x.value > 0);
  }, [hub.summary]);

  return (
    <div className="space-y-4">
      <Panel title="Market Opportunity Intelligence Hub" subtitle="Integrated Economic Opportunity Analysis Workspace — satu peluang, satu rantai bukti, satu status lifecycle." actions={<span className="text-[10px] font-mono text-[var(--wt-muted)]">Updated {new Date(hub.generatedAt).toLocaleString('id-ID')}</span>}>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2.5">
            <KpiMetric label="Total Peluang" value={String(hub.summary.totalIdentified)} subValue="Teridentifikasi (data nyata)" />
            <KpiMetric label="Emerging" value={String(hub.summary.emerging)} subValue="Indikasi awal" />
            <KpiMetric label="Confirmed" value={String(hub.summary.confirmed)} subValue="Bukti mendukung" tone={hub.summary.confirmed > 0 ? 'positive' : 'neutral'} />
            <KpiMetric label="Crowded" value={String(hub.summary.crowded)} subValue="Ekspektasi padat" tone={hub.summary.crowded > 0 ? 'warning' : 'neutral'} />
            <KpiMetric label="Invalidated" value={String(hub.summary.invalidated)} subValue="Tesis melemah" tone={hub.summary.invalidated > 0 ? 'negative' : 'neutral'} />
            <KpiMetric label="Data Confidence" value={hub.summary.dataConfidenceLabel.split('(')[0].trim()} subValue="Proxy transparan" tone={hub.summary.dataConfidenceLabel.startsWith('MEDIUM') ? 'warning' : 'negative'} />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-[1.4fr_0.8fr_0.8fr] gap-3">
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
              <div className="flex items-center gap-2 mb-2"><Compass className="w-4 h-4 text-[var(--wt-gold-500)]" /><div className="text-xs font-semibold text-[var(--wt-text)]">Opportunity Intelligence Brief</div></div>
              <p className="text-[12px] leading-relaxed text-[var(--wt-muted)]">{hub.economicBrief}</p>
              <Provenance source={hub.provenance.source} period={hub.provenance.period} confidence={hub.summary.dataConfidenceLabel} note={hub.provenance.methodology} />
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Lifecycle Distribution</div>
              {lifecycleDonut.length > 0 ? <FinancialDonutChart slices={lifecycleDonut} height={190} innerRadius="48%" outerRadius="72%" /> : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA</div>}
            </div>
            <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
              <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Macro / Catalyst Signals</div>
              <div className="space-y-2">
                {hub.macroSignals.map((m) => (
                  <div key={m.label} className="flex items-start justify-between gap-2 text-[11px]">
                    <div><div className="text-[var(--wt-text)]">{m.label}</div><div className="text-[10px] text-[var(--wt-muted)]">{m.note}</div></div>
                    <div className={`font-mono font-semibold ${m.value.includes('INSUFFICIENT') ? 'text-[var(--wt-muted)]' : 'text-[var(--wt-gold-text)]'}`}>{m.value}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-[320px_1fr] gap-4">
        <Panel title="Opportunity Records" subtitle="ID konsisten di semua tab">
          <div className="p-2 space-y-1 max-h-[520px] overflow-auto">
            {hub.opportunities.map((o) => (
              <button key={o.id} type="button" onClick={() => setSelectedId(o.id)} className={`w-full text-left p-2.5 rounded-lg border transition-colors ${selected?.id === o.id ? 'border-[var(--wt-gold-border)] bg-[var(--wt-elevated)]' : 'border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)]'}`}>
                <div className="flex items-center justify-between gap-2"><span className="font-mono text-xs font-semibold text-[var(--wt-text)]">{o.symbol}</span><StatusTextBadge label={stageLabel(o.lifecycle.status)} tone={stageTone(o.lifecycle.status) as any} /></div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-0.5">{o.sectorName} · Score {o.score}</div>
                <div className="text-[10px] text-[var(--wt-muted)] mt-1 line-clamp-2">{o.thesis}</div>
              </button>
            ))}
            {hub.opportunities.length === 0 && <div className="p-3 text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA: tidak ada peluang terdeteksi.</div>}
          </div>
        </Panel>

        <Panel title={selected ? `${selected.symbol} — ${selected.name}` : 'Opportunity Detail'} subtitle={selected ? `ID: ${selected.id} · ${selected.sectorName} · Confidence ${selected.confidence}` : 'Pilih peluang'}>
          <div className="p-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {TABS.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
                <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${active ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'}`}>
                  <Icon className="w-3.5 h-3.5" />{t.label}
                </button>
              ); })}
            </div>

            {!selected && <div className="text-sm text-[var(--wt-muted)]">INSUFFICIENT DATA.</div>}

            {selected && tab === 'genealogy' && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Causal Genealogy Graph (evidence-labeled)</div>
                  <GenealogyGraph opp={selected} />
                  <div className="mt-2 text-[10px] text-[var(--wt-muted)]">Garis solid = bukti data tersedia. Garis putus-putus = hipotesis/proxy (butuh data tambahan).</div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {selected.genealogy.nodes.map((n) => (
                    <div key={n.id} className="rounded-lg border border-[var(--wt-border)] p-2.5">
                      <div className="flex items-center justify-between gap-2"><span className="text-[10px] font-mono text-[var(--wt-gold-text)]">{n.kind}</span><span className="text-[10px] text-[var(--wt-muted)]">{n.confidence}</span></div>
                      <div className="text-[11px] font-medium text-[var(--wt-text)] mt-1">{n.label}</div>
                      <div className="text-[10px] text-[var(--wt-muted)] mt-1">{n.detail}</div>
                      <div className="text-[10px] text-[var(--wt-muted)] mt-1">Evidence: {n.evidence}</div>
                    </div>
                  ))}
                </div>
                <Provenance source="Stocks + overview + deterministic engine" period="Latest snapshot" confidence={selected.confidence} />
              </div>
            )}

            {selected && tab === 'transmission' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <KpiMetric label="Direction" value={selected.transmission.direction} subValue="Arah dampak proxy" tone={selected.transmission.direction === 'POSITIVE' ? 'positive' : selected.transmission.direction === 'NEGATIVE' ? 'negative' : 'neutral'} />
                  <KpiMetric label="Magnitude" value={selected.transmission.magnitudeLabel} subValue="Berdasar pergerakan harga" />
                  <KpiMetric label="Sensitivity Score" value={selected.transmission.sensitivityScore == null ? 'INSUFFICIENT DATA' : String(selected.transmission.sensitivityScore)} subValue="Butuh data eksposur emiten" />
                  <KpiMetric label="Confidence" value={selected.transmission.confidence} subValue="Transmisi" />
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Mekanisme Transmisi</div>
                  <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">{selected.transmission.mechanism}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-positive)] mb-2">Beneficiaries (proxy)</div>{selected.transmission.beneficiaries.length ? selected.transmission.beneficiaries.map(b=><div key={b} className="text-[11px] text-[var(--wt-text)]">{b}</div>) : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA / tidak terdeteksi.</div>}</div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-negative)] mb-2">Vulnerable (proxy)</div>{selected.transmission.vulnerable.length ? selected.transmission.vulnerable.map(b=><div key={b} className="text-[11px] text-[var(--wt-text)]">{b}</div>) : <div className="text-[11px] text-[var(--wt-muted)]">INSUFFICIENT DATA / tidak terdeteksi.</div>}</div>
                </div>
                <Provenance source="Overview + price/fundamental snapshot" period="Latest" confidence={selected.transmission.confidence} note="Eksposur FX/biaya impor/utang valas per emiten: INSUFFICIENT DATA." />
              </div>
            )}

            {selected && tab === 'expectation' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <KpiMetric label="Gap Status" value={selected.expectationGap.gapLabel.replace(/_/g,' ')} subValue="Berdasar proxy transparan" tone={selected.expectationGap.gapLabel === 'EMERGING_DIVERGENCE' ? 'warning' : 'neutral'} />
                  <KpiMetric label="Consensus Available" value={selected.expectationGap.consensusAvailable ? 'YES' : 'NO'} subValue="Tidak dibuat sintetis" tone={selected.expectationGap.consensusAvailable ? 'positive' : 'warning'} />
                  <KpiMetric label="Confidence" value={selected.expectationGap.confidence} subValue="Expectation gap" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Market Expectation</div><p className="text-[12px] text-[var(--wt-muted)]">{selected.expectationGap.marketExpectationLabel}</p></div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-1">Fundamental Reality</div><p className="text-[12px] text-[var(--wt-muted)]">{selected.expectationGap.fundamentalRealityLabel}</p></div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Evidence</div>
                  {selected.expectationGap.evidence.map((e) => (<div key={e.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--wt-border)] last:border-b-0 text-[11px]"><span className="text-[var(--wt-muted)]">{e.label}</span><span className="font-mono text-[var(--wt-text)]">{e.value}</span></div>))}
                </div>
                <Provenance source="Price + fundamental snapshot (proxy)" period="Latest" confidence={selected.expectationGap.confidence} note="Price-implied/consensus expectation: INSUFFICIENT DATA (tidak disintesis)." />
              </div>
            )}

            {selected && tab === 'competition' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--wt-border)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Risk-Return Proxy Map</div>
                    <FinancialScatterChart
                      points={hub.opportunities.map((o) => ({ id: o.id, label: o.symbol, x: o.competition.downsideRiskProxyPct ?? 0, y: o.competition.expectedReturnProxyPct ?? 0, color: o.id === selected.id ? '#D4A24C' : undefined, group: o.sectorName }))}
                      xLabel="Downside proxy %"
                      yLabel="Return proxy %"
                      xSuffix="%"
                      ySuffix="%"
                      height={280}
                    />
                    <div className="text-[10px] text-[var(--wt-muted)] mt-1">Proxy relatif dari data snapshot; bukan prediksi return pasti.</div>
                  </div>
                  <div className="rounded-xl border border-[var(--wt-border)] p-3">
                    <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Capital Efficiency / Liquidity Ranking</div>
                    <FinancialBarChart categories={hub.opportunities.slice(0,8).map(o=>o.symbol)} series={[{name:'Capital Efficiency', values: hub.opportunities.slice(0,8).map(o=>o.competition.capitalEfficiencyScore), color:'#D4A24C'},{name:'Liquidity', values: hub.opportunities.slice(0,8).map(o=>o.competition.liquidityScore), color:'#3B82F6'}]} height={280} />
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                  <table className="w-full text-[11px]">
                    <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Opportunity</th><th className="text-right p-2">Score</th><th className="text-right p-2">Return Proxy</th><th className="text-right p-2">Downside Proxy</th><th className="text-right p-2">Capital Eff.</th><th className="text-right p-2">Liquidity</th><th className="text-left p-2">Confidence</th></tr></thead>
                    <tbody>{hub.opportunities.map((o)=>(<tr key={o.id} className={`border-b border-[var(--wt-border)] ${o.id===selected.id?'bg-[var(--wt-elevated)]':''}`}><td className="p-2 font-mono text-[var(--wt-text)]">{o.symbol}</td><td className="p-2 text-right font-mono">{o.score}</td><td className="p-2 text-right font-mono">{o.competition.expectedReturnProxyPct==null?'N/A':`${o.competition.expectedReturnProxyPct.toFixed(2)}%`}</td><td className="p-2 text-right font-mono">{o.competition.downsideRiskProxyPct==null?'N/A':`${o.competition.downsideRiskProxyPct.toFixed(2)}%`}</td><td className="p-2 text-right font-mono">{o.competition.capitalEfficiencyScore}</td><td className="p-2 text-right font-mono">{o.competition.liquidityScore}</td><td className="p-2 text-[var(--wt-muted)]">{o.competition.confidence}</td></tr>))}</tbody>
                  </table>
                </div>
                <Provenance source="Deterministic factor scores" period="Latest snapshot" confidence={selected.competition.confidence} note={selected.competition.opportunityCostNote} />
              </div>
            )}

            {selected && tab === 'lifecycle' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  <KpiMetric label="Status" value={stageLabel(selected.lifecycle.status)} subValue="Lifecycle saat ini" tone={stageTone(selected.lifecycle.status) as any} />
                  <KpiMetric label="Catalyst Progress" value={`${selected.lifecycle.catalystProgressPct}%`} subValue="Proxy dari score" />
                  <KpiMetric label="Confidence" value={selected.confidence} subValue="Opportunity record" />
                  <KpiMetric label="Last Updated" value={new Date(selected.lastUpdated).toLocaleDateString('id-ID')} subValue="Snapshot time" />
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Lifecycle Timeline</div>
                  <div className="space-y-2">
                    {selected.lifecycle.history.map((h, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="mt-0.5 w-6 h-6 rounded-full bg-[var(--wt-blue-soft)] border border-[var(--wt-gold-border)] flex items-center justify-center shrink-0"><CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-gold-text)]" /></div>
                        <div className="min-w-0"><div className="text-[11px] font-medium text-[var(--wt-text)]">{stageLabel(h.status)} <span className="text-[var(--wt-muted)] font-normal">· {new Date(h.at).toLocaleString('id-ID')}</span></div><div className="text-[10px] text-[var(--wt-muted)]">{h.reason}</div><div className="text-[10px] text-[var(--wt-muted)]">Evidence: {h.evidence}</div></div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-[var(--wt-border)] p-3">
                  <div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Invalidation Conditions / Monitoring</div>
                  <ul className="space-y-1.5">{selected.lifecycle.invalidationConditions.map((c, i) => <li key={i} className="text-[11px] text-[var(--wt-muted)] flex gap-2"><AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0 mt-0.5" />{c}</li>)}</ul>
                </div>
                <Provenance source="Rule-based lifecycle from deterministic scores + governance gate" period="Latest snapshot" confidence={selected.confidence} note="Status berubah berdasarkan aturan/bukti yang terlihat; bukan keputusan AI black-box." />
              </div>
            )}
          </div>
        </Panel>
      </div>
    </div>
  );
}
