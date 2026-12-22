import React, { useMemo, useRef, useState } from 'react';
import {
  buildDcfHeatmap2D,
  getDcfHeatmapCellTone,
  type DcfHeatmapCell,
  type DcfHeatmapMetric,
  type DcfHeatmapYAxisMode,
  type DcfModelInputs,
} from '../../lib/dcfModelMath.ts';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function fmtCompactPrice(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}rb`;
  return v.toLocaleString('id-ID');
}

function fmtFullPrice(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

function fmtEv(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1_000) return `Rp${(v / 1_000).toFixed(1)} T`;
  return `Rp${Math.round(v).toLocaleString('id-ID')} M`;
}

export function DcfSensitivityHeatmap({
  inputs,
  displayInputs,
  onSelectParams,
}: {
  inputs: DcfModelInputs;
  displayInputs: DcfModelInputs;
  onSelectParams: (patch: Partial<DcfModelInputs>) => void;
}) {
  const [yMode, setYMode] = useState<DcfHeatmapYAxisMode>('terminal');
  const [metric, setMetric] = useState<DcfHeatmapMetric>('upside');
  const [hoveredCell, setHoveredCell] = useState<DcfHeatmapCell | null>(null);
  const [dragging, setDragging] = useState(false);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const heatmap = useMemo(
    () =>
      buildDcfHeatmap2D(inputs, {
        yMode,
        cols: 9,
        rows: 7,
      }),
    [inputs, yMode]
  );

  const cols = heatmap.waccAxis.length;
  const rows = heatmap.yAxis.length;

  const activeY = yMode === 'terminal' ? displayInputs.terminalGrowthPct : displayInputs.fcfGrowthPct;
  const wSpan = Math.max(0.01, heatmap.waccMax - heatmap.waccMin);
  const ySpan = Math.max(0.01, heatmap.yMax - heatmap.yMin);

  const reticleLeftPct = ((0.5 + clamp((displayInputs.waccPct - heatmap.waccMin) / wSpan, 0, 1) * (cols - 1)) / cols) * 100;
  const reticleTopPct = ((0.5 + clamp((heatmap.yMax - activeY) / ySpan, 0, 1) * (rows - 1)) / rows) * 100;

  const applyPointerPosition = (clientX: number, clientY: number) => {
    const el = gridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const wNorm = clamp((((clientX - rect.left) / rect.width) * cols - 0.5) / (cols - 1), 0, 1);
    const yNorm = clamp((((clientY - rect.top) / rect.height) * rows - 0.5) / (rows - 1), 0, 1);

    const rawWacc = heatmap.waccMin + wNorm * wSpan;
    const rawY = heatmap.yMax - yNorm * ySpan;
    const snappedWacc = Number(clamp(Math.round(rawWacc / 0.05) * 0.05, 5.5, 18).toFixed(2));

    if (yMode === 'terminal') {
      const snappedG = Number(
        clamp(Math.round(rawY / 0.05) * 0.05, 0, Math.min(6.5, snappedWacc - 0.55)).toFixed(2)
      );
      onSelectParams({ waccPct: snappedWacc, terminalGrowthPct: snappedG });
    } else {
      const snappedFcfG = Number(clamp(Math.round(rawY / 0.1) * 0.1, -5, 25).toFixed(1));
      onSelectParams({ waccPct: snappedWacc, fcfGrowthPct: snappedFcfG });
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    gridRef.current?.setPointerCapture?.(e.pointerId);
    setDragging(true);
    applyPointerPosition(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    applyPointerPosition(e.clientX, e.clientY);
  };

  const endDrag = () => setDragging(false);

  const yAxisTitle = yMode === 'terminal' ? 'Terminal g' : 'FCF 5 Thn';

  return (
    <div className="space-y-2" data-testid="dcf-heatmap-2d">
      {/* Toolbar: Y-Axis mode & Metric switch */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-medium text-[var(--wt-muted)]">Sumbu Y:</span>
          <div className="inline-flex rounded-md border border-[var(--wt-border)] overflow-hidden">
            <button
              type="button"
              data-testid="dcf-hm-axis-terminal"
              onClick={() => setYMode('terminal')}
              className={`px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                yMode === 'terminal'
                  ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              Terminal g
            </button>
            <button
              type="button"
              data-testid="dcf-hm-axis-fcf"
              onClick={() => setYMode('fcf')}
              className={`px-2 py-0.5 text-[10.5px] font-medium border-l border-[var(--wt-border)] transition-colors ${
                yMode === 'fcf'
                  ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              FCF 5 Thn
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-medium text-[var(--wt-muted)]">Metrik:</span>
          <div className="inline-flex rounded-md border border-[var(--wt-border)] overflow-hidden">
            {(
              [
                ['upside', 'Upside %'],
                ['price', 'Harga Wajar'],
                ['tvShare', 'Porsi TV'],
              ] as Array<[DcfHeatmapMetric, string]>
            ).map(([key, label], idx) => (
              <button
                key={key}
                type="button"
                data-testid={`dcf-hm-metric-${key}`}
                onClick={() => setMetric(key)}
                className={`px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                  idx > 0 ? 'border-l border-[var(--wt-border)]' : ''
                } ${
                  metric === key
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Cell Inspector Bar */}
      <div
        className="px-2.5 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 text-[10.5px] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums"
        data-testid="dcf-hm-inspector"
      >
        {hoveredCell ? (
          hoveredCell.valid ? (
            <>
              <span className="text-[var(--wt-text)] font-medium">
                WACC <strong className="text-[var(--wt-blue)]">{hoveredCell.waccPct.toFixed(2)}%</strong> ·{' '}
                {yAxisTitle}{' '}
                <strong className="text-emerald-600 dark:text-emerald-400">
                  {hoveredCell.yValuePct.toFixed(2)}%
                </strong>
              </span>
              <span className="flex flex-wrap items-center gap-x-3 text-[var(--wt-muted)]">
                <span>
                  Harga Wajar: <strong className="text-[var(--wt-text)]">{fmtFullPrice(hoveredCell.intrinsicPrice)}</strong>
                </span>
                <span>
                  Upside:{' '}
                  <strong
                    className={
                      (hoveredCell.upsidePct ?? 0) >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {hoveredCell.upsidePct !== null
                      ? `${hoveredCell.upsidePct >= 0 ? '+' : ''}${hoveredCell.upsidePct.toFixed(1)}%`
                      : '—'}
                  </strong>
                </span>
                <span>EV: {fmtEv(hoveredCell.enterpriseValueB)}</span>
                <span>TV: {hoveredCell.tvSharePct?.toFixed(1)}%</span>
              </span>
            </>
          ) : (
            <span className="text-rose-600 dark:text-rose-400 font-medium">
              WACC {hoveredCell.waccPct.toFixed(2)}% ≤ {yAxisTitle} {hoveredCell.yValuePct.toFixed(2)}% — nilai terminal tak terdefinisi (asimtot Gordon Growth).
            </span>
          )
        ) : (
          <span className="text-[var(--wt-muted)]">
            Klik atau geser langsung di atas heatmap 2D untuk mengubah <strong className="text-[var(--wt-text)]">WACC</strong> dan <strong className="text-[var(--wt-text)]">{yAxisTitle}</strong> sekaligus secara real-time.
          </span>
        )}
      </div>

      {/* 2D Heatmap Matrix + Animated Crosshair */}
      <div className="overflow-x-auto">
        <div className="min-w-[540px] space-y-1">
          <div className="flex gap-1.5 items-stretch">
            {/* Y-Axis Labels aligned strictly to grid rows */}
            <div className="w-[54px] shrink-0 flex flex-col py-[1px] text-[10px] font-medium text-[var(--wt-muted)] tabular-nums text-right pr-1">
              {heatmap.yAxis.map((yVal) => (
                <div key={yVal} className="h-[34px] flex items-center justify-end leading-none">
                  {yMode === 'terminal' ? `${yVal.toFixed(1)}%` : `${yVal > 0 ? '+' : ''}${yVal.toFixed(0)}%`}
                </div>
              ))}
            </div>

            {/* Grid Surface */}
            <div
              ref={gridRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              onPointerLeave={() => {
                setHoveredCell(null);
                endDrag();
              }}
              className={`relative flex-1 min-w-0 rounded-lg overflow-hidden border border-[var(--wt-border)] select-none touch-none ${
                dragging ? 'cursor-grabbing' : 'cursor-crosshair'
              }`}
              role="application"
              aria-label={`Heatmap sensitivitas 2 dimensi WACC terhadap ${yAxisTitle}`}
            >
              <div
                className="grid"
                style={{
                  gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                }}
              >
                {heatmap.cells.flatMap((row) =>
                  row.map((cell) => {
                    const tone = getDcfHeatmapCellTone(metric, cell);
                    const isHovered =
                      hoveredCell !== null &&
                      hoveredCell.row === cell.row &&
                      hoveredCell.col === cell.col;
                    const isBreakeven =
                      cell.valid &&
                      metric !== 'tvShare' &&
                      cell.upsidePct !== null &&
                      Math.abs(cell.upsidePct) <= 7;

                    const cellLabel = !cell.valid
                      ? 'N/A'
                      : metric === 'price'
                        ? fmtCompactPrice(cell.intrinsicPrice)
                        : metric === 'upside'
                          ? `${(cell.upsidePct ?? 0) >= 0 ? '+' : ''}${Math.round(cell.upsidePct ?? 0)}%`
                          : `${Math.round(cell.tvSharePct ?? 0)}%`;

                    return (
                      <div
                        key={`${cell.row}-${cell.col}`}
                        onMouseEnter={() => setHoveredCell(cell)}
                        data-testid={`dcf-hm-cell-${cell.row}-${cell.col}`}
                        className={`h-[34px] flex items-center justify-center text-[10px] tabular-nums border-[0.5px] border-[var(--wt-border)]/35 transition-colors duration-200 ${
                          !cell.valid
                            ? 'text-[var(--wt-muted)]/60 font-normal'
                            : tone.isStrong
                              ? 'text-[var(--wt-text)] font-semibold'
                              : 'text-[var(--wt-text)]/85 font-medium'
                        } ${isBreakeven ? 'ring-1 ring-inset ring-amber-400/70' : ''} ${
                          isHovered ? 'brightness-110 ring-1 ring-inset ring-[var(--wt-text)]/55 z-10' : ''
                        }`}
                        style={{
                          backgroundColor: tone.bg,
                          backgroundImage: !cell.valid
                            ? 'repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(148,163,184,0.16) 4px, rgba(148,163,184,0.16) 6px)'
                            : undefined,
                        }}
                      >
                        {cellLabel}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Animated Crosshair Guides + Hollow Reticle synced to displayInputs */}
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 w-px bg-sky-400/45"
                  style={{ left: `${reticleLeftPct}%`, transform: 'translateX(-0.5px)' }}
                />
                <div
                  className="absolute left-0 right-0 h-px bg-sky-400/45"
                  style={{ top: `${reticleTopPct}%`, transform: 'translateY(-0.5px)' }}
                />
                <div
                  data-testid="dcf-hm-reticle"
                  data-left-pct={reticleLeftPct.toFixed(1)}
                  data-top-pct={reticleTopPct.toFixed(1)}
                  className={`absolute rounded-md border-2 border-sky-300 shadow-[0_0_0_1px_rgba(2,132,199,0.75)] bg-transparent transition-transform duration-150 ${
                    dragging ? 'w-12 h-7 scale-105' : 'w-11 h-[26px] scale-100'
                  }`}
                  style={{
                    left: `${reticleLeftPct}%`,
                    top: `${reticleTopPct}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* X-Axis Labels (WACC) aligned with Grid Surface */}
          <div className="pl-[60px] space-y-0.5">
            <div
              className="grid text-[10px] font-medium text-[var(--wt-muted)] tabular-nums"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {heatmap.waccAxis.map((wVal) => (
                <div key={wVal} className="text-center leading-tight">
                  {wVal % 1 === 0 ? `${wVal.toFixed(0)}%` : `${wVal.toFixed(2)}%`}
                </div>
              ))}
            </div>
            <div className="text-center text-[10px] font-semibold text-[var(--wt-text)]">
              WACC (%) · Bingkai biru menunjukkan posisi parameter aktif ({displayInputs.waccPct.toFixed(2)}%, {activeY.toFixed(2)}%)
            </div>
          </div>
        </div>
      </div>

      {/* Diverging / Sequential Color Scale Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--wt-muted)] pt-0.5">
        {metric === 'tvShare' ? (
          <div className="flex items-center gap-2">
            <span>Ketergantungan TV Rendah (30%)</span>
            <div
              className="h-2 w-32 rounded-full border border-[var(--wt-border)]/60"
              style={{
                background:
                  'linear-gradient(90deg, hsla(160,76%,45%,0.25) 0%, hsla(40,76%,45%,0.38) 50%, hsla(6,82%,50%,0.6) 100%)',
              }}
            />
            <span>Ekstrem (&gt;90%)</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <span>Overvalued (−45%)</span>
            <div
              className="h-2 w-36 rounded-full border border-[var(--wt-border)]/60"
              style={{
                background:
                  'linear-gradient(90deg, hsla(2,80%,52%,0.56) 0%, hsla(22,80%,52%,0.16) 42%, hsla(135,72%,44%,0.16) 54%, hsla(159,72%,44%,0.58) 100%)',
              }}
            />
            <span>Undervalued (+70%)</span>
          </div>
        )}
        <div className="flex items-center gap-3">
          {metric !== 'tvShare' && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block w-2.5 h-2.5 rounded-sm border border-amber-400/70 bg-transparent" />
              Zona Wajar (±7% Pasar)
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <span
              className="inline-block w-2.5 h-2.5 rounded-sm border border-[var(--wt-border)]"
              style={{
                backgroundColor: 'rgba(148,163,184,0.12)',
                backgroundImage:
                  'repeating-linear-gradient(-45deg, transparent, transparent 2px, rgba(148,163,184,0.28) 2px, rgba(148,163,184,0.28) 3px)',
              }}
            />
            WACC ≤ g (Tak Terdefinisi)
          </span>
        </div>
      </div>
    </div>
  );
}
