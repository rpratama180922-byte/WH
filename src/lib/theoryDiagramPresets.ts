import type { TheoryChartKind, TheorySliderSpec } from './investmentTheoriesTypes.ts';
import { CHART_LABELS, CHART_SLIDERS } from './investmentTheoriesPresets.ts';

export interface TheoryDiagramConfig {
  chartKind: TheoryChartKind;
  title: string;
  subtitle: string;
  accentHex: string;
  sliders: TheorySliderSpec[];
}

function buildSliders(
  chartKind: TheoryChartKind,
  overrides?: Partial<Record<string, number>>
): TheorySliderSpec[] {
  return CHART_SLIDERS[chartKind].map((spec) => {
    const ov = overrides?.[spec.key];
    if (typeof ov !== 'number' || !Number.isFinite(ov)) return spec;
    const clamped = Math.max(spec.min, Math.min(spec.max, ov));
    return { ...spec, defaultValue: clamped };
  });
}

function cfg(
  chartKind: TheoryChartKind,
  title: string,
  subtitle: string,
  accentHex: string,
  overrides?: Partial<Record<string, number>>
): TheoryDiagramConfig {
  return {
    chartKind,
    title,
    subtitle,
    accentHex,
    sliders: buildSliders(chartKind, overrides),
  };
}

