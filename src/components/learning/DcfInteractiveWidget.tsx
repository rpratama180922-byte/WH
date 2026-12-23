import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Minus, RotateCcw, ShieldCheck } from 'lucide-react';
import {
  DCF_PRESETS,
  DEFAULT_DCF_INPUTS,
  buildWaccCurvePoints,
  computeDcfModel,
  stepDcfAnimationState,
  stepExpLerp,
  type DcfModelInputs,
} from '../../lib/dcfModelMath.ts';
import { DcfSensitivityHeatmap } from './DcfSensitivityHeatmap.tsx';
import { DcfMonteCarloWidget } from './DcfMonteCarloWidget.tsx';
import { DcfScenarioComparisonPanel } from './DcfScenarioComparisonPanel.tsx';
import { DcfStockFundamentalPuller } from './DcfStockFundamentalPuller.tsx';
import { DcfValuationComparisonChart } from './DcfValuationComparisonChart.tsx';
import { computeMarginOfSafetySummary } from '../../lib/dcfValuationMarketChart.ts';
import type { StockFundamentalDcfProfile } from '../../lib/dcfStockFundamentals.ts';

function fmtRpB(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1_000) return `Rp${(v / 1_000).toFixed(1)} T`;
  return `Rp${Math.round(v).toLocaleString('id-ID')} M`;
}

