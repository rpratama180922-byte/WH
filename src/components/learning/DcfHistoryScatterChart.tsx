import React, { useMemo, useState } from 'react';
import {
  SlidersHorizontal,
  Target,
  ArrowRight,
  Sparkles,
  Info,
  Search,
  X,
  ArrowUpDown,
  Filter,
} from 'lucide-react';
import {
  extractScatterPoints,
  filterAndSortScatterPoints,
  calculateScatterStats,
  computeScatterBounds,
  computeSectorBreakdown,
  type DcfHistoryItem,
  type DcfScatterPoint,
  type DcfScatterXAxisMetric,
  type DcfScatterPointType,
  type DcfScatterSortOption,
} from '../../lib/dcfHistoryScatterMath.ts';
import type { DcfModelInputs } from '../../lib/dcfModelMath.ts';

export interface DcfHistoryScatterChartProps {
  history: DcfHistoryItem[];
  currentMarketPrice: number;
  onSelectPoint: (inputs: DcfModelInputs, weights: { bull: number; base: number; bear: number }) => void;
  onSeedSampleHistory?: () => void;
}

const POINT_COLORS: Record<DcfScatterPointType, { fill: string; stroke: string; label: string; textClass: string }> = {
  ev: {
    fill: '#38bdf8',
    stroke: '#0284c7',
    label: 'E[V] Tertimbang',
    textClass: 'text-sky-600 dark:text-sky-400',
  },
  bull: {
    fill: '#10b981',
    stroke: '#059669',
    label: 'Bull Case',
    textClass: 'text-emerald-600 dark:text-emerald-400',
  },
  base: {
    fill: '#3b82f6',
    stroke: '#1d4ed8',
    label: 'Base Case',
    textClass: 'text-blue-600 dark:text-blue-400',
  },
  bear: {
    fill: '#f43f5e',
    stroke: '#be123c',
    label: 'Bear Case',
    textClass: 'text-rose-600 dark:text-rose-400',
  },
};

function fmtRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

function fmtCompactRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}k`;
  return Math.round(v).toLocaleString('id-ID');
}

export function DcfHistoryScatterChart({
  history,
  currentMarketPrice,
  onSelectPoint,
  onSeedSampleHistory,
}: DcfHistoryScatterChartProps) {
  const [xMetric, setXMetric] = useState<DcfScatterXAxisMetric>('wacc');
  const [pointMode, setPointMode] = useState<'all_scenarios' | 'ev_only'>('all_scenarios');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('Semua Sektor');
  const [sortBy, setSortBy] = useState<DcfScatterSortOption>('sector_asc');
  const [hoveredPoint, setHoveredPoint] = useState<DcfScatterPoint | null>(null);
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  // 1. Raw extracted points
  const rawPoints = useMemo(() => {
    return extractScatterPoints(history, pointMode);
  }, [history, pointMode]);

  // 2. Sector breakdown statistics computed on raw points
  const sectorBreakdown = useMemo(() => {
    return computeSectorBreakdown(rawPoints);
  }, [rawPoints]);

  // 3. Filtered and sorted points based on search query, sector, and sort option
  const points = useMemo(() => {
    return filterAndSortScatterPoints(rawPoints, {
      searchQuery,
      selectedSector,
      sortBy,
    });
  }, [rawPoints, searchQuery, selectedSector, sortBy]);

  const stats = useMemo(() => {
    return calculateScatterStats(points, currentMarketPrice);
  }, [points, currentMarketPrice]);

  const bounds = useMemo(() => {
    return computeScatterBounds(points, xMetric, currentMarketPrice);
  }, [points, xMetric, currentMarketPrice]);

  // SVG Chart Layout
  const svgWidth = 660;
  const svgHeight = 290;
  const pad = { top: 26, right: 36, bottom: 48, left: 68 };
  const plotW = svgWidth - pad.left - pad.right;
  const plotH = svgHeight - pad.top - pad.bottom;

  const getXVal = (pt: DcfScatterPoint, idx: number): number => {
    switch (xMetric) {
      case 'wacc':
        return pt.waccPct;
      case 'fcfGrowth':
        return pt.fcfGrowthPct;
      case 'upside':
        return pt.upsidePct;
      case 'time':
      default:
        return idx + 1;
    }
  };

  const scaleX = (xVal: number): number => {
    const span = bounds.maxX - bounds.minX || 1;
    const norm = (xVal - bounds.minX) / span;
    return pad.left + Math.max(0, Math.min(plotW, norm * plotW));
  };

  const scaleY = (yVal: number): number => {
    const span = bounds.maxY - bounds.minY || 1;
    const norm = (yVal - bounds.minY) / span;
    return pad.top + plotH - Math.max(0, Math.min(plotH, norm * plotH));
  };

  const marketY = scaleY(currentMarketPrice);

  const xLabel = useMemo(() => {
    switch (xMetric) {
      case 'wacc':
        return 'WACC / Biaya Modal (%)';
      case 'fcfGrowth':
        return 'Pertumbuhan Arus Kas Bebas (FCF) (%)';
      case 'upside':
        return 'Potensi Imbal Hasil / Margin of Safety (%)';
      case 'time':
      default:
        return sortBy.startsWith('sector')
          ? 'Urutan Titik Terdistribusi (Dikelompokkan Sektor)'
          : 'Urutan Titik Terdistribusi (#)';
    }
  }, [xMetric, sortBy]);

  const handlePointClick = (pt: DcfScatterPoint) => {
    setSelectedPointId(pt.id);
    onSelectPoint(pt.inputs, pt.weights);
  };

  const hasActiveFilter = searchQuery.trim() !== '' || selectedSector !== 'Semua Sektor';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedSector('Semua Sektor');
  };

  return (
    <div
      className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3.5 space-y-3"
      data-testid="dcf-history-scatter-chart"
    >
      {/* Header & Controls */}
      <div className="space-y-2.5 pb-2.5 border-b border-[var(--wt-border)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 rounded bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]">
                <Target className="w-4 h-4" />
              </span>
              <span className="text-[13px] font-semibold text-[var(--wt-text)]">
                Grafik Scatter Sebaran Nilai Wajar DCF
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-muted)] tabular-nums">
                {points.length} {points.length !== rawPoints.length ? `dari ${rawPoints.length}` : ''} Titik
              </span>
            </div>
            <div className="text-[10.5px] text-[var(--wt-muted)]">
              Filter dan urutkan sebaran fair value berdasarkan sektor industri BEI. Klik titik untuk memuat snapshot ke kalkulator.
            </div>
          </div>

          {/* Point Mode Toggle & Seed button */}
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 p-0.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => setPointMode('all_scenarios')}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                  pointMode === 'all_scenarios'
                    ? 'bg-[var(--wt-surface)] text-[var(--wt-blue)] shadow-xs'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                Semua Skenario
              </button>
              <button
                type="button"
                onClick={() => setPointMode('ev_only')}
                className={`px-2 py-0.5 rounded-md font-medium transition-colors ${
                  pointMode === 'ev_only'
                    ? 'bg-[var(--wt-surface)] text-[var(--wt-blue)] shadow-xs'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                E[V] Tertimbang
              </button>
            </div>

            {history.length < 3 && onSeedSampleHistory && (
              <button
                type="button"
                onClick={onSeedSampleHistory}
                className="px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)] text-[10.5px] font-semibold hover:bg-[var(--wt-blue-fill)]/25 flex items-center gap-1 transition-colors"
                title="Muat preset sektor industri BEI sebagai data perbandingan awal"
              >
                <Sparkles className="w-3 h-3" />
                <span>Muat Sampel Sektor BEI</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter and Sorting Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
          {/* Search Input */}
          <div className="relative min-w-[180px] max-w-xs flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--wt-muted)]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari sektor, emiten, atau catatan..."
              className="w-full pl-8 pr-7 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-text)] text-[11px] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue)]"
              data-testid="dcf-scatter-search-input"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--wt-muted)] hover:text-[var(--wt-text)]"
                title="Hapus pencarian"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sector Filter Dropdown */}
            <div className="flex items-center gap-1">
              <Filter className="w-3 h-3 text-[var(--wt-muted)]" />
              <span className="text-[var(--wt-muted)] font-medium">Sektor:</span>
              <select
                value={selectedSector}
                onChange={(e) => setSelectedSector(e.target.value)}
                className="px-2 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-text)] text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue)]"
                data-testid="dcf-scatter-sector-select"
              >
                <option value="Semua Sektor">Semua Sektor ({rawPoints.length})</option>
                {sectorBreakdown.map((sb) => (
                  <option key={sb.sector} value={sb.sector}>
                    {sb.sector} ({sb.count})
                  </option>
                ))}
              </select>
            </div>

            {/* Sorting Dropdown */}
            <div className="flex items-center gap-1">
              <ArrowUpDown className="w-3 h-3 text-[var(--wt-muted)]" />
              <span className="text-[var(--wt-muted)] font-medium">Urutan:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as DcfScatterSortOption)}
                className="px-2 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-text)] text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue)]"
                data-testid="dcf-scatter-sort-select"
              >
                <option value="sector_asc">Sektor Industri (A → Z)</option>
                <option value="sector_desc">Sektor Industri (Z → A)</option>
                <option value="fairValue_desc">Nilai Wajar (Tertinggi)</option>
                <option value="fairValue_asc">Nilai Wajar (Terendah)</option>
                <option value="upside_desc">Margin of Safety (Tertinggi)</option>
                <option value="wacc_asc">WACC (Terendah)</option>
                <option value="time_desc">Waktu Uji (Terbaru)</option>
                <option value="time_asc">Waktu Uji (Terlama)</option>
              </select>
            </div>

            {/* X-Metric Select */}
            <div className="flex items-center gap-1">
              <span className="text-[var(--wt-muted)] font-medium">Sumbu X:</span>
              <select
                value={xMetric}
                onChange={(e) => setXMetric(e.target.value as DcfScatterXAxisMetric)}
                className="px-2 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-text)] text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue)]"
                data-testid="dcf-scatter-x-metric-select"
              >
                <option value="wacc">WACC (%)</option>
                <option value="fcfGrowth">FCF Growth (%)</option>
                <option value="upside">Margin of Safety (%)</option>
                <option value="time">Urutan Titik (#)</option>
              </select>
            </div>

            {/* Reset Filter Button if active */}
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2 py-1 rounded text-[10.5px] font-medium text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 transition-colors"
                title="Reset filter sektor dan pencarian"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>
      </div>

      {/* SVG Canvas Area */}
      {points.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <Info className="w-6 h-6 mx-auto text-[var(--wt-muted)]" />
          <div className="text-[12px] font-medium text-[var(--wt-text)]">
            {rawPoints.length === 0
              ? 'Belum ada titik pengujian skenario tersimpan'
              : 'Tidak ada titik yang cocok dengan filter pencarian / sektor saat ini'}
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)] max-w-sm mx-auto">
            {rawPoints.length === 0
              ? 'Uji atau simpan preset skenario DCF di panel atas untuk memvisualisasikan sebaran nilai wajar.'
              : 'Coba ubah kata kunci pencarian atau pilih opsi "Semua Sektor".'}
          </div>
          {rawPoints.length === 0 && onSeedSampleHistory && (
            <button
              type="button"
              onClick={onSeedSampleHistory}
              className="mt-2 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-blue-fill)] text-[var(--wt-blue)] text-[11px] font-semibold hover:bg-[var(--wt-blue-fill)]/25 inline-flex items-center gap-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Isi dengan 6 Sektor Industri BEI</span>
            </button>
          )}
          {rawPoints.length > 0 && hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-2 px-3 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-medium text-[var(--wt-blue)] hover:bg-[var(--wt-elevated)] inline-flex items-center gap-1 transition-colors"
            >
              <X className="w-3 h-3" />
              <span>Reset Filter</span>
            </button>
          )}
        </div>
      ) : (
        <div className="relative border border-[var(--wt-border)]/60 rounded-lg bg-[var(--wt-elevated)]/15 p-2 overflow-hidden">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto select-none overflow-visible"
            style={{ maxHeight: 310 }}
          >
            <defs>
              {/* Undervalued Green Tint Gradient */}
              <linearGradient id="dcfUndervalueGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Undervalued Area (above market price) */}
            {marketY > pad.top && marketY < pad.top + plotH && (
              <rect
                x={pad.left}
                y={pad.top}
                width={plotW}
                height={Math.max(0, marketY - pad.top)}
                fill="url(#dcfUndervalueGradient)"
              />
            )}

            {/* Horizontal Gridlines & Y-Axis Labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const yVal = bounds.minY + f * (bounds.maxY - bounds.minY);
              const y = pad.top + plotH - f * plotH;
              return (
                <g key={`y-${f}`}>
                  <line
                    x1={pad.left}
                    y1={y}
                    x2={pad.left + plotW}
                    y2={y}
                    stroke="var(--wt-border)"
                    strokeOpacity={0.45}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={pad.left - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize="9.5"
                    fill="var(--wt-muted)"
                    className="tabular-nums font-mono"
                  >
                    {fmtCompactRp(yVal)}
                  </text>
                </g>
              );
            })}

            {/* Vertical Gridlines & X-Axis Labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const xVal = bounds.minX + f * (bounds.maxX - bounds.minX);
              const x = pad.left + f * plotW;
              const formattedX =
                xMetric === 'time'
                  ? Math.round(xVal).toString()
                  : `${xVal >= 0 && xMetric === 'upside' ? '+' : ''}${xVal.toFixed(1)}${xMetric === 'upside' || xMetric === 'wacc' || xMetric === 'fcfGrowth' ? '%' : ''}`;

              return (
                <g key={`x-${f}`}>
                  <line
                    x1={x}
                    y1={pad.top}
                    x2={x}
                    y2={pad.top + plotH}
                    stroke="var(--wt-border)"
                    strokeOpacity={0.35}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={x}
                    y={pad.top + plotH + 16}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="var(--wt-muted)"
                    className="tabular-nums font-mono"
                  >
                    {formattedX}
                  </text>
                </g>
              );
            })}

            {/* Reference Line: Harga Pasar Acuan */}
            {marketY >= pad.top && marketY <= pad.top + plotH && (
              <g>
                <line
                  x1={pad.left}
                  y1={marketY}
                  x2={pad.left + plotW}
                  y2={marketY}
                  stroke="#f59e0b"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
                <rect
                  x={pad.left + plotW - 95}
                  y={marketY - 14}
                  width={92}
                  height={13}
                  rx={3}
                  fill="#f59e0b"
                  fillOpacity={0.15}
                  stroke="#f59e0b"
                  strokeWidth={0.8}
                />
                <text
                  x={pad.left + plotW - 49}
                  y={marketY - 4}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="600"
                  fill="#d97706"
                  className="tabular-nums"
                >
                  Pasar {fmtCompactRp(currentMarketPrice)}
                </text>
              </g>
            )}

            {/* Crosshair guidelines on hovered point */}
            {hoveredPoint && (
              <g pointerEvents="none">
                {(() => {
                  const idx = points.findIndex((p) => p.id === hoveredPoint.id);
                  const hx = scaleX(getXVal(hoveredPoint, idx >= 0 ? idx : 0));
                  const hy = scaleY(hoveredPoint.fairValue);
                  return (
                    <>
                      <line
                        x1={hx}
                        y1={pad.top}
                        x2={hx}
                        y2={pad.top + plotH}
                        stroke="var(--wt-blue)"
                        strokeWidth={1}
                        strokeDasharray="2 2"
                        strokeOpacity={0.7}
                      />
                      <line
                        x1={pad.left}
                        y1={hy}
                        x2={pad.left + plotW}
                        y2={hy}
                        stroke="var(--wt-blue)"
                        strokeWidth={1}
                        strokeDasharray="2 2"
                        strokeOpacity={0.7}
                      />
                    </>
                  );
                })()}
              </g>
            )}

            {/* Scatter Points */}
            {points.map((pt, idx) => {
              const cx = scaleX(getXVal(pt, idx));
              const cy = scaleY(pt.fairValue);
              const isHovered = hoveredPoint?.id === pt.id;
              const isSelected = selectedPointId === pt.id;
              const color = POINT_COLORS[pt.type] || POINT_COLORS.base;
              const r = isHovered ? 8.5 : isSelected ? 7.5 : pt.type === 'ev' ? 6.5 : 5.2;

              return (
                <g
                  key={pt.id}
                  className="cursor-pointer"
                  onClick={() => handlePointClick(pt)}
                  onMouseEnter={() => setHoveredPoint(pt)}
                  onMouseLeave={() => setHoveredPoint(null)}
                  data-testid={`dcf-scatter-point-${pt.id}`}
                >
                  {/* Outer pulse / halo on hover/select */}
                  {(isHovered || isSelected) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={r + 5}
                      fill={color.fill}
                      fillOpacity={0.25}
                      className="animate-pulse"
                    />
                  )}

                  {/* Scatter circle dot */}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={color.fill}
                    stroke={isSelected ? '#ffffff' : color.stroke}
                    strokeWidth={isSelected ? 2 : 1.4}
                    style={{
                      transition: 'r 160ms cubic-bezier(0.2, 0.8, 0.2, 1), cx 250ms ease, cy 250ms ease',
                    }}
                  />

                  {/* Inner ring for E[V] */}
                  {pt.type === 'ev' && (
                    <circle cx={cx} cy={cy} r={r * 0.4} fill="#ffffff" pointerEvents="none" />
                  )}
                </g>
              );
            })}

            {/* Axis Title Labels */}
            <text
              x={pad.left + plotW / 2}
              y={svgHeight - 10}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--wt-text)"
            >
              {xLabel}
            </text>
            <text
              x={14}
              y={pad.top + plotH / 2}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="var(--wt-text)"
              transform={`rotate(-90 14 ${pad.top + plotH / 2})`}
            >
              Nilai Wajar per Lembar (Rp)
            </text>
          </svg>

          {/* Interactive Tooltip Card */}
          {hoveredPoint && (
            <div
              className="absolute top-3 right-3 max-w-xs p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/95 backdrop-blur-md shadow-lg text-[11px] space-y-1.5 z-20 pointer-events-auto"
              data-testid="dcf-scatter-tooltip"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    POINT_COLORS[hoveredPoint.type]?.textClass || 'text-[var(--wt-blue)]'
                  }`}>
                    {hoveredPoint.scenarioLabel}
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-[var(--wt-elevated)] border border-[var(--wt-border)] text-[var(--wt-text)] truncate">
                    {hoveredPoint.sector}
                  </span>
                </div>
                <span className="text-[9.5px] text-[var(--wt-muted)] flex-shrink-0">
                  {new Date(hoveredPoint.timestamp).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>

              <div className="text-[11.5px] font-semibold text-[var(--wt-text)] truncate">
                {hoveredPoint.runLabel}
              </div>

              <div className="flex items-baseline justify-between pt-0.5 border-t border-[var(--wt-border)]/50">
                <span className="text-[10px] text-[var(--wt-muted)]">Nilai Wajar:</span>
                <span className="text-[13px] font-bold text-[var(--wt-blue)] tabular-nums">
                  {fmtRp(hoveredPoint.fairValue)}
                </span>
              </div>

              <div className="flex items-center justify-between text-[10.5px]">
                <span className="text-[var(--wt-muted)]">Margin of Safety:</span>
                <span
                  className={`font-semibold tabular-nums ${
                    hoveredPoint.upsidePct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {hoveredPoint.upsidePct >= 0 ? '+' : ''}{hoveredPoint.upsidePct.toFixed(1)}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 text-[9.5px] text-[var(--wt-muted)] pt-0.5 border-t border-[var(--wt-border)]/50 tabular-nums">
                <div>WACC: <strong className="text-[var(--wt-text)]">{hoveredPoint.waccPct.toFixed(2)}%</strong></div>
                <div>FCF G: <strong className="text-[var(--wt-text)]">{hoveredPoint.fcfGrowthPct.toFixed(1)}%</strong></div>
              </div>

              <button
                type="button"
                onClick={() => handlePointClick(hoveredPoint)}
                className="w-full mt-1 py-1 rounded bg-[var(--wt-blue-fill)] text-[var(--wt-blue)] font-semibold text-[10px] hover:bg-[var(--wt-blue-fill)]/25 flex items-center justify-center gap-1 transition-colors"
              >
                <span>Muat ke Kalkulator DCF</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive Sector Breakdown Pills & Distribution Statistics */}
      {rawPoints.length > 0 && (
        <div className="space-y-2.5 pt-1 border-t border-[var(--wt-border)]">
          {/* Sector Breakdown Pills Filter */}
          <div className="space-y-1">
            <div className="text-[10.5px] font-semibold text-[var(--wt-text)] flex items-center justify-between">
              <span>Distribusi Sektor Industri BEI (Klik untuk memfilter):</span>
              <span className="text-[10px] font-normal text-[var(--wt-muted)]">
                {sectorBreakdown.length} Sektor teridentifikasi
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedSector('Semua Sektor')}
                className={`px-2 py-0.8 rounded-md text-[10.5px] font-medium border transition-colors ${
                  selectedSector === 'Semua Sektor'
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)] font-semibold'
                    : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                Semua Sektor ({rawPoints.length})
              </button>
              {sectorBreakdown.map((sb) => {
                const isActive = selectedSector === sb.sector;
                return (
                  <button
                    key={sb.sector}
                    type="button"
                    onClick={() => setSelectedSector(isActive ? 'Semua Sektor' : sb.sector)}
                    className={`px-2 py-0.8 rounded-md text-[10.5px] font-medium border transition-colors flex items-center gap-1.5 ${
                      isActive
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)] font-semibold'
                        : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                    }`}
                  >
                    <span>{sb.sector}</span>
                    <span className="text-[9.5px] px-1 py-0.1 rounded bg-[var(--wt-surface)] border border-[var(--wt-border)] tabular-nums">
                      {sb.count}
                    </span>
                    <span className="text-[9.5px] text-[var(--wt-blue)] tabular-nums font-mono">
                      ~{fmtCompactRp(sb.avgFairValue)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] pt-1">
            <div className="flex flex-wrap items-center gap-3">
              {(Object.keys(POINT_COLORS) as DcfScatterPointType[]).map((t) => {
                if (pointMode === 'ev_only' && t !== 'ev') return null;
                const conf = POINT_COLORS[t];
                return (
                  <div key={t} className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: conf.fill, border: `1px solid ${conf.stroke}` }}
                    />
                    <span className="text-[var(--wt-muted)]">{conf.label}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-0 border-b-2 border-dashed border-[#f59e0b]" />
                <span className="text-[var(--wt-muted)]">Harga Pasar Acuan</span>
              </div>
            </div>

            <div className="text-[10px] text-[var(--wt-muted)] flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3 text-[var(--wt-blue)]" />
              <span>Urutan aktif: <strong>{sortBy.replace('_', ' ')}</strong></span>
            </div>
          </div>

          {/* Key Distribution Metrics */}
          {points.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] tabular-nums">
              <div className="p-2 rounded-lg bg-[var(--wt-elevated)]/30 border border-[var(--wt-border)]/60">
                <div className="text-[9.5px] text-[var(--wt-muted)]">Rentang Nilai Wajar</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {fmtCompactRp(stats.minFairValue)} — {fmtCompactRp(stats.maxFairValue)}
                </div>
              </div>

              <div className="p-2 rounded-lg bg-[var(--wt-elevated)]/30 border border-[var(--wt-border)]/60">
                <div className="text-[9.5px] text-[var(--wt-muted)]">Rata-rata Nilai Wajar</div>
                <div className="font-semibold text-[var(--wt-blue)]">
                  {fmtRp(stats.avgFairValue)}
                </div>
              </div>

              <div className="p-2 rounded-lg bg-[var(--wt-elevated)]/30 border border-[var(--wt-border)]/60">
                <div className="text-[9.5px] text-[var(--wt-muted)]">Median Nilai Wajar</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {fmtRp(stats.medianFairValue)}
                </div>
              </div>

              <div className="p-2 rounded-lg bg-[var(--wt-elevated)]/30 border border-[var(--wt-border)]/60">
                <div className="text-[9.5px] text-[var(--wt-muted)]">Rasio Undervalued</div>
                <div className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {stats.undervaluedRatioPct}% ({stats.undervaluedCount}/{stats.totalPoints})
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
