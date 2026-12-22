import React, { Suspense, useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Globe, Filter, Layers, Coins, Bookmark, Building2, Radar, ShieldCheck } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { lazyWithRetry } from '../../lib/lazyWithRetry.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { TableSkeleton } from '../../components/ui/TerminalPrimitives.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { IssuerIntelligenceFeedPanel } from '../../components/unified/IssuerIntelligenceFeedPanel.tsx';
import { PeerComparisonPanel } from '../../components/unified/PeerComparisonPanel.tsx';
import { LiveIdxOrderBookWidget } from '../../components/market/LiveIdxOrderBookWidget.tsx';
import { MorningMarketBriefingCard } from '../../components/market/MorningMarketBriefingCard.tsx';
import { MarketIntelligenceCommandOverview } from '../MarketIntelligenceCommandOverview.tsx';
import { buildMarketOpportunityDeckContext } from '../../lib/deckIntelligence/moduleContexts.ts';
import {
  CustomizableWidgets,
  DEFAULT_MARKET_WIDGETS,
  loadSavedWidgetOrder,
  saveWidgetOrder,
  type MarketWidgetConfig,
  type MarketWidgetId,
} from '../../components/dashboard/CustomizableWidgets.tsx';

const MarketsPage = lazyWithRetry(() =>
  import('../MarketPages.tsx').then((m) => ({ default: m.MarketsPage }))
);
const StocksListPage = lazyWithRetry(() =>
  import('../MarketPages.tsx').then((m) => ({ default: m.StocksListPage }))
);
const ScreenerPage = lazyWithRetry(() =>
  import('../ScreenerPage.tsx').then((m) => ({ default: m.ScreenerPage }))
);
const DividendsPage = lazyWithRetry(() =>
  import('../DividendsAndSectorsPages.tsx').then((m) => ({ default: m.DividendsPage }))
);
const SectorsPage = lazyWithRetry(() =>
  import('../DividendsAndSectorsPages.tsx').then((m) => ({ default: m.SectorsPage }))
);
const WatchlistsPage = lazyWithRetry(() =>
  import('../WorkspaceToolsPages.tsx').then((m) => ({ default: m.WatchlistsPage }))
);
const MarketOpportunityIntelligenceHubPage = lazyWithRetry(() =>
  import('../MarketOpportunityIntelligenceHubPage.tsx').then((m) => ({
    default: m.MarketOpportunityIntelligenceHubPage,
  }))
);
const EconomicOpportunityIntelligenceCenterPage = lazyWithRetry(() =>
  import('../EconomicOpportunityIntelligenceCenterPage.tsx').then((m) => ({
    default: m.EconomicOpportunityIntelligenceCenterPage,
  }))
);
const CrossMarketIntelligenceCenterPage = lazyWithRetry(() =>
  import('../CrossMarketIntelligenceCenterPage.tsx').then((m) => ({
    default: m.CrossMarketIntelligenceCenterPage,
  }))
);
const MacroMarketTransmissionIntelligencePage = lazyWithRetry(() =>
  import('../MacroMarketTransmissionIntelligencePage.tsx').then((m) => ({
    default: m.MacroMarketTransmissionIntelligencePage,
  }))
);
const InvestmentIntelligenceAccountabilityCenterPage = lazyWithRetry(() =>
  import('../InvestmentIntelligenceAccountabilityCenterPage.tsx').then((m) => ({
    default: m.InvestmentIntelligenceAccountabilityCenterPage,
  }))
);

const MODULE_01 = UNIFIED_MODULES[0];
const MARKET_WIDGETS_STORAGE_KEY = 'wt_market_overview_widgets_v1';

export function MarketOpportunityModulePage({ initialTab }: { initialTab?: string } = {}) {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { overview, stocks } = useTerminal();

  const resolvedInitial = initialTab || paramTab || 'overview';
  const [activeTab, setActiveTab] = useState<string>(resolvedInitial);
  const [widgets, setWidgets] = useState<MarketWidgetConfig[]>(() =>
    loadSavedWidgetOrder(MARKET_WIDGETS_STORAGE_KEY, DEFAULT_MARKET_WIDGETS)
  );

  useEffect(() => {
    saveWidgetOrder(MARKET_WIDGETS_STORAGE_KEY, widgets);
  }, [widgets]);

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

  const rightToolbar =
    activeTab === 'overview' ? (
      <CustomizableWidgets
        widgets={widgets}
        onChange={setWidgets}
        onReset={() => setWidgets(DEFAULT_MARKET_WIDGETS)}
        title="Susunan & Visibilitas Widget Pasar"
        buttonTitle="Atur susunan dan visibilitas widget pada ringkasan pasar"
      />
    ) : null;

  const renderOverviewWidget = (widgetId: MarketWidgetId) => {
    switch (widgetId) {
      case 'command_overview':
        return <MarketIntelligenceCommandOverview key={widgetId} />;
      case 'stock_opportunities':
        return <StockOpportunityPanel key={widgetId} perspective="MARKET_OPPORTUNITY" limit={9} compact />;
      case 'issuer_news':
        return (
          <IssuerIntelligenceFeedPanel
            key={widgetId}
            title="Berita, Keterbukaan & Aksi Korporasi Terkini BEI"
            subtitle="Feed intelijen emiten hasil pengayaan lintas modul — langsung ke riset atau eksekusi transaksi."
            limit={9}
            compact
            sourceLabel="Radar Pasar BEI"
          />
        );
      case 'peer_comparison':
        return <PeerComparisonPanel key={widgetId} title="Perbandingan Emiten BEI Berdampingan" />;
      case 'live_order_book':
        return <LiveIdxOrderBookWidget key={widgetId} />;
      case 'quick_shortcuts':
        return (
          <div key={widgetId} className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-2">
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
        );
      default:
        return null;
    }
  };

  const enabledWidgets = widgets.filter((w) => w.enabled);

  return (
    <ModuleWorkspaceShell
      module={MODULE_01}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      rightToolbar={rightToolbar}
      deckContext={deckContext}
    >
      {activeTab === 'overview' && (
        <div className="space-y-3">
          <MorningMarketBriefingCard />
          {enabledWidgets.length > 0 ? (
            enabledWidgets.map((w) => renderOverviewWidget(w.id))
          ) : (
            <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-6 text-center space-y-2">
              <div className="text-sm font-semibold text-[var(--wt-text)]">
                Semua widget pasar sedang disembunyikan
              </div>
              <p className="text-xs text-[var(--wt-muted)]">
                Gunakan tombol <strong>Atur Widget</strong> di bilah atas atau klik tombol di bawah untuk mengembalikan susunan standar.
              </p>
              <button
                type="button"
                onClick={() => setWidgets(DEFAULT_MARKET_WIDGETS)}
                className="wt-btn-primary !h-8 !px-3 !text-xs mx-auto"
              >
                Kembalikan Susunan Default
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab !== 'overview' && (
        <Suspense fallback={<TableSkeleton rows={6} cols={4} />}>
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
        </Suspense>
      )}
    </ModuleWorkspaceShell>
  );
}
