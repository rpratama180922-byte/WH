import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { TrendingUp, TrendingDown, Globe, Filter, Layers, Coins, Bookmark, Building2, Radar } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR, formatPct, formatCompactIDR } from '../../lib/finance.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { MarketsPage, StocksListPage } from '../MarketPages.tsx';
import { ScreenerPage } from '../ScreenerPage.tsx';
import { DividendsPage, SectorsPage } from '../DividendsAndSectorsPages.tsx';
import { WatchlistsPage } from '../WorkspaceToolsPages.tsx';
import { MarketOpportunityIntelligenceHubPage } from '../MarketOpportunityIntelligenceHubPage.tsx';
import { EconomicOpportunityIntelligenceCenterPage } from '../EconomicOpportunityIntelligenceCenterPage.tsx';
import { CrossMarketIntelligenceCenterPage } from '../CrossMarketIntelligenceCenterPage.tsx';
import { MacroMarketTransmissionIntelligencePage } from '../MacroMarketTransmissionIntelligencePage.tsx';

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

  const marketPulse = useMemo(() => {
    const ihsg = overview?.indices?.find((i) => i.symbol === '^JKSE') ?? overview?.indices?.[0];
    const lq45 = overview?.indices?.find((i) => i.symbol === '^JKLQ45');
    const advancers = stocks.filter((s) => s.changePct > 0).length;
    const decliners = stocks.filter((s) => s.changePct < 0).length;

    const sectorMap = new Map<string, { name: string; count: number; sumChg: number; totalVal: number }>();
    for (const st of stocks) {
      const key = st.sectorName || 'Lainnya';
      const cur = sectorMap.get(key) ?? { name: key, count: 0, sumChg: 0, totalVal: 0 };
      cur.count += 1;
      cur.sumChg += Number.isFinite(st.changePct) ? st.changePct : 0;
      cur.totalVal += Number.isFinite(st.tradingValue) ? st.tradingValue : 0;
      sectorMap.set(key, cur);
    }
    const topSectors = Array.from(sectorMap.values())
      .map((s) => ({ ...s, avgChg: s.count > 0 ? s.sumChg / s.count : 0 }))
      .sort((a, b) => b.avgChg - a.avgChg)
      .slice(0, 4);

    return { ihsg, lq45, advancers, decliners, topSectors };
  }, [overview, stocks]);

  const deckContext = useMemo(() => {
    const ihsg = marketPulse.ihsg;
    return {
      subject: activeTab === 'overview' ? 'Market Opportunity Overview' : activeTab,
      summary: `Ringkasan peluang pasar modul 01 (${activeTab}).`,
      metrics: [
        { label: 'IHSG', value: ihsg ? ihsg.close.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : 'INSUFFICIENT DATA', source: 'Market overview snapshot' },
        { label: 'IHSG Change %', value: ihsg ? formatPct(ihsg.changePct) : 'INSUFFICIENT DATA', source: 'Market overview snapshot' },
        { label: 'Advancers / Decliners', value: `${marketPulse.advancers} / ${marketPulse.decliners}`, source: 'Stock snapshot' },
        { label: 'Stocks tracked', value: String(stocks.length), source: 'Stock snapshot' },
      ],
      findings: [
        `IHSG ${ihsg ? formatPct(ihsg.changePct) : 'INSUFFICIENT DATA'} dengan breadth ${marketPulse.advancers} advancers vs ${marketPulse.decliners} decliners.`,
        marketPulse.topSectors[0] ? `Sektor momentum teratas (proxy): ${marketPulse.topSectors[0].name}.` : 'Sektor momentum belum tersedia.',
      ],
      risks: ['Data adalah snapshot; proxy bukan sinyal kausal.', 'Feed makro/komoditas/konsensus mungkin belum terhubung.'],
      recommendations: ['Validasi kandidat dengan bukti fundamental/flow sebelum keputusan.', 'Gunakan Cross-Market/Economic/Macro Transmission untuk konteks tambahan.'],
      evidence: marketPulse.topSectors.map((s) => ({ label: `Sector ${s.name} avg change`, value: formatPct(s.avgChg), source: 'Sector aggregation (stock snapshot)' })),
    };
  }, [activeTab, marketPulse, stocks.length]);

  return (
    <ModuleWorkspaceShell module={MODULE_01} activeTab={activeTab} onSelectTab={handleTabChange} deckContext={deckContext}>
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="wt-bento-tile p-4 relative overflow-hidden before:content-[''] before:pointer-events-none before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[var(--wt-cyan)]/70 before:to-transparent">
              <div className="text-[11px] font-mono uppercase text-[var(--wt-muted)]">IHSG Composite (^JKSE)</div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="font-mono text-xl font-bold text-[var(--wt-text)]">
                  {marketPulse.ihsg ? marketPulse.ihsg.close.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : '—'}
                </span>
                {marketPulse.ihsg && (
                  <span
                    className={`inline-flex items-center gap-1 font-mono text-xs font-semibold ${
                      marketPulse.ihsg.changePct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                    }`}
                  >
                    {marketPulse.ihsg.changePct >= 0 ? (
                      <TrendingUp className="w-3.5 h-3.5" />
                    ) : (
                      <TrendingDown className="w-3.5 h-3.5" />
                    )}
                    {formatPct(marketPulse.ihsg.changePct)}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--wt-muted)] mt-1">
                LQ45 {marketPulse.lq45 ? marketPulse.lq45.close.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : '—'}
              </div>
            </div>

            <div className="wt-bento-tile p-4 relative overflow-hidden before:content-[''] before:pointer-events-none before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[var(--wt-violet)]/70 before:to-transparent">
              <div className="text-[11px] font-mono uppercase text-[var(--wt-muted)]">Kurs USD / IDR</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--wt-text)]">
                {overview?.usdIdr ? formatIDR(overview.usdIdr.rate) : '—'}
              </div>
              <div className="text-[11px] text-[var(--wt-muted)] mt-1">
                {overview?.usdIdr?.sourceProvider ?? 'Referensi pasar makro'}
              </div>
            </div>

            <div className="wt-bento-tile p-4 relative overflow-hidden before:content-[''] before:pointer-events-none before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[var(--wt-positive)]/70 before:to-transparent">
              <div className="text-[11px] font-mono uppercase text-[var(--wt-muted)]">Market Breadth BEI</div>
              <div className="mt-1 font-mono text-xl font-bold text-[var(--wt-text)]">
                <span className="text-[var(--wt-positive)]">{marketPulse.advancers}</span>
                <span className="text-[var(--wt-muted)] mx-1.5">/</span>
                <span className="text-[var(--wt-negative)]">{marketPulse.decliners}</span>
              </div>
              <div className="text-[11px] text-[var(--wt-muted)] mt-1">
                {stocks.length} emiten termonitor
              </div>
            </div>

            <div className="wt-bento-tile p-4 relative overflow-hidden before:content-[''] before:pointer-events-none before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[var(--wt-cyan)]/70 before:to-transparent">
              <div className="text-[11px] font-mono uppercase text-[var(--wt-muted)]">Pemimpin Sektor Hari Ini</div>
              <div className="mt-1 font-semibold text-sm text-[var(--wt-text)] truncate">
                {marketPulse.topSectors[0]?.name ?? '—'}
              </div>
              <div className="text-[11px] font-mono text-[var(--wt-positive)] mt-1">
                {marketPulse.topSectors[0]
                  ? `${formatPct(marketPulse.topSectors[0].avgChg)} · ${formatCompactIDR(marketPulse.topSectors[0].totalVal)}`
                  : 'Menunggu sinkronisasi'}
              </div>
            </div>
          </div>

          <StockOpportunityPanel perspective="MARKET_OPPORTUNITY" limit={9} />

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {[
              { id: 'hub', label: 'Opportunity Hub', icon: Radar },
              { id: 'economic-intelligence', label: 'Economic Intel Center', icon: Globe },
              { id: 'cross-market-intelligence', label: 'Cross-Market Intel', icon: Radar },
              { id: 'macro-transmission', label: 'Macro Transmission', icon: Radar },
              { id: 'markets', label: 'Pasar & Heatmap', icon: Globe },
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
                  className="wt-bento-tile p-3.5 text-left flex items-center gap-2.5"
                >
                  <span className="w-8 h-8 rounded-[10px] bg-[var(--wt-blue-soft)] border border-[var(--wt-cyan)]/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[var(--wt-blue-text)]" />
                  </span>
                  <span className="text-xs font-medium text-[var(--wt-text)]">{item.label}</span>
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
      {activeTab === 'markets' && <MarketsPage />}
      {activeTab === 'stocks' && <StocksListPage />}
      {activeTab === 'screener' && <ScreenerPage />}
      {activeTab === 'sectors' && <SectorsPage />}
      {activeTab === 'dividends' && <DividendsPage />}
      {activeTab === 'watchlists' && <WatchlistsPage />}
    </ModuleWorkspaceShell>
  );
}
