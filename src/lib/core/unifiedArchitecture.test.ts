import test from 'node:test';
import assert from 'node:assert/strict';
import type { StockSummary } from '../../context/TerminalContext.tsx';
import {
  UNIFIED_MODULES,
  UNIFIED_MODULE_NAV_ITEMS,
  SHARED_CORE_SERVICES,
  resolveUnifiedModuleFromPath,
  buildStockOpportunityCandidates,
  evaluateDataEligibilityGate,
  evaluatePortfolioSuitability,
  CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  evaluateStrategyDeploymentGate,
} from './index.ts';

function makeStock(overrides: Partial<StockSummary> = {}): StockSummary {
  return {
    id: 'asset-bbca',
    symbol: 'BBCA',
    yahooSymbol: 'BBCA.JK',
    name: 'Bank Central Asia Tbk',
    board: 'UTAMA',
    listingDate: '2000-05-31',
    listingStatus: 'ACTIVE',
    isSyariah: false,
    indicesMembership: ['LQ45', 'IDX30'],
    sectorCode: 'FIN',
    sectorName: 'Keuangan & Perbankan',
    industryName: 'Bank',
    sharesOutstanding: 123_275_000_000,
    close: 9500,
    prevClose: 9400,
    changePct: 1.06,
    volume: 65_000_000,
    tradingValue: 617_500_000_000,
    marketCap: 1_171_112_500_000_000,
    priceDate: '2026-12-11',
    sourceProvider: 'YAHOO_FINANCE',
    high52w: 10800,
    low52w: 8800,
    beta1y: 0.88,
    ratios: {
      asOfDate: '2026-09-30',
      per: 14.5,
      pbv: 4.1,
      peg: 1.2,
      evEbitda: null,
      roePct: 21.8,
      roaPct: 3.7,
      roicPct: 18.2,
      der: 5.1,
      currentRatio: null,
      grossMarginPct: null,
      operatingMarginPct: 58,
      netMarginPct: 49,
      revenueGrowthPct: 11,
      epsGrowthPct: 12,
      netIncomeGrowthPct: 12,
      dividendYieldPct: 3.1,
      payoutRatioPct: 55,
      eps: 655,
      bvps: 2317,
      freeCashFlow: 50_000_000_000_000,
    },
    technicals: {
      rsi14: 58,
      sma20: 9350,
      sma50: 9200,
      sma200: 9050,
      macd: 42,
      macdSignal: 30,
      goldenCross: true,
      deathCross: false,
      volumeBreakout: true,
      momentum20dPct: 4.8,
    },
    ...overrides,
  };
}

test('Platform registry defines exactly 8 unified modules and 12 shared core services', () => {
  assert.equal(UNIFIED_MODULES.length, 8);
  assert.equal(SHARED_CORE_SERVICES.length, 12);

  assert.equal(resolveUnifiedModuleFromPath('/market-opportunity').id, 'MOD_01_MARKET_OPPORTUNITY');
  assert.equal(resolveUnifiedModuleFromPath('/screener').id, 'MOD_01_MARKET_OPPORTUNITY');
  assert.equal(resolveUnifiedModuleFromPath('/stocks/BBCA').id, 'MOD_02_EQUITY_RESEARCH');
  assert.equal(resolveUnifiedModuleFromPath('/valuation').id, 'MOD_02_EQUITY_RESEARCH');
  assert.equal(resolveUnifiedModuleFromPath('/quant-lab/qlib-bei').id, 'MOD_03_QUANT_STRATEGY');
  assert.equal(resolveUnifiedModuleFromPath('/smart-money-lab').id, 'MOD_04_SMART_MONEY');
  assert.equal(resolveUnifiedModuleFromPath('/transactions').id, 'MOD_05_PORTFOLIO_RISK');
  assert.equal(resolveUnifiedModuleFromPath('/decision-hub').id, 'MOD_06_DECISION_AI');
  assert.equal(resolveUnifiedModuleFromPath('/system-audit').id, 'MOD_07_GOVERNANCE');
  assert.equal(resolveUnifiedModuleFromPath('/autonomous-trading').id, 'MOD_08_AUTONOMOUS_TRADING');
  assert.equal(resolveUnifiedModuleFromPath('/autonomous-trading/paper-approval').id, 'MOD_08_AUTONOMOUS_TRADING');
  assert.equal(resolveUnifiedModuleFromPath('/algo-trading/risk-governance').id, 'MOD_08_AUTONOMOUS_TRADING');
  assert.equal(resolveUnifiedModuleFromPath('/quant-studio/algo').id, 'MOD_08_AUTONOMOUS_TRADING');
  assert.equal(resolveUnifiedModuleFromPath('/quant-studio/algo/paper-approval').id, 'MOD_08_AUTONOMOUS_TRADING');
  assert.equal(resolveUnifiedModuleFromPath('/quant-studio').id, 'MOD_03_QUANT_STRATEGY');
  assert.equal(resolveUnifiedModuleFromPath('/quant-studio/econometrics').id, 'MOD_03_QUANT_STRATEGY');

  assert.deepEqual(
    UNIFIED_MODULE_NAV_ITEMS.find((item) => item.moduleId === 'MOD_08_AUTONOMOUS_TRADING'),
    {
      moduleId: 'MOD_08_AUTONOMOUS_TRADING',
      to: '/autonomous-trading',
      label: '08 · Autonomous Trading Intelligence',
    }
  );
});

