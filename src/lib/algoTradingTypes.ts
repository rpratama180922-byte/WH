export type AlgoDataStatus = 'LIVE' | 'DELAYED' | 'HISTORICAL' | 'INCOMPLETE';

export type AlgoSignalCategory =
  | 'BUY'
  | 'SELL'
  | 'HOLD'
  | 'WATCHLIST'
  | 'NO TRADE'
  | 'DATA INSUFFICIENT'
  | 'RISK BLOCKED';

export type AlgoExecutionMode = 'RESEARCH_ONLY' | 'PAPER_TRADING' | 'LIVE_DISABLED';

export type AlgoTimeframe = '1m' | '5m' | '15m' | '1H' | '4H' | '1D';

export type AlgoHorizon = 'intraday' | 'swing' | 'position';

export type AlgoStrategyFamily =
  | 'TREND_FOLLOWING'
  | 'MOMENTUM'
  | 'MEAN_REVERSION'
  | 'BREAKOUT'
  | 'RELATIVE_STRENGTH_ROTATION';

export type AlgoValidationVerdict =
  | 'PASS FOR PAPER TRADING'
  | 'NEEDS MORE VALIDATION'
  | 'REVISE'
  | 'REJECT'
  | 'PAUSE'
  | 'UNVALIDATED'
  | 'INVALID BACKTEST'
  | 'INCONCLUSIVE';

export type ScreeningBucket =
  | 'Strong Trend'
  | 'Momentum Candidate'
  | 'Breakout Watchlist'
  | 'Mean Reversion Candidate'
  | 'High Risk / Low Liquidity'
  | 'Excluded';

export interface AlgoOhlcvBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  adjustedClose?: number;
  sourceProvider?: string;
}

export interface AlgoCorporateAction {
  id: string;
  ticker: string;
  eventType: string;
  effectiveDate: string;
  announcementDate?: string | null;
  adjustmentFactor?: number | null;
  description?: string | null;
}

export interface AlgoStockInput {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  assetType?: string;
  listingStatus?: 'ACTIVE' | 'SUSPENDED' | 'DELISTED' | 'SPECIAL_MONITORING';
  close: number;
  prevClose: number;
  changePct: number;
  volume: number;
  tradingValue: number;
  marketCap: number | null;
  priceDate: string | null;
  sourceProvider: string;
  per?: number | null;
  pbv?: number | null;
  roePct?: number | null;
  der?: number | null;
  dividendYieldPct?: number | null;
  bars?: AlgoOhlcvBar[];
  corporateActions?: AlgoCorporateAction[];
}

export interface AlgoDataAuditReport {
  ticker: string;
  exchange: string;
  sourceName: string;
  retrievedAt: string;
  marketTimestamp: string | null;
  timezone: string;
  dataFrequency: AlgoTimeframe;
  adjustmentMethod: string;
  licenseStatus: string;
  dataStatus: AlgoDataStatus;
  qualityScore: number;
  totalBars: number;
  missingBarsCount: number;
  duplicateDatesCount: number;
  invalidPriceBarsCount: number;
  zeroVolumeBarsCount: number;
  corporateActionsCount: number;
  isTradableEquity: boolean;
  isValidForAnalysis: boolean;
  issues: string[];
  unavailableData: string[];
}

export interface AlgoScreeningConfig {
  minAvgDailyValueIdr: number;
  minAvgVolumeShares: number;
  maxAnnualizedVolatilityPct: number;
  minPriceIdr: number;
  minBarsRequired: number;
  timeframe: AlgoTimeframe;
  horizon: AlgoHorizon;
  sectorFilter?: string;
}

export interface AlgoScreeningItem {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  bucket: ScreeningBucket;
  listType: 'ELIGIBLE' | 'WATCHLIST' | 'EXCLUDED';
  timeframe: AlgoTimeframe;
  close: number;
  changePct: number;
  avgDailyValueIdr: number;
  avgVolume: number;
  annualizedVolPct: number | null;
  rsi14: number | null;
  adx14: number | null;
  ma20: number | null;
  ma50: number | null;
  ret20dPct: number | null;
  relativeStrengthPct: number | null;
  zScore20: number | null;
  atrPct: number | null;
  dataStatus: AlgoDataStatus;
  priceDate: string | null;
  sourceProvider: string;
  passedReasons: string[];
  riskNotes: string[];
  exclusionReasons: string[];
  recommendedStrategyId: string | null;
}

