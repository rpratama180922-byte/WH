import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck, Scale, AlertTriangle, CheckCircle2, ShoppingCart } from 'lucide-react';
import { UNIFIED_MODULES } from '../../lib/core/platformArchitecture.ts';
import { evaluatePortfolioSuitability, type PortfolioHoldingSlice } from '../../lib/core/recommendationIntelligence.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { formatIDR } from '../../lib/finance.ts';
import { openQuickTrade } from '../../lib/quickTrade.ts';
import { ModuleWorkspaceShell } from '../../components/unified/ModuleWorkspaceShell.tsx';
import { StockOpportunityPanel } from '../../components/unified/StockOpportunityPanel.tsx';
import { IssuerIntelligenceFeedPanel } from '../../components/unified/IssuerIntelligenceFeedPanel.tsx';
import { MonthlyPerformanceSummaryPanel } from '../../components/portfolio/MonthlyPerformanceSummaryPanel.tsx';
import { DashboardPage } from '../DashboardPage.tsx';
import { PortfolioListPage, PortfolioDetailPage, HoldingsPage, TransactionsPage } from '../PortfolioPages.tsx';
import { RiskPage } from '../RiskPage.tsx';
import { PortfolioSimulatorPage } from '../PortfolioSimulatorPage.tsx';
import { buildPortfolioRiskDeckContext } from '../../lib/deckIntelligence/moduleContexts.ts';
import { AiPortfolioRiskDoctor } from '../../components/portfolio/AiPortfolioRiskDoctor.tsx';
import { BrokerImportModal } from '../../components/portfolio/BrokerImportModal.tsx';
import { MonteCarloStressSimulator } from '../../components/portfolio/MonteCarloStressSimulator.tsx';
import { GoogleSheetsSyncModal } from '../../components/portfolio/GoogleSheetsSyncModal.tsx';

const MODULE_05 = UNIFIED_MODULES[4];

