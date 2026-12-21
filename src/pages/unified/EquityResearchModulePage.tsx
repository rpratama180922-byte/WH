import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Building2, Calculator, Dna, FileSpreadsheet, Microscope, Network } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { useQuantLab } from '../../context/QuantLabContext.tsx';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { StockDetailPage } from '../MarketPages.tsx';
import { ValuationPage, ResearchPage } from '../ResearchAndValuationPages.tsx';
import { ResearchWorkbenchPage } from '../ResearchWorkbenchPage.tsx';
import { CompanyIntelligenceProfilePage } from '../CompanyIntelligenceProfilePage.tsx';
import { AdvancedFinancialCorporateIntelligencePage } from '../AdvancedFinancialCorporateIntelligencePage.tsx';
import { FinancialDnaEconomicRealityIntelligencePage } from '../FinancialDnaEconomicRealityIntelligencePage.tsx';
import { CorporateIntelligenceThesisMonitoringPage } from '../CorporateIntelligenceThesisMonitoringPage.tsx';
import { buildEquityResearchDeckContext } from '../../lib/deckIntelligence/moduleContexts.ts';

const MODULE_02 = UNIFIED_MODULES[1];

export function EquityResearchModulePage({
  initialTab,
  symbolOverride,
}: {
  initialTab?: string;
  symbolOverride?: string;
} = {}) {
  const { tab: paramTab, symbol: paramSymbol } = useParams<{ tab?: string; symbol?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { stocks } = useTerminal();
  const { activeSymbol, setActiveSymbol } = useQuantLab();

  const resolvedTab = initialTab || paramTab || 'workspace';
  const [activeTab, setActiveTab] = useState<string>(resolvedTab);

  const urlSymbol = (symbolOverride || paramSymbol || searchParams.get('symbol') || activeSymbol || 'BBCA')
    .toUpperCase()
    .replace(/\.JK$/i, '');

  useEffect(() => {
    setActiveTab(initialTab || paramTab || 'workspace');
  }, [initialTab, paramTab]);

  useEffect(() => {
    if (urlSymbol && urlSymbol !== activeSymbol) {
      setActiveSymbol(urlSymbol);
    }
  }, [urlSymbol, activeSymbol, setActiveSymbol]);

  const handleSymbolChange = (nextSym: string) => {
    const clean = nextSym.toUpperCase().replace(/\.JK$/i, '');
    setActiveSymbol(clean);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('symbol', clean);
    setSearchParams(nextParams, { replace: true });
  };

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    const symQuery = urlSymbol ? `?symbol=${encodeURIComponent(urlSymbol)}` : '';
    navigate(nextTab === 'workspace' ? `/equity-research${symQuery}` : `/equity-research/${nextTab}${symQuery}`);
  };

  const tickerToolbar = (
    <div className="flex items-center gap-2">
      <label htmlFor="er-active-symbol" className="text-[11px] font-mono text-[var(--wt-muted)]">
        Workspace Emiten:
      </label>
      <select
        id="er-active-symbol"
        value={urlSymbol}
        onChange={(e) => handleSymbolChange(e.target.value)}
        className="wt-input !py-1 !px-2.5 !text-xs font-mono min-w-[130px]"
      >
        {stocks.slice(0, 120).map((s) => (
          <option key={s.symbol} value={s.symbol}>
            {s.symbol} — {s.name.slice(0, 26)}
          </option>
        ))}
        {!stocks.some((s) => s.symbol === urlSymbol) && <option value={urlSymbol}>{urlSymbol}</option>}
      </select>
    </div>
  );

  const selected = stocks.find((s) => s.symbol.toUpperCase() === urlSymbol);
  const activeTabLabel = MODULE_02.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;
  const deckContext = buildEquityResearchDeckContext({
    activeTab,
    activeTabLabel,
    symbol: urlSymbol,
    stock: selected as any,
  });

  return (
    <ModuleWorkspaceShell
      module={MODULE_02}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      rightToolbar={tickerToolbar}
      deckContext={deckContext}
    >
      {activeTab === 'workspace' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { id: 'workspace', label: `Ringkasan Emiten 360 (${urlSymbol})`, sub: 'Profil, rasio, laporan & tesis', icon: Building2 },
              { id: 'intelligence', label: 'Intelijen Perusahaan', sub: 'DNA bisnis, kualitas laba, valuasi & tesis terpadu', icon: Microscope },
              { id: 'corporate-intelligence', label: 'Intelijen Finansial Lanjutan', sub: 'Ketergantungan, distres, anomali & alokasi modal', icon: Microscope },
              { id: 'financial-dna', label: 'DNA Finansial & Realitas Ekonomi', sub: 'Sidik jari DNA, realitas ekonomi & konsumsi modal', icon: Dna },
              { id: 'corporate-thesis', label: 'Relasi Korporasi & Tesis', sub: 'Relasi korporasi, arkeologi sinyal, narasi & tesis', icon: Network },
              { id: 'valuation', label: 'Studio Valuasi', sub: 'DCF, DDM, APV, RI, Graham & Sensitivitas', icon: Calculator },
              { id: 'statements', label: 'Fundamental & Moat', sub: 'Kualitas laba, Piotroski/Beneish & AI Narasi', icon: FileSpreadsheet },
              { id: 'workbench', label: 'Meja Kerja 20-Modul', sub: 'Segmen, katalis, bukti & debat Bull/Bear', icon: Microscope },
            ].map((card) => {
              const Icon = card.icon;
              const isAct = activeTab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleTabChange(card.id)}
                  className={`wt-bento-tile wt-bento-rim-cyan p-3.5 text-left transition-all flex items-start gap-2.5 ${
                    isAct
                      ? 'border-[var(--wt-blue-text)]/55 bg-[var(--wt-blue-soft)]'
                      : 'hover:border-[var(--wt-blue-text)]/40'
                  }`}
                >
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 text-[var(--wt-blue-text)]">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--wt-text)]">{card.label}</div>
                    <div className="text-[11px] text-[var(--wt-muted)] leading-snug mt-0.5">{card.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>

          <StockDetailPage symbol={urlSymbol} />

          <StockOpportunityPanel
            perspective="EQUITY_RESEARCH"
            limit={6}
            compact
            onSelectSymbol={(sym) => handleSymbolChange(sym)}
          />
        </div>
      )}

      {activeTab === 'intelligence' && <CompanyIntelligenceProfilePage symbol={urlSymbol} />}
      {activeTab === 'corporate-intelligence' && <AdvancedFinancialCorporateIntelligencePage symbol={urlSymbol} />}
      {activeTab === 'financial-dna' && <FinancialDnaEconomicRealityIntelligencePage symbol={urlSymbol} />}
      {activeTab === 'corporate-thesis' && <CorporateIntelligenceThesisMonitoringPage symbol={urlSymbol} />}
      {activeTab === 'valuation' && <ValuationPage />}
      {activeTab === 'statements' && <ResearchPage />}
      {activeTab === 'workbench' && <ResearchWorkbenchPage />}
    </ModuleWorkspaceShell>
  );
}
