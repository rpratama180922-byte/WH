import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  BUBBLE_CYCLE_SCENARIOS,
  BUBBLE_PHASE_META,
  computeBubbleDuelRunSummary,
  getBubbleScenarioById,
  type BubbleCyclePhase,
  type BubbleCycleScenario,
  type BubbleCycleLabLocalState,
  type BubbleDecisionOutcome,
  type BubbleSandboxParams,
} from '../../lib/theoryBubbleCycleLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryBubbleCycleLabViewProps {
  localState: BubbleCycleLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onChangePlayhead: (scenarioId: string, playheadIndex: number) => void;
  onSelectDecision: (
    scenarioId: string,
    checkpointId: string,
    optionId: string,
    theoryId: string,
    isOptimal: boolean
  ) => void;
  onUpdateSandboxParams: (
    scenarioId: string,
    patch: Partial<BubbleSandboxParams>
  ) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_STYLE: Record<
  BubbleDecisionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal Kontrarian',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Disiplin',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Rentan Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Perilaku',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatMillionRp(val: number): string {
  return `Rp${(val / 1_000_000).toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} jt`;
}

function formatSignedPct(val: number): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function TheoryBubbleCycleLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onChangePlayhead,
  onSelectDecision,
  onUpdateSandboxParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryBubbleCycleLabViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [autoPauseCheckpoint, setAutoPauseCheckpoint] = useState(true);
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return BUBBLE_CYCLE_SCENARIOS;
    const filtered = BUBBLE_CYCLE_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.sectorContext.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : BUBBLE_CYCLE_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: BubbleCycleScenario = useMemo(
    () => getBubbleScenarioById(localState.activeScenarioId),
    [localState.activeScenarioId]
  );

  const scenarioProgress = localState.scenarios[activeScenario.id];
  const playheadIndex = Math.max(
    1,
    Math.min(activeScenario.periods.length, scenarioProgress?.playheadIndex ?? 4)
  );
  const params = scenarioProgress?.sandboxParams ?? activeScenario.defaultParams;
  const decisionsByCheckpointId = scenarioProgress?.decisionsByCheckpointId ?? {};
  const reflectionNote = scenarioProgress?.reflectionNote ?? '';

  useEffect(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    for (const cp of activeScenario.checkpoints) {
      ids.add(cp.linkedTheoryId);
      for (const opt of cp.options) ids.add(opt.theoryId);
    }
    loadPartsForIds([...ids])
      .then(() => setTheoryCatalogTick((t) => t + 1))
      .catch(() => {
        // Fallback labels remain intact
      });
  }, [activeScenario]);

  const runSummary = useMemo(
    () => computeBubbleDuelRunSummary(activeScenario, params, decisionsByCheckpointId),
    [activeScenario, params, decisionsByCheckpointId]
  );

  // Auto playback loop
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = speedMultiplier === 2 ? 650 : 1150;
    const timer = window.setInterval(() => {
      if (playheadIndex >= activeScenario.periods.length) {
        setIsPlaying(false);
        return;
      }
      const nextIdx = playheadIndex + 1;
      onChangePlayhead(activeScenario.id, nextIdx);
      if (autoPauseCheckpoint) {
        const hitCp = activeScenario.checkpoints.find((c) => c.periodIndex === nextIdx);
        if (hitCp && !decisionsByCheckpointId[hitCp.id]) {
          setIsPlaying(false);
        }
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    speedMultiplier,
    playheadIndex,
    activeScenario,
    autoPauseCheckpoint,
    decisionsByCheckpointId,
    onChangePlayhead,
  ]);

  const visiblePeriods = runSummary.simulatedPeriods.slice(0, playheadIndex);
  const currentPoint =
    runSummary.simulatedPeriods[playheadIndex - 1] ?? runSummary.simulatedPeriods[0];
  const currentPhaseMeta = BUBBLE_PHASE_META[currentPoint.phase];

  // Closest checkpoint (active at playhead or nearest upcoming/recent)
  const exactCheckpoint =
    activeScenario.checkpoints.find((c) => c.periodIndex === playheadIndex) ?? null;
  const activeCheckpoint =
    exactCheckpoint ??
    activeScenario.checkpoints.find((c) => !decisionsByCheckpointId[c.id]) ??
    activeScenario.checkpoints[activeScenario.checkpoints.length - 1];

  const chosenOptionId = decisionsByCheckpointId[activeCheckpoint.id] ?? null;
  const chosenOption =
    activeCheckpoint.options.find((o) => o.id === chosenOptionId) ?? null;

  // Phase first-index lookup for jump-to-phase pills/tabs
  const phaseFirstPeriodMap = useMemo(() => {
    const map = new Map<BubbleCyclePhase, number>();
    for (const pt of runSummary.simulatedPeriods) {
      if (!map.has(pt.phase)) map.set(pt.phase, pt.periodIndex);
    }
    return map;
  }, [runSummary.simulatedPeriods]);

  // SVG Geometry (3 synchronized panels inside single crisp chart canvas)
  const svgW = 820;
  const svgH = 440;
  const padL = 64;
  const padR = 24;
  const plotW = svgW - padL - padR;

  const p1Top = 22;
  const p1Bot = 176;
  const p2Top = 204;
  const p2Bot = 338;
  const p3Top = 362;
  const p3Bot = 418;

  const allPrices = runSummary.simulatedPeriods.flatMap((d) => [d.price, d.fairValue]);
  const minPrice = Math.min(...allPrices) * 0.9;
  const maxPrice = Math.max(...allPrices) * 1.06;
  const priceSpan = Math.max(100, maxPrice - minPrice);

  const allEquities = runSummary.simulatedPeriods.flatMap((d) => [
    d.contrarianEquityIdr,
    d.momentumEquityIdr,
    d.playerEquityIdr,
  ]);
  const minEq = Math.min(...allEquities) * 0.92;
  const maxEq = Math.max(...allEquities) * 1.06;
  const eqSpan = Math.max(1_000_000, maxEq - minEq);

  const xForIdx = (idxZero: number) =>
    padL +
    (runSummary.simulatedPeriods.length <= 1
      ? plotW / 2
      : (idxZero / (runSummary.simulatedPeriods.length - 1)) * plotW);

  const yPrice = (v: number) => p1Bot - ((v - minPrice) / priceSpan) * (p1Bot - p1Top);
  const yEquity = (v: number) => p2Bot - ((v - minEq) / eqSpan) * (p2Bot - p2Top);
  const yHeat = (v: number) => p3Bot - (Math.max(0, Math.min(100, v)) / 100) * (p3Bot - p3Top);

  const buildPolyline = (pts: Array<{ x: number; y: number }>) =>
    pts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  const pricePathFull = buildPolyline(
    runSummary.simulatedPeriods.map((d, i) => ({ x: xForIdx(i), y: yPrice(d.price) }))
  );
  const pricePathActive = buildPolyline(
    visiblePeriods.map((d, i) => ({ x: xForIdx(i), y: yPrice(d.price) }))
  );
  const fairValuePath = buildPolyline(
    runSummary.simulatedPeriods.map((d, i) => ({ x: xForIdx(i), y: yPrice(d.fairValue) }))
  );

  // Contrarian rebalance upper/lower threshold bands around fair value
  const upperBandFactor = 1 + params.contrarianRebalanceBandPct / 100;
  const upperBandPath = buildPolyline(
    runSummary.simulatedPeriods.map((d, i) => ({
      x: xForIdx(i),
      y: yPrice(Math.min(maxPrice, d.fairValue * upperBandFactor)),
    }))
  );

  // Duel Equity Paths (faint full projection + crisp solid up to playhead)
  const contraFull = buildPolyline(
    runSummary.simulatedPeriods.map((d, i) => ({ x: xForIdx(i), y: yEquity(d.contrarianEquityIdr) }))
  );
  const contraActive = buildPolyline(
    visiblePeriods.map((d, i) => ({ x: xForIdx(i), y: yEquity(d.contrarianEquityIdr) }))
  );
  const herdFull = buildPolyline(
    runSummary.simulatedPeriods.map((d, i) => ({ x: xForIdx(i), y: yEquity(d.momentumEquityIdr) }))
  );
  const herdActive = buildPolyline(
    visiblePeriods.map((d, i) => ({ x: xForIdx(i), y: yEquity(d.momentumEquityIdr) }))
  );
  const playerActive = buildPolyline(
    visiblePeriods.map((d, i) => ({ x: xForIdx(i), y: yEquity(d.playerEquityIdr) }))
  );

  const playheadX = xForIdx(playheadIndex - 1);

  const currentContrarianLeadPct =
    Math.round(
      ((currentPoint.contrarianEquityIdr - currentPoint.momentumEquityIdr) /
        activeScenario.initialCapitalIdr) *
        1000
    ) / 10;

  return (
    <section
      className="space-y-4"
      data-testid="theory-bubble-cycle-lab"
      aria-label="Simulator Siklus Bubble, Euforia dan Panic Selling"
    >
      {/* Header & Scenario Switcher */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-text)]">
                Lab Siklus Bubble & Duel Strategi
              </span>
              <span aria-hidden="true">·</span>
              <span>{BUBBLE_CYCLE_SCENARIOS.length} Skenario Siklus Minsky</span>
              <span aria-hidden="true">·</span>
              <span>
                Checkpoint Selesai: {runSummary.answeredCount}/{runSummary.totalCheckpoints}
              </span>
              <span aria-hidden="true">·</span>
              <span>Disimpan lokal di perangkat</span>
            </div>
            <h2 className="text-[19px] sm:text-[21px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              {activeScenario.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              {activeScenario.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="bubble-reset-scenario-btn"
              onClick={() => {
                setIsPlaying(false);
                onResetScenario(activeScenario.id);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Ulang Skenario
            </button>
          </div>
        </div>

        {/* Scenario Cards Strip */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          role="listbox"
          aria-label="Pilih skenario siklus bubble"
        >
          {visibleScenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            const scState = localState.scenarios[sc.id];
            const answered = Object.keys(scState?.decisionsByCheckpointId ?? {}).length;
            return (
              <button
                key={sc.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`bubble-scenario-${sc.id}`}
                onClick={() => {
                  setIsPlaying(false);
                  onSelectScenario(sc.id);
                }}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-medium text-[var(--wt-text)] truncate">
                    {sc.difficulty}
                  </span>
                  <span className="shrink-0">
                    {answered}/{sc.checkpoints.length} keputusan
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-1">
                  {sc.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {sc.sectorContext}
                </div>
              </button>
            );
          })}
        </div>

        {/* 5-Phase Minsky/Kindleberger Stepper Ribbon */}
        <div
          className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1 border-t border-[var(--wt-border)]"
          aria-label="Lima fase siklus bubble"
        >
          {(
            ['displacement', 'boom', 'euphoria', 'profit_taking', 'panic'] as BubbleCyclePhase[]
          ).map((phaseKey) => {
            const meta = BUBBLE_PHASE_META[phaseKey];
            const isPhaseActive = currentPoint.phase === phaseKey;
            const targetIdx = phaseFirstPeriodMap.get(phaseKey) ?? 1;
            return (
              <button
                key={phaseKey}
                type="button"
                data-testid={`bubble-phase-btn-${phaseKey}`}
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, targetIdx);
                }}
                className={`text-left px-2.5 py-2 rounded-lg border transition-colors ${
                  isPhaseActive
                    ? 'border-[var(--wt-text)]/40 bg-[var(--wt-elevated)]'
                    : 'border-[var(--wt-border)]/70 bg-transparent hover:bg-[var(--wt-elevated)]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>Fase {meta.order}</span>
                  {isPhaseActive && (
                    <span
                      className="font-semibold"
                      style={{ color: meta.accentHex }}
                    >
                      Aktif
                    </span>
                  )}
                </div>
                <div className="text-[12px] font-semibold text-[var(--wt-text)] truncate">
                  {meta.shortLabel}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Zone Sandbox Layout (Left/Top Stage 65% + Right/Bottom Control Deck 35%) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT STAGE: Synchronized Chart + Side-by-Side Duel Comparison */}
        <div className="xl:col-span-8 space-y-4">
          {/* Synchronized Multi-Track SVG Canvas */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                  Lintasan Harga Bubble vs Duel Ekuitas Kontrarian & Ikut Arus
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Klik titik periode atau checkpoint di grafik untuk melompat ke momen psikologi tertentu.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[var(--wt-text)] inline-block" />
                  Harga Pasar
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-500 border-b border-dashed inline-block" />
                  Nilai Wajar
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                  <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
                  Kontrarian
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-medium">
                  <span className="w-3 h-0.5 bg-amber-600 inline-block" />
                  Ikut Arus
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--wt-blue)] font-medium">
                  <span className="w-3 h-0.5 bg-[var(--wt-blue-fill)] inline-block" />
                  Anda
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[620px] h-auto select-none"
                data-testid="bubble-cycle-chart"
                role="img"
                aria-label="Grafik harga siklus bubble, nilai wajar fundamental, dan duel ekuitas Kontrarian melawan Ikut Arus"
              >
                {/* Panel Titles */}
                <text x={padL} y={13} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  1. HARGA ASET VS NILAI WAJAR FUNDAMENTAL (+ PITA REBALANCE KONTRA)
                </text>
                <text x={padL} y={196} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  2. DUEL KURVA EKUITAS: KONTRA VS IKUT ARUS VS ANDA (MODAL {formatMillionRp(activeScenario.initialCapitalIdr)})
                </text>
                <text x={padL} y={355} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  3. INDEKS HERDING KERUMUNAN (AMBER) & TEKANAN MARGIN CALL (MERAH)
                </text>

                {/* Phase background shading across all panels */}
                {runSummary.simulatedPeriods.map((d, idx) => {
                  const x = xForIdx(idx);
                  const stepW = plotW / Math.max(1, runSummary.simulatedPeriods.length - 1);
                  const fillColor =
                    d.phase === 'euphoria'
                      ? 'rgba(217, 119, 6, 0.08)'
                      : d.phase === 'panic'
                        ? 'rgba(220, 38, 38, 0.08)'
                        : d.phase === 'boom'
                          ? 'rgba(5, 150, 105, 0.04)'
                          : 'transparent';
                  return (
                    <rect
                      key={`bg-${d.periodIndex}`}
                      x={Math.max(padL, x - stepW / 2)}
                      y={p1Top}
                      width={idx === 0 || idx === runSummary.simulatedPeriods.length - 1 ? stepW / 2 : stepW}
                      height={p3Bot - p1Top}
                      fill={fillColor}
                    />
                  );
                })}

                {/* Gridlines Panel 1 */}
                {[0, 0.5, 1].map((ratio) => {
                  const val = minPrice + ratio * priceSpan;
                  const y = p1Bot - ratio * (p1Bot - p1Top);
                  return (
                    <g key={`p1-g-${ratio}`}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        className="text-[var(--wt-border)]"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[var(--wt-muted)] text-[10px] font-mono"
                      >
                        {Math.round(val).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Panel 1 Curves */}
                <path
                  d={upperBandPath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={1}
                  strokeDasharray="3 4"
                  opacity={0.55}
                />
                <path
                  d={fairValuePath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={1.6}
                  strokeDasharray="5 4"
                  opacity={0.85}
                />
                <path
                  d={pricePathFull}
                  fill="none"
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]"
                  strokeWidth={1.4}
                  strokeDasharray="3 3"
                  opacity={0.35}
                />
                <path
                  d={pricePathActive}
                  fill="none"
                  stroke="currentColor"
                  className="text-[var(--wt-text)]"
                  strokeWidth={2.5}
                />

                {/* Gridlines Panel 2 (Equity Duel) */}
                {[0, 0.5, 1].map((ratio) => {
                  const val = minEq + ratio * eqSpan;
                  const y = p2Bot - ratio * (p2Bot - p2Top);
                  return (
                    <g key={`p2-g-${ratio}`}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        className="text-[var(--wt-border)]"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                      <text
                        x={padL - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[var(--wt-muted)] text-[10px] font-mono"
                      >
                        {Math.round(val / 1_000_000)}jt
                      </text>
                    </g>
                  );
                })}

                {/* Initial Capital Reference Line */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yEquity(activeScenario.initialCapitalIdr)}
                  y2={yEquity(activeScenario.initialCapitalIdr)}
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]"
                  strokeDasharray="2 3"
                  opacity={0.45}
                />

                {/* Full Projection Faint Preview + Active Solid Lines */}
                <path d={herdFull} fill="none" stroke="#d97706" strokeWidth={1.3} strokeDasharray="3 3" opacity={0.3} />
                <path d={contraFull} fill="none" stroke="#059669" strokeWidth={1.3} strokeDasharray="3 3" opacity={0.3} />

                <path d={herdActive} fill="none" stroke="#d97706" strokeWidth={2.3} />
                <path d={contraActive} fill="none" stroke="#059669" strokeWidth={2.5} />
                <path d={playerActive} fill="none" stroke="#0284c7" strokeWidth={2.1} strokeDasharray="5 2" />

                {/* Panel 3 Bars: Herding & Margin Call Heat */}
                {runSummary.simulatedPeriods.map((d, i) => {
                  const x = xForIdx(i);
                  const isBeyond = d.periodIndex > playheadIndex;
                  const hTop = yHeat(d.herdingIndex);
                  const mTop = yHeat(d.marginCallPressure);
                  return (
                    <g key={`p3-b-${d.periodIndex}`} opacity={isBeyond ? 0.25 : 0.88}>
                      <rect
                        x={x - 5}
                        y={hTop}
                        width={4.5}
                        height={Math.max(2, p3Bot - hTop)}
                        fill="#d97706"
                        rx={1}
                      />
                      <rect
                        x={x + 0.5}
                        y={mTop}
                        width={4.5}
                        height={Math.max(2, p3Bot - mTop)}
                        fill="#dc2626"
                        rx={1}
                      />
                    </g>
                  );
                })}

                {/* Playhead Vertical Marker */}
                <line
                  x1={playheadX}
                  x2={playheadX}
                  y1={p1Top}
                  y2={p3Bot}
                  stroke="#0284c7"
                  strokeWidth={1.6}
                  strokeDasharray="4 2"
                />

                {/* Checkpoint Pins on Price Line & Clickable Period Targets */}
                {activeScenario.checkpoints.map((cp) => {
                  const pt = runSummary.simulatedPeriods[cp.periodIndex - 1];
                  if (!pt) return null;
                  const cx = xForIdx(cp.periodIndex - 1);
                  const cy = yPrice(pt.price);
                  const answered = Boolean(decisionsByCheckpointId[cp.id]);
                  return (
                    <g
                      key={cp.id}
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeScenario.id, cp.periodIndex);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={6.5}
                        fill={answered ? '#059669' : '#d97706'}
                        stroke="#ffffff"
                        strokeWidth={1.6}
                      />
                      <text
                        x={cx}
                        y={cy - 10}
                        textAnchor="middle"
                        className="fill-[var(--wt-text)] text-[9.5px] font-mono font-semibold"
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}

                {/* Interactive Invisible Click Columns & X-Axis Labels */}
                {runSummary.simulatedPeriods.map((d, i) => {
                  const x = xForIdx(i);
                  const stepW = plotW / Math.max(1, runSummary.simulatedPeriods.length - 1);
                  const showTick = i === 0 || i === runSummary.simulatedPeriods.length - 1 || i % 3 === 0;
                  return (
                    <g key={`x-hit-${d.periodIndex}`}>
                      {showTick && (
                        <text
                          x={x}
                          y={svgH - 4}
                          textAnchor="middle"
                          className="fill-[var(--wt-muted)] text-[10px] font-mono"
                        >
                          {d.label}
                        </text>
                      )}
                      <rect
                        x={x - stepW / 2}
                        y={p1Top}
                        width={stepW}
                        height={p3Bot - p1Top}
                        fill="transparent"
                        className="cursor-pointer"
                        onClick={() => {
                          setIsPlaying(false);
                          onChangePlayhead(activeScenario.id, d.periodIndex);
                        }}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Instant Playhead Telemetry Readout Strip */}
            <div className="pt-2.5 border-t border-[var(--wt-border)] grid grid-cols-2 sm:grid-cols-5 gap-3 text-[12px] tabular-nums">
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Periode & Fase</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {currentPoint.label} · {currentPhaseMeta.shortLabel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Harga Pasar</div>
                <div className="font-semibold font-mono text-[var(--wt-text)]">
                  {formatRp(currentPoint.price)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Deviasi Nilai Wajar</div>
                <div
                  className={`font-semibold font-mono ${
                    currentPoint.valuationGapPct >= 25
                      ? 'text-amber-600 dark:text-amber-400'
                      : currentPoint.valuationGapPct <= -10
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--wt-text)]'
                  }`}
                >
                  {formatSignedPct(currentPoint.valuationGapPct)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Herding Kerumunan</div>
                <div className="font-semibold font-mono text-[var(--wt-text)]">
                  {currentPoint.herdingIndex}/100
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Tekanan Margin</div>
                <div className="font-semibold font-mono text-[var(--wt-text)]">
                  {currentPoint.marginCallPressure}/100
                </div>
              </div>
            </div>
          </div>

          {/* SIDE-BY-SIDE STRATEGY DUEL PANEL: Kontrarian vs Ikut Arus */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4"
            data-testid="bubble-duel-comparison"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[15px] font-semibold text-[var(--wt-text)]">
                  Duel Berdampingan: Kubu Kontrarian vs Kubu Ikut Arus
                </h3>
              </div>
              <div className="text-[12px] font-mono tabular-nums text-[var(--wt-muted)]">
                Selisih pada {currentPoint.label}:{' '}
                <span
                  className={`font-semibold ${
                    currentContrarianLeadPct >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {currentContrarianLeadPct >= 0
                    ? `Kontrarian unggul ${formatSignedPct(currentContrarianLeadPct)}`
                    : `Ikut Arus unggul ${formatSignedPct(Math.abs(currentContrarianLeadPct))}`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Contrarian Card */}
              <div
                className="rounded-lg border border-emerald-500/35 bg-emerald-500/5 p-3.5 space-y-3"
                data-testid="bubble-duel-contrarian-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                      Kubu Kontrarian · KONTRA
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                    Disiplin Nilai Wajar
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12px] tabular-nums">
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Ekuitas Saat {currentPoint.label}</div>
                    <div className="text-[15px] font-semibold font-mono text-[var(--wt-text)]">
                      {formatMillionRp(currentPoint.contrarianEquityIdr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Eksposur Saham / Kas</div>
                    <div className="text-[14px] font-semibold font-mono text-[var(--wt-text)]">
                      {currentPoint.contrarianExposurePct}% / {100 - currentPoint.contrarianExposurePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Hasil Akhir Siklus (P18)</div>
                    <div className="font-semibold font-mono text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      {formatSignedPct(runSummary.contrarian.totalReturnPct)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown Siklus</div>
                    <div className="font-semibold font-mono text-[var(--wt-text)]">
                      -{runSummary.contrarian.maxDrawdownPct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed border-t border-emerald-500/20 pt-2">
                  Membatasi ekuitas saat euforia ({runSummary.contrarian.euphoriaExposurePct}% rata-rata) dan menjaga kas {runSummary.contrarian.panicCashBufferPct}% untuk membeli diskon di fase Panic.
                </p>
              </div>

              {/* Herd / Momentum Card */}
              <div
                className="rounded-lg border border-amber-500/35 bg-amber-500/5 p-3.5 space-y-3"
                data-testid="bubble-duel-momentum-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                      Kubu Ikut Arus · ARUS
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                    Herding & Leverage {params.marketLeverageRatio.toFixed(1)}×
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12px] tabular-nums">
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Ekuitas Saat {currentPoint.label}</div>
                    <div className="text-[15px] font-semibold font-mono text-[var(--wt-text)]">
                      {formatMillionRp(currentPoint.momentumEquityIdr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Eksposur Saham / Kas</div>
                    <div className="text-[14px] font-semibold font-mono text-[var(--wt-text)]">
                      {currentPoint.momentumExposurePct}% / {100 - currentPoint.momentumExposurePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Hasil Akhir Siklus (P18)</div>
                    <div
                      className={`font-semibold font-mono inline-flex items-center gap-1 ${
                        runSummary.momentum.totalReturnPct >= 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {runSummary.momentum.totalReturnPct >= 0 ? (
                        <TrendingUp className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5" />
                      )}
                      {formatSignedPct(runSummary.momentum.totalReturnPct)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown Siklus</div>
                    <div className="font-semibold font-mono text-rose-600 dark:text-rose-400">
                      -{runSummary.momentum.maxDrawdownPct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed border-t border-amber-500/20 pt-2">
                  Sering memimpin di fase Boom & Euforia ({runSummary.momentum.euphoriaExposurePct}% agresif), namun terpaksa jual rugi di fase Panic (kas tersisa hanya {runSummary.momentum.panicCashBufferPct}%).
                </p>
              </div>
            </div>

            {/* Player vs Duel Benchmark Footer Strip */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px] tabular-nums">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--wt-blue)]" />
                <span className="font-semibold text-[var(--wt-text)]">
                  Taktik Pilihan Anda (PEMAIN) di {currentPoint.label}:
                </span>
                <span className="font-mono font-semibold text-[var(--wt-blue)]">
                  {formatMillionRp(currentPoint.playerEquityIdr)}
                </span>
                <span className="text-[var(--wt-muted)]">
                  ({currentPoint.playerExposurePct}% saham)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 font-mono">
                <span>
                  Akhir Siklus:{' '}
                  <strong className="text-[var(--wt-text)]">
                    {formatSignedPct(runSummary.player.totalReturnPct)}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Max DD:{' '}
                  <strong className="text-[var(--wt-text)]">
                    -{runSummary.player.maxDrawdownPct.toFixed(1)}%
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Ketahanan Perilaku:{' '}
                  <strong className="text-[var(--wt-blue)]">
                    {runSummary.resilienceScore}/100
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT CONTROL & CONCEPT DECK (35%) */}
        <div className="xl:col-span-4 space-y-4">
          {/* Timeline Playback Controls */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="bubble-playback-controls"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Kontrol Timeline Siklus
              </div>
              <span className="text-[11.5px] font-mono text-[var(--wt-muted)] tabular-nums">
                {playheadIndex}/{activeScenario.periods.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="bubble-play-toggle-btn"
                onClick={() => {
                  if (playheadIndex >= activeScenario.periods.length) {
                    onChangePlayhead(activeScenario.id, 1);
                    setIsPlaying(true);
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Jeda' : 'Putar'}
              </button>

              <button
                type="button"
                data-testid="bubble-step-back-btn"
                disabled={playheadIndex <= 1}
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, Math.max(1, playheadIndex - 1));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-45 whitespace-nowrap"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Mundur
              </button>

              <button
                type="button"
                data-testid="bubble-step-forward-btn"
                disabled={playheadIndex >= activeScenario.periods.length}
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(
                    activeScenario.id,
                    Math.min(activeScenario.periods.length, playheadIndex + 1)
                  );
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-45 whitespace-nowrap"
              >
                Maju
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-mono text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap"
                title="Ubah kecepatan putar"
              >
                {speedMultiplier}×
              </button>
            </div>

            <div className="space-y-1">
              <input
                type="range"
                min={1}
                max={activeScenario.periods.length}
                step={1}
                aria-label="Geser periode timeline siklus bubble"
                value={playheadIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, Number(e.target.value));
                }}
                className="w-full accent-[var(--wt-blue-fill)]"
              />
              <label className="flex items-center gap-2 text-[11.5px] text-[var(--wt-muted)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoPauseCheckpoint}
                  onChange={(e) => setAutoPauseCheckpoint(e.target.checked)}
                  className="rounded border-[var(--wt-border)]"
                />
                Jeda otomatis saat memasuki titik keputusan (checkpoint)
              </label>
            </div>

            {/* Active Phase Narrative Callout */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-3 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span style={{ color: currentPhaseMeta.accentHex }}>
                  {currentPhaseMeta.label}
                </span>
                <span className="font-mono text-[var(--wt-muted)]">{currentPoint.label}</span>
              </div>
              <p className="text-[12.5px] font-medium text-[var(--wt-text)] leading-snug">
                {currentPoint.narrativeHeadline}
              </p>
              <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">
                {currentPhaseMeta.psychologyCue}
              </p>
            </div>
          </div>

          {/* Checkpoint Decision & Debrief Deck */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="bubble-checkpoint-panel"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Uji Keputusan di Titik Balik
                </h3>
              </div>
              <div className="flex items-center gap-1">
                {activeScenario.checkpoints.map((cp, idx) => {
                  const isCurrent = cp.id === activeCheckpoint.id;
                  const isDone = Boolean(decisionsByCheckpointId[cp.id]);
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeScenario.id, cp.periodIndex);
                      }}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                        isCurrent
                          ? 'bg-[var(--wt-blue-fill)] text-white'
                          : isDone
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                      title={`Lompat ke ${cp.title}`}
                    >
                      C{idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[13px] font-semibold text-[var(--wt-text)]">
                {activeCheckpoint.title}
              </div>
              <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                {activeCheckpoint.prompt}
              </p>
              <div className="text-[11px] text-[var(--wt-muted)]">
                Psikologi Pasar: <span className="text-[var(--wt-text)]">{activeCheckpoint.crowdMood}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              {activeCheckpoint.options.map((opt) => {
                const isPicked = chosenOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`bubble-option-${opt.id}`}
                    onClick={() => {
                      if (playheadIndex !== activeCheckpoint.periodIndex) {
                        onChangePlayhead(activeScenario.id, activeCheckpoint.periodIndex);
                      }
                      onSelectDecision(
                        activeScenario.id,
                        activeCheckpoint.id,
                        opt.id,
                        opt.theoryId,
                        opt.outcome === 'optimal' || opt.outcome === 'prudent'
                      );
                    }}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-[12px] transition-colors space-y-0.5 ${
                      isPicked
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10 text-[var(--wt-text)]'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/55'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium leading-snug">
                        <span className="font-mono font-semibold mr-1.5">{opt.code}.</span>
                        {opt.label}
                      </span>
                      <span className="text-[10.5px] font-mono text-[var(--wt-muted)] shrink-0 tabular-nums">
                        {opt.targetExposurePct}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Debrief Feedback after choice */}
            {chosenOption && (() => {
              const style = OUTCOME_STYLE[chosenOption.outcome];
              const Icon = style.Icon;
              const linkedTheory = getLoadedTheoryById(chosenOption.theoryId);
              void theoryCatalogTick;
              return (
                <div
                  className={`rounded-lg border ${style.borderClass} ${style.bgClass} p-3 space-y-2`}
                  data-testid="bubble-decision-debrief"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${style.textClass}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {style.label} · {chosenOption.biasTag}
                    </span>
                    <span className="text-[11px] font-mono text-[var(--wt-muted)]">
                      +{chosenOption.resiliencePoints} poin
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                    {chosenOption.debrief}
                  </p>
                  <p className="text-[11.5px] text-[var(--wt-muted)]">
                    Mekanisme: {chosenOption.psychologicalMechanism}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenTheory(chosenOption.theoryId)}
                    className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    Pelajari {linkedTheory ? linkedTheory.title : chosenOption.theoryId} →
                  </button>
                </div>
              );
            })()}
          </div>

          {/* Behavioral Sandbox Parameter Sliders */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="bubble-sandbox-sliders"
          >
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue)]" />
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Eksperimen Parameter Psikologi & Struktur
              </h3>
            </div>

            <div className="space-y-3 text-[12px]">
              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)] font-medium">
                    Intensitas Herding Massa
                  </span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {params.herdingSensitivityPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  step={5}
                  data-testid="bubble-slider-herding"
                  aria-label="Intensitas Herding Massa (%)"
                  value={params.herdingSensitivityPct}
                  onChange={(e) =>
                    onUpdateSandboxParams(activeScenario.id, {
                      herdingSensitivityPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)] font-medium">
                    Rasio Leverage Margin Pasar
                  </span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {params.marketLeverageRatio.toFixed(1)}×
                  </span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={3.0}
                  step={0.2}
                  data-testid="bubble-slider-leverage"
                  aria-label="Rasio Leverage Margin Pasar (x)"
                  value={params.marketLeverageRatio}
                  onChange={(e) =>
                    onUpdateSandboxParams(activeScenario.id, {
                      marketLeverageRatio: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)] font-medium">
                    Pita Rebalance Kontrarian
                  </span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    ±{params.contrarianRebalanceBandPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={60}
                  step={5}
                  data-testid="bubble-slider-rebalance-band"
                  aria-label="Pita Rebalance Kontrarian (%)"
                  value={params.contrarianRebalanceBandPct}
                  onChange={(e) =>
                    onUpdateSandboxParams(activeScenario.id, {
                      contrarianRebalanceBandPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>
            </div>
          </div>

          {/* Related Theories & Local Reflection Notes */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="bubble-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Landasan Teori Terkait di Hub Teori
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeScenario.relatedTheoryIds.map((tid) => {
                  const t = getLoadedTheoryById(tid);
                  void theoryCatalogTick;
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onOpenTheory(tid)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11.5px] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3 h-3 text-[var(--wt-blue)]" />
                      {t ? t.code : tid}
                      {t ? ` · ${t.title}` : ''}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[var(--wt-border)]">
              <div className="flex items-center justify-between text-[12px]">
                <label htmlFor="bubble-reflection-input" className="font-semibold text-[var(--wt-text)]">
                  Catatan Refleksi Duel (Lokal)
                </label>
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  {reflectionNote.length}/400
                </span>
              </div>
              <textarea
                id="bubble-reflection-input"
                data-testid="bubble-reflection-textarea"
                rows={3}
                maxLength={400}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
                placeholder="Catat pelajaran utama saat membandingkan strategi Kontrarian vs Ikut Arus pada fase euforia & panik..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