export function PortfolioRiskModulePage({
  initialTab,
  detailPortfolioId,
}: {
  initialTab?: string;
  detailPortfolioId?: string;
} = {}) {
  const { tab: paramTab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const { stocks, activePortfolio, portfolios, activePortfolioId, setActivePortfolioId, settings } = useTerminal();

  const [activeTab, setActiveTab] = useState<string>(initialTab || paramTab || 'overview');
  const [evalSymbol, setEvalSymbol] = useState<string>('BBCA');
  const [proposedAllocationIdr, setProposedAllocationIdr] = useState<number>(15_000_000);

  useEffect(() => {
    if (initialTab || paramTab) {
      setActiveTab(initialTab || paramTab || 'overview');
    }
  }, [initialTab, paramTab]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    navigate(nextTab === 'overview' ? '/portfolio-office' : `/portfolio-office/${nextTab}`);
  };

  const suitabilityEvaluation = useMemo(() => {
    const stock = stocks.find((s) => s.symbol === evalSymbol) ?? stocks[0];
    if (!stock) return null;

    const totalValue = activePortfolio?.summary.totalValue ?? 100_000_000;
    const holdings: PortfolioHoldingSlice[] = (activePortfolio?.summary.holdings ?? []).map((h) => ({
      symbol: h.symbol,
      sectorName: h.sectorName || 'Lainnya',
      weightPct: h.weightPct ?? 0,
      marketValue: h.marketValue ?? 0,
    }));

    return evaluatePortfolioSuitability({
      stock,
      portfolioTotalValue: totalValue,
      holdings,
      proposedAllocationIdr,
      settings: {
        riskMaxPositionPct: settings.riskMaxSingleStockPct,
        riskMaxVolatilityPct: settings.riskMaxVolatilityPct,
        riskMinCashPct: 5,
      },
    });
  }, [stocks, evalSymbol, activePortfolio, proposedAllocationIdr, settings]);

  const [isBrokerModalOpen, setIsBrokerModalOpen] = useState(false);
  const [isSheetsModalOpen, setIsSheetsModalOpen] = useState(false);

  const portfolioToolbar = (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setIsBrokerModalOpen(true)}
        className="wt-btn-primary !h-7 !px-2.5 !text-[11px] flex items-center gap-1.5"
      >
        <span>Sync Broker IDX</span>
      </button>
      <button
        onClick={() => setIsSheetsModalOpen(true)}
        className="wt-btn-secondary !h-7 !px-2.5 !text-[11px] flex items-center gap-1.5"
      >
        <span>Google Sheets</span>
      </button>
      {portfolios.length > 0 && (
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono text-[var(--wt-muted)]">Portofolio Aktif:</span>
          <select
            value={activePortfolioId}
            onChange={(e) => setActivePortfolioId(e.target.value)}
            className="wt-input !h-7 !py-0 !px-2 !text-[11px] min-w-[140px]"
            aria-label="Pilih portofolio aktif"
          >
            {portfolios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );

  const activeTabLabel = MODULE_05.subTabs.find((t) => t.id === activeTab)?.label ?? activeTab;
  const deckContext = useMemo(
    () => buildPortfolioRiskDeckContext({ activeTab, activeTabLabel, portfolio: activePortfolio as any }),
    [activeTab, activeTabLabel, activePortfolio]
  );

  return (
    <ModuleWorkspaceShell
      module={MODULE_05}
      activeTab={activeTab}
      onSelectTab={handleTabChange}
      rightToolbar={portfolioToolbar}
      deckContext={deckContext}
    >
      {activeTab === 'overview' && (
        <div className="space-y-3">
          <DashboardPage />

          <div className="wt-glass rounded-xl border border-[var(--wt-border)] p-3 space-y-2.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex items-start gap-2">
                <Scale className="w-4 h-4 text-[var(--wt-blue-text)] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)]">
                    Evaluator Kecocokan Portofolio — Daya Tarik Emiten vs Portofolio Aktif
                  </h2>
                  <p className="text-[11px] text-[var(--wt-muted)]">
                    Menguji batas konsentrasi IPS ({settings.riskMaxSingleStockPct}%), eksposur sektor (40%), kapasitas likuidasi ADV, korelasi &amp; penyangga kas RDN sebelum eksekusi ledger.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={evalSymbol}
                  onChange={(e) => setEvalSymbol(e.target.value)}
                  className="wt-input !h-7 !py-0 !px-2 !text-[11px] font-mono"
                  aria-label="Emiten yang diuji suitability"
                >
                  {stocks.slice(0, 100).map((s) => (
                    <option key={s.symbol} value={s.symbol}>
                      {s.symbol} — {s.sectorName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1_000_000}
                  step={1_000_000}
                  value={proposedAllocationIdr}
                  onChange={(e) => setProposedAllocationIdr(Math.max(1_000_000, Number(e.target.value) || 0))}
                  className="wt-input !h-7 !py-0 !px-2 !text-[11px] font-mono w-32"
                  aria-label="Rencana nominal alokasi IDR"
                />
                <button
                  type="button"
                  data-testid="suitability-quick-trade-button"
                  onClick={() => {
                    const st = stocks.find((s) => s.symbol === evalSymbol) ?? stocks[0];
                    const lots = st && st.close > 0 ? Math.max(1, Math.floor(proposedAllocationIdr / (st.close * 100))) : 1;
                    openQuickTrade({
                      symbol: evalSymbol,
                      type: 'BUY',
                      lots,
                      notes: `Uji Kecocokan IPS: ${suitabilityEvaluation?.verdict?.replaceAll('_', ' ') ?? '—'} (${suitabilityEvaluation?.suitabilityScore ?? 0}/100) · Target alokasi ${formatIDR(proposedAllocationIdr)}`,
                      sourceLabel: `Evaluator Kecocokan · ${evalSymbol}`,
                    });
                  }}
                  className="wt-btn-primary !h-7 !px-2.5 !text-[11px] wt-press"
                >
                  <ShoppingCart className="w-3 h-3" />
                  <span>Eksekusi {evalSymbol}</span>
                </button>
              </div>
            </div>

            {suitabilityEvaluation && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <div className="text-[10.5px] text-[var(--wt-muted)]">Putusan Kecocokan</div>
                    <div
                      className={`font-mono font-bold mt-0.5 ${
                        suitabilityEvaluation.verdict === 'FIT_OPTIMAL'
                          ? 'text-[var(--wt-positive)]'
                          : suitabilityEvaluation.verdict === 'FIT_CONDITIONAL'
                            ? 'text-[var(--wt-warning)]'
                            : 'text-[var(--wt-negative)]'
                      }`}
                    >
                      {suitabilityEvaluation.verdict.replaceAll('_', ' ')} ({suitabilityEvaluation.suitabilityScore}/100)
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <div className="text-[10.5px] text-[var(--wt-muted)]">Bobot Saham Pasca-Beli</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)] mt-0.5">
                      {suitabilityEvaluation.existingWeightPct.toFixed(1)}% → {suitabilityEvaluation.postTradeWeightPct.toFixed(1)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <div className="text-[10.5px] text-[var(--wt-muted)]">Bobot Sektor Pasca-Beli</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)] mt-0.5">
                      {suitabilityEvaluation.postTradeSectorWeightPct.toFixed(1)}% (maks 40%)
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <div className="text-[10.5px] text-[var(--wt-muted)]">Likuidasi 10% ADV</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)] mt-0.5">
                      {suitabilityEvaluation.estimatedDaysToExit !== null
                        ? `${suitabilityEvaluation.estimatedDaysToExit.toFixed(2)} hari`
                        : 'Tidak tersedia'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]">
                    <div className="text-[10.5px] text-[var(--wt-muted)]">Dampak Volatilitas / Nilai</div>
                    <div className="font-mono font-semibold text-[var(--wt-text)] mt-0.5">
                      +{suitabilityEvaluation.marginalVolImpactPct.toFixed(2)}% ({formatIDR(proposedAllocationIdr)})
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-xs flex items-start gap-2">
                  {suitabilityEvaluation.mandateCompliant ? (
                    <CheckCircle2 className="w-4 h-4 text-[var(--wt-positive)] shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-[var(--wt-negative)] shrink-0 mt-0.5" />
                  )}
                  <div className="text-[var(--wt-muted)] space-y-0.5">
                    {suitabilityEvaluation.reasons.map((r, i) => (
                      <div key={i}>{r}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <AiPortfolioRiskDoctor />

          <MonteCarloStressSimulator />

          <MonthlyPerformanceSummaryPanel />

          <StockOpportunityPanel perspective="PORTFOLIO_SUITABILITY" limit={6} onSelectSymbol={setEvalSymbol} />

          <IssuerIntelligenceFeedPanel
            title="Berita & Keterbukaan Emiten Portofolio"
            subtitle="Kabar terbaru, aksi korporasi, dan narasi manajemen dari saham yang Anda miliki saat ini."
            symbols={(activePortfolio?.summary.holdings ?? []).map((h) => h.symbol)}
            limit={9}
            compact
            sourceLabel="Berita Portofolio"
          />

          <BrokerImportModal
            isOpen={isBrokerModalOpen}
            onClose={() => setIsBrokerModalOpen(false)}
            onSuccess={(count) => {
              // Refresh or notify
            }}
          />

          <GoogleSheetsSyncModal
            isOpen={isSheetsModalOpen}
            onClose={() => setIsSheetsModalOpen(false)}
          />
        </div>
      )}

      {activeTab === 'portfolios' && (detailPortfolioId ? <PortfolioDetailPage /> : <PortfolioListPage />)}
      {activeTab === 'holdings' && <HoldingsPage />}
      {activeTab === 'transactions' && (
        <div className="space-y-2.5">
          <div className="wt-glass rounded-xl border border-[var(--wt-border)] px-3.5 py-2 text-xs text-[var(--wt-muted)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--wt-positive)] shrink-0" />
            <span>
              <strong className="text-[var(--wt-text)]">Buku Besar Tunggal Kanonik:</strong> Seluruh pencatatan beli, jual,
              dividen, stock split, deposit, dan penarikan kas diproses melalui satu mesin rekonsiliasi FIFO/AVG Cost.
            </span>
          </div>
          <TransactionsPage />
        </div>
      )}
      {activeTab === 'risk' && <RiskPage />}
      {activeTab === 'simulator' && <PortfolioSimulatorPage />}
    </ModuleWorkspaceShell>
  );
}
