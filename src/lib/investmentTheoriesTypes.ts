export type TheoryDomainId =
  | 'value-fundamental'
  | 'mpt-portfolio'
  | 'technical-price'
  | 'quant-factor'
  | 'behavioral'
  | 'macro-monetary'
  | 'derivatives-options'
  | 'fixed-income'
  | 'microstructure-smartmoney'
  | 'risk-sizing'
  | 'corporate-valuation'
  | 'dividend-income'
  | 'econophysics-complexity'
  | 'sharia-idx'
  | 'algo-execution'
  | 'idx-structure'
  | 'alternatives-commodities'
  | 'reits-realassets'
  | 'esg-sustainable'
  | 'tax-wealth'
  | 'ai-ml-finance'
  | 'credit-distressed'
  | 'ma-event-driven'
  | 'fx-global-macro'
  | 'digital-assets-defi'
  | 'actuarial-pension'
  | 'banking-basel'
  | 'private-equity-vc'
  | 'hedge-fund-strategies'
  | 'secular-demographics'
  | 'forensic-accounting'
  | 'game-theory-markets'
  | 'emerging-markets'
  | 'corporate-governance'
  | 'econometrics-timeseries'
  | 'islamic-finance-advanced'
  | 'personal-finance-lifecycle'
  | 'geopolitics-energy'
  | 'etf-structured-products'
  | 'competitive-moat-strategy';

export type TheoryDifficulty = 'PEMULA' | 'MENENGAH' | 'LANJUTAN';

export type TheoryChartKind =
  | 'efficient_frontier'
  | 'capm_sml'
  | 'dcf_compounding'
  | 'candlestick_indicator'
  | 'option_payoff'
  | 'bond_yield_duration'
  | 'prospect_utility'
  | 'macro_cycle'
  | 'kelly_growth'
  | 'orderflow_micro'
  | 'stochastic_fan'
  | 'esg_sharia_matrix';

export type TheoryReferenceType = 'paper' | 'book' | 'regulation' | 'standard';

export interface TheoryReference {
  id: string;
  author: string;
  year: number;
  title: string;
  publication: string;
  type: TheoryReferenceType;
  url?: string;
}

export interface TheorySliderSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
}

export interface TheoryQuizItem {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface TheoryDomainMeta {
  id: TheoryDomainId;
  order: number;
  shortLabel: string;
  label: string;
  description: string;
  defaultChartKind: TheoryChartKind;
  accentHex: string;
  theoryCount: number;
}

export interface InvestmentTheory {
  id: string;
  index: number;
  code: string;
  domainId: TheoryDomainId;
  domainLabel: string;
  subtopic: string;
  title: string;
  englishTitle: string;
  difficulty: TheoryDifficulty;
  author: string;
  year: number;
  summary: string;
  intuition: string;
  formula: string;
  variablesNote: string;
  idxExample: string;
  assumptions: string[];
  limitations: string[];
  chartKind: TheoryChartKind;
  chartTitle: string;
  sliders: TheorySliderSpec[];
  references: TheoryReference[];
  quiz: TheoryQuizItem;
}

export interface TheoryProgressState {
  masteredIds: string[];
  bookmarkedIds: string[];
  quizCorrectIds: string[];
  lastViewedId: string | null;
  streakDays: number;
  lastStudyDate: string | null;
}

export interface ChartSimulationPoint {
  x: number;
  label: string;
  primary: number;
  secondary?: number;
  tertiary?: number;
  marker?: number;
}

export interface ChartReadoutMetric {
  label: string;
  value: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}

export interface ChartSimulationOutput {
  points: ChartSimulationPoint[];
  xLabel: string;
  yLabel: string;
  primaryLabel: string;
  secondaryLabel?: string;
  tertiaryLabel?: string;
  referenceNote: string;
  readouts: ChartReadoutMetric[];
}
