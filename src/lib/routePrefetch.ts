/**
 * Lightweight route-chunk prefetcher for WealthRio.
 * Maps the 8 Unified Modules and legacy routes to lazy module imports.
 */

const prefetched = new Set<string>();

const MODULE_01 = () => import('../pages/unified/MarketOpportunityModulePage.tsx');
const MODULE_02 = () => import('../pages/unified/EquityResearchModulePage.tsx');
const MODULE_03 = () => import('../pages/unified/QuantStrategyModulePage.tsx');
const MODULE_04 = () => import('../pages/unified/SmartMoneyModulePage.tsx');
const MODULE_05 = () => import('../pages/unified/PortfolioRiskModulePage.tsx');
const MODULE_06 = () => import('../pages/unified/DecisionCommandModulePage.tsx');
const MODULE_07 = () => import('../pages/unified/GovernanceCenterModulePage.tsx');
const MODULE_08 = () => import('../pages/unified/AutonomousTradingModulePage.tsx');
const THEORY_HUB = () => import('../pages/TheoryLearningHubPage.tsx');

const ROUTE_IMPORTERS: Record<string, () => Promise<unknown>> = {
  '/market-opportunity': MODULE_01,
  '/markets': MODULE_01,
  '/stocks': MODULE_01,
  '/screener': MODULE_01,
  '/sectors': MODULE_01,
  '/dividends': MODULE_01,
  '/watchlists': MODULE_01,

  '/equity-research': MODULE_02,
  '/research': MODULE_02,
  '/valuation': MODULE_02,
  '/research-workbench': MODULE_02,

  '/quant-studio': MODULE_03,
  '/technical': MODULE_03,
  '/quant-lab': MODULE_03,
  '/backtest': MODULE_03,
  '/econophysics': MODULE_03,
  '/derivatives-bonds': MODULE_03,

  '/autonomous-trading': MODULE_08,
  '/algo-trading': MODULE_08,
  '/quant-studio/algo': MODULE_08,

  '/smart-money-lab': MODULE_04,

  '/portfolio-office': MODULE_05,
  '/dashboard': MODULE_05,
  '/portfolio': MODULE_05,
  '/portfolio-simulation': MODULE_05,
  '/holdings': MODULE_05,
  '/transactions': MODULE_05,
  '/risk': MODULE_05,

  '/decision-command': MODULE_06,
  '/decision-hub': MODULE_06,
  '/digital-twin': MODULE_06,
  '/knowledge-graph': MODULE_06,
  '/research-assistant': MODULE_06,
  '/risk-surveillance': MODULE_06,
  '/learning-feedback': MODULE_06,
  '/journal': MODULE_06,
  '/reports': MODULE_06,

  '/governance-center': MODULE_07,
  '/governance-center/knowledge': MODULE_07,
  '/governance-center/system-audit': MODULE_07,
  '/governance-center/settings': MODULE_07,
  '/data-intelligence': MODULE_07,
  '/data-center': MODULE_07,
  '/model-registry': MODULE_07,
  '/system-audit': MODULE_07,
  '/system-atlas': MODULE_07,
  '/architecture-workflows': MODULE_07,
  '/learning': MODULE_07,
  '/academy': MODULE_07,
  '/visual-legend': MODULE_07,
  '/settings': MODULE_07,

  '/theory-hub': THEORY_HUB,
};

export function prefetchRouteChunk(to: string): void {
  const clean = to.split('?')[0].replace(/\/+$/, '') || '/portfolio-office';
  const base = clean.startsWith('/quant-studio/algo')
    ? '/quant-studio/algo'
    : '/' + (clean.split('/')[1] || '');
  const key = ROUTE_IMPORTERS[clean] ? clean : ROUTE_IMPORTERS[base] ? base : clean;
  if (prefetched.has(key)) return;
  const loader = ROUTE_IMPORTERS[key];
  if (!loader) return;
  prefetched.add(key);
  void loader().catch(() => {
    prefetched.delete(key);
  });
}
