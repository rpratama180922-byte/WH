import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import type {
  ChartReadoutMetric,
  InvestmentTheory,
  TheoryChartKind,
  TheorySliderSpec,
} from '../../lib/investmentTheoriesTypes.ts';
import { simulateTheoryChart } from '../../lib/investmentTheoriesSim.ts';
import {
  CHART_SCENARIOS,
  buildLiveEquation,
  type LiveEquationToken,
} from '../../lib/explorableEconMath.ts';
import { ExplorableEconDiagram } from './ExplorableEconDiagram.tsx';

function toneClass(tone?: ChartReadoutMetric['tone']): string {
  switch (tone) {
    case 'positive':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'negative':
      return 'text-rose-600 dark:text-rose-400';
    case 'accent':
      return 'text-[var(--wt-blue)]';
    default:
      return 'text-[var(--wt-text)]';
  }
}

function eqToneClass(tone?: LiveEquationToken['tone']): string {
  switch (tone) {
    case 'primary':
      return 'text-[var(--wt-blue)] font-semibold';
    case 'positive':
      return 'text-emerald-600 dark:text-emerald-400 font-semibold';
    case 'negative':
      return 'text-rose-600 dark:text-rose-400 font-semibold';
    case 'accent':
      return 'text-amber-600 dark:text-amber-400 font-semibold';
    default:
      return 'text-[var(--wt-text)]';
  }
}

function buildInitialParams(sliders: TheorySliderSpec[]): Record<string, number> {
  const next: Record<string, number> = {};
  for (const s of sliders) {
    next[s.key] = s.defaultValue;
  }
  return next;
}

const SPEED_OPTIONS = [0.5, 1, 2] as const;

export interface TheoryInteractiveChartProps {
  theory?: InvestmentTheory;
  chartKind?: TheoryChartKind;
  title?: string;
  subtitle?: string;
  sliders?: TheorySliderSpec[];
  accentHex?: string;
  externalParams?: Record<string, number>;
  onExternalParamChange?: (key: string, value: number) => void;
  hideSliders?: boolean;
  defaultPlaying?: boolean;
  defaultViewMode?: 'model' | 'series';
  height?: number;
  resetKey?: string;
}

