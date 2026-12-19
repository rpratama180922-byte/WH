import React, { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, Factory, Landmark, LineChart, Newspaper } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { buildEconomicOpportunityIntelligence } from '../lib/economicOpportunityIntelligence.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart } from '../components/charts/index.ts';

const TABS = [
  { id:'policy', label:'Policy-to-Market Impact Radar', icon: Landmark },
  { id:'commodity', label:'Commodity-to-Earnings Transmission', icon: BarChart3 },
  { id:'expectation', label:'Market Expectation Decomposition', icon: LineChart },
  { id:'bottleneck', label:'Economic Bottleneck Detector', icon: Factory },
  { id:'narrative', label:'Market Narrative Diffusion Tracker', icon: Newspaper },
] as const;

export function EconomicOpportunityIntelligenceCenterPage() {
  const { stocks, overview } = useTerminal();
  const [tab, setTab] = useState<typeof TABS[number]['id']>('policy');
  const data = useMemo(() => buildEconomicOpportunityIntelligence({ stocks, overview }), [stocks, overview]);
  const o = data.overview;

  return (
    <div className="space-y-4" data-testid="economic-opportunity-intelligence-center">
      <Panel title="Economic Opportunity Intelligence Center" subtitle="Economic intelligence workspace untuk perubahan ekonomi, transmisi dampak, ekspektasi pasar, bottleneck, dan narasi investasi. (Satu halaman, evidence-based)">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Economic Opportunity Score" value={o.economicOpportunityScore == null ? 'INSUFFICIENT DATA' : o.economicOpportunityScore.toFixed(1)} subValue="Proxy dari konteks pasar" />
            <KpiMetric label="Policy Impact Exposure" value={String(o.policyImpactExposure)} subValue="Butuh feed kebijakan" tone="warning" />
            <KpiMetric label="Commodity Sensitivity" value={String(o.commoditySensitivityExposure)} subValue="Butuh feed komoditas" tone="warning" />
            <KpiMetric label="Market Expectation Gap" value={String(o.marketExpectationGap)} subValue="Butuh consensus/forward" tone="warning" />
            <KpiMetric label="Bottleneck / Narrative" value={String(o.industryBottleneckRisk)} subValue={`Narrative: ${o.narrativeMomentum}`} tone="warning" />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Emerging Themes (proxy)</div><div className="flex flex-wrap gap-2">{o.emergingThemes.map((t)=>(<span key={t} className="px-2 py-1 rounded-md bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[10px] text-[var(--wt-muted)]">{t}</span>))}</div></div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-positive)] mb-2">Potential Beneficiaries (proxy)</div>{o.beneficiaryIssuers.map((x)=>(<div key={x.symbol} className="text-[11px] text-[var(--wt-muted)]"><span className="font-mono text-[var(--wt-text)]">{x.symbol}</span> · {x.reason}</div>))}</div>
            <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-negative)] mb-2">Vulnerable / Watchlist</div>{o.vulnerableIssuers.map((x)=>(<div key={x.symbol} className="text-[11px] text-[var(--wt-muted)]"><span className="font-mono text-[var(--wt-text)]">{x.symbol}</span> · {x.reason}</div>))}<div className="mt-2 text-[10px] text-[var(--wt-warning)]">Uncertainty: {o.uncertaintyWatchlist.join('; ')}</div></div>
          </div>
          <div className="flex flex-wrap gap-2">{TABS.map((t)=>{const Icon=t.icon; const active=tab===t.id; return <button key={t.id} type="button" onClick={()=>setTab(t.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-medium ${active?'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]':'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'}`}><Icon className="w-3.5 h-3.5"/>{t.label}</button>;})}</div>
          <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {data.provenance.source} · Metode: {data.provenance.method} · Periode: {data.provenance.period} · {data.generatedAt}</div>
        </div>
      </Panel>

      <Panel title={TABS.find(t=>t.id===tab)?.label ?? 'Workspace'} subtitle="Workspace analitis dalam satu halaman (tidak ada menu terpisah).">
        <div className="p-4 space-y-3">
          {tab==='policy' && (
            <div className="space-y-3">
              <StatusTextBadge label={data.workspaces.policyRadar.status} tone="warning" />
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.policyRadar.note}</div>
              <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)] mb-2">Framework transmisi (siap diisi saat data kebijakan tersedia)</div><div className="flex flex-wrap gap-2">{data.workspaces.policyRadar.sampleFramework.map((s,i)=>(<span key={s} className="text-[10px] px-2 py-1 rounded-md bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-muted)]">{i+1}. {s}</span>))}</div></div>
              <div className="text-[11px] text-[var(--wt-warning)] flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />Kebijakan draft/wacana/rumor tidak boleh diperlakukan sebagai fakta. Status kebijakan wajib ditampilkan saat feed terhubung.</div>
            </div>
          )}
          {tab==='commodity' && (
            <div className="space-y-3">
              <StatusTextBadge label={data.workspaces.commodityTransmission.status} tone="warning" />
              <div className="text-[11px] text-[var(--wt-muted)]">Makro proxy: USD/IDR {data.workspaces.commodityTransmission.macro.usdIdr ?? 'INSUFFICIENT DATA'} · IHSG change {data.workspaces.commodityTransmission.macro.ihsgChangePct ?? 'INSUFFICIENT DATA'}%</div>
              <FinancialBarChart categories={data.workspaces.commodityTransmission.sectorSensitivity.map(s=>s.sector)} series={[{name:'Avg Change % (proxy)', values:data.workspaces.commodityTransmission.sectorSensitivity.map(s=>Number(s.avgChangePct.toFixed(2))), color:'#D4A24C'}]} height={280} />
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto"><table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Sector</th><th className="text-right p-2">Issuers</th><th className="text-right p-2">Avg Change</th><th className="text-right p-2">Avg DER</th><th className="text-right p-2">Avg ROE</th><th className="text-left p-2">Note</th></tr></thead><tbody>{data.workspaces.commodityTransmission.sectorSensitivity.map(r=>(<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-right font-mono">{r.issuers}</td><td className="p-2 text-right font-mono">{r.avgChangePct.toFixed(2)}%</td><td className="p-2 text-right font-mono">{r.avgDer?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.avgRoe?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-[var(--wt-muted)]">{r.note}</td></tr>))}</tbody></table></div>
              <div className="text-[10px] text-[var(--wt-muted)]">Sensitivitas komoditas→laba per emiten (volume/realized price/royalty/hedging/biaya) butuh data komoditas + laporan segmen. Tidak difabrikasi.</div>
            </div>
          )}
          {tab==='expectation' && (
            <div className="space-y-3">
              <StatusTextBadge label={data.workspaces.expectationDecomposition.status} tone="warning" />
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.expectationDecomposition.note}</div>
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto"><table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Symbol</th><th className="text-right p-2">PER</th><th className="text-right p-2">PBV</th><th className="text-right p-2">ROE%</th><th className="text-right p-2">Change%</th></tr></thead><tbody>{data.workspaces.expectationDecomposition.valuationProxy.map(r=>(<tr key={r.symbol} className="border-b border-[var(--wt-border)]"><td className="p-2 font-mono">{r.symbol}</td><td className="p-2 text-right font-mono">{r.per?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.pbv?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.roePct?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.changePct?.toFixed(2) ?? 'N/A'}</td></tr>))}</tbody></table></div>
            </div>
          )}
          {tab==='bottleneck' && (
            <div className="space-y-3">
              <StatusTextBadge label={data.workspaces.bottleneck.status} tone="warning" />
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.bottleneck.note}</div>
              <div className="rounded-xl border border-[var(--wt-border)] p-3 text-[11px] text-[var(--wt-muted)]">Framework siap: Demand Growth → Supply Capacity → Structural Constraints → Bottleneck → Company Exposure → Financial Consequences. Butuh dataset kapasitas/utilisasi/lead-time/impor.</div>
            </div>
          )}
          {tab==='narrative' && (
            <div className="space-y-3">
              <StatusTextBadge label={data.workspaces.narrative.status} tone="warning" />
              <div className="text-[12px] text-[var(--wt-muted)]">{data.workspaces.narrative.note}</div>
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto"><table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="text-left p-2">Sector</th><th className="text-right p-2">Avg Change%</th><th className="text-left p-2">Momentum Proxy</th></tr></thead><tbody>{data.workspaces.narrative.sectorMomentumProxy.map(r=>(<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-right font-mono">{r.avgChangePct.toFixed(2)}%</td><td className="p-2">{r.signal}</td></tr>))}</tbody></table></div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