export interface AlgoStrategyDefinition {
  strategyId: string;
  name: string;
  version: string;
  family: AlgoStrategyFamily;
  hypothesis: string;
  universe: string;
  timeframe: AlgoTimeframe;
  horizon: AlgoHorizon;
  indicators: string[];
  parameters: Record<string, number>;
  entryRules: string[];
  exitRules: string[];
  positionSizingRule: string;
  marketFilters: string[];
  costAssumptions: {
    buyFeePct: number;
    sellFeeTaxPct: number;
    slippageBps: number;
    spreadBps: number;
  };
  invalidationCriteria: string[];
  knownRisks: string[];
  status: AlgoValidationVerdict;
  createdAt: string;
  updatedAt: string;
}

export interface AlgoRiskMandate {
  ownerConfirmed: boolean;
  capitalIdr: number;
  maxRiskPerTradePct: number;
  maxTotalExposurePct: number;
  maxSingleStockExposurePct: number;
  maxSectorExposurePct: number;
  maxDailyDrawdownPct: number;
  maxWeeklyDrawdownPct: number;
  maxTotalDrawdownPct: number;
  minDailyLiquidityIdr: number;
  maxSpreadBps: number;
  maxSlippageBps: number;
  maxTurnoverPctMonthly: number;
  maxOpenOrders: number;
  idxLotSize: number;
  buyFeePct: number;
  sellFeeTaxPct: number;
  updatedAt: string;
}

export interface AlgoModuleConfig {
  market: 'SAHAM';
  exchange: 'IDX (BEI)';
  tradingHorizon: AlgoHorizon;
  timeframe: AlgoTimeframe;
  strategyMode: 'MULTI_STRATEGY';
  dataMode: 'HISTORICAL' | 'DELAYED' | 'REALTIME';
  executionMode: AlgoExecutionMode;
  brokerIntegration: 'DISABLED';
  paperTradingEnabled: boolean;
  liveTradingEnabled: false;
  benchmarkSymbol: '^JKSE';
  killSwitchActive: boolean;
  killSwitchReason: string | null;
  killSwitchTriggeredAt: string | null;
}

export interface AlgoRiskGateStep {
  step: number;
  name: string;
  passed: boolean;
  severity: 'PASS' | 'WARN' | 'BLOCK';
  detail: string;
}

export interface AlgoSignalOutput {
  signal_id: string;
  ticker: string;
  exchange: string;
  as_of: string;
  data_status: 'VALID' | 'DELAYED' | 'INCOMPLETE';
  data_source: string;
  strategy: {
    id: string;
    name: string;
    version: string;
    timeframe: AlgoTimeframe;
  };
  signal: AlgoSignalCategory;
  thesis: string;
  trigger_conditions: string[];
  entry_zone: { low: number; high: number } | null;
  stop_loss: number | null;
  targets: Array<{ label: string; price: number; rrRatio: number }>;
  invalidation: string[];
  holding_horizon: AlgoHorizon;
  estimated_costs: {
    fees: number | null;
    feesPct: number | null;
    spread: number | null;
    slippage: number | null;
    note: string;
  };
  risk: {
    risk_per_trade: number | null;
    risk_per_trade_pct: number | null;
    position_size: number | null;
    position_lots: number | null;
    position_value_idr: number | null;
    portfolio_exposure_after_trade: number | null;
    sector_exposure_after_trade: number | null;
    risk_gate: 'APPROVED_FOR_PROPOSAL' | 'NOT_APPROVED' | 'RISK_BLOCKED' | 'DATA_BLOCKED';
    gate_steps: AlgoRiskGateStep[];
  };
  confidence: {
    score: number | null;
    method: string;
    sample_size: number;
    limitations: string[];
  };
  scenarios: {
    bullish: string;
    neutral: string;
    bearish: string;
  };
  decision: 'CREATE_PAPER_PROPOSAL' | 'WAIT_FOR_CONFIRMATION' | 'HOLD_EXISTING' | 'DO_NOT_TRADE' | 'REVIEW_RISK_LIMITS' | 'FIX_DATA_FIRST';
  disclaimer: string;
}

export interface AlgoBacktestTrade {
  tradeId: number;
  segment: 'IN_SAMPLE' | 'OUT_OF_SAMPLE';
  entryDate: string;
  exitDate: string;
  entryPrice: number;
  exitPrice: number;
  shares: number;
  lots: number;
  grossPnlIdr: number;
  feesIdr: number;
  slippageIdr: number;
  netPnlIdr: number;
  returnPct: number;
  holdingDays: number;
  exitReason: string;
}

export interface AlgoPerformanceMetrics {
  netReturnPct: number;
  grossReturnPct: number;
  cagrPct: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  sortinoRatio: number;
  calmarRatio: number;
  winRatePct: number;
  profitFactor: number;
  expectancyIdr: number;
  expectancyPct: number;
  turnoverPct: number;
  exposurePct: number;
  avgHoldingDays: number;
  totalTrades: number;
  totalFeesIdr: number;
  totalSlippageIdr: number;
  tailLossCvar95Pct: number;
  benchmarkReturnPct: number;
  excessReturnPct: number;
}

