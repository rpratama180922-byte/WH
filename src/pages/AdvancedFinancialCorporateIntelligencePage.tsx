import React, { useMemo, useState } from 'react';
import { AlertTriangle, Factory, GitBranch, ShieldAlert, Siren, Wallet } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { buildCorporateFinancialIntelligence } from '../lib/corporateFinancialIntelligence.ts';
import { Panel, KpiMetric, StatusTextBadge } from '../components/ui/TerminalPrimitives.tsx';

const PANELS = [
  { id: 'dependency', label: 'Supply Chain Dependency', icon: Factory },
  { id: 'propagation', label: 'Earnings Surprise Propagation', icon: GitBranch },
  { id: 'distress', label: 'Financial Distress Early Warning', icon: Siren },
  { id: 'anomaly', label: 'Accounting Anomaly / Red Flags', icon: ShieldAlert },
  { id: 'allocation', label: 'Capital Allocation Efficiency', icon: Wallet },
] as const;

export function AdvancedFinancialCorporateIntelligencePage({ symbol }: { symbol: string }) {
  const { stocks } = useTerminal();
  const [panel, setPanel] = useState<typeof PANELS[number]['id']>('dependency');
  const stock = useMemo(() => stocks.find((s) => s.symbol.toUpperCase() === symbol.toUpperCase()) ?? null, [stocks, symbol]);
  const data = useMemo(() => buildCorporateFinancialIntelligence({ symbol, stock, peers: stocks }), [symbol, stock, stocks]);

  const o = data.overview;
  const panelData = {
    dependency: data.dependency,
    propagation: data.propagation,
    distress: data.distress,
    anomaly: data.anomaly,
    allocation: data.capitalAllocation,
  }[panel];

  return (
    <div className="space-y-4" data-testid="advanced-financial-corporate-intelligence">
      <Panel title="Advanced Financial & Corporate Intelligence" subtitle={`Corporate Business Quality Intelligence Layer untuk ${symbol}. Evidence-based, no fabricated data.`}>
        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2.5">
            <KpiMetric label="Dependency Risk" value={o.dependencyRisk.score == null ? 'INSUFFICIENT' : o.dependencyRisk.score.toFixed(0)} subValue={o.dependencyRisk.label} tone="warning" />
            <KpiMetric label="Earnings Propagation" value={o.earningsPropagationExposure.score == null ? 'INSUFFICIENT' : o.earningsPropagationExposure.score.toFixed(0)} subValue={o.earningsPropagationExposure.label} tone="warning" />
            <KpiMetric label="Distress Risk" value={o.financialDistressRisk.score == null ? 'INSUFFICIENT' : o.financialDistressRisk.score.toFixed(0)} subValue={o.financialDistressRisk.label} tone={o.financialDistressRisk.label.includes('ELEVATED') ? 'negative' : 'warning'} />
            <KpiMetric label="Anomaly Risk" value={o.accountingAnomalyRisk.score == null ? 'INSUFFICIENT' : o.accountingAnomalyRisk.score.toFixed(0)} subValue={o.accountingAnomalyRisk.label} tone={o.accountingAnomalyRisk.score != null && o.accountingAnomalyRisk.score >= 20 ? 'negative' : 'warning'} />
            <KpiMetric label="Capital Allocation" value={o.capitalAllocationEfficiency.score == null ? 'INSUFFICIENT' : o.capitalAllocationEfficiency.score.toFixed(0)} subValue={o.capitalAllocationEfficiency.label} tone={o.capitalAllocationEfficiency.score != null && o.capitalAllocationEfficiency.score >= 60 ? 'positive' : 'warning'} />
          </div>
          <div className="text-[10px] text-[var(--wt-muted)]">Sumber: {data.provenance.source}. Metode: {data.provenance.method}. Periode: {data.provenance.period}. Confidence: {data.provenance.confidence}. Generated: {data.generatedAt}</div>
          <div className="rounded-xl border border-[var(--wt-warning)]/30 bg-[var(--wt-warning)]/5 p-3 text-[11px] text-[var(--wt-muted)] flex gap-2">
            <AlertTriangle className="w-4 h-4 text-[var(--wt-warning)] shrink-0 mt-0.5" />
            <div>Output adalah proxy/investigasi awal dari data snapshot yang tersedia. Model survival/anomaly ML/event-study penuh butuh dataset historis + validasi. Red flag bukan tuduhan manipulasi.</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {PANELS.map((p) => { const I = p.icon; const a = panel === p.id; return <button key={p.id} type="button" onClick={() => setPanel(p.id)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] ${a ? 'bg-[var(--wt-blue-soft)] border-[var(--wt-gold-border)] text-[var(--wt-text)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}><I className="w-3.5 h-3.5" />{p.label}</button>; })}
          </div>
        </div>
      </Panel>

      <Panel title={PANELS.find((p) => p.id === panel)?.label ?? 'Panel'} subtitle="Panel analitis (satu halaman, terpisah dari submodul existing).">
        <div className="p-4 space-y-3">
          <div className="rounded-xl border border-[var(--wt-border)] overflow-auto">
            <table className="w-full text-[11px]">
              <thead><tr className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]"><th className="p-2 text-left">Metric</th><th className="p-2 text-left">Value</th><th className="p-2 text-left">Evidence / Method</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>{panelData.items.map((r) => (<tr key={r.metric} className="border-b border-[var(--wt-border)]"><td className="p-2 text-[var(--wt-text)]">{r.metric}</td><td className="p-2 font-mono">{r.value}</td><td className="p-2 text-[var(--wt-muted)]">{r.evidence}</td><td className="p-2"><StatusTextBadge label={r.status} tone={r.status === 'OBSERVED' || r.status === 'CALCULATED' ? 'positive' : r.status === 'PROXY' ? 'warning' : 'neutral'} /></td></tr>))}</tbody>
            </table>
          </div>
          <div className="text-[11px] text-[var(--wt-muted)]">{panelData.note}</div>
        </div>
      </Panel>

      <Panel title="Corporate Business Quality Assessment" subtitle="Kesimpulan terintegrasi (facts / calculated / estimates / limitations).">
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="font-semibold text-[var(--wt-text)] mb-2">Observed Facts</div><ul className="space-y-1 text-[var(--wt-muted)]">{data.assessment.facts.map((x) => <li key={x}>• {x}</li>)}</ul></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="font-semibold text-[var(--wt-text)] mb-2">Calculated Metrics</div><ul className="space-y-1 text-[var(--wt-muted)]">{data.assessment.calculated.map((x) => <li key={x}>• {x}</li>)}</ul></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="font-semibold text-[var(--wt-text)] mb-2">Estimates / Needs Validation</div><ul className="space-y-1 text-[var(--wt-muted)]">{data.assessment.estimates.map((x) => <li key={x}>• {x}</li>)}</ul></div>
          <div className="rounded-xl border border-[var(--wt-border)] p-3"><div className="font-semibold text-[var(--wt-text)] mb-2">Limitations & Next Evidence</div><ul className="space-y-1 text-[var(--wt-muted)]">{data.assessment.limitations.map((x) => <li key={x}>• {x}</li>)}</ul><div className="mt-2 text-[var(--wt-text)]">Implication: <span className="text-[var(--wt-muted)]">{data.assessment.implication}</span></div></div>
        </div>
      </Panel>
    </div>
  );
}
