import type { TheoryChartKind, TheoryDifficulty, TheoryReference, TheorySliderSpec } from './investmentTheoriesTypes.ts';

export interface CompactPillar {
  code: string;
  title: string;
  en: string;
  subtopic: string;
  author: string;
  year: number;
  diff: TheoryDifficulty;
  summary: string;
  intuition: string;
  formula: string;
  vars: string;
  idx: string;
  chart?: TheoryChartKind;
  refs?: TheoryReference[];
}

export interface CompactDomain {
  id: string;
  order: number;
  shortLabel: string;
  label: string;
  description: string;
  defaultChartKind: TheoryChartKind;
  accentHex: string;
  defaultRefs: TheoryReference[];
  pillars: CompactPillar[];
}

export const CHART_SLIDERS: Record<TheoryChartKind, TheorySliderSpec[]> = {
  efficient_frontier: [
    { key: 'corr', label: 'Korelasi Antar Aset (ρ)', min: -0.9, max: 0.95, step: 0.05, defaultValue: 0.25, unit: '' },
    { key: 'rf', label: 'Suku Bunga Bebas Risiko', min: 2, max: 9, step: 0.25, defaultValue: 6.25, unit: '%' },
    { key: 'volSpread', label: 'Sebaran Volatilitas', min: 8, max: 32, step: 1, defaultValue: 18, unit: '%' },
  ],
  capm_sml: [
    { key: 'rf', label: 'Risk-Free Rate (Rf)', min: 2, max: 10, step: 0.25, defaultValue: 6.5, unit: '%' },
    { key: 'erp', label: 'Equity Risk Premium', min: 2, max: 10, step: 0.25, defaultValue: 6.0, unit: '%' },
    { key: 'beta', label: 'Beta Saham (β)', min: 0.2, max: 2.2, step: 0.05, defaultValue: 1.15, unit: 'β' },
  ],
  dcf_compounding: [
    { key: 'growth', label: 'Pertumbuhan Tahunan', min: 2, max: 22, step: 0.5, defaultValue: 11, unit: '%' },
    { key: 'discount', label: 'Tingkat Diskonto / WACC', min: 5, max: 18, step: 0.5, defaultValue: 10.5, unit: '%' },
    { key: 'mos', label: 'Margin Keamanan (MoS)', min: 0, max: 50, step: 1, defaultValue: 25, unit: '%' },
  ],
  candlestick_indicator: [
    { key: 'period', label: 'Periode Lookback', min: 5, max: 30, step: 1, defaultValue: 14, unit: 'bar' },
    { key: 'vol', label: 'Amplitudo Volatilitas', min: 1, max: 6, step: 0.25, defaultValue: 2.5, unit: '%' },
    { key: 'trend', label: 'Kekuatan Tren', min: -3, max: 5, step: 0.25, defaultValue: 1.6, unit: '%' },
  ],
  option_payoff: [
    { key: 'strike', label: 'Harga Strike (K)', min: 70, max: 130, step: 2, defaultValue: 100, unit: '' },
    { key: 'iv', label: 'Volatilitas Tersirat (σ)', min: 10, max: 70, step: 2, defaultValue: 30, unit: '%' },
    { key: 'premium', label: 'Premi / Biaya', min: 1, max: 20, step: 0.5, defaultValue: 7, unit: '' },
  ],
  bond_yield_duration: [
    { key: 'yield', label: 'Yield to Maturity', min: 3, max: 13, step: 0.25, defaultValue: 6.75, unit: '%' },
    { key: 'coupon', label: 'Kupon Tahunan', min: 3, max: 12, step: 0.25, defaultValue: 6.5, unit: '%' },
    { key: 'maturity', label: 'Tenor Jatuh Tempo', min: 1, max: 30, step: 1, defaultValue: 10, unit: 'th' },
  ],
  prospect_utility: [
    { key: 'lossAversion', label: 'Loss Aversion (λ)', min: 1, max: 3.5, step: 0.05, defaultValue: 2.25, unit: 'x' },
    { key: 'alpha', label: 'Sensitivitas Margin (α)', min: 0.4, max: 1.0, step: 0.02, defaultValue: 0.88, unit: '' },
    { key: 'shock', label: 'Titik Hasil Portofolio', min: -40, max: 40, step: 2, defaultValue: -15, unit: '%' },
  ],
  macro_cycle: [
    { key: 'rate', label: 'Suku Bunga Kebijakan', min: 2.5, max: 10, step: 0.25, defaultValue: 6.0, unit: '%' },
    { key: 'inflation', label: 'Inflasi Tahunan', min: 0.5, max: 9, step: 0.25, defaultValue: 3.0, unit: '%' },
    { key: 'growth', label: 'Pertumbuhan PDB Riil', min: 0.5, max: 8, step: 0.25, defaultValue: 5.1, unit: '%' },
  ],
  kelly_growth: [
    { key: 'winRate', label: 'Probabilitas Menang (p)', min: 30, max: 80, step: 1, defaultValue: 55, unit: '%' },
    { key: 'payoff', label: 'Rasio Untung/Rugi (b)', min: 0.8, max: 3.5, step: 0.1, defaultValue: 1.6, unit: 'x' },
    { key: 'drawdown', label: 'Batas Drawdown', min: 5, max: 60, step: 1, defaultValue: 20, unit: '%' },
  ],
  orderflow_micro: [
    { key: 'impact', label: 'Koefisien Dampak (λ)', min: 0.5, max: 3.0, step: 0.1, defaultValue: 1.5, unit: 'x' },
    { key: 'imbalance', label: 'Net Order Flow', min: -50, max: 60, step: 5, defaultValue: 25, unit: '%' },
    { key: 'liquidity', label: 'Kedalaman Pasar', min: 15, max: 100, step: 5, defaultValue: 60, unit: '%' },
  ],
  stochastic_fan: [
    { key: 'drift', label: 'Drift / Target (μ)', min: -10, max: 20, step: 1, defaultValue: 8, unit: '%' },
    { key: 'vol', label: 'Volatilitas (σ)', min: 5, max: 45, step: 1, defaultValue: 18, unit: '%' },
    { key: 'meanRev', label: 'Kecepatan Reversi (θ)', min: 0, max: 1, step: 0.05, defaultValue: 0.3, unit: '' },
  ],
  esg_sharia_matrix: [
    { key: 'env', label: 'Pilar A (Kualitas / E)', min: 10, max: 100, step: 5, defaultValue: 78, unit: '%' },
    { key: 'soc', label: 'Pilar B (Sosial / Kas)', min: 10, max: 100, step: 5, defaultValue: 72, unit: '%' },
    { key: 'gov', label: 'Pilar C (Tata Kelola / G)', min: 10, max: 100, step: 5, defaultValue: 82, unit: '%' },
  ],
};

export const CHART_LABELS: Record<TheoryChartKind, string> = {
  efficient_frontier: 'Efficient Frontier & CML',
  capm_sml: 'Security Market Line (SML)',
  dcf_compounding: 'Compounding & Nilai Intrinsik',
  candlestick_indicator: 'Tren Harga & Indikator',
  option_payoff: 'Kurva Payoff Derivatif',
  bond_yield_duration: 'Harga Obligasi & Konveksitas',
  prospect_utility: 'Kurva Nilai Perilaku',
  macro_cycle: 'Siklus Makro & Suku Bunga',
  kelly_growth: 'Pertumbuhan Kelly & Drawdown',
  orderflow_micro: 'Order Flow & Akumulasi',
  stochastic_fan: 'Lintasan Stokastik & Reversi',
  esg_sharia_matrix: 'Profil Multi-Pilar & Filter',
};
