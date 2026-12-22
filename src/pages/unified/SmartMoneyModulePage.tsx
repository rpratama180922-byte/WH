import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ArrowUpRight } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { useQuantLab } from '../../context/QuantLabContext.tsx';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { ActivePortfolioSignalBridge } from '../../components/unified/ActivePortfolioSignalBridge.tsx';
import { SmartMoneyLabPage } from '../SmartMoneyLabPage.tsx';

const MODULE_04 = UNIFIED_MODULES[3];

export function SmartMoneyModulePage() {
  const { activeSymbol } = useQuantLab();

  const quickHandoffToolbar = (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        to={`/equity-research/workspace?symbol=${encodeURIComponent(activeSymbol)}`}
        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-medium text-[var(--wt-text)] hover:border-[var(--wt-blue-fill)] transition-colors"
      >
        <span>Riset {activeSymbol}</span>
        <ArrowUpRight className="w-3 h-3 text-[var(--wt-blue-text)]" />
      </Link>
      <Link
        to={`/decision-command/decision-hub?symbol=${encodeURIComponent(activeSymbol)}`}
        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-medium text-[var(--wt-text)] hover:border-[var(--wt-blue-fill)] transition-colors"
      >
        <span>Komite Keputusan</span>
        <ArrowUpRight className="w-3 h-3 text-[var(--wt-blue-text)]" />
      </Link>
    </div>
  );

  return (
    <ModuleWorkspaceShell
      module={MODULE_04}
      activeTab="lab"
      onSelectTab={() => {}}
      rightToolbar={quickHandoffToolbar}
    >
      <div className="space-y-3">
        <div className="wt-glass rounded-xl border border-amber-500/30 bg-amber-500/5 px-3.5 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11.5px] text-[var(--wt-muted)] leading-snug">
              <span className="font-semibold text-[var(--wt-text)]">Standar Integritas Mikrostruktur BEI:</span>{' '}
              Platform memisahkan secara eksplisit fakta bursa (<span className="font-mono text-emerald-400">VERIFIED DATA</span>),
              estimasi volume/harga (<span className="font-mono text-amber-400">PROXY</span>), indikasi (<span className="font-mono text-cyan-400">POTENTIAL</span>),
              hipotesis (<span className="font-mono text-violet-400">HYPOTHESIS</span>), dan data order-book/broker yang belum diunggah (<span className="font-mono text-rose-400">DATA NOT AVAILABLE</span>).
            </div>
          </div>
        </div>

        <ActivePortfolioSignalBridge mode="SMART_MONEY" />

        <SmartMoneyLabPage />

        <StockOpportunityPanel perspective="SMART_MONEY" limit={6} compact />
      </div>
    </ModuleWorkspaceShell>
  );
}