export interface AlgoWalkForwardWindow {
  windowIndex: number;
  trainStart: string;
  trainEnd: string;
  testStart: string;
  testEnd: string;
  bestParamLabel: string;
  inSampleReturnPct: number;
  outOfSampleReturnPct: number;
  oosSharpe: number;
  oosMaxDrawdownPct: number;
  oosTrades: number;
}

export interface AlgoSensitivityPoint {
  paramLabel: string;
  paramValue: number;
  netReturnPct: number;
  sharpeRatio: number;
  maxDrawdownPct: number;
  totalTrades: number;
}

export interface AlgoStressScenario {
  name: string;
  description: string;
  netReturnPct: number;
  maxDrawdownPct: number;
  sharpeRatio: number;
  passed: boolean;
}

export interface AlgoBiasAuditItem {
  check: string;
  status: 'PASS' | 'WARNING' | 'FAIL';
  detail: string;
}

export interface AlgoBacktestResult {
  experimentId: string;
  reproducibilityHash: string;
  createdAt: string;
  ticker: string;
  exchange: string;
  strategyId: string;
  strategyName: string;
  strategyVersion: string;
  simulationMode: 'EVENT_DRIVEN' | 'VECTORIZED';
  dataLabel: 'SIMULASI_BACKTEST';
  dataStatus: AlgoDataStatus;
  sourceName: string;
  periodStart: string;
  periodEnd: string;
  inSampleEnd: string;
  embargoDays: number;
  outOfSampleStart: string;
  initialCapitalIdr: number;
  parameters: Record<string, number>;
  executionAssumptions: {
    fillTiming: string;
    buyFeePct: number;
    sellFeeTaxPct: number;
    slippageBps: number;
    spreadBps: number;
    idxLotSize: number;
    maxVolumeParticipationPct: number;
    rejectedOrdersCount: number;
  };
  overallMetrics: AlgoPerformanceMetrics;
  inSampleMetrics: AlgoPerformanceMetrics;
  outOfSampleMetrics: AlgoPerformanceMetrics;
  equityCurve: Array<{
    date: string;
    equity: number;
    benchmarkEquity: number;
    drawdownPct: number;
    segment: 'IN_SAMPLE' | 'EMBARGO' | 'OUT_OF_SAMPLE';
  }>;
  monthlyReturns: Array<{ month: string; returnPct: number; segment: 'IN_SAMPLE' | 'OUT_OF_SAMPLE' }>;
  trades: AlgoBacktestTrade[];
  walkForward: AlgoWalkForwardWindow[];
  sensitivity: AlgoSensitivityPoint[];
  stressTests: AlgoStressScenario[];
  biasAudit: AlgoBiasAuditItem[];
  overfittingRisk: {
    pboProxyScore: number;
    oosDecayPct: number;
    level: 'LOW' | 'MODERATE' | 'HIGH';
    summary: string;
  };
  verdict: AlgoValidationVerdict;
  verdictReasons: string[];
  limitations: string[];
}

export interface AlgoPaperProposal {
  proposalId: string;
  signalId: string;
  idempotencyKey: string;
  createdAt: string;
  ticker: string;
  exchange: string;
  side: 'BUY' | 'SELL';
  strategyId: string;
  strategyVersion: string;
  quantityShares: number;
  quantityLots: number;
  orderType?: 'MARKET' | 'LIMIT';
  isManualTicket?: boolean;
  limitPrice: number;
  stopLoss: number | null;
  targetPrice: number | null;
  estimatedCostIdr: number;
  riskAmountIdr: number;
  thesis: string;
  status: 'PENDING_APPROVAL' | 'APPROVED_EXECUTED' | 'REJECTED' | 'CANCELLED_BY_KILL_SWITCH';
  decidedBy: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  fillPrice: number | null;
  actualSlippageBps: number | null;
  feesIdr: number | null;
}

export interface AlgoPaperPosition {
  ticker: string;
  exchange: string;
  sector: string;
  strategyId: string;
  shares: number;
  lots: number;
  avgEntryPrice: number;
  currentPrice: number;
  stopLoss: number | null;
  targetPrice: number | null;
  marketValueIdr: number;
  unrealizedPnlIdr: number;
  unrealizedPnlPct: number;
  openedAt: string;
}

export interface AlgoPaperReconciliationSnapshot {
  asOf: string;
  paperCashIdr: number;
  positionsValueIdr: number;
  totalEquityIdr: number;
  peakEquityIdr: number;
  drawdownPct: number;
  totalExposurePct: number;
  realizedPnlIdr: number;
  positionCount: number;
  sectorExposurePct: Record<string, number>;
}

