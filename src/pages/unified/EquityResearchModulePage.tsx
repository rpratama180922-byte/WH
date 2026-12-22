import React, { Suspense, useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Building2, Calculator, Dna, FileSpreadsheet, Loader2, Microscope, Network, ShoppingCart, Sparkles } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { useQuantLab } from '../../context/QuantLabContext.tsx';
import { openQuickTrade } from '../../lib/quickTrade.ts';
import { lazyWithRetry } from '../../lib/lazyWithRetry.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { TableSkeleton } from '../../components/ui/TerminalPrimitives.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { EmitenThesisPanel } from '../../components/research/EmitenThesisPanel.tsx';
import { PeerComparisonPanel } from '../../components/unified/PeerComparisonPanel.tsx';
import { EsgCarbonMatrix } from '../../components/research/EsgCarbonMatrix.tsx';
import { EarningsSentimentAnalyzer } from '../../components/research/EarningsSentimentAnalyzer.tsx';
import { AltmanZScorePredictor } from '../../components/research/AltmanZScorePredictor.tsx';
import { StockDetailPage } from '../MarketPages.tsx';
import { buildEquityResearchDeckContext } from '../../lib/deckIntelligence/moduleContexts.ts';
import {
  CustomizableWidgets,
  DEFAULT_RESEARCH_WIDGETS,
  loadSavedWidgetOrder,
  saveWidgetOrder,
  type ResearchWidgetConfig,
  type ResearchWidgetId,
} from '../../components/dashboard/CustomizableWidgets.tsx';

const ValuationPage = lazyWithRetry(() =>
  import('../ResearchAndValuationPages.tsx').then((m) => ({ default: m.ValuationPage }))
);
const ResearchPage = lazyWithRetry(() =>
  import('../ResearchAndValuationPages.tsx').then((m) => ({ default: m.ResearchPage }))
);
const ResearchWorkbenchPage = lazyWithRetry(() =>
  import('../ResearchWorkbenchPage.tsx').then((m) => ({ default: m.ResearchWorkbenchPage }))
);
const CompanyIntelligenceProfilePage = lazyWithRetry(() =>
  import('../CompanyIntelligenceProfilePage.tsx').then((m) => ({ default: m.CompanyIntelligenceProfilePage }))
);
const AdvancedFinancialCorporateIntelligencePage = lazyWithRetry(() =>
  import('../AdvancedFinancialCorporateIntelligencePage.tsx').then((m) => ({
    default: m.AdvancedFinancialCorporateIntelligencePage,
  }))
);
const FinancialDnaEconomicRealityIntelligencePage = lazyWithRetry(() =>
  import('../FinancialDnaEconomicRealityIntelligencePage.tsx').then((m) => ({
    default: m.FinancialDnaEconomicRealityIntelligencePage,
  }))
);
const CorporateIntelligenceThesisMonitoringPage = lazyWithRetry(() =>
  import('../CorporateIntelligenceThesisMonitoringPage.tsx').then((m) => ({
    default: m.CorporateIntelligenceThesisMonitoringPage,
  }))
);

