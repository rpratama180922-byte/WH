import {
  buildDcfScenarios,
  type DcfModelInputs,
} from './dcfModelMath.ts';

export interface DcfHistoryItem {
  id: string;
  timestamp: number;
  label: string;
  sector?: string;
  expectedPrice: number | null;
  marketPrice: number;
  weights: { bull: number; base: number; bear: number };
  inputs: DcfModelInputs;
}

export type DcfScatterPointType = 'ev' | 'bull' | 'base' | 'bear';

export const BEI_SECTORS = [
  'Semua Sektor',
  'Perbankan',
  'Konsumer',
  'Pertambangan',
  'Telekomunikasi',
  'Infrastruktur',
  'Teknologi',
  'Lainnya / Kustom',
] as const;

export type BeiSectorName = (typeof BEI_SECTORS)[number];

export function detectIndustrySector(label: string, itemSector?: string): string {
  if (itemSector && itemSector.trim()) {
    const s = itemSector.trim();
    const sl = s.toLowerCase();
    if (sl.includes('bank') || sl.includes('finan')) return 'Perbankan';
    if (sl.includes('konsum') || sl.includes('fmcg') || sl.includes('consumer')) return 'Konsumer';
    if (sl.includes('tambang') || sl.includes('mining') || sl.includes('komoditas') || sl.includes('energi')) return 'Pertambangan';
    if (sl.includes('tele') || sl.includes('telko') || sl.includes('digital')) return 'Telekomunikasi';
    if (sl.includes('infra') || sl.includes('util') || sl.includes('tol')) return 'Infrastruktur';
    if (sl.includes('tekno') || sl.includes('tech') || sl.includes('growth')) return 'Teknologi';
    return s;
  }

  const l = (label || '').toLowerCase();
  if (l.includes('bank') || l.includes('finans') || l.includes('bbca') || l.includes('bbri') || l.includes('bmri') || l.includes('bbni')) return 'Perbankan';
  if (l.includes('konsum') || l.includes('fmcg') || l.includes('consumer') || l.includes('icbp') || l.includes('indf') || l.includes('unvr')) return 'Konsumer';
  if (l.includes('tambang') || l.includes('mining') || l.includes('komoditas') || l.includes('energi') || l.includes('coal') || l.includes('ptba') || l.includes('adro') || l.includes('antm')) return 'Pertambangan';
  if (l.includes('telekom') || l.includes('telko') || l.includes('tlkm') || l.includes('isat') || l.includes('excl')) return 'Telekomunikasi';
  if (l.includes('infra') || l.includes('utilitas') || l.includes('jalan tol') || l.includes('jsmr') || l.includes('pgas')) return 'Infrastruktur';
  if (l.includes('tekno') || l.includes('tech') || l.includes('growth') || l.includes('goto') || l.includes('buka')) return 'Teknologi';

  return 'Lainnya / Kustom';
}

export interface DcfScatterPoint {
  id: string;
  runId: string;
  runLabel: string;
  timestamp: number;
  type: DcfScatterPointType;
  scenarioLabel: string;
  sector: string;
  waccPct: number;
  fcfGrowthPct: number;
  terminalGrowthPct: number;
  fairValue: number;
  marketPrice: number;
  upsidePct: number;
  weightPct?: number;
  inputs: DcfModelInputs;
  weights: { bull: number; base: number; bear: number };
}

export type DcfScatterXAxisMetric = 'wacc' | 'fcfGrowth' | 'time' | 'upside';

export type DcfScatterSortOption =
  | 'sector_asc'
  | 'sector_desc'
  | 'time_desc'
  | 'time_asc'
  | 'fairValue_desc'
  | 'fairValue_asc'
  | 'upside_desc'
  | 'wacc_asc';