export const LEARNING_MODULE_DIAGRAMS: Record<string, TheoryDiagramConfig> = {
  'ledger-xirr-twr': cfg(
    'dcf_compounding',
    'Simulasi Pertumbuhan Majemuk XIRR vs TWR',
    'Ubah laju pertumbuhan, tingkat diskonto, dan margin keamanan untuk mengamati efek compounding arus kas.',
    '#059669',
    { growth: 12, discount: 9, mos: 15 }
  ),
  'brinson-xray-ips': cfg(
    'efficient_frontier',
    'Kurva Diversifikasi & Batas Konsentrasi IPS',
    'Sesuaikan korelasi antar sektor (ρ) untuk melihat bagaimana diversifikasi menekan volatilitas portofolio.',
    '#0284c7',
    { corr: 0.35, rf: 6.25, volSpread: 18 }
  ),
  'multi-industry-simulation-watchlist': cfg(
    'efficient_frontier',
    'Simulasi Alokasi Lintas Sektor Multi-Industri',
    'Geser korelasi dan sebaran volatilitas untuk menguji kombinasi defensif vs siklikal.',
    '#0891b2',
    { corr: 0.15, rf: 6.5, volSpread: 16 }
  ),
  'dashboard-macro-markets-breadth': cfg(
    'macro_cycle',
    'Siklus Makro, BI-Rate & Sensitivitas PDB',
    'Ubah suku bunga kebijakan, inflasi, dan pertumbuhan PDB untuk memantau rezim pasar IHSG.',
    '#0284c7',
    { rate: 6.0, inflation: 2.8, growth: 5.1 }
  ),
  'screener-quality': cfg(
    'esg_sharia_matrix',
    'Matriks Skoring Kualitas Fundamental (F-Score / Magic Formula)',
    'Ubah skor tiap pilar kualitas untuk melihat kelulusan filter screener secara real-time.',
    '#059669',
    { env: 82, soc: 74, gov: 80 }
  ),
  'research-workbench-20-submodules': cfg(
    'esg_sharia_matrix',
    'Profil Skor Riset Emiten & Kualitas Laba',
    'Sesuaikan skor kualitas laba, transparansi kas, dan tata kelola untuk menilai kekuatan tesis.',
    '#4f46e5',
    { env: 80, soc: 76, gov: 84 }
  ),
  'valuation-dcf-ddm': cfg(
    'dcf_compounding',
    'Diagram Sensitivitas Nilai Intrinsik DCF & MoS',
    'Geser pertumbuhan arus kas, WACC, dan diskon Margin of Safety untuk melihat zona beli wajar.',
    '#059669',
    { growth: 10.5, discount: 10.0, mos: 25 }
  ),
  'smart-money-event-study': cfg(
    'orderflow_micro',
    'Akumulasi Order Flow, Kyle λ & Dampak Harga',
    'Ubah koefisien dampak harga, ketidakseimbangan order, dan kedalaman likuiditas.',
    '#7c3aed',
    { impact: 1.6, imbalance: 30, liquidity: 55 }
  ),
  'technical-workbench': cfg(
    'candlestick_indicator',
    'Grafik Tren Harga, Moving Average & Pita Volatilitas',
    'Sesuaikan periode lookback, amplitudo volatilitas, dan kekuatan tren secara langsung.',
    '#7c3aed',
    { period: 14, vol: 2.75, trend: 1.8 }
  ),
  'python-backtester-ast': cfg(
    'kelly_growth',
    'Kurva Pertumbuhan Backtest, Sizing & Batas Drawdown',
    'Ubah win-rate, rasio untung/rugi, dan batas drawdown untuk melihat dampak biaya & risiko.',
    '#0284c7',
    { winRate: 54, payoff: 1.7, drawdown: 20 }
  ),
  'quant-lab-15-submodules': cfg(
    'stochastic_fan',
    'Lintasan Walk-Forward & Pita Ketidakpastian Monte Carlo',
    'Atur drift, volatilitas, dan kecepatan reversi untuk mengamati ketahanan strategi.',
    '#4f46e5',
    { drift: 9, vol: 19, meanRev: 0.25 }
  ),
  'physics-surge-econophysics': cfg(
    'stochastic_fan',
    'Dinamika Reversi Mean, Transisi Fase & Ekonofisika',
    'Ubah kecepatan gaya balik (θ) dan volatilitas untuk mengamati perilaku tren vs mean-reversion.',
    '#7c3aed',
    { drift: 6, vol: 24, meanRev: 0.45 }
  ),
  'quant-econometrics': cfg(
    'stochastic_fan',
    'Pita Volatilitas Bersyarat GARCH & Stasioneritas',
    'Ubah volatilitas (σ) dan reversi rata-rata (θ) untuk menguji persistensi guncangan return.',
    '#4f46e5',
    { drift: 4, vol: 22, meanRev: 0.55 }
  ),
  'stochastic-bootstrap-exp': cfg(
    'stochastic_fan',
    'Simulasi Lintasan SDE (GBM / Ornstein-Uhlenbeck)',
    'Geser parameter drift μ, volatilitas σ, dan kecepatan reversi θ secara real-time.',
    '#0891b2',
    { drift: 8, vol: 25, meanRev: 0.2 }
  ),
  'risk-euler-optimizer': cfg(
    'kelly_growth',
    'Optimasi Ukuran Posisi Kelly & Anggaran Risiko',
    'Bandingkan Full Kelly vs Half Kelly aman terhadap batas drawdown portofolio.',
    '#dc2626',
    { winRate: 56, payoff: 1.5, drawdown: 18 }
  ),
  'fixed-income-options-academy': cfg(
    'bond_yield_duration',
    'Kurva Harga Obligasi SBN, Durasi & Konveksitas',
    'Ubah YTM, kupon, dan tenor untuk melihat selisih kurva aktual terhadap aproksimasi durasi linear.',
    '#0284c7',
    { yield: 6.8, coupon: 6.75, maturity: 10 }
  ),
  'ai-reports-journal': cfg(
    'prospect_utility',
    'Kurva Bias Keputusan & Disiplin Jurnal Investasi',
    'Geser koefisien loss aversion (λ) untuk memahami asimetri psikologis untung vs rugi.',
    '#d97706',
    { lossAversion: 2.25, alpha: 0.88, shock: -15 }
  ),
  'phase3-decision-digital-twin-kg': cfg(
    'capm_sml',
    'Garis SML Ekspektasi Return vs Sensitivitas Risiko (β)',
    'Ubah Rf, Equity Risk Premium, dan beta untuk memetakan posisi wajar keputusan investasi.',
    '#0284c7',
    { rf: 6.5, erp: 5.75, beta: 1.1 }
  ),
  'phase3-assistant-surveillance-model-risk': cfg(
    'kelly_growth',
    'Pengawasan Risiko Model & Pengendalian Drawdown',
    'Uji batas toleransi drawdown terhadap peluang menang dan rasio payoff strategi aktif.',
    '#dc2626',
    { winRate: 52, payoff: 1.6, drawdown: 15 }
  ),
  'data-center-backup-atlas-uwsae': cfg(
    'esg_sharia_matrix',
    'Profil Kesiapan Tata Kelola Data & Kualitas Audit',
    'Ubah nilai tiap pilar integritas data, kelengkapan, dan tata kelola sistem.',
    '#0284c7',
    { env: 86, soc: 80, gov: 90 }
  ),
  'visual-legend-meridian-tokens': cfg(
    'esg_sharia_matrix',
    'Matriks Konsistensi Visual & Transparansi Provenance',
    'Atur skor keterbacaan, kontras, dan konsistensi label data lintas modul.',
    '#4f46e5',
    { env: 88, soc: 84, gov: 86 }
  ),
  'public-companies-116-python-auto-refresh': cfg(
    'orderflow_micro',
    'Cakupan Kedalaman Pasar & Dampak Likuiditas Emiten BEI',
    'Simulasikan perubahan kedalaman pasar dan aliran order pada emiten berkapitalisasi berbeda.',
    '#059669',
    { impact: 1.2, imbalance: 20, liquidity: 72 }
  ),
  'executive-finance-viz-insights-hub': cfg(
    'macro_cycle',
    'Dasbor Dinamika Makro, Inflasi & Taylor Rule',
    'Sesuaikan suku bunga, inflasi, dan PDB untuk melihat pergeseran narasi eksekutif.',
    '#0284c7',
    { rate: 6.0, inflation: 2.6, growth: 5.1 }
  ),
};

