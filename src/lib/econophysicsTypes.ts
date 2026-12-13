export type EconoDataStatus = 'VALID' | 'DELAYED' | 'HISTORICAL' | 'INCOMPLETE';
export type EconoReturnType = 'LOG' | 'SIMPLE';
export type EconoCorrMethod = 'PEARSON' | 'SPEARMAN' | 'KENDALL';
export type EconoFrequency = '1D' | '1W' | '1M';

export type EconoRegimeLabel =
  | 'low-volatility'
  | 'high-volatility'
  | 'trending'
  | 'range-bound'
  | 'liquidity-stressed'
  | 'correlation-breakdown'
  | 'broad-market-selloff'
  | 'recovery-transition';

export interface EconoOhlcvBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjustedClose?: number;
  volume: number;
  sourceProvider?: string;
}

export interface EconoCorporateAction {
  id: string;
  eventType: string;
  effectiveDate: string;
  adjustmentFactor: number | null;
  description: string | null;
}

export interface EconoStockSeriesInput {
  ticker: string;
  name: string;
  exchange: string;
  sector: string;
  assetType?: string;
  listingStatus?: 'ACTIVE' | 'SUSPENDED' | 'DELISTED';
  bars: EconoOhlcvBar[];
  corporateActions?: EconoCorporateAction[];
}

export interface EconoDataAudit {
  ticker: string;
  exchange: string;
  sector: string;
  sourceName: string;
  retrievedAt: string;
  marketTimestamp: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  frequency: EconoFrequency;
  timezone: string;
  datasetVersion: string;
  dataStatus: EconoDataStatus;
  totalBars: number;
  returnCount: number;
  missingBarsCount: number;
  duplicateDatesCount: number;
  invalidPriceBarsCount: number;
  zeroVolumeBarsCount: number;
  outlierBarsCount: number;
  corporateActionsCount: number;
  corporateActionAdjusted: boolean;
  isTradableEquity: boolean;
  isFitForResearch: boolean;
  sampleWarning: string | null;
  issues: string[];
  unavailableDatasets: string[];
}

export interface EconoDistributionBin {
  binCenterPct: number;
  binLabel: string;
  empiricalDensity: number;
  empiricalCount: number;
  gaussianDensity: number;
  studentTDensity: number;
}

export interface EconoQqPoint {
  theoreticalZ: number;
  empiricalZ: number;
}

export interface EconoAcfPoint {
  lag: number;
  returnAcf: number;
  absReturnAcf: number;
  sqReturnAcf: number;
  pacf: number;
  confBound: number;
}

export interface EconoHorizonGaussianity {
  horizonLabel: string;
  horizonDays: number;
  sampleSize: number;
  meanPct: number;
  stdPct: number;
  skewness: number;
  excessKurtosis: number;
  ksDistanceNormal: number;
}

export interface EconoDistributionProfile {
  returnType: EconoReturnType;
  sampleSize: number;
  meanPct: number;
  medianPct: number;
  variancePctSq: number;
  stdPct: number;
  annualizedVolPct: number;
  skewness: number;
  kurtosis: number;
  excessKurtosis: number;
  jarqueBeraStat: number;
  ksDistanceNormal: number;
  ksRejectsNormal5Pct: boolean;
  hillTailIndexAlpha: number | null;
  tailThresholdQuantile: number;
  tailExceedance3SigmaPct: number;
  gaussianExpected3SigmaPct: number;
  tailClassification: 'HEAVY_TAIL' | 'MODERATE_TAIL' | 'NEAR_GAUSSIAN' | 'DATA_INSUFFICIENT';
  quantilesPct: {
    q01: number;
    q05: number;
    q25: number;
    q50: number;
    q75: number;
    q95: number;
    q99: number;
  };
  gainLossAsymmetry: {
    positiveDaysPct: number;
    negativeDaysPct: number;
    avgGainPct: number;
    avgLossPct: number;
    upsideVolPct: number;
    downsideVolPct: number;
    downsideUpsideVolRatio: number;
    maxDrawdownPct: number;
  };
  volatilityClustering: {
    lag1AbsReturnAcf: number;
    lag5AbsReturnAcf: number;
    lag10AbsReturnAcf: number;
    lag1SqReturnAcf: number;
    archLmProxyStat: number;
    garchPersistenceProxy: number;
    clusteringDetected: boolean;
    rollingVolSeries: Array<{
      date: string;
      vol20dAnnPct: number;
      absReturnPct: number;
      returnPct: number;
    }>;
  };
  volumePriceRelation: {
    corrVolumeAbsReturn: number;
    corrVolumeSignedReturn: number;
    corrVolumeVolatility: number;
    note: string;
  };
  histogram: EconoDistributionBin[];
  qqPlot: EconoQqPoint[];
  acfSeries: EconoAcfPoint[];
  aggregationalGaussianity: EconoHorizonGaussianity[];
  methodNotes: string[];
}

export interface EconoScalingPoint {
  scale: number;
  logScale: number;
  logFluctuationDfa: number;
  logFluctuationDma: number;
  logVarianceRatio: number;
}

