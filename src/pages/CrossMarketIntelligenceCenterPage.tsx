import React, { useMemo, useState } from 'react';
import { Activity, ArrowRightLeft, BadgeDollarSign, Radar } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { buildCrossMarketIntelligence } from '../lib/crossMarketIntelligence.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';
import { FinancialBarChart } from '../components/charts/index.ts';

const SECTIONS = [
  { id:'leadlag', label:'Cross-Asset Lead-Lag', icon: Radar },
  { id:'mispricing', label:'Mispricing Radar', icon: BadgeDollarSign },
  { id:'migration', label:'Capital Migration', icon: ArrowRightLeft },
  { id:'surprise', label:'Expectation Surprise', icon: Activity },
] as const;

export function CrossMarketIntelligenceCenterPage() {
  const { stocks, overview } = useTerminal();
  const [section, setSection] = useState<typeof SECTIONS[number]['id']>('leadlag');
  const d = useMemo(() => buildCrossMarketIntelligence({ stocks, overview }), [stocks, overview]);
  const o = d.overview;

  return (
    <div className="space-y-4" data-testid="cross-market-intelligence-center">
      <Panel title="Cross-Market Intelligence Center" subtitle="Lintas pasar M01: lead-lag, mispricing, capital migration, surprise — satu halaman terpadu, evidence-based.">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
            <KpiMetric label="Relationships" value={String(o.activeRelationships)} subValue="Proxy relationships" />
            <KpiMetric label="Significant Lead-Lag" value={String(o.significantLeadLag)} subValue="Butuh time-series eksternal" tone="warning" />
            <KpiMetric label="Mispricing Candidates" value={String(o.highConfidenceMispricing)} subValue="Potential undervaluation proxy" />
            <KpiMetric label="Inflow Sectors" value={String(o.capitalInflowSectors)} subValue="Activity proxy" />
            <KpiMetric label="Outflow Sectors" value={String(o.capitalOutflowSectors)} subValue="Activity proxy" />
            <KpiMetric label="Active Surprises" value={String(o.activeSurprises)} subValue="Consensus unavailable" tone="warning" />
            <KpiMetric label="High Sensitivity" value={String(o.highSensitivityStocks)} subValue="Insufficient sample" tone="warning" />
            <KpiMetric label="Validated Alpha" value={String(o.validatedAlpha)} subValue="No out-of-sample validation" tone="warning" />
          </div>
          <div className="text-[10px] text-[var(--wt-muted)]">Data status: Local market {o.dataStatus.localMarketData} · External feeds {o.dataStatus.externalFeeds} · Consensus {o.dataStatus.consensus} · Broker flow {o.dataStatus.brokerFlow}. Metode/proxy dibatasi data nyata; tidak ada angka simulasi.</div>
          <div className="flex flex-wrap gap-2">{SECTIONS.map(s=>{const I=s.icon; const a=section===s.id; return <button key={s.id} type="button" onClick={()=>setSection(s.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] ${a?'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]':'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}><I className="w-3.5 h-3.5"/>{s.label}</button>;})}</div>
        </div>
      </Panel>

      <Panel title={SECTIONS.find(s=>s.id===section)?.label ?? ''} subtitle="Section analitis (satu halaman).">
        <div className="p-4 space-y-3">
          {section==='leadlag' && (
            <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
              <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Source</th><th className="p-2 text-left">Target</th><th className="p-2 text-right">Corr (proxy)</th><th className="p-2 text-left">Lag</th><th className="p-2 text-left">Granger</th><th className="p-2 text-left">TE</th><th className="p-2 text-left">Confidence</th><th className="p-2 text-left">Evidence</th></tr></thead>
                <tbody>{d.leadLag.map((r,i)=>(<tr key={i} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.source}</td><td className="p-2">{r.target}</td><td className="p-2 text-right font-mono">{r.correlation==null?'N/A':r.correlation.toFixed(2)}</td><td className="p-2">{r.optimalLag}</td><td className="p-2">{r.granger}</td><td className="p-2">{r.transferEntropy}</td><td className="p-2">{r.confidence}</td><td className="p-2 text-[var(--wt-muted)]">{r.evidence}</td></tr>))}</tbody></table>
            </div>
          )}
          {section==='mispricing' && (
            <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
              <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-right">PER</th><th className="p-2 text-right">PBV</th><th className="p-2 text-right">PER Gap%</th><th className="p-2 text-right">ROE%</th><th className="p-2 text-left">Value Trap</th><th className="p-2 text-left">Class</th><th className="p-2 text-right">Score</th></tr></thead>
                <tbody>{d.mispricing.map((r)=>(<tr key={r.symbol} className="border-b border-[var(--wt-border)]"><td className="p-2 font-mono">{r.symbol}</td><td className="p-2">{r.sector}</td><td className="p-2 text-right font-mono">{r.per?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.pbv?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.perGapPct?.toFixed(1) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.roePct?.toFixed(1) ?? 'N/A'}</td><td className="p-2">{r.valueTrapRisk}</td><td className="p-2">{r.classification}</td><td className="p-2 text-right font-mono">{r.opportunityScore?.toFixed(1) ?? 'N/A'}</td></tr>))}</tbody></table>
            </div>
          )}
          {section==='migration' && (
            <>
              <FinancialBarChart categories={d.migration.slice(0,8).map(m=>m.sector)} series={[{name:'Activity Share %', values:d.migration.slice(0,8).map(m=>Number((m.activitySharePct??0).toFixed(2))), color:'#D4A24C'},{name:'Avg Change %', values:d.migration.slice(0,8).map(m=>Number((m.avgChangePct??0).toFixed(2))), color:'#3B82F6'}]} height={280} />
              <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
                <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sector</th><th className="p-2 text-right">Activity Share%</th><th className="p-2 text-right">Avg Change%</th><th className="p-2 text-right">Breadth Up%</th><th className="p-2 text-left">Persistence</th><th className="p-2 text-left">Class</th></tr></thead>
                  <tbody>{d.migration.map((r)=>(<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-right font-mono">{r.activitySharePct?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.avgChangePct?.toFixed(2) ?? 'N/A'}</td><td className="p-2 text-right font-mono">{r.breadthUpPct?.toFixed(1) ?? 'N/A'}</td><td className="p-2">{r.persistence}</td><td className="p-2">{r.classification}</td></tr>))}</tbody></table>
              </div>
            </>
          )}
          {section==='surprise' && (
            <div className="space-y-2">
              {d.surprises.map((s,i)=>(<div key={i} className="rounded-xl border border-[var(--wt-border)] p-3"><div className="flex items-center justify-between gap-2"><div className="text-xs font-semibold text-[var(--wt-text)]">{s.event}</div><StatusTextBadge label={s.confidence} tone="warning" /></div><div className="text-[11px] text-[var(--wt-muted)] mt-1">Actual: {String(s.actual ?? 'N/A')} · Consensus: {s.consensus} · Surprise: {s.surprise}</div><div className="text-[10px] text-[var(--wt-muted)] mt-1">{s.note}</div></div>))}
              <div className="text-[11px] text-[var(--wt-muted)]">Event-study/sensitivity penuh butuh data consensus + timestamp publikasi + histori return around event. Tidak difabrikasi.</div>
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Integrated Alpha Opportunity Board" subtitle="Gabungan bukti 4 engine (proxy, transparan). Bukan sinyal beli/jual otomatis.">
        <div className="p-4 overflow-auto">
          <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-left">External Driver</th><th className="p-2 text-left">Mispricing</th><th className="p-2 text-left">Capital Migration</th><th className="p-2 text-left">Surprise Sensitivity</th><th className="p-2 text-right">Score</th><th className="p-2 text-left">Confidence</th><th className="p-2 text-left">Why Now / Risk</th></tr></thead>
            <tbody>{d.unified.map((r)=>(<tr key={r.symbol} className="border-b border-[var(--wt-border)] align-top"><td className="p-2 font-mono">{r.symbol}</td><td className="p-2">{r.sector}</td><td className="p-2">{r.externalDriver}</td><td className="p-2">{r.mispricing}</td><td className="p-2">{r.capitalMigration}</td><td className="p-2">{r.surpriseSensitivity}</td><td className="p-2 text-right font-mono">{r.combinedScore?.toFixed(1) ?? 'N/A'}</td><td className="p-2">{r.confidence}</td><td className="p-2 text-[var(--wt-muted)]">{r.whyNow} Risiko: {r.mainRisk}</td></tr>))}</tbody></table>
        </div>
      </Panel>
    </div>
  );
}