export function extractScatterPoints(
  history: DcfHistoryItem[],
  mode: 'ev_only' | 'all_scenarios' = 'all_scenarios'
): DcfScatterPoint[] {
  const points: DcfScatterPoint[] = [];

  for (const item of history) {
    if (!item.inputs) continue;
    const marketPrice = item.marketPrice || item.inputs.marketPrice || 1;
    const sector = detectIndustrySector(item.label, item.sector);

    // 1. E[V] Point
    if (item.expectedPrice !== null && Number.isFinite(item.expectedPrice)) {
      const upside = ((item.expectedPrice - marketPrice) / marketPrice) * 100;
      points.push({
        id: `${item.id}-ev`,
        runId: item.id,
        runLabel: item.label,
        timestamp: item.timestamp,
        type: 'ev',
        scenarioLabel: 'E[V] Tertimbang',
        sector,
        waccPct: item.inputs.waccPct,
        fcfGrowthPct: item.inputs.fcfGrowthPct,
        terminalGrowthPct: item.inputs.terminalGrowthPct,
        fairValue: item.expectedPrice,
        marketPrice,
        upsidePct: upside,
        inputs: item.inputs,
        weights: item.weights,
      });
    }

    // 2. Scenario specific points if requested
    if (mode === 'all_scenarios') {
      try {
        const scenarios = buildDcfScenarios(item.inputs);
        for (const sc of scenarios) {
          const fv = sc.output.intrinsicPrice;
          if (fv !== null && Number.isFinite(fv)) {
            const up = ((fv - marketPrice) / marketPrice) * 100;
            points.push({
              id: `${item.id}-${sc.id}`,
              runId: item.id,
              runLabel: item.label,
              timestamp: item.timestamp,
              type: sc.id as DcfScatterPointType,
              scenarioLabel: sc.label,
              sector,
              waccPct: sc.inputs.waccPct,
              fcfGrowthPct: sc.inputs.fcfGrowthPct,
              terminalGrowthPct: sc.inputs.terminalGrowthPct,
              fairValue: fv,
              marketPrice,
              upsidePct: up,
              weightPct: item.weights?.[sc.id],
              inputs: item.inputs,
              weights: item.weights,
            });
          }
        }
      } catch {
        // Skip scenarios if math fails
      }
    }
  }

  return points;
}

export function filterAndSortScatterPoints(
  points: DcfScatterPoint[],
  options: {
    searchQuery?: string;
    selectedSector?: string;
    sortBy?: DcfScatterSortOption;
  }
): DcfScatterPoint[] {
  const q = (options.searchQuery || '').trim().toLowerCase();
  const sec = options.selectedSector || 'Semua Sektor';
  const sortBy = options.sortBy || 'time_desc';

  let filtered = points.filter((p) => {
    // 1. Sector filter
    if (sec && sec !== 'Semua Sektor') {
      if (p.sector !== sec) return false;
    }
    // 2. Search query filter
    if (q) {
      const matchLabel = p.runLabel.toLowerCase().includes(q);
      const matchSector = p.sector.toLowerCase().includes(q);
      const matchScenario = p.scenarioLabel.toLowerCase().includes(q);
      const matchType = p.type.toLowerCase().includes(q);
      if (!matchLabel && !matchSector && !matchScenario && !matchType) {
        return false;
      }
    }
    return true;
  });

  // Sorting
  filtered = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'sector_asc': {
        const cmp = a.sector.localeCompare(b.sector, 'id');
        return cmp !== 0 ? cmp : b.fairValue - a.fairValue;
      }
      case 'sector_desc': {
        const cmp = b.sector.localeCompare(a.sector, 'id');
        return cmp !== 0 ? cmp : b.fairValue - a.fairValue;
      }
      case 'fairValue_desc':
        return b.fairValue - a.fairValue;
      case 'fairValue_asc':
        return a.fairValue - b.fairValue;
      case 'upside_desc':
        return b.upsidePct - a.upsidePct;
      case 'wacc_asc':
        return a.waccPct - b.waccPct;
      case 'time_asc':
        return a.timestamp - b.timestamp;
      case 'time_desc':
      default:
        return b.timestamp - a.timestamp;
    }
  });

  return filtered;
}

export interface DcfSectorStatSummary {
  sector: string;
  count: number;
  avgFairValue: number;
  avgUpsidePct: number;
  avgWaccPct: number;
  minFairValue: number;
  maxFairValue: number;
}