export interface EconoMultifractalPoint {
  q: number;
  hq: number;
  hqSurrogate: number;
  tauQ: number;
  alpha: number;
  fAlpha: number;
}

export interface EconoScalingComplexityProfile {
  sampleSize: number;
  hurstDfa: number | null;
  hurstDma: number | null;
  hurstRs: number | null;
  hurstConsensus: number | null;
  hurstUncertaintyBand: number | null;
  hurstInterpretation: 'PERSISTENT_INDICATION' | 'NEAR_RANDOM_WALK' | 'ANTI_PERSISTENT_INDICATION' | 'INCONCLUSIVE';
  dfaR2: number | null;
  scalingPoints: EconoScalingPoint[];
  multifractal: {
    enabled: boolean;
    spectrumWidthDeltaAlpha: number | null;
    surrogateSpectrumWidthDeltaAlpha: number | null;
    longRangeShareNote: string;
    points: EconoMultifractalPoint[];
  };
  entropy: {
    shannonEntropyBits: number | null;
    normalizedShannon: number | null;
    permutationEntropyOrder3: number | null;
    sampleEntropy: number | null;
    approximateEntropy: number | null;
    lempelZivComplexity: number | null;
    transferEntropyFromBenchmark: number | null;
    rollingEntropySeries: Array<{
      date: string;
      permutationEntropy: number;
      shannonEntropy: number;
    }>;
  };
  sensitivityAcrossWindows: Array<{
    windowLabel: string;
    bars: number;
    hurstDfa: number | null;
    permutationEntropy: number | null;
  }>;
  caveats: string[];
}

export interface EconoRegimePoint {
  date: string;
  close: number;
  vol20dAnnPct: number;
  rollingCorrBenchmark: number | null;
  regime: EconoRegimeLabel;
  regimeConfidence: number | null;
  changePointScore: number;
}

export interface EconoChangePointCandidate {
  date: string;
  variableChanged: string;
  beforeMean: number;
  afterMean: number;
  magnitudeZ: number;
  uncertaintyNote: string;
  alternativeExplanations: string[];
}

export interface EconoRegimeAndAnomalyProfile {
  currentRegime: EconoRegimeLabel;
  regimeProbabilities: Record<EconoRegimeLabel, number>;
  regimeStabilityPct: number;
  transitionMatrix: Array<{ from: EconoRegimeLabel; to: EconoRegimeLabel; probability: number }>;
  featureContributions: Array<{ feature: string; value: string; influence: string }>;
  timeline: EconoRegimePoint[];
  changePoints: EconoChangePointCandidate[];
  bubbleDynamics: {
    status: 'ANOMALY_DETECTED' | 'NOT_DETECTED' | 'INCONCLUSIVE';
    method: string;
    period: string;
    explosivenessStat: number;
    lpplAccelerationScore: number;
    priceDeviationFromTrendZ: number;
    abnormalVolumeRatio: number;
    maxRecentDrawdownPct: number;
    robustnessNote: string;
    falsePositiveWarning: string;
    alternativeExplanations: string[];
  };
  contagionProfile: {
    benchmarkCorrFull: number | null;
    benchmarkCorrRecent60d: number | null;
    benchmarkCorrDownside: number | null;
    downsideTailCoMovementPct: number | null;
    rollingCorrShift: number | null;
    interpretation: string;
  };
}

export interface EconoMicrostructureProfile {
  orderBookAvailable: false;
  orderBookStatus: 'NOT_AVAILABLE';
  orderBookDisclosure: string;
  amihudIlliquidity: {
    meanIlliqPerBillionIdr: number | null;
    medianIlliqPerBillionIdr: number | null;
    latestIlliqPerBillionIdr: number | null;
    liquidityRegime: 'LIQUID' | 'MODERATE' | 'STRESSED' | 'DATA_INSUFFICIENT';
    unitNote: string;
    series: Array<{ date: string; illiqPerBillionIdr: number; tradingValueBillionIdr: number }>;
  };
  rollSpreadProxyBps: number | null;
  corwinSchultzSpreadBps: number | null;
  zeroVolumeSharePct: number;
  turnoverStressEvents: number;
  caveats: string[];
}

export interface EconoNetworkNode {
  ticker: string;
  name: string;
  sector: string;
  degree: number;
  weightedDegree: number;
  betweennessCentrality: number;
  eigenvectorCentrality: number;
  clusteringCoefficient: number;
  communityId: number;
  communityLabel: string;
  annualizedVolPct: number;
  marketModeLoading: number;
}

export interface EconoNetworkEdge {
  source: string;
  target: string;
  weight: number;
  distance: number;
}

export interface EconoRmtEigenSpectrumPoint {
  index: number;
  eigenvalue: number;
  varianceExplainedPct: number;
  classification: 'MARKET_MODE' | 'SECTOR_MODE' | 'NOISE_BULK' | 'SUB_NOISE';
}

export interface EconoMarchenkoPasturPoint {
  lambda: number;
  theoreticalDensity: number;
  empiricalDensity: number;
}

