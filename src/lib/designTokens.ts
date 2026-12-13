/**
 * WealthRio Obsidian Quant Terminal x Liquid Glass Bento Design Token System
 * Single typed runtime mirror of CSS custom properties in src/index.css
 * and W3C DTCG spec in design-system/wealthterminal/tokens.json.
 */

export type SemanticLegendKey =
  | 'live'
  | 'assumption'
  | 'simulation'
  | 'quant'
  | 'benchmark'
  | 'risk'
  | 'ai';

export interface SemanticLegendToken {
  key: SemanticLegendKey;
  label: string;
  shortLabel: string;
  colorName: string;
  shape: 'circle' | 'diamond' | 'square' | 'triangle' | 'ring' | 'hexagon' | 'spark';
  description: string;
  usageGuidance: string;
  cssFgVar: string;
  cssBgVar: string;
  cssBorderVar: string;
  cssDotVar: string;
  light: { fg: string; dot: string; bg: string; border: string };
  dark: { fg: string; dot: string; bg: string; border: string };
}

export const SEMANTIC_LEGEND_TOKENS: Record<SemanticLegendKey, SemanticLegendToken> = {
  live: {
    key: 'live',
    label: 'Data Pasar Aktual',
    shortLabel: 'Aktual',
    colorName: 'Hijau Zamrud',
    shape: 'circle',
    description:
      'Angka berasal langsung dari harga perdagangan BEI, laporan keuangan terpublikasi, atau catatan transaksi portofolio aktual.',
    usageGuidance:
      'Digunakan pada harga penutupan saham, indeks IHSG/LQ45, kurs USD/IDR terkini, arus kas realisasi, dan posisi kepemilikan.',
    cssFgVar: 'var(--wt-legend-live)',
    cssBgVar: 'var(--wt-legend-live-bg)',
    cssBorderVar: 'var(--wt-legend-live-border)',
    cssDotVar: 'var(--wt-legend-live-dot)',
    light: { fg: '#0E9F6E', dot: '#10B981', bg: '#ECFDF5', border: '#A7F3D0' },
    dark: { fg: '#16C784', dot: '#10B981', bg: 'rgba(22, 199, 132, 0.14)', border: 'rgba(22, 199, 132, 0.35)' },
  },
  assumption: {
    key: 'assumption',
    label: 'Asumsi & Estimasi Model',
    shortLabel: 'Asumsi',
    colorName: 'Biru Sian Elektrik',
    shape: 'diamond',
    description:
      'Parameter yang ditentukan analis atau diturunkan melalui estimasi model berbasis OHLCV dan asumsi pertumbuhan valuasi.',
    usageGuidance:
      'Digunakan pada input WACC, terminal growth DCF/DDM, estimasi aliran akumulasi volume OHLCV, proyeksi laba, dan bobot target.',
    cssFgVar: 'var(--wt-legend-assumption)',
    cssBgVar: 'var(--wt-legend-assumption-bg)',
    cssBorderVar: 'var(--wt-legend-assumption-border)',
    cssDotVar: 'var(--wt-legend-assumption-dot)',
    light: { fg: '#0284C7', dot: '#0EA5E9', bg: '#E0F2FE', border: '#BAE6FD' },
    dark: { fg: '#38BDF8', dot: '#0EA5E9', bg: 'rgba(56, 189, 248, 0.15)', border: 'rgba(56, 189, 248, 0.38)' },
  },
  simulation: {
    key: 'simulation',
    label: 'Simulasi & Proyeksi',
    shortLabel: 'Simulasi',
    colorName: 'Ungu Violet',
    shape: 'square',
    description:
      'Hasil perhitungan skenario stokastik, uji historis strategi, atau kembaran digital yang bersifat kondisional terhadap parameter uji.',
    usageGuidance:
      'Digunakan pada Monte Carlo, Backtesting, Walk-Forward, Digital Twin, Stress Test, dan Simulasi Portofolio Multi-Industri.',
    cssFgVar: 'var(--wt-legend-simulation)',
    cssBgVar: 'var(--wt-legend-simulation-bg)',
    cssBorderVar: 'var(--wt-legend-simulation-border)',
    cssDotVar: 'var(--wt-legend-simulation-dot)',
    light: { fg: '#7C3AED', dot: '#8B5CF6', bg: '#F5F3FF', border: '#DDD6FE' },
    dark: { fg: '#A855F7', dot: '#C084FC', bg: 'rgba(168, 85, 247, 0.16)', border: 'rgba(168, 85, 247, 0.36)' },
  },
  quant: {
    key: 'quant',
    label: 'Indikator Kuantitatif',
    shortLabel: 'Kuantitatif',
    colorName: 'Teal Sian',
    shape: 'hexagon',
    description:
      'Metrik matematis turunan dari deret harga, volume, faktor fundamental, ekonometrika, atau dinamika ekonofisika.',
    usageGuidance:
      'Digunakan pada skor faktor multi-kriteria, RSI/MACD/ATR, Piotroski F-Score, skor tekanan likuiditas, Hurst, dan entropi pasar.',
    cssFgVar: 'var(--wt-legend-quant)',
    cssBgVar: 'var(--wt-legend-quant-bg)',
    cssBorderVar: 'var(--wt-legend-quant-border)',
    cssDotVar: 'var(--wt-legend-quant-dot)',
    light: { fg: '#0891B2', dot: '#06B6D4', bg: '#ECFEFF', border: '#A5F3FC' },
    dark: { fg: '#22D3EE', dot: '#06B6D4', bg: 'rgba(34, 211, 238, 0.14)', border: 'rgba(34, 211, 238, 0.36)' },
  },
  benchmark: {
    key: 'benchmark',
    label: 'Acuan & Indeks',
    shortLabel: 'Acuan',
    colorName: 'Amber Emas',
    shape: 'ring',
    description:
      'Tolok ukur pembanding pasar, kurva imbal hasil referensi, jadwal makroekonomi, atau batas kebijakan investasi.',
    usageGuidance:
      'Digunakan pada indeks IHSG/LQ45/IDX30, kurva SBN acuan, suku bunga BI Rate, dan batas alokasi IPS.',
    cssFgVar: 'var(--wt-legend-benchmark)',
    cssBgVar: 'var(--wt-legend-benchmark-bg)',
    cssBorderVar: 'var(--wt-legend-benchmark-border)',
    cssDotVar: 'var(--wt-legend-benchmark-dot)',
    light: { fg: '#D97706', dot: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
    dark: { fg: '#F59E0B', dot: '#FBBF24', bg: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.36)' },
  },
  risk: {
    key: 'risk',
    label: 'Risiko & Peringatan',
    shortLabel: 'Risiko',
    colorName: 'Merah Koral',
    shape: 'triangle',
    description:
      'Penanda eksposur tail-risk, drawdown mendalam, pelanggaran batas konsentrasi, anomali kualitas data, atau peringatan distres.',
    usageGuidance:
      'Digunakan pada VaR/CVaR, Max Drawdown, konsentrasi melebihi batas IPS, Altman Z zona waspada, dan anomali harga.',
    cssFgVar: 'var(--wt-legend-risk)',
    cssBgVar: 'var(--wt-legend-risk-bg)',
    cssBorderVar: 'var(--wt-legend-risk-border)',
    cssDotVar: 'var(--wt-legend-risk-dot)',
    light: { fg: '#DC2626', dot: '#EF4444', bg: '#FEF2F2', border: '#FECACA' },
    dark: { fg: '#EF4444', dot: '#F87171', bg: 'rgba(239, 68, 68, 0.15)', border: 'rgba(239, 68, 68, 0.38)' },
  },
  ai: {
    key: 'ai',
    label: 'Sintesis AI Terverifikasi',
    shortLabel: 'Sintesis AI',
    colorName: 'Magenta Plum',
    shape: 'spark',
    description:
      'Ringkasan naratif dan wawasan kontekstual yang disusun oleh mesin AI berdasarkan fakta terukur di basis data WealthRio.',
    usageGuidance:
      'Digunakan pada ringkasan harian eksekutif, narasi fundamental, debat tesis Bull vs Bear, dan asisten riset otonom.',
    cssFgVar: 'var(--wt-legend-ai)',
    cssBgVar: 'var(--wt-legend-ai-bg)',
    cssBorderVar: 'var(--wt-legend-ai-border)',
    cssDotVar: 'var(--wt-legend-ai-dot)',
    light: { fg: '#9D174D', dot: '#EC4899', bg: '#FDF2F8', border: '#FBCFE8' },
    dark: { fg: '#F472B6', dot: '#EC4899', bg: 'rgba(236, 72, 153, 0.15)', border: 'rgba(244, 114, 182, 0.36)' },
  },
};

export const SEMANTIC_LEGEND_LIST: SemanticLegendToken[] = [
  SEMANTIC_LEGEND_TOKENS.live,
  SEMANTIC_LEGEND_TOKENS.assumption,
  SEMANTIC_LEGEND_TOKENS.quant,
  SEMANTIC_LEGEND_TOKENS.simulation,
  SEMANTIC_LEGEND_TOKENS.benchmark,
  SEMANTIC_LEGEND_TOKENS.risk,
  SEMANTIC_LEGEND_TOKENS.ai,
];

export interface ChartThemeTokens {
  text: string;
  muted: string;
  splitLine: string;
  axisLine: string;
  tooltipBg: string;
  tooltipBorder: string;
  surface: string;
  positive: string;
  negative: string;
  warning: string;
  primary: string;
  series: readonly string[];
}

export const CHART_THEME_TOKENS: Record<'light' | 'dark', ChartThemeTokens> = {
  light: {
    text: '#0B1320',
    muted: '#4E607A',
    splitLine: '#DCE4EE',
    axisLine: '#C2CFE0',
    tooltipBg: '#FFFFFF',
    tooltipBorder: '#C2CFE0',
    surface: '#FFFFFF',
    positive: '#0E9F6E',
    negative: '#DC2626',
    warning: '#D97706',
    primary: '#0284C7',
    series: [
      '#0284C7',
      '#0E9F6E',
      '#7C3AED',
      '#D97706',
      '#DC2626',
      '#0891B2',
      '#DB2777',
      '#4E607A',
    ],
  },
  dark: {
    text: '#EEF3FA',
    muted: '#8C9CB2',
    splitLine: '#1A273B',
    axisLine: '#2A3E5B',
    tooltipBg: '#080E18',
    tooltipBorder: '#2A3E5B',
    surface: '#0A111C',
    positive: '#16C784',
    negative: '#EF4444',
    warning: '#F59E0B',
    primary: '#38BDF8',
    series: [
      '#38BDF8',
      '#16C784',
      '#A855F7',
      '#F59E0B',
      '#EF4444',
      '#22D3EE',
      '#F472B6',
      '#8C9CB2',
    ],
  },
};

export function getChartTokens(isDark: boolean): ChartThemeTokens {
  return isDark ? CHART_THEME_TOKENS.dark : CHART_THEME_TOKENS.light;
}
