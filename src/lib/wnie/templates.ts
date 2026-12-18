/**
 * WNIE template registry and intelligent visual selection (brief §7, §17).
 * Templates are grouped by analytical category, not by visual shape alone.
 */
import type { InfographicKind } from './types.ts';

export interface WnieTemplate {
  id: string;
  antvTemplate: string;
  kind: InfographicKind;
  category: string;
  label: string;
  description: string;
  dataRequirement: string;
}

export const AURUM_PALETTE = ['#E6B85C', '#D97732', '#F2D69B', '#42B883', '#57B9CE', '#A994D6', '#B9653B'] as const;

export const WNIE_TEMPLATES: WnieTemplate[] = [
  {
    id: 'kpi-strip',
    antvTemplate: 'list-row-horizontal-icon-arrow',
    kind: 'kpi-strip',
    category: 'A — Numeric Information',
    label: 'KPI Strip — Angka Utama',
    description: 'Satu baris metrik utama dengan nilai, unit, dan perubahan antarperiode.',
    dataRequirement: 'Minimal satu MetricRef bernilai non-null.',
  },
  {
    id: 'comparison-current-vs-previous',
    antvTemplate: 'compare-binary-horizontal-simple-fold',
    kind: 'comparison',
    category: 'B — Comparative',
    label: 'Perbandingan Dua Periode',
    description: 'Periode berjalan vs periode pembanding untuk setiap metrik.',
    dataRequirement: 'Metrik dengan nilai berjalan dan pembanding.',
  },
  {
    id: 'driver-chain',
    antvTemplate: 'sequence-ascending-steps',
    kind: 'driver-chain',
    category: 'G — Relationship & Causal',
    label: 'Rantai Penggerak (Driver Chain)',
    description: 'Alur revenue → profit → net income → EPS sebagai tangga hubungan akuntansi.',
    dataRequirement: 'Metrik berurutan revenue/gross/operating/net income bila tersedia.',
  },
  {
    id: 'trend-history',
    antvTemplate: 'chart-line-plain-text',
    kind: 'trend',
    category: 'E — Timeline & Historical',
    label: 'Tren Historis',
    description: 'Perkembangan satu metrik antarperiode fiskal.',
    dataRequirement: 'Series titik per periode (minimal dua titik).',
  },
  {
    id: 'composition-donut',
    antvTemplate: 'chart-pie-donut-plain-text',
    kind: 'composition',
    category: 'F — Distribution & Composition',
    label: 'Komposisi Donut',
    description: 'Kontribusi relatif antar komponen dengan nilai absolut di narasi pendukung.',
    dataRequirement: 'Series bagian non-negatif.',
  },
  {
    id: 'hierarchy-structure',
    antvTemplate: 'hierarchy-tree-curved-line-rounded-rect-node',
    kind: 'hierarchy',
    category: 'D — Hierarchy & Structural',
    label: 'Struktur Berjenjang',
    description: 'Hubungan induk-anak: pasar → sektor → emiten → metrik.',
    dataRequirement: 'Root dengan children.',
  },
  {
    id: 'thesis-swot',
    antvTemplate: 'compare-swot',
    kind: 'swot',
    category: 'H — Analytical & Insight',
    label: 'Tesis Investasi (SWOT)',
    description: 'Kekuatan, kelemahan, peluang, dan risiko dari temuan analitis.',
    dataRequirement: 'Findings bertingkat positif/negatif/warning.',
  },
];

export type WnieObjective =
  | 'single-kpi'
  | 'growth-comparison'
  | 'historical'
  | 'process'
  | 'hierarchy'
  | 'composition'
  | 'financial-drivers'
  | 'investment-thesis';

const OBJECTIVE_TO_TEMPLATE: Record<WnieObjective, string> = {
  'single-kpi': 'kpi-strip',
  'growth-comparison': 'comparison-current-vs-previous',
  historical: 'trend-history',
  process: 'driver-chain',
  hierarchy: 'hierarchy-structure',
  composition: 'composition-donut',
  'financial-drivers': 'driver-chain',
  'investment-thesis': 'thesis-swot',
};

/** Intelligent visual selection: choose by analytical objective, not number shape. */
export function selectTemplate(objective: WnieObjective): WnieTemplate {
  const id = OBJECTIVE_TO_TEMPLATE[objective];
  return WNIE_TEMPLATES.find((t) => t.id === id) ?? WNIE_TEMPLATES[0];
}

export function templateByKind(kind: InfographicKind): WnieTemplate {
  return WNIE_TEMPLATES.find((t) => t.kind === kind) ?? WNIE_TEMPLATES[0];
}
