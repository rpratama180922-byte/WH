import React, { useEffect, useMemo, useState } from 'react';
import { Dices, RefreshCw } from 'lucide-react';
import type { DcfModelInputs } from '../../lib/dcfModelMath.ts';
import {
  DEFAULT_MC_SETTINGS,
  runDcfMonteCarlo,
  type DcfDistributionType,
  type DcfMcHistogramBin,
} from '../../lib/dcfMonteCarloMath.ts';

function fmtRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

function fmtCompactRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}rb`;
  return Math.round(v).toLocaleString('id-ID');
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const DIST_LABELS: Array<{ id: DcfDistributionType; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'triangular', label: 'Triangular' },
  { id: 'uniform', label: 'Seragam' },
];

const ITER_OPTIONS = [500, 1000, 2000, 5000];

export function DcfMonteCarloWidget({
  baseInputs,
}: {
  baseInputs: DcfModelInputs;
}) {
  const [iterations, setIterations] = useState(DEFAULT_MC_SETTINGS.iterations);
  const [distribution, setDistribution] = useState<DcfDistributionType>(DEFAULT_MC_SETTINGS.distribution);
  const [waccStdPct, setWaccStdPct] = useState(DEFAULT_MC_SETTINGS.waccStdPct);
  const [fcfGrowthStdPct, setFcfGrowthStdPct] = useState(DEFAULT_MC_SETTINGS.fcfGrowthStdPct);
  const [terminalGrowthStdPct, setTerminalGrowthStdPct] = useState(DEFAULT_MC_SETTINGS.terminalGrowthStdPct);
  const [correlationRho, setCorrelationRho] = useState(DEFAULT_MC_SETTINGS.correlationRho);
  const [seed, setSeed] = useState(DEFAULT_MC_SETTINGS.seed);
  const [chartMode, setChartMode] = useState<'pdf' | 'cdf'>('pdf');
  const [hoveredBin, setHoveredBin] = useState<DcfMcHistogramBin | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // Brief smooth transition pulse when iteration count or distribution changes
  useEffect(() => {
    setIsCalculating(true);
    const t = setTimeout(() => setIsCalculating(false), 220);
    return () => clearTimeout(t);
  }, [iterations, distribution, seed]);

  const mc = useMemo(
    () =>
      runDcfMonteCarlo(
        {
          baseInputs,
          iterations,
          distribution,
          waccStdPct,
          fcfGrowthStdPct,
          terminalGrowthStdPct,
          correlationRho,
          seed,
        },
        26,
        220
      ),
    [baseInputs, iterations, distribution, waccStdPct, fcfGrowthStdPct, terminalGrowthStdPct, correlationRho, seed]
  );

  // Left SVG geometry (Histogram PDF / CDF)
  const hW = 430;
  const hH = 225;
  const hPad = { l: 42, r: 16, t: 26, b: 34 };
  const hPlotW = hW - hPad.l - hPad.r;
  const hPlotH = hH - hPad.t - hPad.b;

  const xSpan = Math.max(100, mc.histMax - mc.histMin);
  const hx = (price: number) => hPad.l + clamp((price - mc.histMin) / xSpan, 0, 1) * hPlotW;
  const maxFreq = Math.max(1, ...mc.bins.map((b) => b.freqPct));
  const hyPdf = (freqPct: number) => hPad.t + hPlotH - (freqPct / (maxFreq * 1.12)) * hPlotH;
  const hyCdf = (cdfPct: number) => hPad.t + hPlotH - (clamp(cdfPct, 0, 100) / 100) * hPlotH;

  const marketX = hx(baseInputs.marketPrice);
  const p10X = hx(mc.p10);
  const p50X = hx(mc.p50);
  const p90X = hx(mc.p90);

  const cdfPath = mc.bins
    .map((b, i) => `${i === 0 ? 'M' : 'L'}${hx(b.mid).toFixed(1)},${hyCdf(b.cdfPct).toFixed(1)}`)
    .join(' ');
  const cdfArea =
    mc.bins.length >= 2
      ? `${cdfPath} L${hx(mc.bins[mc.bins.length - 1].mid).toFixed(1)},${(hPad.t + hPlotH).toFixed(1)} L${hx(mc.bins[0].mid).toFixed(1)},${(hPad.t + hPlotH).toFixed(1)} Z`
      : '';

  // Right SVG geometry (Scatter: WACC vs FCF Growth)
  const sW = 360;
  const sH = 225;
  const sPad = { l: 44, r: 16, t: 22, b: 34 };
  const sPlotW = sW - sPad.l - sPad.r;
  const sPlotH = sH - sPad.t - sPad.b;

  const wMinS = Math.min(baseInputs.waccPct - 2.5, ...mc.scatterPoints.map((p) => p.waccPct), 5.0);
  const wMaxS = Math.max(baseInputs.waccPct + 2.5, ...mc.scatterPoints.map((p) => p.waccPct), 15.0);
  const gMinS = Math.min(baseInputs.fcfGrowthPct - 6, ...mc.scatterPoints.map((p) => p.fcfGrowthPct), -4);
  const gMaxS = Math.max(baseInputs.fcfGrowthPct + 6, ...mc.scatterPoints.map((p) => p.fcfGrowthPct), 18);

  const sx = (w: number) => sPad.l + clamp((w - wMinS) / Math.max(0.5, wMaxS - wMinS), 0, 1) * sPlotW;
  const sy = (g: number) => sPad.t + sPlotH - clamp((g - gMinS) / Math.max(1, gMaxS - gMinS), 0, 1) * sPlotH;

  const probTone =
    mc.probAboveMarketPct >= 65
      ? 'text-emerald-600 dark:text-emerald-400'
      : mc.probAboveMarketPct >= 45
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-rose-600 dark:text-rose-400';

  const marketInRange = baseInputs.marketPrice >= mc.histMin && baseInputs.marketPrice <= mc.histMax;

  return (
    <div className="space-y-3" data-testid="dcf-monte-carlo-widget">
      {/* Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--wt-text)]">
            <Dices className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
            Distribusi:
          </span>
          <div className="inline-flex rounded-md border border-[var(--wt-border)] overflow-hidden">
            {DIST_LABELS.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                data-testid={`dcf-mc-dist-${item.id}`}
                onClick={() => setDistribution(item.id)}
                className={`px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                  idx > 0 ? 'border-l border-[var(--wt-border)]' : ''
                } ${
                  distribution === item.id
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-medium text-[var(--wt-muted)]">Iterasi:</span>
          <div className="inline-flex rounded-md border border-[var(--wt-border)] overflow-hidden">
            {ITER_OPTIONS.map((cnt, idx) => (
              <button
                key={cnt}
                type="button"
                data-testid={`dcf-mc-iter-${cnt}`}
                onClick={() => setIterations(cnt)}
                className={`px-2 py-0.5 text-[10.5px] font-medium tabular-nums transition-colors ${
                  idx > 0 ? 'border-l border-[var(--wt-border)]' : ''
                } ${
                  iterations === cnt
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {cnt.toLocaleString('id-ID')}
              </button>
            ))}
          </div>
          <button
            type="button"
            data-testid="dcf-mc-resample"
            onClick={() => setSeed((s) => s + 17)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[var(--wt-border)] text-[10.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
            title="Bangkitkan ulang sampel acak Monte Carlo"
          >
            <RefreshCw className="w-3 h-3" />
            Acak Ulang
          </button>
        </div>
      </div>

      {/* Uncertainty Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/20">
        <label className="space-y-1 block">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span className="text-[var(--wt-muted)] font-medium">Volatilitas σ WACC</span>
            <span className="font-semibold text-[var(--wt-blue)]">±{waccStdPct.toFixed(2)}%</span>
          </div>
          <input
            type="range"
            data-testid="dcf-mc-wacc-std"
            min={0.2}
            max={3.5}
            step={0.1}
            value={waccStdPct}
            onChange={(e) => setWaccStdPct(Number(e.target.value))}
            className="w-full h-1.5 accent-[var(--wt-blue-fill)] cursor-pointer"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span className="text-[var(--wt-muted)] font-medium">σ Pertumbuhan FCF</span>
            <span className="font-semibold text-amber-600 dark:text-amber-400">±{fcfGrowthStdPct.toFixed(1)}%</span>
          </div>
          <input
            type="range"
            data-testid="dcf-mc-fcf-std"
            min={0.5}
            max={10}
            step={0.25}
            value={fcfGrowthStdPct}
            onChange={(e) => setFcfGrowthStdPct(Number(e.target.value))}
            className="w-full h-1.5 accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span className="text-[var(--wt-muted)] font-medium">σ Terminal Growth g</span>
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">±{terminalGrowthStdPct.toFixed(2)}%</span>
          </div>
          <input
            type="range"
            data-testid="dcf-mc-g-std"
            min={0.1}
            max={2.0}
            step={0.05}
            value={terminalGrowthStdPct}
            onChange={(e) => setTerminalGrowthStdPct(Number(e.target.value))}
            className="w-full h-1.5 accent-emerald-600 cursor-pointer"
          />
        </label>

        <label className="space-y-1 block">
          <div className="flex justify-between text-[11px] tabular-nums">
            <span className="text-[var(--wt-muted)] font-medium">Korelasi ρ (WACC↔FCF)</span>
            <span className="font-semibold text-[var(--wt-text)]">{correlationRho >= 0 ? `+${correlationRho.toFixed(2)}` : correlationRho.toFixed(2)}</span>
          </div>
          <input
            type="range"
            data-testid="dcf-mc-rho"
            min={-0.75}
            max={0.75}
            step={0.05}
            value={correlationRho}
            onChange={(e) => setCorrelationRho(Number(e.target.value))}
            className="w-full h-1.5 accent-sky-500 cursor-pointer"
          />
        </label>
      </div>

      {/* Probability Readout Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 divide-x divide-[var(--wt-border)] rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/40 overflow-hidden">
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">P(FV &gt; Harga Pasar)</div>
          <div className={`text-[14px] font-semibold tabular-nums ${probTone}`} data-testid="dcf-mc-prob-under">
            {mc.probAboveMarketPct.toFixed(1)}%
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">P(MoS ≥ 20%)</div>
          <div className="text-[14px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
            {mc.probMoS20Pct.toFixed(1)}%
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">Median (P50) / Mean</div>
          <div className="text-[12.5px] font-semibold tabular-nums text-[var(--wt-blue)]" data-testid="dcf-mc-median">
            {fmtRp(mc.p50)}{' '}
            <span className="text-[10.5px] font-normal text-[var(--wt-muted)]">/ {fmtCompactRp(mc.mean)}</span>
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">Rentang 80% (P10–P90)</div>
          <div className="text-[12px] font-semibold tabular-nums text-[var(--wt-text)]">
            {fmtCompactRp(mc.p10)} – {fmtCompactRp(mc.p90)}
          </div>
        </div>
        <div className="px-3 py-2 col-span-2 md:col-span-1">
          <div className="text-[10px] text-[var(--wt-muted)]">Sampel Valid</div>
          <div className="text-[12px] font-semibold tabular-nums text-[var(--wt-text)]">
            {mc.validCount.toLocaleString('id-ID')} / {mc.requestedIterations.toLocaleString('id-ID')}
            {mc.discardedCount > 0 && (
              <span className="text-[10px] font-normal text-amber-600 dark:text-amber-400">
                {' '}({mc.discardedCount} W≤g)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Dual Charts: Histogram/CDF + Scatter Plot */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
        {/* Left: Fair Value Probability Distribution */}
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/40 p-2.5 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-[var(--wt-text)]">
              {chartMode === 'pdf' ? 'Distribusi Probabilitas Fair Value' : 'Kurva Probabilitas Kumulatif (CDF)'}
            </span>
            <div className="inline-flex rounded border border-[var(--wt-border)] overflow-hidden text-[10px]">
              <button
                type="button"
                data-testid="dcf-mc-mode-pdf"
                onClick={() => setChartMode('pdf')}
                className={`px-1.5 py-0.5 font-medium transition-colors ${
                  chartMode === 'pdf'
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                Histogram PDF
              </button>
              <button
                type="button"
                data-testid="dcf-mc-mode-cdf"
                onClick={() => setChartMode('cdf')}
                className={`px-1.5 py-0.5 font-medium border-l border-[var(--wt-border)] transition-colors ${
                  chartMode === 'cdf'
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                Kurva CDF
              </button>
            </div>
          </div>

          <div
            className={`transition-opacity duration-200 ${
              isCalculating ? 'opacity-40 scale-[0.995]' : 'opacity-100 scale-100'
            }`}
          >
            <svg
              viewBox={`0 0 ${hW} ${hH}`}
              className="w-full h-[215px] block"
              role="img"
              aria-label="Histogram distribusi probabilitas fair value DCF Monte Carlo"
              onMouseLeave={() => setHoveredBin(null)}
            >
              {/* Shaded P10-P90 80% Confidence Band */}
              {mc.validCount > 0 && p90X > p10X && (
                <rect
                  x={p10X}
                  y={hPad.t}
                  width={Math.max(2, p90X - p10X)}
                  height={hPlotH}
                  fill="#0284c7"
                  fillOpacity={0.08}
                  className="transition-all duration-300 ease-out"
                />
              )}

              {/* Gridlines */}
              {[0, 0.5, 1].map((f) => {
                const y = hPad.t + hPlotH - f * hPlotH;
                const labelVal = chartMode === 'pdf' ? `${(maxFreq * 1.12 * f).toFixed(0)}%` : `${Math.round(f * 100)}%`;
                return (
                  <g key={f}>
                    <line x1={hPad.l} y1={y} x2={hW - hPad.r} y2={y} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.5} />
                    <text x={hPad.l - 5} y={y + 3} textAnchor="end" fontSize="8.8" fill="var(--wt-muted)" className="tabular-nums">
                      {labelVal}
                    </text>
                  </g>
                );
              })}

              {/* Axes */}
              <line x1={hPad.l} y1={hPad.t + hPlotH} x2={hW - hPad.r} y2={hPad.t + hPlotH} stroke="var(--wt-muted)" strokeWidth={1.1} />
              <line x1={hPad.l} y1={hPad.t + hPlotH} x2={hPad.l} y2={hPad.t} stroke="var(--wt-muted)" strokeWidth={1.1} />

              {/* PDF Bars OR CDF Curve */}
              {chartMode === 'pdf'
                ? mc.bins.map((b) => {
                    const x0 = hx(b.x0);
                    const x1 = hx(b.x1);
                    const barW = Math.max(2, x1 - x0 - 1.5);
                    const yTop = hyPdf(b.freqPct);
                    const barH = Math.max(0, hPad.t + hPlotH - yTop);
                    const hovered = hoveredBin?.index === b.index;
                    const fill = b.isAboveMoS20 ? '#059669' : b.isAboveMarket ? '#10b981' : '#e11d48';
                    return (
                      <rect
                        key={b.index}
                        x={x0 + 0.75}
                        y={yTop}
                        width={barW}
                        height={barH}
                        rx={1.5}
                        fill={fill}
                        fillOpacity={hovered ? 0.95 : b.isAboveMoS20 ? 0.78 : b.isAboveMarket ? 0.56 : 0.62}
                        className="cursor-pointer transition-all duration-300 ease-out"
                        onMouseEnter={() => setHoveredBin(b)}
                      />
                    );
                  })
                : cdfPath && (
                    <g className="transition-all duration-300 ease-out">
                      <path d={cdfArea} fill="#0284c7" fillOpacity={0.14} className="transition-all duration-300 ease-out" />
                      <path d={cdfPath} fill="none" stroke="#0284c7" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" className="transition-all duration-300 ease-out" />
                    </g>
                  )}

              {/* Reference Line: Median P50 */}
              {mc.validCount > 0 && (
                <g className="transition-all duration-300 ease-out">
                  <line x1={p50X} y1={hPad.t} x2={p50X} y2={hPad.t + hPlotH} stroke="#38bdf8" strokeWidth={1.7} />
                  <text
                    x={p50X}
                    y={hPad.t - 6}
                    textAnchor="middle"
                    fontSize="8.8"
                    fontWeight="700"
                    fill="#38bdf8"
                    className="tabular-nums"
                  >
                    P50 {fmtCompactRp(mc.p50)}
                  </text>
                </g>
              )}

              {/* Reference Line: Market Price */}
              {marketInRange && (
                <g className="transition-all duration-300 ease-out">
                  <line x1={marketX} y1={hPad.t} x2={marketX} y2={hPad.t + hPlotH} stroke="#d97706" strokeWidth={1.6} strokeDasharray="4 3" />
                  <text
                    x={marketX}
                    y={hPad.t + 10}
                    textAnchor={marketX > hPad.l + hPlotW * 0.7 ? 'end' : 'start'}
                    dx={marketX > hPad.l + hPlotW * 0.7 ? -4 : 4}
                    fontSize="8.5"
                    fontWeight="600"
                    fill="#d97706"
                    className="tabular-nums"
                  >
                    Pasar {fmtCompactRp(baseInputs.marketPrice)}
                  </text>
                </g>
              )}

              {/* X-Axis Ticks */}
              {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                const p = mc.histMin + f * xSpan;
                return (
                  <text
                    key={f}
                    x={hPad.l + f * hPlotW}
                    y={hH - 16}
                    textAnchor="middle"
                    fontSize="8.6"
                    fill="var(--wt-muted)"
                    className="tabular-nums"
                  >
                    {fmtCompactRp(p)}
                  </text>
                );
              })}
              <text x={hPad.l + hPlotW / 2} y={hH - 4} textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--wt-text)">
                Estimasi Fair Value per Lembar (Rp)
              </text>
            </svg>
          </div>

          <div className="flex flex-wrap justify-between gap-2 text-[10px] text-[var(--wt-muted)] tabular-nums">
            {hoveredBin ? (
              <span className="text-[var(--wt-text)] font-medium">
                Rentang {fmtCompactRp(hoveredBin.x0)}–{fmtCompactRp(hoveredBin.x1)} · {hoveredBin.count} sampel ({hoveredBin.freqPct.toFixed(1)}% · CDF {hoveredBin.cdfPct.toFixed(1)}%)
              </span>
            ) : (
              <span>Hijau = Undervalued · Merah = Overvalued · Arsir Biru = P10–P90</span>
            )}
          </div>
        </div>

        {/* Right: 2D Input Sample Scatter (WACC vs FCF Growth) */}
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/40 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--wt-text)]">Sebaran Sampel (WACC × Pertumbuhan Kas)</span>
            <span className="text-[10px] text-[var(--wt-muted)] tabular-nums">
              ρ = {correlationRho >= 0 ? `+${correlationRho.toFixed(2)}` : correlationRho.toFixed(2)} ({mc.scatterPoints.length} titik)
            </span>
          </div>

          <svg
            viewBox={`0 0 ${sW} ${sH}`}
            className="w-full h-[215px] block"
            role="img"
            aria-label="Diagram sebar sampel simulasi Monte Carlo WACC terhadap pertumbuhan arus kas"
          >
            {[0, 0.5, 1].map((f) => {
              const gVal = gMinS + f * (gMaxS - gMinS);
              const y = sy(gVal);
              return (
                <g key={`gy-${f}`}>
                  <line x1={sPad.l} y1={y} x2={sW - sPad.r} y2={y} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.5} />
                  <text x={sPad.l - 5} y={y + 3} textAnchor="end" fontSize="8.8" fill="var(--wt-muted)" className="tabular-nums">
                    {gVal.toFixed(0)}%
                  </text>
                </g>
              );
            })}
            {[0, 0.5, 1].map((f) => {
              const wVal = wMinS + f * (wMaxS - wMinS);
              const x = sx(wVal);
              return (
                <g key={`wx-${f}`}>
                  <line x1={x} y1={sPad.t} x2={x} y2={sPad.t + sPlotH} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.5} />
                  <text x={x} y={sH - 16} textAnchor="middle" fontSize="8.8" fill="var(--wt-muted)" className="tabular-nums">
                    {wVal.toFixed(1)}%
                  </text>
                </g>
              );
            })}

            <line x1={sPad.l} y1={sPad.t + sPlotH} x2={sW - sPad.r} y2={sPad.t + sPlotH} stroke="var(--wt-muted)" strokeWidth={1.1} />
            <line x1={sPad.l} y1={sPad.t + sPlotH} x2={sPad.l} y2={sPad.t} stroke="var(--wt-muted)" strokeWidth={1.1} />

            {/* Sample points */}
            {mc.scatterPoints.map((pt, i) => (
              <circle
                key={i}
                cx={sx(pt.waccPct)}
                cy={sy(pt.fcfGrowthPct)}
                r={2.9}
                fill={pt.isUndervalued ? '#10b981' : '#e11d48'}
                fillOpacity={0.58}
              />
            ))}

            {/* Base parameter crosshair */}
            <line
              x1={sx(baseInputs.waccPct)}
              y1={sPad.t}
              x2={sx(baseInputs.waccPct)}
              y2={sPad.t + sPlotH}
              stroke="#0284c7"
              strokeDasharray="3 3"
              strokeOpacity={0.7}
            />
            <line
              x1={sPad.l}
              y1={sy(baseInputs.fcfGrowthPct)}
              x2={sW - sPad.r}
              y2={sy(baseInputs.fcfGrowthPct)}
              stroke="#0284c7"
              strokeDasharray="3 3"
              strokeOpacity={0.7}
            />
            <circle
              cx={sx(baseInputs.waccPct)}
              cy={sy(baseInputs.fcfGrowthPct)}
              r={4.5}
              fill="#0284c7"
              stroke="#fff"
              strokeWidth={1.5}
            />

            <text x={sPad.l + sPlotW / 2} y={sH - 4} textAnchor="middle" fontSize="9" fontWeight="600" fill="var(--wt-text)">
              WACC (%) vs Pertumbuhan FCF 5 Thn (%)
            </text>
          </svg>

          <div className="flex flex-wrap justify-between gap-2 text-[10px] text-[var(--wt-muted)] tabular-nums">
            <span>Titik biru = Asumsi dasar ({baseInputs.waccPct.toFixed(2)}%, {baseInputs.fcfGrowthPct.toFixed(1)}%)</span>
            <span>Hijau: Undervalued · Merah: Overvalued</span>
          </div>
        </div>
      </div>

      {/* Percentile Summary Strip */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5 text-center tabular-nums">
        {(
          [
            ['P5', mc.p5],
            ['P10', mc.p10],
            ['P25', mc.p25],
            ['P50 (Median)', mc.p50],
            ['P75', mc.p75],
            ['P90', mc.p90],
            ['P95', mc.p95],
          ] as Array<[string, number]>
        ).map(([lbl, val], i) => {
          const isMid = i === 3;
          return (
            <div
              key={lbl}
              className={`rounded-md border px-2 py-1 ${
                isMid
                  ? 'border-[var(--wt-blue-fill)]/50 bg-[var(--wt-blue-fill)]/10'
                  : 'border-[var(--wt-border)]/70 bg-[var(--wt-surface)]/30'
              }`}
            >
              <div className="text-[9.5px] text-[var(--wt-muted)]">{lbl}</div>
              <div className={`text-[11px] font-semibold ${isMid ? 'text-[var(--wt-blue)]' : 'text-[var(--wt-text)]'}`}>
                {fmtCompactRp(val)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