export function TheoryInteractiveChart({
  theory,
  chartKind: propChartKind,
  title: propTitle,
  subtitle: propSubtitle,
  sliders: propSliders,
  accentHex = '#0284c7',
  externalParams,
  onExternalParamChange,
  hideSliders = false,
  defaultPlaying,
  defaultViewMode = 'model',
  height = 310,
  resetKey,
}: TheoryInteractiveChartProps) {
  const resolvedKind = propChartKind ?? theory?.chartKind ?? 'efficient_frontier';
  const resolvedTitle = propTitle ?? theory?.chartTitle ?? 'Model Ekonomi Interaktif';
  const resolvedSliders = propSliders ?? theory?.sliders ?? [];
  const effectiveResetKey = resetKey ?? theory?.id ?? `${resolvedKind}:${resolvedTitle}`;

  const [viewMode, setViewMode] = useState<'model' | 'series'>(defaultViewMode);
  const [params, setParams] = useState<Record<string, number>>(() =>
    buildInitialParams(resolvedSliders)
  );
  const [phase, setPhase] = useState<number>(0.15);
  const [speed, setSpeed] = useState<number>(1);
  const [playing, setPlaying] = useState<boolean>(() => {
    if (typeof defaultPlaying === 'boolean') return defaultPlaying;
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    setParams(buildInitialParams(resolvedSliders));
    setPhase(0.15);
  }, [effectiveResetKey]);

  useEffect(() => {
    if (!playing) {
      lastTimeRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (now: number) => {
      if (lastTimeRef.current !== null) {
        const dt = Math.min(0.1, (now - lastTimeRef.current) / 1000);
        setPhase((prev) => (prev + dt * 0.14 * speed) % 1);
      }
      lastTimeRef.current = now;
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      lastTimeRef.current = null;
    };
  }, [playing, speed]);

  const activeParams = externalParams ?? params;

  const sim = useMemo(
    () => simulateTheoryChart(resolvedKind, activeParams, phase),
    [resolvedKind, activeParams, phase]
  );

  const liveEq = useMemo(
    () => buildLiveEquation(resolvedKind, activeParams, phase),
    [resolvedKind, activeParams, phase]
  );

  const scenarios = CHART_SCENARIOS[resolvedKind] ?? [];

  const markerPoint = useMemo(
    () => sim.points.find((pt) => typeof pt.marker === 'number'),
    [sim.points]
  );

  const isMatrixBar = resolvedKind === 'esg_sharia_matrix';
  const showZeroLine =
    resolvedKind === 'option_payoff' ||
    resolvedKind === 'prospect_utility' ||
    resolvedKind === 'orderflow_micro' ||
    resolvedKind === 'kelly_growth';

  const handleReset = () => {
    setParams(buildInitialParams(resolvedSliders));
    setPhase(0.15);
    setPlaying(false);
  };

  const handleStep = () => {
    setPlaying(false);
    setPhase((prev) => (prev + 0.08) % 1);
  };

  const updateParamByKey = (key: string, rawVal: number) => {
    if (!Number.isFinite(rawVal)) return;
    if (externalParams) {
      onExternalParamChange?.(key, rawVal);
      return;
    }
    const spec = resolvedSliders.find((s) => s.key === key);
    const clamped = spec
      ? Math.max(spec.min, Math.min(spec.max, rawVal))
      : rawVal;
    setParams((prev) => ({ ...prev, [key]: clamped }));
  };

  const handleApplyScenario = (values: Record<string, number>) => {
    if (externalParams) {
      Object.entries(values).forEach(([k, v]) => onExternalParamChange?.(k, v));
      return;
    }
    setParams((prev) => ({ ...prev, ...values }));
  };

  const allowCanvasDrag = !externalParams || Boolean(onExternalParamChange);

  return (
    <div
      className="wt-glass rounded-xl border border-[var(--wt-border)] overflow-hidden"
      data-testid="theory-interactive-chart"
    >
      {/* Top playback, view mode switcher & title */}
      <div className="px-4 py-2.5 border-b border-[var(--wt-border)] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-[var(--wt-text)] truncate">
            {resolvedTitle}
          </div>
          <div className="text-[11px] text-[var(--wt-muted)] truncate">
            {propSubtitle || sim.referenceNote}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Dual Mode Switcher: Explorable Model vs Recharts Series */}
          <div
            className="flex items-center rounded-md border border-[var(--wt-border)] overflow-hidden"
            role="group"
            aria-label="Mode tampilan diagram"
          >
            <button
              type="button"
              data-testid="chart-mode-model"
              onClick={() => setViewMode('model')}
              className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'model'
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              Model Interaktif
            </button>
            <button
              type="button"
              data-testid="chart-mode-series"
              onClick={() => setViewMode('series')}
              className={`px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'series'
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              Grafik Seri
            </button>
          </div>

          <button
            type="button"
            data-testid="chart-play-toggle"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] font-medium border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Jeda' : 'Putar'}
          </button>

          <button
            type="button"
            data-testid="chart-step-btn"
            onClick={handleStep}
            title="Maju 1 langkah simulasi"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
          >
            <StepForward className="w-3.5 h-3.5" />
          </button>

          {!externalParams && (
            <button
              type="button"
              data-testid="chart-reset-btn"
              onClick={handleReset}
              title="Kembalikan parameter awal"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11.5px] font-medium border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <div
            className="hidden sm:flex items-center rounded-md border border-[var(--wt-border)] overflow-hidden"
            role="group"
            aria-label="Kecepatan animasi"
          >
            {SPEED_OPTIONS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-1.5 py-1 text-[10.5px] font-medium tabular-nums transition-colors ${
                  speed === sp
                    ? 'bg-[var(--wt-elevated)] text-[var(--wt-text)]'
                    : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Substituted Equation Strip (Explorable Explanations style) */}
      <div
        className="px-4 py-2 border-b border-[var(--wt-border)] bg-[var(--wt-elevated)]/45 flex flex-col md:flex-row md:items-center md:justify-between gap-1.5"
        data-testid="live-equation-strip"
      >
        <div className="font-mono text-[11.5px] tabular-nums flex flex-wrap items-center gap-x-0.5">
          <span className="text-[var(--wt-muted)] mr-1.5">{liveEq.symbol}:</span>
          {liveEq.tokens.map((tok, i) => (
            <span key={i} className={eqToneClass(tok.tone)}>
              {tok.text}
            </span>
          ))}
        </div>
        {scenarios.length > 0 && allowCanvasDrag && (
          <div className="flex flex-wrap items-center gap-1 shrink-0">
            {scenarios.map((sc) => (
              <button
                key={sc.id}
                type="button"
                data-testid={`scenario-${sc.id}`}
                onClick={() => handleApplyScenario(sc.values)}
                className="px-2 py-0.5 rounded border border-[var(--wt-border)] text-[10.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-surface)] transition-colors whitespace-nowrap"
              >
                {sc.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Model Canvas OR Series Chart */}
      <div className="px-2 pt-2 pb-1 bg-[var(--wt-surface)]/35">
        {viewMode === 'model' ? (
          <ExplorableEconDiagram
            chartKind={resolvedKind}
            params={activeParams}
            phase={phase}
            accentHex={accentHex}
            height={height}
            onParamChange={allowCanvasDrag ? updateParamByKey : undefined}
          />
        ) : (
          <div className="w-full" style={{ height }}>
            <ResponsiveContainer width="100%" height="100%">
              {isMatrixBar ? (
                <BarChart
                  data={sim.points}
                  margin={{ top: 10, right: 18, left: 0, bottom: 18 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--wt-border)" opacity={0.65} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10.5, fill: 'var(--wt-muted)' }}
                    axisLine={{ stroke: 'var(--wt-border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 10.5, fill: 'var(--wt-muted)' }}
                    axisLine={{ stroke: 'var(--wt-border)' }}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--wt-surface)',
                      borderColor: 'var(--wt-border)',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      color: 'var(--wt-text)',
                    }}
                  />
                  <Bar
                    dataKey="primary"
                    name={sim.primaryLabel}
                    fill={accentHex}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="secondary"
                    name={sim.secondaryLabel || 'Ambang'}
                    fill="#64748b"
                    opacity={0.45}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="tertiary"
                    name={sim.tertiaryLabel || 'Sensitivitas'}
                    fill="#10b981"
                    opacity={0.75}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              ) : (
                <ComposedChart
                  data={sim.points}
                  margin={{ top: 12, right: 18, left: 0, bottom: 18 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--wt-border)" opacity={0.65} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10.5, fill: 'var(--wt-muted)' }}
                    axisLine={{ stroke: 'var(--wt-border)' }}
                    tickLine={false}
                    interval="preserveStartEnd"
                    label={{
                      value: sim.xLabel,
                      position: 'insideBottom',
                      offset: -10,
                      fontSize: 10.5,
                      fill: 'var(--wt-muted)',
                    }}
                  />
                  <YAxis
                    tick={{ fontSize: 10.5, fill: 'var(--wt-muted)' }}
                    axisLine={{ stroke: 'var(--wt-border)' }}
                    tickLine={false}
                    width={44}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--wt-surface)',
                      borderColor: 'var(--wt-border)',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      color: 'var(--wt-text)',
                    }}
                  />
                  {showZeroLine && (
                    <ReferenceLine y={0} stroke="var(--wt-muted)" strokeDasharray="4 3" />
                  )}
                  <Area
                    type="monotone"
                    dataKey="primary"
                    name={sim.primaryLabel}
                    stroke={accentHex}
                    fill={accentHex}
                    fillOpacity={0.12}
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  {sim.secondaryLabel && (
                    <Line
                      type="monotone"
                      dataKey="secondary"
                      name={sim.secondaryLabel}
                      stroke="#10b981"
                      strokeWidth={1.75}
                      strokeDasharray="5 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  {sim.tertiaryLabel && (
                    <Line
                      type="monotone"
                      dataKey="tertiary"
                      name={sim.tertiaryLabel}
                      stroke="#d97706"
                      strokeWidth={1.4}
                      dot={false}
                      isAnimationActive={false}
                    />
                  )}
                  {markerPoint && typeof markerPoint.marker === 'number' && (
                    <ReferenceDot
                      x={markerPoint.label}
                      y={markerPoint.marker}
                      r={5.5}
                      fill={accentHex}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  )}
                </ComposedChart>
              )}
            </ResponsiveContainer>
          </div>
        )}

        {/* Dynamic narrative insight caption */}
        <div className="px-2 pb-2 pt-0.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)]">
          <span>{liveEq.insight}</span>
          <span className="tabular-nums shrink-0">Fase {Math.round(phase * 100)}%</span>
        </div>
      </div>

      {/* Live readout strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-[var(--wt-border)] border-t border-[var(--wt-border)] bg-[var(--wt-elevated)]/30">
        {sim.readouts.map((metric) => (
          <div key={metric.label} className="px-3 py-2 min-w-0">
            <div className="text-[10.5px] text-[var(--wt-muted)] truncate">
              {metric.label}
            </div>
            <div
              className={`text-[13px] font-semibold tabular-nums truncate ${toneClass(
                metric.tone
              )}`}
            >
              {metric.value}
            </div>
          </div>
        ))}
      </div>

      {/* Parameter Sliders + Direct Numeric Inputs */}
      {!hideSliders && !externalParams && resolvedSliders.length > 0 && (
        <div className="px-4 py-3 border-t border-[var(--wt-border)] grid grid-cols-1 md:grid-cols-3 gap-3 bg-[var(--wt-elevated)]/20">
          {resolvedSliders.map((slider) => {
            const val = params[slider.key] ?? slider.defaultValue;
            return (
              <div key={slider.key} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <label
                    htmlFor={`range-${effectiveResetKey}-${slider.key}`}
                    className="text-[var(--wt-muted)] truncate"
                  >
                    {slider.label}
                  </label>
                  <div className="inline-flex items-center gap-1 shrink-0">
                    <input
                      type="number"
                      aria-label={`${slider.label} (angka)`}
                      data-testid={`input-${slider.key}`}
                      min={slider.min}
                      max={slider.max}
                      step={slider.step}
                      value={val}
                      onChange={(e) => updateParamByKey(slider.key, Number(e.target.value))}
                      className="w-[4.6rem] px-1.5 py-0.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-right text-[11px] font-semibold text-[var(--wt-text)] tabular-nums focus:outline-none focus:ring-1 focus:ring-[var(--wt-blue-fill)]"
                    />
                    {slider.unit && (
                      <span className="text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                        {slider.unit}
                      </span>
                    )}
                  </div>
                </div>
                <input
                  id={`range-${effectiveResetKey}-${slider.key}`}
                  type="range"
                  data-testid={`slider-${slider.key}`}
                  min={slider.min}
                  max={slider.max}
                  step={slider.step}
                  value={val}
                  onChange={(e) => updateParamByKey(slider.key, Number(e.target.value))}
                  className="w-full h-1.5 accent-[var(--wt-blue-fill)] cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] text-[var(--wt-muted)] tabular-nums">
                  <span>
                    {slider.min}
                    {slider.unit}
                  </span>
                  <span>
                    {slider.max}
                    {slider.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
