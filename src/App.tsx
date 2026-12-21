import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { TerminalProvider } from './context/TerminalContext.tsx';
import { SecurityProvider } from './context/SecurityContext.tsx';
import { QuantLabProvider } from './context/QuantLabContext.tsx';
import { ModuleInsightProvider } from './context/ModuleInsightContext.tsx';
import { DesktopProvider } from './hooks/useDesktopUpdater.tsx';
import { TerminalShell } from './components/layout/TerminalShell.tsx';
import { PinGate } from './components/security/PinGate.tsx';
import { TableSkeleton } from './components/ui/TerminalPrimitives.tsx';

function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const mod = await importer();
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('wt_chunk_retry');
        }
        return mod;
      } catch (err) {
        lastErr = err;
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
        }
      }
    }
    if (typeof window !== 'undefined') {
      const retried = sessionStorage.getItem('wt_chunk_retry');
      if (!retried) {
        sessionStorage.setItem('wt_chunk_retry', '1');
        window.location.reload();
        return new Promise<{ default: T }>(() => {});
      }
    }
    throw lastErr;
  });
}

// 8 Unified Investment Intelligence Modules
const MarketOpportunityModulePage = lazyWithRetry(() =>
  import('./pages/unified/MarketOpportunityModulePage.tsx').then((m) => ({ default: m.MarketOpportunityModulePage }))
);
const EquityResearchModulePage = lazyWithRetry(() =>
  import('./pages/unified/EquityResearchModulePage.tsx').then((m) => ({ default: m.EquityResearchModulePage }))
);
const QuantStrategyModulePage = lazyWithRetry(() =>
  import('./pages/unified/QuantStrategyModulePage.tsx').then((m) => ({ default: m.QuantStrategyModulePage }))
);
const SmartMoneyModulePage = lazyWithRetry(() =>
  import('./pages/unified/SmartMoneyModulePage.tsx').then((m) => ({ default: m.SmartMoneyModulePage }))
);
const PortfolioRiskModulePage = lazyWithRetry(() =>
  import('./pages/unified/PortfolioRiskModulePage.tsx').then((m) => ({ default: m.PortfolioRiskModulePage }))
);
const DecisionCommandModulePage = lazyWithRetry(() =>
  import('./pages/unified/DecisionCommandModulePage.tsx').then((m) => ({ default: m.DecisionCommandModulePage }))
);
const GovernanceCenterModulePage = lazyWithRetry(() =>
  import('./pages/unified/GovernanceCenterModulePage.tsx').then((m) => ({ default: m.GovernanceCenterModulePage }))
);
const AutonomousTradingModulePage = lazyWithRetry(() =>
  import('./pages/unified/AutonomousTradingModulePage.tsx').then((m) => ({ default: m.AutonomousTradingModulePage }))
);

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class TerminalErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: Error): ErrorBoundaryState {
    return { hasError: true, message: err?.message || 'Terjadi kendala saat memuat tampilan.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-4 sm:p-6 bg-[var(--wt-surface)] border border-[var(--wt-border)] rounded-xl space-y-3 text-xs">
          <h2 className="font-heading text-sm font-semibold text-[var(--wt-negative)]">
            Gagal Memuat Modul Terminal
          </h2>
          <p className="text-[var(--wt-muted)]">{this.state.message}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="wt-btn-primary"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/portfolio-office')}
              className="wt-btn-secondary"
            >
              Kembali ke Portfolio Office
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteFallback() {
  return (
    <div className="bg-[var(--wt-surface)] border border-[var(--wt-border)] rounded-xl">
      <TableSkeleton rows={6} cols={4} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <SecurityProvider>
        <TerminalProvider>
          <DesktopProvider>
            <PinGate>
              <QuantLabProvider>
                <ModuleInsightProvider>
                  <TerminalShell>
                    <TerminalErrorBoundary>
                      <Suspense fallback={<RouteFallback />}>
                        <Routes>
                          <Route path="/" element={<Navigate to="/portfolio-office" replace />} />

                          {/* 8 Unified Module Routes */}
                          <Route path="/market-opportunity" element={<MarketOpportunityModulePage />} />
                          <Route path="/market-opportunity/:tab" element={<MarketOpportunityModulePage />} />

                          <Route path="/equity-research" element={<EquityResearchModulePage />} />
                          <Route path="/equity-research/:tab" element={<EquityResearchModulePage />} />

                          <Route path="/quant-studio" element={<QuantStrategyModulePage />} />
                          <Route path="/quant-studio/:tab" element={<QuantStrategyModulePage />} />
                          <Route path="/quant-studio/algo" element={<AutonomousTradingModulePage basePath="/quant-studio/algo" />} />
                          <Route path="/quant-studio/algo/:tab" element={<AutonomousTradingModulePage basePath="/quant-studio/algo" />} />

                          <Route path="/autonomous-trading" element={<AutonomousTradingModulePage />} />
                          <Route path="/autonomous-trading/:tab" element={<AutonomousTradingModulePage />} />

                          <Route path="/smart-money-lab" element={<SmartMoneyModulePage />} />
                          <Route path="/smart-money-lab/:symbol" element={<SmartMoneyModulePage />} />

                          <Route path="/portfolio-office" element={<PortfolioRiskModulePage />} />
                          <Route path="/portfolio-office/:tab" element={<PortfolioRiskModulePage />} />

                          <Route path="/decision-command" element={<DecisionCommandModulePage />} />
                          <Route path="/decision-command/:tab" element={<DecisionCommandModulePage />} />

                          <Route path="/governance-center" element={<GovernanceCenterModulePage />} />
                          <Route path="/governance-center/:tab" element={<GovernanceCenterModulePage />} />

                          {/* Backward-Compatible Legacy Routes -> Consolidated Modules */}
                          {/* Module 01: Market Opportunity */}
                          <Route path="/markets" element={<MarketOpportunityModulePage initialTab="markets" />} />
                          <Route path="/stocks" element={<MarketOpportunityModulePage initialTab="stocks" />} />
                          <Route path="/screener" element={<MarketOpportunityModulePage initialTab="screener" />} />
                          <Route path="/sectors" element={<MarketOpportunityModulePage initialTab="sectors" />} />
                          <Route path="/dividends" element={<MarketOpportunityModulePage initialTab="dividends" />} />
                          <Route path="/watchlists" element={<MarketOpportunityModulePage initialTab="watchlists" />} />

                          {/* Module 02: Equity Research & Valuation */}
                          <Route path="/stocks/:symbol" element={<EquityResearchModulePage initialTab="workspace" />} />
                          <Route path="/valuation" element={<EquityResearchModulePage initialTab="valuation" />} />
                          <Route path="/research" element={<EquityResearchModulePage initialTab="statements" />} />
                          <Route path="/research-workbench" element={<EquityResearchModulePage initialTab="workbench" />} />
                          <Route path="/research-workbench/:submodule" element={<EquityResearchModulePage initialTab="workbench" />} />

                          {/* Module 03: Quantitative Strategy & Trading Lab */}
                          <Route path="/technical" element={<QuantStrategyModulePage initialTab="technical" />} />
                          <Route path="/quant-lab" element={<QuantStrategyModulePage initialTab="econometrics" />} />
                          <Route path="/backtest" element={<QuantStrategyModulePage initialTab="backtesting" initialSubView="python-backtest" />} />
                          <Route path="/backtest/:id" element={<QuantStrategyModulePage initialTab="backtesting" initialSubView="backtest-detail" />} />
                          <Route path="/quant-lab/backtesting" element={<QuantStrategyModulePage initialTab="backtesting" initialSubView="dsl-backtest" />} />
                          <Route path="/quant-lab/strategy-builder" element={<QuantStrategyModulePage initialTab="backtesting" initialSubView="strategy-builder" />} />
                          <Route path="/quant-lab/strategy-library" element={<QuantStrategyModulePage initialTab="backtesting" initialSubView="strategy-library" />} />
                          <Route path="/quant-lab/optimization" element={<QuantStrategyModulePage initialTab="validation" initialSubView="optimization" />} />
                          <Route path="/quant-lab/walk-forward" element={<QuantStrategyModulePage initialTab="validation" initialSubView="walk-forward" />} />
                          <Route path="/quant-lab/monte-carlo" element={<QuantStrategyModulePage initialTab="validation" initialSubView="monte-carlo" />} />
                          <Route path="/quant-lab/portfolio" element={<QuantStrategyModulePage initialTab="validation" initialSubView="portfolio-backtest" />} />
                          <Route path="/quant-lab/performance" element={<QuantStrategyModulePage initialTab="validation" initialSubView="performance" />} />
                          <Route path="/quant-lab/risk" element={<QuantStrategyModulePage initialTab="validation" initialSubView="risk-analysis" />} />
                          <Route path="/quant-lab/trade-journal" element={<QuantStrategyModulePage initialTab="validation" initialSubView="trade-journal" />} />
                          <Route path="/quant-lab/experiments" element={<QuantStrategyModulePage initialTab="validation" initialSubView="experiments" />} />
                          <Route path="/quant-lab/market-regime" element={<QuantStrategyModulePage initialTab="validation" initialSubView="market-regime" />} />
                          <Route path="/quant-lab/factor-research" element={<QuantStrategyModulePage initialTab="validation" initialSubView="factors" />} />
                          <Route path="/quant-lab/market-data" element={<QuantStrategyModulePage initialTab="validation" initialSubView="market-data" />} />
                          <Route path="/quant-lab/indicators" element={<QuantStrategyModulePage initialTab="validation" initialSubView="indicators" />} />
                          <Route path="/quant-lab/forecasting" element={<QuantStrategyModulePage initialTab="validation" initialSubView="forecasting" />} />
                          <Route path="/quant-lab/qlib-bei" element={<QuantStrategyModulePage initialTab="qlib" />} />
                          <Route path="/quant-lab/physics-surge" element={<QuantStrategyModulePage initialTab="physics" />} />
                          <Route path="/econophysics" element={<QuantStrategyModulePage initialTab="econophysics" />} />
                          <Route path="/econophysics/:tab" element={<QuantStrategyModulePage initialTab="econophysics" />} />
                          <Route path="/derivatives-bonds" element={<QuantStrategyModulePage initialTab="fixed-income" />} />

                          {/* Module 08: Autonomous Trading Intelligence (legacy routes retained) */}
                          <Route path="/algo-trading" element={<AutonomousTradingModulePage basePath="/algo-trading" />} />
                          <Route path="/algo-trading/:tab" element={<AutonomousTradingModulePage basePath="/algo-trading" />} />

                          {/* Module 05: Portfolio & Risk Office */}
                          <Route path="/dashboard" element={<PortfolioRiskModulePage initialTab="overview" />} />
                          <Route path="/portfolio" element={<PortfolioRiskModulePage initialTab="portfolios" />} />
                          <Route path="/portfolio/:id" element={<PortfolioRiskModulePage initialTab="portfolios" detailPortfolioId="route" />} />
                          <Route path="/holdings" element={<PortfolioRiskModulePage initialTab="holdings" />} />
                          <Route path="/transactions" element={<PortfolioRiskModulePage initialTab="transactions" />} />
                          <Route path="/risk" element={<PortfolioRiskModulePage initialTab="risk" />} />
                          <Route path="/portfolio-simulation" element={<PortfolioRiskModulePage initialTab="simulator" />} />

                          {/* Module 06: Investment Decision & AI Command Center */}
                          <Route path="/decision-hub" element={<DecisionCommandModulePage initialTab="decision-hub" />} />
                          <Route path="/digital-twin" element={<DecisionCommandModulePage initialTab="digital-twin" />} />
                          <Route path="/knowledge-graph" element={<DecisionCommandModulePage initialTab="knowledge-graph" />} />
                          <Route path="/research-assistant" element={<DecisionCommandModulePage initialTab="research-assistant" />} />
                          <Route path="/risk-surveillance" element={<DecisionCommandModulePage initialTab="risk-surveillance" />} />
                          <Route path="/learning-feedback" element={<DecisionCommandModulePage initialTab="learning-feedback" />} />
                          <Route path="/journal" element={<DecisionCommandModulePage initialTab="journal" />} />
                          <Route path="/reports" element={<DecisionCommandModulePage initialTab="reports" />} />

                          {/* Module 07: Data & Model Governance Center */}
                          <Route path="/data-intelligence" element={<GovernanceCenterModulePage initialTab="data-intelligence" />} />
                          <Route path="/data-intelligence/:submodule" element={<GovernanceCenterModulePage initialTab="data-intelligence" />} />
                          <Route path="/data-center" element={<GovernanceCenterModulePage initialTab="data-ops" />} />
                          <Route path="/model-registry" element={<GovernanceCenterModulePage initialTab="model-registry" />} />
                          <Route path="/system-audit" element={<GovernanceCenterModulePage initialTab="system-audit" />} />
                          <Route path="/system-atlas" element={<GovernanceCenterModulePage initialTab="system-atlas" />} />
                          <Route path="/system-atlas/:section" element={<GovernanceCenterModulePage initialTab="system-atlas" />} />
                          <Route path="/architecture-workflows" element={<GovernanceCenterModulePage initialTab="architecture" />} />
                          <Route path="/learning" element={<GovernanceCenterModulePage initialTab="knowledge" initialKnowledgeSub="learning" />} />
                          <Route path="/academy" element={<GovernanceCenterModulePage initialTab="knowledge" initialKnowledgeSub="academy" />} />
                          <Route path="/visual-legend" element={<GovernanceCenterModulePage initialTab="knowledge" initialKnowledgeSub="visual-legend" />} />
                          <Route path="/settings" element={<GovernanceCenterModulePage initialTab="settings" />} />

                          <Route path="*" element={<Navigate to="/portfolio-office" replace />} />
                        </Routes>
                      </Suspense>
                    </TerminalErrorBoundary>
                  </TerminalShell>
                </ModuleInsightProvider>
              </QuantLabProvider>
            </PinGate>
          </DesktopProvider>
        </TerminalProvider>
      </SecurityProvider>
    </BrowserRouter>
    </MotionConfig>
  );
}