export interface EconoHerdingCrossSection {
  csadMean: number;
  csadRecent20d: number;
  cssdMean: number;
  herdingGamma2Coeff: number;
  herdingTStat: number;
  evidenceStatus: 'HERDING_INDICATION' | 'NO_CLEAR_HERDING' | 'INCONCLUSIVE';
  correlationConvergenceRecent: number;
  correlationBaseline: number;
  alternativeExplanations: string[];
  series: Array<{ date: string; csadPct: number; marketReturnPct: number; avgPairwiseCorr: number }>;
}

export interface EconoCorrelationRmtNetworkResult {
  asOf: string;
  universeCount: number;
  syncedObservations: number;
  periodStart: string;
  periodEnd: string;
  corrMethod: EconoCorrMethod;
  edgeThreshold: number;
  rollingWindow: number;
  tickers: string[];
  sectors: string[];
  correlationMatrix: number[][];
  rmt: {
    qRatioNOverT: number;
    sigmaSq: number;
    lambdaMinMp: number;
    lambdaMaxMp: number;
    eigenvaluesAboveMp: number;
    marketModeVariancePct: number;
    sectorModesVariancePct: number;
    noiseBulkVariancePct: number;
    eigenSpectrum: EconoRmtEigenSpectrumPoint[];
    mpDensityCurve: EconoMarchenkoPasturPoint[];
    assumptions: string[];
  };
  network: {
    edgeDefinition: string;
    nodeCount: number;
    edgeCount: number;
    networkDensity: number;
    avgClusteringCoefficient: number;
    modularity: number;
    communityCount: number;
    nodes: EconoNetworkNode[];
    edges: EconoNetworkEdge[];
    dynamicStabilitySeries: Array<{
      date: string;
      avgCorr: number;
      density: number;
      maxEigenvalue: number;
    }>;
    thresholdSensitivity: Array<{
      threshold: number;
      edgeCount: number;
      density: number;
      topCentralTicker: string;
      communityCount: number;
    }>;
    causationWarning: string;
  };
  herding: EconoHerdingCrossSection;
}

export interface EconoAbmParams {
  steps: number;
  seed: number;
  initialPrice: number;
  fundamentalValue: number;
  fundamentalistWeight: number;
  chartistWeight: number;
  noiseTraderWeight: number;
  liquidityProviderWeight: number;
  institutionalWeight: number;
  marketMakerWeight: number;
  transactionCostBps: number;
  liquidityDepth: number;
  informationShockStd: number;
  herdingIntensity: number;
}

export interface EconoAbmResult {
  dataLabel: 'SIMULASI_ABM_BUKAN_DATA_AKTUAL';
  disclaimer: string;
  params: EconoAbmParams;
  series: Array<{
    step: number;
    price: number;
    fundamentalValue: number;
    logReturnPct: number;
    rollingVolPct: number;
    orderImbalance: number;
    herdingFraction: number;
    spreadBps: number;
  }>;
  stylizedFactComparison: {
    simulatedMeanReturnPct: number;
    simulatedStdPct: number;
    simulatedSkewness: number;
    simulatedExcessKurtosis: number;
    simulatedLag1AbsAcf: number;
    simulatedMaxDrawdownPct: number;
    simulatedAvgSpreadBps: number;
    fatTailsEmerged: boolean;
    volClusteringEmerged: boolean;
  };
  agentSummary: Array<{
    agentType: string;
    weightPct: number;
    behavioralRule: string;
    avgOrderSharePct: number;
  }>;
}

export interface EconoSingleStockReport {
  experimentId: string;
  datasetVersion: string;
  createdAt: string;
  dataLabel: 'DATA_AKTUAL_RISET';
  audit: EconoDataAudit;
  distribution: EconoDistributionProfile;
  scaling: EconoScalingComplexityProfile;
  regime: EconoRegimeAndAnomalyProfile;
  microstructure: EconoMicrostructureProfile;
  structuredTextReport: string;
  researchConclusion: string;
  limitations: string[];
}

export interface EconoExperimentRecord {
  experiment_id: string;
  hypothesis: string;
  dataset_version: string;
  ticker_universe: string[];
  date_range: string;
  frequency: EconoFrequency;
  method: string;
  parameter_set: Record<string, string | number | boolean>;
  software_version: string;
  random_seed: number | null;
  result_metrics: Record<string, string | number | boolean | null>;
  limitations: string[];
  status: 'REGISTERED' | 'COMPLETED' | 'INCONCLUSIVE';
  created_at: string;
}

export interface EconoAuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  service:
    | 'stock-data-service'
    | 'data-quality-service'
    | 'return-statistics-service'
    | 'scaling-analysis-service'
    | 'multifractal-service'
    | 'correlation-service'
    | 'random-matrix-service'
    | 'network-analysis-service'
    | 'regime-detection-service'
    | 'microstructure-service'
    | 'agent-simulation-service'
    | 'insight-report-service'
    | 'research-audit-service';
  action: string;
  tickerOrUniverse?: string | null;
  experimentId?: string | null;
  detail: string;
}