export function computeSectorBreakdown(points: DcfScatterPoint[]): DcfSectorStatSummary[] {
  const map = new Map<string, DcfScatterPoint[]>();
  for (const p of points) {
    const list = map.get(p.sector) || [];
    list.push(p);
    map.set(p.sector, list);
  }

  const result: DcfSectorStatSummary[] = [];
  for (const [sector, pts] of map.entries()) {
    const sumFv = pts.reduce((acc, p) => acc + p.fairValue, 0);
    const sumUpside = pts.reduce((acc, p) => acc + p.upsidePct, 0);
    const sumWacc = pts.reduce((acc, p) => acc + p.waccPct, 0);
    const fvs = pts.map((p) => p.fairValue);
    result.push({
      sector,
      count: pts.length,
      avgFairValue: Math.round(sumFv / pts.length),
      avgUpsidePct: Number((sumUpside / pts.length).toFixed(1)),
      avgWaccPct: Number((sumWacc / pts.length).toFixed(2)),
      minFairValue: Math.round(Math.min(...fvs)),
      maxFairValue: Math.round(Math.max(...fvs)),
    });
  }

  return result.sort((a, b) => b.count - a.count);
}

export interface DcfScatterStats {
  totalPoints: number;
  minFairValue: number;
  maxFairValue: number;
  avgFairValue: number;
  medianFairValue: number;
  undervaluedCount: number;
  undervaluedRatioPct: number;
}

export function calculateScatterStats(
  points: DcfScatterPoint[],
  currentMarketPrice: number
): DcfScatterStats {
  if (points.length === 0) {
    return {
      totalPoints: 0,
      minFairValue: 0,
      maxFairValue: 0,
      avgFairValue: 0,
      medianFairValue: 0,
      undervaluedCount: 0,
      undervaluedRatioPct: 0,
    };
  }

  const values = points.map((p) => p.fairValue).sort((a, b) => a - b);
  const minFairValue = values[0];
  const maxFairValue = values[values.length - 1];
  const sum = values.reduce((acc, v) => acc + v, 0);
  const avgFairValue = sum / values.length;

  const mid = Math.floor(values.length / 2);
  const medianFairValue =
    values.length % 2 === 0 ? (values[mid - 1] + values[mid]) / 2 : values[mid];

  const undervaluedCount = points.filter(
    (p) => p.fairValue >= (currentMarketPrice || p.marketPrice)
  ).length;
  const undervaluedRatioPct = (undervaluedCount / points.length) * 100;

  return {
    totalPoints: points.length,
    minFairValue: Math.round(minFairValue),
    maxFairValue: Math.round(maxFairValue),
    avgFairValue: Math.round(avgFairValue),
    medianFairValue: Math.round(medianFairValue),
    undervaluedCount,
    undervaluedRatioPct: Number(undervaluedRatioPct.toFixed(1)),
  };
}

export interface DcfScatterScaleBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export function computeScatterBounds(
  points: DcfScatterPoint[],
  xMetric: DcfScatterXAxisMetric,
  marketPrice: number
): DcfScatterScaleBounds {
  if (points.length === 0) {
    return {
      minX: 8,
      maxX: 15,
      minY: Math.max(100, marketPrice * 0.5),
      maxY: Math.max(200, marketPrice * 1.5),
    };
  }

  const getX = (p: DcfScatterPoint, idx: number): number => {
    switch (xMetric) {
      case 'wacc':
        return p.waccPct;
      case 'fcfGrowth':
        return p.fcfGrowthPct;
      case 'upside':
        return p.upsidePct;
      case 'time':
      default:
        return idx + 1;
    }
  };

  const xVals = points.map((p, i) => getX(p, i));
  const yVals = [...points.map((p) => p.fairValue), marketPrice];

  let rawMinX = Math.min(...xVals);
  let rawMaxX = Math.max(...xVals);
  if (rawMinX === rawMaxX) {
    rawMinX -= 1;
    rawMaxX += 1;
  }
  const padX = (rawMaxX - rawMinX) * 0.1 || 1;

  let rawMinY = Math.min(...yVals);
  let rawMaxY = Math.max(...yVals);
  if (rawMinY === rawMaxY) {
    rawMinY = Math.max(10, rawMinY * 0.8);
    rawMaxY = rawMaxY * 1.2;
  }
  const padY = (rawMaxY - rawMinY) * 0.12 || 10;

  return {
    minX: rawMinX - padX,
    maxX: rawMaxX + padX,
    minY: Math.max(0, rawMinY - padY),
    maxY: rawMaxY + padY,
  };
}