export const THEORY_TOPIC_CHART_KIND: Record<number, TheoryChartKind> = {
  1: 'orderflow_micro',
  2: 'macro_cycle',
  3: 'bond_yield_duration',
  4: 'esg_sharia_matrix',
  5: 'esg_sharia_matrix',
  6: 'dcf_compounding',
  7: 'dcf_compounding',
  8: 'efficient_frontier',
  9: 'efficient_frontier',
  10: 'capm_sml',
  11: 'candlestick_indicator',
  12: 'orderflow_micro',
  13: 'stochastic_fan',
  14: 'stochastic_fan',
  15: 'stochastic_fan',
  16: 'candlestick_indicator',
  17: 'kelly_growth',
  18: 'kelly_growth',
  19: 'prospect_utility',
  20: 'capm_sml',
  21: 'kelly_growth',
  22: 'esg_sharia_matrix',
  23: 'dcf_compounding',
  24: 'esg_sharia_matrix',
  25: 'esg_sharia_matrix',
  26: 'orderflow_micro',
  27: 'macro_cycle',
};

export function getLearningModuleDiagram(moduleId: string): TheoryDiagramConfig {
  const found = LEARNING_MODULE_DIAGRAMS[moduleId];
  if (found) return found;
  return cfg(
    'efficient_frontier',
    CHART_LABELS.efficient_frontier,
    'Ubah parameter di bawah untuk melihat perubahan diagram secara real-time.',
    '#0284c7'
  );
}

export function getTheoryTopicDiagram(topicNumber: number, topicTitle: string): TheoryDiagramConfig {
  const kind = THEORY_TOPIC_CHART_KIND[topicNumber] ?? 'efficient_frontier';
  return cfg(
    kind,
    `${CHART_LABELS[kind]} — Topik ${String(topicNumber).padStart(2, '0')}`,
    `Visualisasi interaktif real-time untuk "${topicTitle}".`,
    kind === 'kelly_growth'
      ? '#dc2626'
      : kind === 'prospect_utility'
        ? '#d97706'
        : kind === 'candlestick_indicator' || kind === 'orderflow_micro'
          ? '#7c3aed'
          : kind === 'dcf_compounding' || kind === 'esg_sharia_matrix'
            ? '#059669'
            : '#0284c7'
  );
}