const MODULE_02 = UNIFIED_MODULES[1];
const RESEARCH_WIDGETS_STORAGE_KEY = 'wt_research_overview_widgets_v1';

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
  const { stocks, apiFetch, notify } = useTerminal();
  const { activeSymbol, setActiveSymbol } = useQuantLab();

  const resolvedTab = initialTab || paramTab || 'workspace';
  const [activeTab, setActiveTab] = useState<string>(resolvedTab);
  const [enriching, setEnriching] = useState(false);
  const [enrichTick, setEnrichTick] = useState(0);
  const [widgets, setWidgets] = useState<ResearchWidgetConfig[]>(() =>
    loadSavedWidgetOrder(RESEARCH_WIDGETS_STORAGE_KEY, DEFAULT_RESEARCH_WIDGETS)
  );

  useEffect(() => {
    saveWidgetOrder(RESEARCH_WIDGETS_STORAGE_KEY, widgets);
  }, [widgets]);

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

  useEffect(() => {
    if (searchParams.get('compare') === '1' && activeTab === 'workspace') {
      const timer = window.setTimeout(() => {
        document.getElementById('peer-comparison')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [searchParams, activeTab, urlSymbol]);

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

  const handleEnrichModule2 = async () => {
    if (enriching) return;
    setEnriching(true);
    try {
      const res = await apiFetch<any>(`/api/market/stocks/${encodeURIComponent(urlSymbol)}/enrich-module2`, {
        method: 'POST',
        body: JSON.stringify({ useAiWebSearch: true, syncFinancials: true }),
      });
      const sum = res?.module2Summary ?? {};
      const aiMsg = res?.aiWebSearch?.used ? ` Web AI: ${res.aiWebSearch.citations?.length ?? 0} rujukan.` : '';
      notify(
        'success',
        `Data Modul 2 ${urlSymbol} dilengkapi (+${sum.relationshipsAdded ?? 0} relasi, +${sum.eventsAdded ?? 0} sinyal, +${sum.narrativesAdded ?? 0} narasi).${aiMsg}`
      );
      setEnrichTick((t) => t + 1);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : `Gagal melengkapi data Modul 2 untuk ${urlSymbol}.`);
    } finally {
      setEnriching(false);
    }
  };

  const selected = stocks.find((s) => s.symbol.toUpperCase() === urlSymbol);
  const activeTabLabel = MODULE_02.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;

  const tickerToolbar = (
    <div className="flex items-center gap-1.5 flex-wrap">
      <label htmlFor="er-active-symbol" className="text-[11px] font-mono text-[var(--wt-muted)]">
        Emiten:
      </label>
      <select
        id="er-active-symbol"
        value={urlSymbol}
        onChange={(e) => handleSymbolChange(e.target.value)}
        className="wt-input !h-7 !py-0 !px-2 !text-[11px] font-mono min-w-[125px]"
      >
        {stocks.slice(0, 120).map((s) => (
          <option key={s.symbol} value={s.symbol}>
            {s.symbol} — {s.name.slice(0, 26)}
          </option>
        ))}
        {!stocks.some((s) => s.symbol === urlSymbol) && <option value={urlSymbol}>{urlSymbol}</option>}
      </select>
      {activeTab === 'workspace' && (
        <CustomizableWidgets
          widgets={widgets}
          onChange={setWidgets}
          onReset={() => setWidgets(DEFAULT_RESEARCH_WIDGETS)}
          title="Susunan & Visibilitas Widget Riset"
          buttonTitle="Atur susunan dan visibilitas panel riset emiten"
        />
      )}
      <button
        type="button"
        onClick={handleEnrichModule2}
        disabled={enriching}
        title="Perkaya data laporan 39-pos, profil, relasi korporasi, berita/sinyal, narasi, DNA & workbench dari Web/AI"
        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[var(--wt-gold-border)] bg-[var(--wt-gold-soft)]/50 text-[11px] font-medium text-[var(--wt-gold-text)] hover:bg-[var(--wt-gold-soft)] transition-colors disabled:opacity-60 wt-press"
      >
        {enriching ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
        <span>{enriching ? 'Melengkapi…' : 'Perkaya Web & AI'}</span>
      </button>
      <button
        type="button"
        data-testid="research-quick-trade-button"
        onClick={() =>
          openQuickTrade({
            symbol: urlSymbol,
            type: 'BUY',
            notes: `Riset Modul 02 (${activeTabLabel}) — ${urlSymbol}${selected ? ` @ ${selected.close}` : ''}`,
            sourceLabel: `Riset Ekuitas · ${urlSymbol}`,
          })
        }
        title={`Catat transaksi beli/jual ${urlSymbol} langsung dari layar riset`}
        className="wt-btn-primary !h-7 !px-2.5 !text-[11px] wt-press"
      >
        <ShoppingCart className="w-3 h-3" />
        <span>Transaksi {urlSymbol}</span>
      </button>
    </div>
  );

  const deckContext = buildEquityResearchDeckContext({
    activeTab,
    activeTabLabel,
    symbol: urlSymbol,
    stock: selected as any,
  });

  const renderWorkspaceWidget = (widgetId: ResearchWidgetId) => {
    switch (widgetId) {
      case 'module_cards':
        return (
          <div key={widgetId} className="grid grid-cols-2 lg:grid-cols-4 gap-2">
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
                  className={`wt-bento-tile wt-bento-rim-cyan p-2.5 text-left transition-all flex items-start gap-2 ${
                    isAct
                      ? 'border-[var(--wt-blue-text)]/55 bg-[var(--wt-blue-soft)]'
                      : 'hover:border-[var(--wt-blue-text)]/40'
                  }`}
                >
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/80 text-[var(--wt-blue-text)]">
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-[var(--wt-text)] leading-tight">{card.label}</div>
                    <div className="text-[10.5px] text-[var(--wt-muted)] leading-snug mt-0.5 line-clamp-2">{card.sub}</div>
                  </div>
                </button>
              );
            })}
          </div>
        );
      case 'stock_detail':
        return <StockDetailPage key={widgetId} symbol={urlSymbol} />;
      case 'emiten_thesis':
        return (
          <EmitenThesisPanel
            key={widgetId}
            symbol={urlSymbol}
            companyName={selected?.name}
            sectorName={selected?.sectorName}
            currentPrice={selected?.close}
            compact
          />
        );
      case 'peer_comparison':
        return (
          <div key={widgetId} id="peer-comparison">
            <PeerComparisonPanel
              primarySymbol={urlSymbol}
              title={`Perbandingan ${urlSymbol} vs Rekan Sektor`}
            />
          </div>
        );
      case 'esg_carbon':
        return <EsgCarbonMatrix key={widgetId} />;
      case 'earnings_sentiment':
        return <EarningsSentimentAnalyzer key={widgetId} />;
      case 'altman_zscore':
        return <AltmanZScorePredictor key={widgetId} />;
      case 'research_opportunities':
        return (
          <StockOpportunityPanel
            key={widgetId}
            perspective="EQUITY_RESEARCH"
            limit={6}
            compact
            onSelectSymbol={(sym) => handleSymbolChange(sym)}
          />
        );
      default:
        return null;
    }
  };

  const enabledWidgets = widgets.filter((w) => w.enabled);

  return (
    <ModuleWorkspaceShell
      module={MODULE_02}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      rightToolbar={tickerToolbar}
      deckContext={deckContext}
    >
      {activeTab === 'workspace' && (
        <div className="space-y-3">
          {enabledWidgets.length > 0 ? (
            enabledWidgets.map((w) => renderWorkspaceWidget(w.id))
          ) : (
            <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-6 text-center space-y-2">
              <div className="text-sm font-semibold text-[var(--wt-text)]">
                Semua widget riset sedang disembunyikan
              </div>
              <p className="text-xs text-[var(--wt-muted)]">
                Gunakan tombol <strong>Atur Widget</strong> di bilah atas atau klik tombol di bawah untuk mengembalikan susunan standar.
              </p>
              <button
                type="button"
                onClick={() => setWidgets(DEFAULT_RESEARCH_WIDGETS)}
                className="wt-btn-primary !h-8 !px-3 !text-xs mx-auto"
              >
                Kembalikan Susunan Default
              </button>
            </div>
          )}
        </div>
      )}

      {activeTab !== 'workspace' && (
        <Suspense fallback={<TableSkeleton rows={6} cols={4} />}>
          {activeTab === 'intelligence' && <CompanyIntelligenceProfilePage key={`intel-${urlSymbol}-${enrichTick}`} symbol={urlSymbol} />}
          {activeTab === 'corporate-intelligence' && <AdvancedFinancialCorporateIntelligencePage key={`corp-${urlSymbol}-${enrichTick}`} symbol={urlSymbol} />}
          {activeTab === 'financial-dna' && <FinancialDnaEconomicRealityIntelligencePage key={`dna-${urlSymbol}-${enrichTick}`} symbol={urlSymbol} />}
          {activeTab === 'corporate-thesis' && <CorporateIntelligenceThesisMonitoringPage key={`citm-${urlSymbol}-${enrichTick}`} symbol={urlSymbol} />}
          {activeTab === 'valuation' && <ValuationPage key={`val-${urlSymbol}-${enrichTick}`} symbolOverride={urlSymbol} />}
          {activeTab === 'statements' && <ResearchPage key={`res-${urlSymbol}-${enrichTick}`} />}
          {activeTab === 'workbench' && <ResearchWorkbenchPage key={`wb-${urlSymbol}-${enrichTick}`} />}
        </Suspense>
      )}
    </ModuleWorkspaceShell>
  );
}
