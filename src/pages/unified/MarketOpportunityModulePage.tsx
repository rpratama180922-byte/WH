import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Globe, Filter, Layers, Coins, Bookmark, Building2, Radar, ShieldCheck } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { IssuerIntelligenceFeedPanel } from '../../components/unified/IssuerIntelligenceFeedPanel.tsx';
import { PeerComparisonPanel } from '../../components/unified/PeerComparisonPanel.tsx';
import { MarketsPage, StocksListPage } from '../MarketPages.tsx';
import { ScreenerPage } from '../ScreenerPage.tsx';
import { DividendsPage, SectorsPage } from '../DividendsAndSectorsPages.tsx';
import { WatchlistsPage } from '../WorkspaceToolsPages.tsx';
import { MarketOpportunityIntelligenceHubPage } from '../MarketOpportunityIntelligenceHubPage.tsx';
import { LiveIdxOrderBookWidget } from '../../components/market/LiveIdxOrderBookWidget.tsx';
import { EconomicOpportunityIntelligenceCenterPage } from '../EconomicOpportunityIntelligenceCenterPage.tsx';
import { CrossMarketIntelligenceCenterPage } from '../CrossMarketIntelligenceCenterPage.tsx';
import { MacroMarketTransmissionIntelligencePage } from '../MacroMarketTransmissionIntelligencePage.tsx';
import { InvestmentIntelligenceAccountabilityCenterPage } from '../InvestmentIntelligenceAccountabilityCenterPage.tsx';
import { MarketIntelligenceCommandOverview } from '../MarketIntelligenceCommandOverview.tsx';
import { buildMarketOpportunityDeckContext } from '../../lib/deckIntelligence/moduleContexts.ts';

const MODULE_01 = UNIFIED_MODULES[0];

export function MarketOpportunityModulePage({ initialTab }: { initialTab?: string } = {}) {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { overview, stocks } = useTerminal();

  const resolvedInitial = initialTab || paramTab || 'overview';
  const [activeTab, setActiveTab] = useState<string>(resolvedInitial);

  useEffect(() => {
    setActiveTab(initialTab || paramTab || 'overview');
  }, [initialTab, paramTab]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    navigate(nextTab === 'overview' ? '/market-opportunity' : `/market-opportunity/${nextTab}`);
  };

  const deckContext = useMemo(() => {
    const activeTabLabel = MODULE_01.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;
    return buildMarketOpportunityDeckContext({ activeTab, activeTabLabel, overview, stocks });
  }, [activeTab, overview, stocks]);

  return (
    <ModuleWorkspaceShell module={MODULE_01} activeTab={activeTab} onSelectTab={handleTabChange} deckContext={deckContext}>
      {activeTab === 'overview' && (
        <div className="space-y-3">
          <MarketIntelligenceCommandOverview />

          <StockOpportunityPanel perspective="MARKET_OPPORTUNITY" limit={9} compact />

          <IssuerIntelligenceFeedPanel
            title="Berita, Keterbukaan & Aksi Korporasi Terkini BEI"
            subtitle="Feed intelijen emiten hasil pengayaan lintas modul — langsung ke riset atau eksekusi transaksi."
            limit={9}
            compact
            sourceLabel="Radar Pasar BEI"
          />

          <PeerComparisonPanel title="Perbandingan Emiten BEI Berdampingan" />

          <LiveIdxOrderBookWidget />

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
            {[
              { id: 'hub', label: 'Hub Peluang Pasar', icon: Radar },
              { id: 'economic-intelligence', label: 'Pusat Intelijen Ekonomi', icon: Globe },
              { id: 'cross-market-intelligence', label: 'Intelijen Lintas Pasar', icon: Radar },
              { id: 'macro-transmission', label: 'Transmisi Makro', icon: Radar },
              { id: 'accountability-center', label: 'Pusat Akuntabilitas', icon: ShieldCheck },
              { id: 'markets', label: 'Pasar & Peta Panas', icon: Globe },
              { id: 'stocks', label: 'Direktori Tbk', icon: Building2 },
              { id: 'screener', label: 'Screener Multi-Faktor', icon: Filter },
              { id: 'sectors', label: 'Rotasi Sektor IDX-IC', icon: Layers },
              { id: 'dividends', label: 'Dividen & Aksi', icon: Coins },
              { id: 'watchlists', label: 'Watchlist & Alert', icon: Bookmark },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id)}
                  className="wt-bento-tile p-2.5 text-left flex items-center gap-2"
                >
                  <span className="w-7 h-7 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-cyan)]/25 flex items-center justify-center shrink-0">
                    <Icon className="w-3.5 h-3.5 text-[var(--wt-blue-text)]" />
                  </span>
                  <span className="text-[11.5px] font-medium text-[var(--wt-text)] leading-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'hub' && <MarketOpportunityIntelligenceHubPage />}
      {activeTab === 'economic-intelligence' && <EconomicOpportunityIntelligenceCenterPage />}
      {activeTab === 'cross-market-intelligence' && <CrossMarketIntelligenceCenterPage />}
      {activeTab === 'macro-transmission' && <MacroMarketTransmissionIntelligencePage />}
      {activeTab === 'accountability-center' && <InvestmentIntelligenceAccountabilityCenterPage />}
      {activeTab === 'markets' && <MarketsPage />}
      {activeTab === 'stocks' && <StocksListPage />}
      {activeTab === 'screener' && <ScreenerPage />}
      {activeTab === 'sectors' && <SectorsPage />}
      {activeTab === 'dividends' && <DividendsPage />}
      {activeTab === 'watchlists' && <WatchlistsPage />}
    </ModuleWorkspaceShell>
  );
}
