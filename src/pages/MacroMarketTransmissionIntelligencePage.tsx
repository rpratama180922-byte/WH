import React, { useMemo, useState } from 'react';
import { Activity, Cable, Droplets, GitBranch, Globe2 } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { buildMacroMarketTransmission } from '../lib/macroMarketTransmission.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';

const ENGINES = [
  { id: 'macro', label: 'Macro-to-Equity Transmission', icon: Globe2 },
  { id: 'dislocation', label: 'Cross-Asset Dislocation', icon: Cable },
  { id: 'catalyst', label: 'Catalyst-to-Industry Propagation', icon: GitBranch },
  { id: 'liquidity', label: 'Market Liquidity Regime', icon: Droplets },
] as const;

export function MacroMarketTransmissionIntelligencePage() {
  const { stocks, overview } = useTerminal();
  const [engine, setEngine] = useState<typeof ENGINES[number]['id']>('macro');
  const d = useMemo(() => buildMacroMarketTransmission({ stocks, overview }), [stocks, overview]);
  const o = d.overview;

  return (
    <div className="space-y-4" data-testid="macro-market-transmission-intelligence">
      <Panel title="Macro & Market Transmission Intelligence" subtitle="Satu halaman terpadu M01: macro transmission, cross-asset dislocation, catalyst propagation, liquidity regime. (Orkestrasi terintegrasi; tanpa duplikasi engine existing).">
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Global Macro Regime" value={o.globalMacroRegime} subValue="Feed makro global belum terhubung" tone="warning" />
            <KpiMetric label="Indonesia Macro Regime" value={o.indonesiaMacroRegime} subValue="Proxy dari IHSG snapshot" tone="warning" />
            <KpiMetric label="Dislocations" value={String(o.crossAssetDislocations)} subValue="Butuh histori residual/cointegration" tone="warning" />
            <KpiMetric label="Active Catalysts" value={String(o.activeCatalysts)} subValue="Butuh feed event terverifikasi" tone="warning" />
            <KpiMetric label="Liquidity Condition" value={o.liquidityCondition} subValue="Bukan data depth aktual" tone="warning" />
          </div>
          <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {d.provenance.source} | Metode: {d.provenance.method} | Periode: {d.provenance.period} | {d.generatedAt}</div>
          <div className="flex flex-wrap gap-2">{d.guards.map((g) => <StatusTextBadge key={g} label={g} tone="warning" />)}</div>
          <div className="flex flex-wrap gap-2">{ENGINES.map((e) => { const I=e.icon; const a=engine===e.id; return <button key={e.id} type="button" onClick={()=>setEngine(e.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] ${a?'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]':'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}><I className="w-3.5 h-3.5"/>{e.label}</button>; })}</div>
        </div>
      </Panel>

      <Panel title={ENGINES.find(e=>e.id===engine)?.label ?? 'Engine'} subtitle="Area kerja internal (satu halaman).">
        <div className="p-4 overflow-auto">
          {engine === 'macro' && (
            <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sector</th><th className="p-2 text-left">Macro Driver</th><th className="p-2 text-left">Observed Proxy</th><th className="p-2 text-left">Transmission Path</th><th className="p-2 text-left">Confidence</th></tr></thead>
              <tbody>{d.macroTransmission.map((r)=>(<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2 text-[var(--wt-muted)]">{r.macroDriver}</td><td className="p-2 font-mono">{r.observedProxy}</td><td className="p-2 text-[var(--wt-muted)]">{r.transmission}</td><td className="p-2">{r.confidence}</td></tr>))}</tbody></table>
          )}
          {engine === 'dislocation' && (
            <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Asset Pair</th><th className="p-2 text-left">Relation / Spread</th><th className="p-2 text-left">Z-Score</th><th className="p-2 text-left">Hedge Ratio</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>{d.dislocations.map((r)=>(<tr key={r.pair} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.pair}</td><td className="p-2 font-mono">{r.relation}</td><td className="p-2">{r.zScore}</td><td className="p-2">{r.hedgeRatio}</td><td className="p-2"><StatusTextBadge label={r.status} tone="warning" /></td></tr>))}</tbody></table>
          )}
          {engine === 'catalyst' && (
            <div className="space-y-2">{d.catalysts.map((c, i)=>(<div key={i} className="rounded-xl border border-[var(--wt-border)] p-3"><div className="text-xs font-semibold text-[var(--wt-text)]">{c.catalyst}</div><div className="text-[11px] text-[var(--wt-muted)] mt-1">Source: {c.source} | Confidence: {c.confidence}</div><div className="text-[11px] text-[var(--wt-muted)] mt-1">Mechanism: {c.mechanism}</div><div className="text-[11px] text-[var(--wt-muted)] mt-1">Impacted sectors (proxy): {c.impacted}</div></div>))}<div className="text-[11px] text-[var(--wt-muted)]">Gunakan Economic Intel / Opportunity Hub existing untuk konteks tambahan; tidak ada event/katalis palsu.</div></div>
          )}
          {engine === 'liquidity' && (
            <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Sector</th><th className="p-2 text-left">Metric</th><th className="p-2 text-left">Value</th><th className="p-2 text-left">Regime</th><th className="p-2 text-left">Note</th></tr></thead>
              <tbody>{d.liquidity.map((r)=>(<tr key={r.sector} className="border-b border-[var(--wt-border)]"><td className="p-2">{r.sector}</td><td className="p-2">{r.metric}</td><td className="p-2 font-mono">{r.value}</td><td className="p-2"><StatusTextBadge label={r.regime} tone="warning" /></td><td className="p-2 text-[var(--wt-muted)]">{r.note}</td></tr>))}</tbody></table>
          )}
        </div>
      </Panel>

      <Panel title="Integrated Market Opportunity Assessment" subtitle="Gabungan transparan (tanpa skor opaq). Bukan sinyal beli/jual otomatis.">
        <div className="p-4 overflow-auto">
          <table className="w-full text-[11px]"><thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Symbol</th><th className="p-2 text-left">Sector</th><th className="p-2 text-left">Macro Transmission</th><th className="p-2 text-left">Catalyst</th><th className="p-2 text-left">Dislocation</th><th className="p-2 text-left">Liquidity</th><th className="p-2 text-left">Valuation</th><th className="p-2 text-right">Priority (proxy)</th><th className="p-2 text-left">Confidence</th></tr></thead>
            <tbody>{d.integrated.map((r)=>(<tr key={r.symbol} className="border-b border-[var(--wt-border)]"><td className="p-2 font-mono">{r.symbol}</td><td className="p-2">{r.sector}</td><td className="p-2">{r.macroTransmission}</td><td className="p-2">{r.catalyst}</td><td className="p-2">{r.dislocation}</td><td className="p-2">{r.liquidity}</td><td className="p-2">{r.valuationImplication}</td><td className="p-2 text-right font-mono">{r.researchPriority.toFixed(1)}</td><td className="p-2">{r.confidence}</td></tr>))}</tbody></table>
          <div className="mt-3 text-[10px] text-[var(--wt-muted)]">Evidence/provenance: {d.provenance.source}. Gunakan Cross-Market Intel / Economic Intel / Opportunity Hub untuk detail engine existing; halaman ini mengorkestrasi tampilan lintas-engine tanpa membuat pipeline data palsu.</div>
        </div>
      </Panel>
    </div>
  );
}