function fmtPrice(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function inputsMatchPreset(a: DcfModelInputs, b: DcfModelInputs): boolean {
  return (
    Math.abs(a.baseFcfB - b.baseFcfB) < 1 &&
    Math.abs(a.fcfGrowthPct - b.fcfGrowthPct) < 0.01 &&
    Math.abs(a.waccPct - b.waccPct) < 0.01 &&
    Math.abs(a.terminalGrowthPct - b.terminalGrowthPct) < 0.01 &&
    Math.abs(a.netDebtB - b.netDebtB) < 1 &&
    Math.abs(a.sharesB - b.sharesB) < 0.01 &&
    Math.abs(a.marketPrice - b.marketPrice) < 1
  );
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function DcfInteractiveWidget({
  initialInputs,
  title = 'Model Interaktif Discounted Cash Flow (DCF)',
}: {
  initialInputs?: Partial<DcfModelInputs>;
  title?: string;
}) {
  const initialMerged = useMemo<DcfModelInputs>(
    () => ({ ...DEFAULT_DCF_INPUTS, ...initialInputs }),
    [initialInputs]
  );

  const [inputs, setInputs] = useState<DcfModelInputs>(initialMerged);
  const [displayInputs, setDisplayInputs] = useState<DcfModelInputs>(initialMerged);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showMonteCarlo, setShowMonteCarlo] = useState(true);
  const [showScenarios, setShowScenarios] = useState(true);
  const [sensitivityView, setSensitivityView] = useState<'heatmap' | 'table'>('heatmap');
  const [draggingWacc, setDraggingWacc] = useState(false);
  const [hoveringHandle, setHoveringHandle] = useState(false);
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [activeStockProfile, setActiveStockProfile] = useState<StockFundamentalDcfProfile | null>(null);

  const handleApplyStockProfile = useCallback((newInputs: DcfModelInputs, profile: StockFundamentalDcfProfile) => {
    setInputs(newInputs);
    setActiveStockProfile(profile);
  }, []);

  const handleLiveMarketPriceSync = useCallback((livePrice: number) => {
    setInputs((prev) =>
      Math.round(prev.marketPrice) === Math.round(livePrice)
        ? prev
        : { ...prev, marketPrice: livePrice }
    );
    setActiveStockProfile((prev) =>
      prev && Math.round(prev.marketPrice) !== Math.round(livePrice)
        ? { ...prev, marketPrice: livePrice }
        : prev
    );
  }, []);

  const curveClipId = useId().replace(/:/g, '');
  const curveSvgRef = useRef<SVGSVGElement | null>(null);

  // Target output drives validation badge and sensitivity matrix (instant truth).
  const targetOutput = useMemo(() => computeDcfModel(inputs), [inputs]);
  const targetCurvePts = useMemo(
    () => buildWaccCurvePoints(inputs, 5.5, 18, 48, inputs.waccPct),
    [inputs]
  );

  const targetBarMax = useMemo(
    () =>
      Math.max(
        1,
        ...targetOutput.rows.map((r) => r.fcfNominalB),
        targetOutput.valid ? targetOutput.pvTerminalValueB : 0
      ),
    [targetOutput]
  );

  const targetCurveMax = useMemo(
    () =>
      Math.max(
        inputs.marketPrice * 1.6,
        targetOutput.intrinsicPrice
          ? Math.min(targetOutput.intrinsicPrice * 1.25, inputs.marketPrice * 4.5)
          : 5_000,
        ...targetCurvePts.map((p) => Math.min(p.intrinsicPrice, inputs.marketPrice * 4.5)),
        100
      ),
    [inputs.marketPrice, targetOutput.intrinsicPrice, targetCurvePts]
  );

  const [displayScales, setDisplayScales] = useState(() => ({
    barMax: targetBarMax,
    curveMax: targetCurveMax,
  }));

  // Single unified rAF loop refs so continuous slider drags never tear down the loop.
  const targetInputsRef = useRef(inputs);
  const displayInputsRef = useRef(displayInputs);
  const targetScalesRef = useRef({ barMax: targetBarMax, curveMax: targetCurveMax });
  const displayScalesRef = useRef(displayScales);
  const draggingRef = useRef(draggingWacc);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  targetInputsRef.current = inputs;
  targetScalesRef.current = { barMax: targetBarMax, curveMax: targetCurveMax };
  draggingRef.current = draggingWacc;

  const startLoop = useCallback(() => {
    if (prefersReducedMotion()) {
      displayInputsRef.current = targetInputsRef.current;
      displayScalesRef.current = targetScalesRef.current;
      setDisplayInputs(targetInputsRef.current);
      setDisplayScales(targetScalesRef.current);
      setIsAnimating(false);
      return;
    }

    if (rafRef.current !== null) return;
    lastTsRef.current = null;
    setIsAnimating(true);

    const tick = (ts: number) => {
      const prevTs = lastTsRef.current ?? ts - 16.67;
      lastTsRef.current = ts;
      const dtMs = Math.max(4, Math.min(48, ts - prevTs));

      const fastDrag = draggingRef.current;
      const nextState = stepDcfAnimationState(
        displayInputsRef.current,
        targetInputsRef.current,
        dtMs,
        {
          waccHalfLifeMs: fastDrag ? 18 : 52,
          paramHalfLifeMs: fastDrag ? 38 : 60,
        }
      );

      const barStep = stepExpLerp(
        displayScalesRef.current.barMax,
        targetScalesRef.current.barMax,
        dtMs,
        75,
        Math.max(1, targetScalesRef.current.barMax * 0.002)
      );
      const curveStep = stepExpLerp(
        displayScalesRef.current.curveMax,
        targetScalesRef.current.curveMax,
        dtMs,
        85,
        Math.max(1, targetScalesRef.current.curveMax * 0.002)
      );

      displayInputsRef.current = nextState.inputs;
      displayScalesRef.current = { barMax: barStep.value, curveMax: curveStep.value };

      setDisplayInputs(nextState.inputs);
      setDisplayScales(displayScalesRef.current);

      if (nextState.settled && barStep.settled && curveStep.settled) {
        rafRef.current = null;
        lastTsRef.current = null;
        setIsAnimating(false);
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    startLoop();
  }, [inputs, targetBarMax, targetCurveMax, startLoop]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  // Recomputed synchronously from interpolated displayInputs so numbers, bars, curve, and dot move in exact mathematical lockstep.
  const displayOutput = useMemo(() => computeDcfModel(displayInputs), [displayInputs]);
  const displayCurvePts = useMemo(
    () => buildWaccCurvePoints(displayInputs, 5.5, 18, 56, displayInputs.waccPct),
    [displayInputs]
  );

  const update = <K extends keyof DcfModelInputs>(key: K, value: number) => {
    if (!Number.isFinite(value)) return;
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  // SVG 1: FCF vs PV(FCF) & PV Terminal Value Bridge
  const barW = 360;
  const barH = 220;
  const bPad = { l: 48, r: 16, t: 24, b: 36 };
  const bMaxVal = Math.max(1, displayScales.barMax);
  const barItems = displayOutput.valid
    ? [
        ...displayOutput.rows.map((r) => ({
          label: `Th-${r.year}`,
          nom: r.fcfNominalB,
          pv: r.pvFcfB,
          df: r.discountFactor,
          isTv: false,
        })),
        {
          label: 'PV TV',
          nom: displayOutput.pvTerminalValueB,
          pv: displayOutput.pvTerminalValueB,
          df: 1 / Math.pow(1 + displayInputs.waccPct / 100, 5),
          isTv: true,
        },
      ]
    : [];

  const activeBarItem = hoveredBarIdx !== null ? barItems[hoveredBarIdx] : null;
  const pvFcfSharePct = displayOutput.valid ? Math.max(0, Math.min(100, 100 - displayOutput.tvSharePct)) : 0;
  const pvTvSharePct = displayOutput.valid ? Math.max(0, Math.min(100, displayOutput.tvSharePct)) : 0;

  // SVG 2: Hyperbolic Value vs WACC Curve (with draggable WACC handle!)
  const cvW = 420;
  const cvH = 220;
  const cPad = { l: 58, r: 22, t: 22, b: 36 };
  const cPlotW = cvW - cPad.l - cPad.r;
  const cPlotH = cvH - cPad.t - cPad.b;
  const cMaxPrice = Math.max(100, displayScales.curveMax);
  const sx = (w: number) => cPad.l + ((w - 5.5) / (18 - 5.5)) * cPlotW;
  const sy = (p: number) => cPad.t + cPlotH - (clamp(p, 0, cMaxPrice) / cMaxPrice) * cPlotH;
  const ix = (px: number) => 5.5 + clamp((px - cPad.l) / cPlotW, 0, 1) * (18 - 5.5);

  const handleCurvePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingWacc || !curveSvgRef.current) return;
    const rect = curveSvgRef.current.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * cvW;
    const rawWacc = ix(vx);
    const snapped = Math.round(rawWacc / 0.05) * 0.05;
    const minValid = Math.max(5.5, inputs.terminalGrowthPct + 0.55);
    update('waccPct', Number(clamp(snapped, minValid, 18).toFixed(2)));
  };

  const handleCurvePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!curveSvgRef.current) return;
    // Allow clicking anywhere on the curve area to glide WACC smoothly to that point
    e.preventDefault();
    curveSvgRef.current.setPointerCapture?.(e.pointerId);
    setDraggingWacc(true);
    const rect = curveSvgRef.current.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * cvW;
    const rawWacc = ix(vx);
    const snapped = Math.round(rawWacc / 0.05) * 0.05;
    const minValid = Math.max(5.5, inputs.terminalGrowthPct + 0.55);
    update('waccPct', Number(clamp(snapped, minValid, 18).toFixed(2)));
  };

  const curveSvgPath = displayCurvePts
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${sx(pt.waccPct).toFixed(2)},${sy(pt.intrinsicPrice).toFixed(2)}`)
    .join(' ');

  const marketLineY = sy(displayInputs.marketPrice);
  const underPolyPoints =
    displayCurvePts.length >= 2
      ? [
          ...displayCurvePts.map(
            (pt) => `${sx(pt.waccPct).toFixed(2)},${sy(Math.max(displayInputs.marketPrice, pt.intrinsicPrice)).toFixed(2)}`
          ),
          `${sx(displayCurvePts[displayCurvePts.length - 1].waccPct).toFixed(2)},${marketLineY.toFixed(2)}`,
          `${sx(displayCurvePts[0].waccPct).toFixed(2)},${marketLineY.toFixed(2)}`,
        ].join(' ')
      : '';

  const activePointX = sx(displayInputs.waccPct);
  const activePointY = displayOutput.intrinsicPrice !== null ? sy(displayOutput.intrinsicPrice) : marketLineY;
  const calloutFlipLeft = activePointX > cPad.l + cPlotW * 0.62;
  const calloutX = calloutFlipLeft ? activePointX - 10 : activePointX + 10;
  const calloutY = Math.max(cPad.t + 13, Math.min(cPad.t + cPlotH - 12, activePointY - 12));

  const upsideTone =
    displayOutput.upsidePct === null
      ? 'text-[var(--wt-text)]'
      : displayOutput.upsidePct >= 15
        ? 'text-emerald-600 dark:text-emerald-400'
        : displayOutput.upsidePct >= 0
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-rose-600 dark:text-rose-400';

  const displayMos = computeMarginOfSafetySummary(
    displayOutput.valid ? displayOutput.intrinsicPrice : null,
    displayInputs.marketPrice
  );
  const targetMos = computeMarginOfSafetySummary(
    targetOutput.valid ? targetOutput.intrinsicPrice : null,
    inputs.marketPrice
  );
  const mosBadgeTone =
    displayMos.tier === 'WIDE'
      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
      : displayMos.tier === 'SAFE'
        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/35'
        : displayMos.tier === 'THIN'
          ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35'
          : displayMos.tier === 'OVERVALUED'
            ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35'
            : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] border-[var(--wt-border)]';

  const handleScale = draggingWacc ? 1.28 : hoveringHandle ? 1.12 : 1;

  return (
    <div
      className="wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden"
      data-testid="dcf-interactive-widget"
    >
      {/* Header & Presets */}
      <div className="px-4 py-2.5 border-b border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-[var(--wt-text)]">{title}</div>
          <div className="text-[11px] text-[var(--wt-muted)]">
            Eksplorasi real-time pengaruh WACC dan Terminal Growth Rate (g) terhadap nilai intrinsik &amp; porsi Terminal Value.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {DCF_PRESETS.map((preset) => {
            const active = inputsMatchPreset(inputs, preset.inputs);
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`dcf-preset-${preset.id}`}
                onClick={() => setInputs(preset.inputs)}
                className={`px-2 py-1 rounded-md border text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/12 text-[var(--wt-blue)]'
                    : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setInputs(initialMerged)}
            title="Reset parameter DCF"
            className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Real Stock Fundamental Auto-Puller */}
      <div className="p-3 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/20">
        <DcfStockFundamentalPuller onApplyStockProfile={handleApplyStockProfile} />
      </div>

      {/* Live Equation Strip */}
      <div
        className="px-4 py-2 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 font-mono text-[11px] tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-1"
        data-testid="dcf-live-equation"
      >
        <span className="text-[var(--wt-muted)]">TV₅ =</span>
        <span className="text-[var(--wt-text)]">
          {displayOutput.valid ? fmtRpB(displayOutput.terminalFcfB) : '—'}
        </span>
        <span className="text-[var(--wt-muted)]">/ (</span>
        <span className="font-semibold text-[var(--wt-blue)]">{displayInputs.waccPct.toFixed(2)}%</span>
        <span className="text-[var(--wt-muted)]">−</span>
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          {displayInputs.terminalGrowthPct.toFixed(2)}%
        </span>
        <span className="text-[var(--wt-muted)]">) =</span>
        <span className="font-semibold text-amber-600 dark:text-amber-400">
          {displayOutput.valid ? fmtRpB(displayOutput.terminalValueNominalB) : 'Tak Terdefinisi'}
        </span>
        <span className="text-[var(--wt-muted)] ml-auto">
          Spread (WACC − g) ={' '}
          <strong className={targetOutput.spreadPct > 1 ? 'text-[var(--wt-text)]' : 'text-rose-600 dark:text-rose-400'}>
            {displayOutput.spreadPct.toFixed(2)}%
          </strong>
        </span>
      </div>

      {/* Prominent WACC & Terminal Growth Sliders (Real-Time) */}
      <div className="px-4 py-3 border-b border-[var(--wt-border)] grid grid-cols-1 md:grid-cols-3 gap-4 bg-[var(--wt-elevated)]/20">
        {/* WACC Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <label htmlFor="dcf-wacc-range" className="font-medium text-[var(--wt-text)]">
              WACC (Biaya Modal)
            </label>
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                aria-label="WACC persen"
                data-testid="dcf-wacc-input"
                min={5.5}
                max={18}
                step={0.05}
                value={inputs.waccPct}
                onChange={(e) => update('waccPct', clamp(Number(e.target.value), 5.5, 18))}
                className="w-[4.6rem] px-1.5 py-0.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-right text-[11.5px] font-semibold text-[var(--wt-blue)] tabular-nums"
              />
              <span className="text-[11px] text-[var(--wt-muted)]">%</span>
            </div>
          </div>
          <input
            id="dcf-wacc-range"
            type="range"
            data-testid="dcf-wacc-slider"
            min={5.5}
            max={18}
            step={0.05}
            value={inputs.waccPct}
            onChange={(e) => update('waccPct', Number(e.target.value))}
            className="w-full h-1.5 accent-[var(--wt-blue-fill)] cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[var(--wt-muted)] tabular-nums">
            <span>5,5%</span>
            <span>Makin rendah → EV naik tajam</span>
            <span>18%</span>
          </div>
        </div>

        {/* Terminal Growth Rate Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <label htmlFor="dcf-g-range" className="font-medium text-[var(--wt-text)]">
              Terminal Growth Rate (g)
            </label>
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                aria-label="Terminal growth rate persen"
                data-testid="dcf-g-input"
                min={0}
                max={6.5}
                step={0.05}
                value={inputs.terminalGrowthPct}
                onChange={(e) => update('terminalGrowthPct', clamp(Number(e.target.value), 0, 6.5))}
                className="w-[4.6rem] px-1.5 py-0.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-right text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums"
              />
              <span className="text-[11px] text-[var(--wt-muted)]">%</span>
            </div>
          </div>
          <input
            id="dcf-g-range"
            type="range"
            data-testid="dcf-g-slider"
            min={0}
            max={6.5}
            step={0.05}
            value={inputs.terminalGrowthPct}
            onChange={(e) => update('terminalGrowthPct', Number(e.target.value))}
            className="w-full h-1.5 accent-emerald-600 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[var(--wt-muted)] tabular-nums">
            <span>0%</span>
            <span>Biasanya ≤ PDB nominal jangka panjang</span>
            <span>6,5%</span>
          </div>
        </div>

        {/* Explicit 5Y FCF Growth Slider */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px]">
            <label htmlFor="dcf-fcf-g-range" className="font-medium text-[var(--wt-text)]">
              Pertumbuhan FCF 5 Thn
            </label>
            <div className="inline-flex items-center gap-1">
              <input
                type="number"
                aria-label="Pertumbuhan FCF 5 tahun persen"
                data-testid="dcf-fcfg-input"
                min={-5}
                max={25}
                step={0.1}
                value={inputs.fcfGrowthPct}
                onChange={(e) => update('fcfGrowthPct', clamp(Number(e.target.value), -5, 25))}
                className="w-[4.6rem] px-1.5 py-0.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-right text-[11.5px] font-semibold text-[var(--wt-text)] tabular-nums"
              />
              <span className="text-[11px] text-[var(--wt-muted)]">%</span>
            </div>
          </div>
          <input
            id="dcf-fcf-g-range"
            type="range"
            data-testid="dcf-fcfg-slider"
            min={-5}
            max={25}
            step={0.1}
            value={inputs.fcfGrowthPct}
            onChange={(e) => update('fcfGrowthPct', Number(e.target.value))}
            className="w-full h-1.5 accent-amber-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-[var(--wt-muted)] tabular-nums">
            <span>-5%</span>
            <span>FCF Awal {fmtRpB(displayInputs.baseFcfB)}</span>
            <span>+25%</span>
          </div>
        </div>
      </div>

      {/* Warning if target WACC <= g */}
      {!targetOutput.valid && (
        <div className="px-4 py-2 bg-rose-500/10 border-b border-rose-500/30 text-[12px] text-rose-600 dark:text-rose-400">
          {targetOutput.reason}
        </div>
      )}

      {/* Key Readouts Strip (Smoothly interpolated in lockstep with charts) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-x divide-y lg:divide-y-0 divide-[var(--wt-border)] border-b border-[var(--wt-border)] bg-[var(--wt-surface)]/40">
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">Harga Wajar / Lbr</div>
          <div
            className={`text-[14px] font-semibold tabular-nums text-[var(--wt-blue)] transition-opacity duration-150 ${
              !targetOutput.valid ? 'opacity-40' : 'opacity-100'
            }`}
            data-testid="dcf-intrinsic-price"
            data-target-price={targetOutput.intrinsicPrice ?? ''}
            data-animating={isAnimating ? 'true' : 'false'}
          >
            {displayOutput.valid ? fmtPrice(displayOutput.intrinsicPrice) : '—'}
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">vs Harga Pasar</div>
          <div
            className={`text-[14px] font-semibold tabular-nums transition-colors duration-200 ${upsideTone} ${
              !targetOutput.valid ? 'opacity-40' : 'opacity-100'
            }`}
          >
            {displayOutput.upsidePct === null
              ? '—'
              : `${displayOutput.upsidePct >= 0 ? '+' : ''}${displayOutput.upsidePct.toFixed(1)}%`}
          </div>
        </div>
        <div
          className="px-3 py-2 flex flex-col justify-center gap-0.5"
          title="Margin of Safety = (Nilai Wajar − Harga Pasar) ÷ Nilai Wajar"
        >
          <div className="text-[10px] text-[var(--wt-muted)]">Margin of Safety</div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              data-testid="dcf-mos-badge"
              data-mos-tier={targetMos.tier}
              data-target-mos={targetMos.pct !== null ? targetMos.pct.toFixed(1) : ''}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold tabular-nums whitespace-nowrap transition-colors duration-200 ${mosBadgeTone} ${
                !targetOutput.valid ? 'opacity-45' : 'opacity-100'
              }`}
            >
              {displayMos.tier === 'WIDE' || displayMos.tier === 'SAFE' ? (
                <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : displayMos.tier === 'OVERVALUED' ? (
                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
              ) : (
                <Minus className="w-3 h-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {displayMos.pct === null
                  ? '—'
                  : `${displayMos.pct >= 0 ? '+' : ''}${displayMos.pct.toFixed(1)}%`}
              </span>
            </span>
            {displayMos.tier !== 'INVALID' && (
              <span className="text-[10px] font-medium text-[var(--wt-muted)] whitespace-nowrap">
                {displayMos.label}
              </span>
            )}
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">Enterprise Value</div>
          <div
            className={`text-[13px] font-semibold tabular-nums text-[var(--wt-text)] transition-opacity duration-150 ${
              !targetOutput.valid ? 'opacity-40' : 'opacity-100'
            }`}
          >
            {displayOutput.valid ? fmtRpB(displayOutput.enterpriseValueB) : '—'}
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">PV FCF (Thn 1–5)</div>
          <div
            className={`text-[13px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 transition-opacity duration-150 ${
              !targetOutput.valid ? 'opacity-40' : 'opacity-100'
            }`}
          >
            {displayOutput.valid ? fmtRpB(displayOutput.sumPvFcfB) : '—'}
          </div>
        </div>
        <div className="px-3 py-2">
          <div className="text-[10px] text-[var(--wt-muted)]">Porsi Terminal Value</div>
          <div
            className={`text-[13px] font-semibold tabular-nums text-amber-600 dark:text-amber-400 transition-opacity duration-150 ${
              !targetOutput.valid ? 'opacity-40' : 'opacity-100'
            }`}
          >
            {displayOutput.valid ? `${displayOutput.tvSharePct.toFixed(1)}% dari EV` : '—'}
          </div>
        </div>
      </div>

      {/* Real-Time Valuation vs Actual Market Price Comparison Chart */}
      <DcfValuationComparisonChart
        inputs={inputs}
        output={targetOutput}
        activeStockProfile={activeStockProfile}
        onMarketPriceSync={handleLiveMarketPriceSync}
      />

      {/* Dual Interactive EconGraphs SVG Visualizations */}
      <div className="p-3 grid grid-cols-1 xl:grid-cols-2 gap-3">
        {/* Left: Discounted Cash Flow vs Terminal Value Bars */}
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/40 p-2.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-[var(--wt-text)] flex items-center justify-between gap-2">
            <span>Dekomposisi Nilai Sekarang (PV FCF vs PV Terminal)</span>
            <span className="text-[10px] font-normal text-[var(--wt-muted)] tabular-nums">
              {activeBarItem
                ? `${activeBarItem.label}: ${fmtRpB(activeBarItem.pv)} (DF ${activeBarItem.df.toFixed(2)})`
                : 'Rp Miliar'}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${barW} ${barH}`}
            className={`w-full h-[215px] block transition-opacity duration-200 ${
              !targetOutput.valid ? 'opacity-35' : 'opacity-100'
            }`}
            role="img"
            aria-label="Diagram batang arus kas terdiskonto dan terminal value"
            onMouseLeave={() => setHoveredBarIdx(null)}
          >
            <line x1={bPad.l} y1={barH - bPad.b} x2={barW - bPad.r} y2={barH - bPad.b} stroke="var(--wt-muted)" strokeWidth={1.1} />
            <line x1={bPad.l} y1={barH - bPad.b} x2={bPad.l} y2={bPad.t} stroke="var(--wt-muted)" strokeWidth={1.1} />
            {[0, 0.5, 1].map((frac) => {
              const y = barH - bPad.b - frac * (barH - bPad.t - bPad.b);
              const val = bMaxVal * frac;
              return (
                <g key={frac}>
                  <line x1={bPad.l} y1={y} x2={barW - bPad.r} y2={y} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.55} />
                  <text x={bPad.l - 5} y={y + 3} textAnchor="end" fontSize="9" fill="var(--wt-muted)" className="tabular-nums">
                    {val >= 1000 ? `${(val / 1000).toFixed(0)}T` : Math.round(val)}
                  </text>
                </g>
              );
            })}
            {barItems.map((item, idx) => {
              const slot = (barW - bPad.l - bPad.r) / 6;
              const x = bPad.l + idx * slot + slot * 0.18;
              const w = slot * 0.64;
              const plotH = barH - bPad.t - bPad.b;
              const nomH = clamp((item.nom / bMaxVal) * plotH, 0, plotH);
              const pvH = clamp((item.pv / bMaxVal) * plotH, 0, plotH);
              const isHovered = hoveredBarIdx === idx;
              return (
                <g
                  key={item.label}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  className="cursor-pointer"
                >
                  <rect
                    x={bPad.l + idx * slot}
                    y={bPad.t}
                    width={slot}
                    height={plotH}
                    fill="transparent"
                  />
                  {!item.isTv && (
                    <rect
                      x={x}
                      y={barH - bPad.b - nomH}
                      width={w}
                      height={Math.max(1, nomH)}
                      rx={3}
                      fill="var(--wt-muted)"
                      fillOpacity={isHovered ? 0.32 : 0.2}
                    />
                  )}
                  <rect
                    x={x}
                    y={barH - bPad.b - pvH}
                    width={w}
                    height={Math.max(2, pvH)}
                    rx={3}
                    fill={item.isTv ? '#d97706' : '#059669'}
                    fillOpacity={isHovered ? 1 : 0.85}
                  />
                  <text
                    x={x + w / 2}
                    y={barH - bPad.b + 14}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight={isHovered ? '700' : '400'}
                    fill={isHovered ? 'var(--wt-text)' : 'var(--wt-muted)'}
                  >
                    {item.label}
                  </text>
                  <text
                    x={x + w / 2}
                    y={Math.max(12, barH - bPad.b - pvH - 5)}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="var(--wt-text)"
                    className="tabular-nums"
                  >
                    {item.pv >= 1000 ? `${(item.pv / 1000).toFixed(0)}T` : `${Math.round(item.pv)}`}
                  </text>
                </g>
              );
            })}
          </svg>
          {/* Smoothly animated EV Split Bar */}
          <div className="space-y-1">
            <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--wt-elevated)] flex">
              <div
                className="h-full bg-emerald-600/85"
                style={{ width: `${pvFcfSharePct}%` }}
              />
              <div
                className="h-full bg-amber-500/85"
                style={{ width: `${pvTvSharePct}%` }}
              />
            </div>
            <div className="flex flex-wrap justify-between gap-x-3 text-[10px] text-[var(--wt-muted)] tabular-nums">
              <span>Hijau = PV FCF ({pvFcfSharePct.toFixed(1)}%) · Abu = Nominal</span>
              <span>Oranye = PV Terminal ({pvTvSharePct.toFixed(1)}%)</span>
            </div>
          </div>
        </div>

        {/* Right: Draggable Hyperbolic Intrinsic Value vs WACC Curve */}
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/40 p-2.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-[var(--wt-text)] flex items-center justify-between">
            <span>Kurva Harga Wajar terhadap WACC (Geser / Klik)</span>
            <span className="text-[10px] font-normal text-[var(--wt-muted)] tabular-nums">
              g = {displayInputs.terminalGrowthPct.toFixed(2)}%
            </span>
          </div>
          <svg
            ref={curveSvgRef}
            viewBox={`0 0 ${cvW} ${cvH}`}
            className={`w-full h-[215px] block select-none touch-none transition-opacity duration-200 ${
              draggingWacc ? 'cursor-grabbing' : 'cursor-crosshair'
            } ${!targetOutput.valid ? 'opacity-35' : 'opacity-100'}`}
            onPointerDown={handleCurvePointerDown}
            onPointerMove={handleCurvePointerMove}
            onPointerUp={() => setDraggingWacc(false)}
            onPointerLeave={() => {
              setDraggingWacc(false);
              setHoveringHandle(false);
            }}
            role="img"
            aria-label="Kurva sensitivitas nilai wajar DCF terhadap WACC"
          >
            <defs>
              <clipPath id={curveClipId}>
                <rect x={cPad.l} y={cPad.t} width={cPlotW} height={cPlotH} />
              </clipPath>
            </defs>
            {[6, 9, 12, 15, 18].map((w) => (
              <g key={w}>
                <line x1={sx(w)} y1={cPad.t} x2={sx(w)} y2={cPad.t + cPlotH} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.55} />
                <text x={sx(w)} y={cPad.t + cPlotH + 14} textAnchor="middle" fontSize="9.5" fill="var(--wt-muted)" className="tabular-nums">
                  {w}%
                </text>
              </g>
            ))}
            {[0, 0.5, 1].map((f) => {
              const p = f * cMaxPrice;
              return (
                <g key={f}>
                  <line x1={cPad.l} y1={sy(p)} x2={cPad.l + cPlotW} y2={sy(p)} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.55} />
                  <text x={cPad.l - 6} y={sy(p) + 3} textAnchor="end" fontSize="9" fill="var(--wt-muted)" className="tabular-nums">
                    {Math.round(p).toLocaleString('id-ID')}
                  </text>
                </g>
              );
            })}
            <line x1={cPad.l} y1={cPad.t + cPlotH} x2={cPad.l + cPlotW} y2={cPad.t + cPlotH} stroke="var(--wt-muted)" strokeWidth={1.1} />
            <line x1={cPad.l} y1={cPad.t + cPlotH} x2={cPad.l} y2={cPad.t} stroke="var(--wt-muted)" strokeWidth={1.1} />
            <g clipPath={`url(#${curveClipId})`}>
              {underPolyPoints && <polygon points={underPolyPoints} fill="#10b981" fillOpacity={0.14} />}
              {/* Market price reference */}
              <line x1={cPad.l} y1={marketLineY} x2={cPad.l + cPlotW} y2={marketLineY} stroke="#d97706" strokeWidth={1.4} strokeDasharray="5 3" />
              {curveSvgPath && (
                <path
                  d={curveSvgPath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={2.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
            <text
              x={cPad.l + cPlotW - 4}
              y={Math.max(cPad.t + 10, marketLineY - 5)}
              textAnchor="end"
              fontSize="9"
              fontWeight="600"
              fill="#d97706"
              className="tabular-nums"
            >
              Pasar Rp{Math.round(displayInputs.marketPrice).toLocaleString('id-ID')}
            </text>
            {displayOutput.valid && displayOutput.intrinsicPrice !== null && (
              <g>
                <line
                  x1={activePointX}
                  y1={activePointY}
                  x2={activePointX}
                  y2={cPad.t + cPlotH}
                  stroke="#0284c7"
                  strokeDasharray="4 3"
                  strokeOpacity={0.85}
                />
                <line
                  x1={cPad.l}
                  y1={activePointY}
                  x2={activePointX}
                  y2={activePointY}
                  stroke="#0284c7"
                  strokeDasharray="4 3"
                  strokeOpacity={0.85}
                />
                {/* Moving value callout */}
                <text
                  x={calloutX}
                  y={calloutY}
                  textAnchor={calloutFlipLeft ? 'end' : 'start'}
                  fontSize="9.5"
                  fontWeight="700"
                  fill="var(--wt-blue)"
                  className="tabular-nums"
                  style={{ paintOrder: 'stroke', stroke: 'var(--wt-bg, var(--wt-surface))', strokeWidth: 2.2 }}
                >
                  {fmtPrice(displayOutput.intrinsicPrice)} · {displayInputs.waccPct.toFixed(2)}%
                </text>
                <g transform={`translate(${activePointX}, ${activePointY})`}>
                  <g
                    transform={`scale(${handleScale})`}
                    style={{
                      cursor: draggingWacc ? 'grabbing' : 'grab',
                      transition: 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    onPointerEnter={() => setHoveringHandle(true)}
                    onPointerLeave={() => setHoveringHandle(false)}
                  >
                    <circle r={13} fill="#0284c7" fillOpacity={draggingWacc ? 0.28 : 0.18} />
                    <circle r={6} fill="#0284c7" stroke="#fff" strokeWidth={2} />
                  </g>
                </g>
              </g>
            )}
            <text x={cPad.l + cPlotW / 2} y={cvH - 6} textAnchor="middle" fontSize="9.5" fill="var(--wt-text)" fontWeight="600">
              WACC (%) — klik kurva atau geser titik biru
            </text>
          </svg>
          <div className="flex flex-wrap justify-between gap-x-3 text-[10px] text-[var(--wt-muted)]">
            <span>Area hijau = Zona undervalued di atas harga pasar</span>
            <span className="tabular-nums">Harga Pasar = {fmtPrice(displayInputs.marketPrice)}</span>
          </div>
        </div>
      </div>

      {/* 2D Sensitivity Heatmap (default) & 5x5 Matrix */}
      <div className="px-4 pb-3 space-y-2 border-t border-[var(--wt-border)]/70 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-semibold text-[var(--wt-text)]">
              {sensitivityView === 'heatmap'
                ? 'Heatmap Sensitivitas 2D (WACC × Growth Rate)'
                : 'Matriks Sensitivitas 5×5 (WACC × Terminal Growth g)'}
            </span>
            <div className="inline-flex rounded-md border border-[var(--wt-border)] overflow-hidden">
              <button
                type="button"
                data-testid="dcf-view-heatmap"
                onClick={() => setSensitivityView('heatmap')}
                className={`px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                  sensitivityView === 'heatmap'
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                Heatmap 2D
              </button>
              <button
                type="button"
                data-testid="dcf-view-table"
                onClick={() => setSensitivityView('table')}
                className={`px-2 py-0.5 text-[10.5px] font-medium border-l border-[var(--wt-border)] transition-colors ${
                  sensitivityView === 'table'
                    ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                Tabel 5×5
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue)] hover:underline"
          >
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showAdvanced ? 'Sembunyikan Parameter Lanjutan' : 'Ubah FCF Awal, Utang & Saham'}
          </button>
        </div>

        {showAdvanced && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/25 text-[11px]">
            <label className="space-y-1">
              <span className="text-[var(--wt-muted)]">FCF Awal (Rp Miliar)</span>
              <input
                type="number"
                value={inputs.baseFcfB}
                onChange={(e) => update('baseFcfB', Math.max(10, Number(e.target.value)))}
                className="wt-input w-full !h-7 font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--wt-muted)]">Utang Bersih (Rp M)</span>
              <input
                type="number"
                value={inputs.netDebtB}
                onChange={(e) => update('netDebtB', Number(e.target.value))}
                className="wt-input w-full !h-7 font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--wt-muted)]">Saham (Miliar lbr)</span>
              <input
                type="number"
                step={0.1}
                value={inputs.sharesB}
                onChange={(e) => update('sharesB', Math.max(0.1, Number(e.target.value)))}
                className="wt-input w-full !h-7 font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--wt-muted)]">Harga Pasar (Rp)</span>
              <input
                type="number"
                value={inputs.marketPrice}
                onChange={(e) => update('marketPrice', Math.max(1, Number(e.target.value)))}
                className="wt-input w-full !h-7 font-mono tabular-nums"
              />
            </label>
          </div>
        )}

        {sensitivityView === 'heatmap' ? (
          <DcfSensitivityHeatmap
            inputs={inputs}
            displayInputs={displayInputs}
            onSelectParams={(patch) => setInputs((prev) => ({ ...prev, ...patch }))}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border border-[var(--wt-border)]">
              <table className="w-full text-[11px] tabular-nums">
                <thead>
                  <tr className="bg-[var(--wt-elevated)]/60 border-b border-[var(--wt-border)] text-[var(--wt-muted)]">
                    <th className="py-1.5 px-2 text-left font-medium">WACC \ g</th>
                    {targetOutput.sensitivityGrowths.map((gVal) => (
                      <th key={gVal} className="py-1.5 px-2 text-right font-medium">
                        {gVal.toFixed(1)}%
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {targetOutput.sensitivityMatrix.map((row, ri) => (
                    <tr key={targetOutput.sensitivityWaccs[ri]} className="border-b last:border-b-0 border-[var(--wt-border)]/60">
                      <td className="py-1.5 px-2 font-semibold text-[var(--wt-muted)] bg-[var(--wt-elevated)]/30">
                        {targetOutput.sensitivityWaccs[ri].toFixed(2)}%
                      </td>
                      {row.map((cell) => {
                        const isActive =
                          Math.abs(cell.waccPct - inputs.waccPct) < 0.01 &&
                          Math.abs(cell.terminalGrowthPct - inputs.terminalGrowthPct) < 0.01;
                        const cellTone =
                          cell.upsidePct === null
                            ? 'text-[var(--wt-muted)]'
                            : cell.upsidePct >= 15
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : cell.upsidePct >= 0
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                : 'bg-rose-500/10 text-rose-700 dark:text-rose-300';
                        const clickable = cell.intrinsicPrice !== null;
                        return (
                          <td
                            key={`${cell.waccPct}-${cell.terminalGrowthPct}`}
                            onClick={() => {
                              if (!clickable) return;
                              setInputs((prev) => ({
                                ...prev,
                                waccPct: clamp(cell.waccPct, 5.5, 18),
                                terminalGrowthPct: clamp(cell.terminalGrowthPct, 0, 6.5),
                              }));
                            }}
                            title={
                              clickable
                                ? `Klik untuk simulasi WACC ${cell.waccPct.toFixed(2)}% & g ${cell.terminalGrowthPct.toFixed(2)}%`
                                : 'Kombinasi tidak valid (WACC ≤ g)'
                            }
                            className={`py-1.5 px-2 text-right font-medium transition-colors duration-200 ${cellTone} ${
                              clickable ? 'cursor-pointer hover:brightness-95 dark:hover:brightness-110' : ''
                            } ${isActive ? 'ring-2 ring-inset ring-[var(--wt-blue-fill)] font-bold' : ''}`}
                          >
                            {fmtPrice(cell.intrinsicPrice)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-[10px] text-[var(--wt-muted)]">
              Klik sel mana saja pada matriks untuk meluncur otomatis ke kombinasi WACC &amp; Terminal Growth tersebut.
            </div>
          </>
        )}
      </div>

      {/* Monte Carlo Fair Value Probability Simulator */}
      <div className="px-4 pb-3 space-y-2.5 border-t border-[var(--wt-border)]/70 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="font-semibold text-[var(--wt-text)]">
              Simulasi Monte Carlo — Probabilitas Rentang Fair Value
            </span>
            <span className="hidden sm:inline text-[var(--wt-muted)] ml-2 text-[10.5px]">
              Tersinkronisasi otomatis dengan slider WACC &amp; pertumbuhan kas di atas
            </span>
          </div>
          <button
            type="button"
            data-testid="dcf-mc-toggle"
            onClick={() => setShowMonteCarlo((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
          >
            {showMonteCarlo ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showMonteCarlo ? 'Sembunyikan Monte Carlo' : 'Buka Simulasi Monte Carlo'}
          </button>
        </div>

        {showMonteCarlo && <DcfMonteCarloWidget baseInputs={inputs} />}
      </div>

      {/* Multi-Scenario Comparison Panel (Bull, Base, Bear) */}
      <div className="px-4 pb-4 space-y-2.5 border-t border-[var(--wt-border)]/70 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0">
            <span className="font-semibold text-[var(--wt-text)]">
              Perbandingan Multi-Skenario (Bull, Base, Bear)
            </span>
            <span className="hidden sm:inline text-[var(--wt-muted)] ml-2 text-[10.5px]">
              Analisis perbandingan berdampingan langsung
            </span>
          </div>
          <button
            type="button"
            data-testid="dcf-scenarios-toggle"
            onClick={() => setShowScenarios((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap"
          >
            {showScenarios ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showScenarios ? 'Sembunyikan Skenario' : 'Buka Perbandingan Skenario'}
          </button>
        </div>

        {showScenarios && (
          <DcfScenarioComparisonPanel
            inputs={inputs}
            onApplyScenario={(scenarioInputs) => setInputs(scenarioInputs)}
            activeStockTicker={activeStockProfile?.symbol}
            activeStockName={activeStockProfile?.name}
            activeSector={activeStockProfile?.sector}
          />
        )}
      </div>
    </div>
  );
}