test('all unified modules expose offline capabilities and explicitly identify network-dependent actions', () => {
  assert.equal(UNIFIED_MODULES.length, 8);
  for (const module of UNIFIED_MODULES) {
    assert.ok(module.offlineCapabilities.length > 0, `${module.id} must describe local/offline behavior`);
    assert.ok(module.onlineOnlyActions.length > 0, `${module.id} must identify network-dependent actions`);
  }

  const autonomous = UNIFIED_MODULES.find((module) => module.id === 'MOD_08_AUTONOMOUS_TRADING');
  assert.ok(autonomous);
  assert.match(autonomous.offlineCapabilities.join(' '), /order live tetap nonaktif/i);
  assert.match(autonomous.onlineOnlyActions.join(' '), /Live broker execution tidak tersedia/i);
});

test('Data Eligibility Gate blocks broken stocks and enforces provenance tags', () => {
  const valid = makeStock();
  const blocked = makeStock({ symbol: 'ZERO', close: 0, tradingValue: 0, ratios: null });

  assert.equal(evaluateDataEligibilityGate(valid).status, 'VERIFIED_ELIGIBLE');
  assert.equal(evaluateDataEligibilityGate(blocked).status, 'BLOCKED_BY_GOVERNANCE');

  const ranked = buildStockOpportunityCandidates({
    stocks: [blocked, valid],
    perspective: 'MARKET_OPPORTUNITY',
    limit: 5,
  });
  assert.equal(ranked[0].symbol, 'BBCA');
  assert.equal(ranked[1].symbol, 'ZERO');
  assert.equal(ranked[1].standaloneRating, 'GOVERNANCE_HOLD');
});

test('Portfolio Suitability Evaluator detects concentration breach even for attractive stocks', () => {
  const bbca = makeStock();
  const fit = evaluatePortfolioSuitability({
    stock: bbca,
    portfolioTotalValue: 100_000_000,
    holdings: [
      { symbol: 'BBCA', sectorName: 'Keuangan & Perbankan', weightPct: 22, marketValue: 22_000_000 },
      { symbol: 'BMRI', sectorName: 'Keuangan & Perbankan', weightPct: 16, marketValue: 16_000_000 },
    ],
    proposedAllocationIdr: 10_000_000,
    settings: { riskMaxPositionPct: 25, riskMaxVolatilityPct: 25, riskMinCashPct: 5 },
  });

  assert.equal(fit.verdict, 'UNSUITABLE_CONCENTRATION');
  assert.equal(fit.mandateCompliant, false);
  assert.ok(fit.postTradeWeightPct > 25);
});

test('Strategy Deployment Risk Gate blocks unvalidated strategies and passes compliant ones', () => {
  const unvalidated = evaluateStrategyDeploymentGate({
    adapterId: 'QUANT_ENGINE_V2',
    strategyName: 'Overfit Test',
    universe: 'LQ45',
    totalReturnPct: 40,
    cagrPct: 28,
    sharpeRatio: 1.5,
    sortinoRatio: 1.8,
    maxDrawdownPct: -12,
    winRatePct: 60,
    numTrades: 8,
    outOfSampleSharpe: null,
    monteCarloRuinProbPct: null,
    assumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  });
  assert.equal(unvalidated.approvedForPaperDeployment, false);
  assert.equal(unvalidated.gateStatus, 'BLOCKED');

  const compliant = evaluateStrategyDeploymentGate({
    adapterId: 'QUANT_ENGINE_V2',
    strategyName: 'Validated Momentum LQ45',
    universe: 'LQ45',
    totalReturnPct: 22,
    cagrPct: 16,
    sharpeRatio: 1.25,
    sortinoRatio: 1.65,
    maxDrawdownPct: -14,
    winRatePct: 55,
    numTrades: 42,
    outOfSampleSharpe: 0.78,
    walkForwardEfficiencyPct: 68,
    monteCarloRuinProbPct: 3.5,
    assumptions: CANONICAL_IDX_EXECUTION_ASSUMPTIONS,
  });
  assert.equal(compliant.approvedForPaperDeployment, true);
  assert.equal(compliant.gateStatus, 'PASSED');
  assert.equal(compliant.score, 100);
});