export interface AlgoPaperSignalCycle {
  cycleId: string;
  startedAt: string;
  completedAt: string | null;
  status: 'RUNNING' | 'COMPLETED' | 'FAILED';
  scannedCount: number;
  eligibleCount: number;
  evaluatedCount: number;
  proposalIds: string[];
  skipped: Array<{
    ticker: string;
    strategyId: string | null;
    reason: string;
  }>;
  failureReason?: string;
}

export interface AlgoPaperCycleCandidate {
  ticker: string;
  strategyId: string;
}

export type AlgoIntelligenceDecision = 'PAPER_CANDIDATE' | 'WATCH' | 'NO_TRADE' | 'BLOCKED';
export type AlgoIntelligenceAgentStatus = 'COMPLETED' | 'UNAVAILABLE' | 'NOT_RUN' | 'BLOCKED';

export interface AlgoIntelligenceAgentFinding {
  agentNumber: number;
  agentId: string;
  name: string;
  status: AlgoIntelligenceAgentStatus;
  signal: string | null;
  evidence: string[];
  limitation: string | null;
  executionRef?: string | null;
  executedAt?: string | null;
}

export interface AlgoSurveillanceAnomaly {
  method: string;
  statisticValue: number;
  severity: string;
  isAnomaly: boolean;
  interpretation: string;
  limitations: string;
}

export interface AlgoMarketSurveillanceEvidence {
  status: 'COMPLETED' | 'UNAVAILABLE' | 'BLOCKED';
  benchmarkSymbol: string;
  source: string | null;
  sourceRef: string | null;
  asOfDate: string | null;
  observations: number;
  anomaly: AlgoSurveillanceAnomaly | null;
  unavailableReason: string | null;
}

export interface AlgoCrossSectionalAlphaEvidence {
  status: 'COMPLETED' | 'UNAVAILABLE' | 'BLOCKED';
  runId: string | null;
  createdAt: string | null;
  latestSignalDate: string | null;
  featureSet: string | null;
  universeCount: number | null;
  topk: number | null;
  rank: number | null;
  predScore: number | null;
  signal: string | null;
  testIc: number | null;
  testRankIc: number | null;
  sourceRef: string | null;
  unavailableReason: string | null;
}

export interface AlgoForecastHorizonResult {
  horizonDays: number;
  predictedClose: number;
  predictedReturnPct: number;
  lowerP10: number;
  medianP50: number;
  upperP90: number;
  holdoutMetrics: Record<string, number>;
}

export interface AlgoIntelligenceReview {
  reviewId: string;
  ticker: string;
  strategyId: string;
  createdAt: string;
  dataQuality: {
    status: 'PASS' | 'WARNING' | 'BLOCKED';
    score: number;
    source: string;
    priceDate: string | null;
    bars: number;
    issues: string[];
  };
  signal: {
    label: AlgoSignalCategory;
    riskGate: AlgoSignalOutput['risk']['risk_gate'];
    strategyVerdict: AlgoValidationVerdict | null;
    experimentId: string | null;
  };
  physics: {
    status: 'COMPLETED' | 'UNAVAILABLE';
    regime: string | null;
    signal: string | null;
    mci: number | null;
    mspi: number | null;
    tier3Trades: string;
    tier4OrderBook: string;
    unavailableReason: string | null;
  };
  marketSurveillance?: AlgoMarketSurveillanceEvidence;
  crossSectionalAlpha?: AlgoCrossSectionalAlphaEvidence;
  forecast: {
    status: 'COMPLETED' | 'UNAVAILABLE';
    model: string | null;
    horizons: AlgoForecastHorizonResult[];
    holdoutBars: number | null;
    walkForwardFolds: number;
    trainedThrough: string | null;
    unavailableReason: string | null;
  };
  agents: AlgoIntelligenceAgentFinding[];
  disagreements?: string[];
  decision: AlgoIntelligenceDecision;
  hardRiskVeto: boolean;
  rationale: string[];
  executionBoundary: 'PAPER_ONLY_HUMAN_APPROVAL_REQUIRED';
}

export interface AlgoAuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  component:
    | 'MARKET_DATA_ENGINE'
    | 'STRATEGY_ENGINE'
    | 'BACKTEST_ENGINE'
    | 'RISK_ENGINE'
    | 'SIGNAL_ENGINE'
    | 'HUMAN_APPROVAL_GATE'
    | 'PAPER_EXECUTION'
    | 'KILL_SWITCH'
    | 'AI_RESEARCH'
    | 'CHIEF_INTELLIGENCE';
  action: string;
  ticker?: string | null;
  strategyId?: string | null;
  verdict?: string | null;
  hash?: string | null;
  detail: string;
}
