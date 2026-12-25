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
  Compass,
  Gauge,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  PHENOMENON_LAB_SCENARIOS,
  PHENOMENON_PHASE_META,
  computePhenomenonRunSummary,
  getPhenomenonScenarioById,
  type AraArbRegime,
  type FomoIntensity,
  type MarketPhenomenonScenario,
  type PhenomenonLabLocalState,
  type PhenomenonSandboxParams,
  type TacticalOutcome,
} from '../../lib/theoryPhenomenonLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryPhenomenonLabViewProps {
  localState: PhenomenonLabLocalState;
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
    patch: Partial<PhenomenonSandboxParams>
  ) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_DISPLAY: Record<
  TacticalOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Keputusan Optimal',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Hati-Hati',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Berisiko Tinggi',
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

function formatRpPrice(val: number): string {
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
    maximumFractionDigits: 2,
  })}%`;
}

export function TheoryPhenomenonLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onChangePlayhead,
  onSelectDecision,
  onUpdateSandboxParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryPhenomenonLabViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [autoPauseAtCheckpoint, setAutoPauseAtCheckpoint] = useState(true);
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return PHENOMENON_LAB_SCENARIOS;
    const filtered = PHENOMENON_LAB_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.subtitle.toLowerCase().includes(q) ||
        s.focusTag.toLowerCase().includes(q) ||
        s.tickerIllustrative.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : PHENOMENON_LAB_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: MarketPhenomenonScenario = useMemo(
    () => getPhenomenonScenarioById(localState.activeScenarioId),
    [localState.activeScenarioId]
  );

  const activeExperiment = localState.experiments[activeScenario.id];
  const playheadIndex = Math.max(
    1,
    Math.min(activeScenario.sessions.length, activeExperiment?.playheadIndex ?? 1)
  );
  const sandboxParams = activeExperiment?.sandboxParams ?? activeScenario.defaultParams;
  const decisionsByCheckpointId = activeExperiment?.decisionsByCheckpointId ?? {};
  const reflectionNote = activeExperiment?.reflectionNote ?? '';

  // Ensure linked theory metadata loads cleanly
  useEffect(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    for (const cp of activeScenario.checkpoints) {
      ids.add(cp.linkedTheoryId);
      for (const opt of cp.options) ids.add(opt.theoryId);
    }
    loadPartsForIds([...ids])
      .then(() => setTheoryCatalogTick((t) => t + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeScenario]);

  const runSummary = useMemo(
    () =>
      computePhenomenonRunSummary(
        activeScenario,
        sandboxParams,
        decisionsByCheckpointId,
        playheadIndex
      ),
    [activeScenario, sandboxParams, decisionsByCheckpointId, playheadIndex]
  );

  const checkpointBySession = useMemo(() => {
    const map = new Map<number, (typeof activeScenario.checkpoints)[number]>();
    for (const cp of activeScenario.checkpoints) {
      map.set(cp.sessionIndex, cp);
    }
    return map;
  }, [activeScenario]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return undefined;
    const intervalMs = speedMultiplier === 2 ? 480 : 900;
    const timer = window.setInterval(() => {
      const nextIdx = playheadIndex + 1;
      if (nextIdx > activeScenario.sessions.length) {
        setIsPlaying(false);
        return;
      }
      onChangePlayhead(activeScenario.id, nextIdx);
      const upcomingCp = checkpointBySession.get(nextIdx);
      if (autoPauseAtCheckpoint && upcomingCp && !decisionsByCheckpointId[upcomingCp.id]) {
        setIsPlaying(false);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    isPlaying,
    speedMultiplier,
    playheadIndex,
    activeScenario,
    autoPauseAtCheckpoint,
    checkpointBySession,
    decisionsByCheckpointId,
    onChangePlayhead,
  ]);

  const visibleSessions = runSummary.simulatedSessions.slice(0, playheadIndex);
  const currentSession =
    runSummary.simulatedSessions[playheadIndex - 1] ?? runSummary.simulatedSessions[0];
  const currentPhaseMeta = PHENOMENON_PHASE_META[currentSession.phase];

  // Focus checkpoint: exact checkpoint at current session, or most recently passed unanswered/answered checkpoint
  const activeCheckpoint = useMemo(() => {
    const exact = checkpointBySession.get(playheadIndex);
    if (exact) return exact;
    const passed = activeScenario.checkpoints
      .filter((cp) => cp.sessionIndex <= playheadIndex)
      .sort((a, b) => b.sessionIndex - a.sessionIndex);
    if (passed.length > 0) return passed[0];
    return activeScenario.checkpoints[0];
  }, [activeScenario, checkpointBySession, playheadIndex]);

  const selectedDecisionId = decisionsByCheckpointId[activeCheckpoint.id] ?? null;
  const selectedOption =
    activeCheckpoint.options.find((o) => o.id === selectedDecisionId) ?? null;

  const sessionReturnFromOpenPct =
    currentSession.open > 0
      ? ((currentSession.close - currentSession.open) / currentSession.open) * 100
      : 0;

  // Chart geometry (SVG coordinates)
  const chartWidth = 820;
  const priceTop = 24;
  const priceHeight = 200;
  const flowTop = 246;
  const flowHeight = 96;
  const volTop = 362;
  const volHeight = 58;
  const padLeft = 56;
  const padRight = 22;
  const plotWidth = chartWidth - padLeft - padRight;
  const totalSessions = runSummary.simulatedSessions.length;
  const colStep = plotWidth / Math.max(1, totalSessions);

  const { minPrice, maxPrice, maxAbsForeign, maxVol } = useMemo(() => {
    let minP = Infinity;
    let maxP = -Infinity;
    let maxF = 20;
    let maxV = 100;
    for (const s of runSummary.simulatedSessions) {
      minP = Math.min(minP, s.low, s.arbLimit * 0.98);
      maxP = Math.max(maxP, s.high, s.araLimit * 1.02);
      maxF = Math.max(maxF, Math.abs(s.foreignNetAdj));
      maxV = Math.max(maxV, s.volumeLot);
    }
    if (!Number.isFinite(minP) || !Number.isFinite(maxP) || maxP <= minP) {
      minP = 100;
      maxP = 200;
    }
    return { minPrice: minP, maxPrice: maxP, maxAbsForeign: maxF, maxVol: maxV };
  }, [runSummary.simulatedSessions]);

  const yForPrice = (price: number) =>
    priceTop + ((maxPrice - price) / Math.max(1, maxPrice - minPrice)) * priceHeight;

  const araPolylinePoints = runSummary.simulatedSessions
    .slice(0, playheadIndex)
    .map((s, idx) => `${(padLeft + (idx + 0.5) * colStep).toFixed(1)},${yForPrice(s.araLimit).toFixed(1)}`)
    .join(' ');

  const arbPolylinePoints = runSummary.simulatedSessions
    .slice(0, playheadIndex)
    .map((s, idx) => `${(padLeft + (idx + 0.5) * colStep).toFixed(1)},${yForPrice(s.arbLimit).toFixed(1)}`)
    .join(' ');

  const bandarPolylinePoints = runSummary.simulatedSessions
    .slice(0, playheadIndex)
    .map((s, idx) => {
      const x = padLeft + (idx + 0.5) * colStep;
      const y = flowTop + flowHeight / 2 - (s.bandarAdj / 100) * (flowHeight * 0.44);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const handleTogglePlay = () => {
    if (playheadIndex >= activeScenario.sessions.length) {
      onChangePlayhead(activeScenario.id, 1);
      setIsPlaying(true);
      return;
    }
    setIsPlaying((p) => !p);
  };

  const handleStep = (delta: -1 | 1) => {
    setIsPlaying(false);
    const next = Math.max(1, Math.min(activeScenario.sessions.length, playheadIndex + delta));
    onChangePlayhead(activeScenario.id, next);
  };

  const handleSelectScenarioCard = (scenarioId: string) => {
    setIsPlaying(false);
    onSelectScenario(scenarioId);
  };

  const handleReset = () => {
    setIsPlaying(false);
    onResetScenario(activeScenario.id);
  };

  // Linked theories metadata with loaded titles
  const linkedTheoryCards = useMemo(() => {
    void theoryCatalogTick;
    return activeScenario.relatedTheoryIds.map((tid) => {
      const loaded = getLoadedTheoryById(tid);
      return {
        id: tid,
        title: loaded?.title ?? tid.toUpperCase(),
        code: loaded?.code ?? tid,
        domainLabel: loaded?.domainLabel ?? 'Pustaka BEI',
      };
    });
  }, [activeScenario, theoryCatalogTick]);

  return (
    <section
      className="space-y-4"
      data-testid="theory-phenomenon-lab-view"
      aria-label="Lab Fenomena Pasar: Regulasi BEI, Bandar dan Arus Dana Asing"
    >
      {/* Top Bar: Intro & 4 Scenario Switcher */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-medium text-[var(--wt-blue)]">
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>Lab Fenomena Pasar BEI</span>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--wt-muted)]">
                Sandbox Regulasi, Jejak Bandar, Arus Dana Asing &amp; Bias Perilaku
              </span>
            </div>
            <h2 className="text-[18px] sm:text-[20px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              Putar Lini Masa Pasar &amp; Uji Keputusan di Titik Krusial
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[12px] text-[var(--wt-muted)] tabular-nums">
            <span>
              Sesi aktif:{' '}
              <strong className="text-[var(--wt-text)] font-mono">
                {playheadIndex}/{activeScenario.sessions.length}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Checkpoint:{' '}
              <strong className="text-[var(--wt-text)] font-mono">
                {runSummary.answeredCount}/{runSummary.totalCheckpoints}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Penyimpanan lokal browser</span>
          </div>
        </div>

        {/* 4 Curated Scenarios Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {visibleScenarios.map((sc) => {
            const exp = localState.experiments[sc.id];
            const answered = Object.keys(exp?.decisionsByCheckpointId ?? {}).length;
            const isActive = sc.id === activeScenario.id;
            const isDone = answered >= sc.checkpoints.length;

            return (
              <button
                key={sc.id}
                type="button"
                data-testid={`phenomenon-scenario-${sc.id}`}
                onClick={() => handleSelectScenarioCard(sc.id)}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isActive
                    ? 'border-[var(--wt-border-active)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-medium text-[var(--wt-blue)] truncate">
                    {sc.focusTag}
                  </span>
                  <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                    {isDone ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                        <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                          Selesai
                        </span>
                      </>
                    ) : (
                      <span>
                        {answered}/{sc.checkpoints.length} uji
                      </span>
                    )}
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                  {sc.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {sc.tickerIllustrative} · {sc.difficulty}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT / TOP STAGE (~65% width -> 8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Interactive Multi-Track Chart Card */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3.5">
            {/* Scenario Context Header & Live Telemetry */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[var(--wt-border)] pb-3">
              <div className="space-y-1 min-w-0">
                <h3 className="text-[16px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
                  {activeScenario.title}
                </h3>
                <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
                  {activeScenario.subtitle}
                </p>
              </div>

              <div className="shrink-0 text-left sm:text-right space-y-0.5 tabular-nums">
                <div className="text-[18px] font-bold font-mono text-[var(--wt-text)]">
                  {formatRpPrice(currentSession.close)}
                </div>
                <div
                  className={`inline-flex items-center gap-1 text-[12px] font-medium font-mono ${
                    sessionReturnFromOpenPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {sessionReturnFromOpenPct >= 0 ? (
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  ) : (
                    <ArrowDownRight className="w-3.5 h-3.5" />
                  )}
                  <span>{formatSignedPct(sessionReturnFromOpenPct)} sesi ini</span>
                </div>
              </div>
            </div>

            {/* Dual-coded Regulation & Microstructure Telemetry Strip */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="inline-flex items-center gap-1 font-medium text-[var(--wt-text)]">
                {currentPhaseMeta.tone === 'positive' && (
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                {currentPhaseMeta.tone === 'warning' && (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                )}
                {currentPhaseMeta.tone === 'negative' && (
                  <TrendingDown className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                )}
                {currentPhaseMeta.tone === 'neutral' && (
                  <Activity className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                )}
                Fase: {currentPhaseMeta.label}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                Fraksi: Rp{currentSession.tickSize}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                ARA {formatRpPrice(currentSession.araLimit)} / ARB{' '}
                {formatRpPrice(currentSession.arbLimit)}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 font-medium ${
                  currentSession.liquidityLockRisk === 'tinggi'
                    ? 'text-rose-700 dark:text-rose-300'
                    : currentSession.liquidityLockRisk === 'sedang'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Risiko Likuiditas: {currentSession.liquidityLockRisk.toUpperCase()}
              </span>
            </div>

            {/* Interactive SVG Multi-Track Timeline Canvas */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-2 overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartWidth} 432`}
                className="w-full min-w-[620px] h-auto select-none"
                role="img"
                aria-label="Grafik interaktif candlestick regulasi ARA ARB, indeks bandar, arus dana asing, dan skor FOMO ritel"
                data-testid="phenomenon-timeline-chart"
              >
                {/* Section Labels inside SVG */}
                <text
                  x={padLeft}
                  y={14}
                  fontSize="10.5"
                  fill="currentColor"
                  className="text-[var(--wt-muted)] font-medium"
                >
                  Harga (Rp) + Batas Dinamis ARA/ARB ({sandboxParams.fcaEnabled ? 'Mode FCA ±10%' : sandboxParams.araArbRegime === 'asymmetrical' ? 'ARB Asimetris -7%' : sandboxParams.araArbRegime === 'wide' ? 'Batas Lebar ±35%' : 'Simetris BEI'})
                </text>
                <text
                  x={padLeft}
                  y={238}
                  fontSize="10.5"
                  fill="currentColor"
                  className="text-[var(--wt-muted)] font-medium"
                >
                  Arus Asing Neto (Rp Miliar/sesi) &amp; Garis Bandar Flow Index (-100 s.d. +100)
                </text>
                <text
                  x={padLeft}
                  y={355}
                  fontSize="10.5"
                  fill="currentColor"
                  className="text-[var(--wt-muted)] font-medium"
                >
                  Volume Transaksi &amp; Intensitas FOMO Ritel
                </text>

                {/* Price Gridlines & Y-axis Labels */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const pVal = minPrice + (maxPrice - minPrice) * (1 - t);
                  const yPos = priceTop + t * priceHeight;
                  return (
                    <g key={t}>
                      <line
                        x1={padLeft}
                        x2={chartWidth - padRight}
                        y1={yPos}
                        y2={yPos}
                        stroke="currentColor"
                        strokeOpacity={0.12}
                        strokeDasharray="2 3"
                      />
                      <text
                        x={padLeft - 6}
                        y={yPos + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        className="font-mono fill-[var(--wt-muted)]"
                      >
                        {Math.round(pVal).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Foreign Flow Zero Axis */}
                <line
                  x1={padLeft}
                  x2={chartWidth - padRight}
                  y1={flowTop + flowHeight / 2}
                  y2={flowTop + flowHeight / 2}
                  stroke="currentColor"
                  strokeOpacity={0.22}
                />
                <text
                  x={padLeft - 6}
                  y={flowTop + flowHeight / 2 + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  className="font-mono fill-[var(--wt-muted)]"
                >
                  0 M
                </text>

                {/* Future Unrevealed Zone Shading */}
                {playheadIndex < totalSessions && (
                  <rect
                    x={padLeft + playheadIndex * colStep}
                    y={priceTop}
                    width={(totalSessions - playheadIndex) * colStep}
                    height={volTop + volHeight - priceTop}
                    fill="currentColor"
                    fillOpacity={0.04}
                  />
                )}

                {/* Active Playhead Highlight Column */}
                <rect
                  x={padLeft + (playheadIndex - 1) * colStep}
                  y={priceTop}
                  width={colStep}
                  height={volTop + volHeight - priceTop}
                  fill="#0284c7"
                  fillOpacity={0.1}
                />

                {/* ARA Upper Limit & ARB Lower Limit Polylines */}
                {visibleSessions.length > 1 && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#d97706"
                      strokeWidth="1.4"
                      strokeDasharray="4 3"
                      points={araPolylinePoints}
                    />
                    <polyline
                      fill="none"
                      stroke="#dc2626"
                      strokeWidth="1.4"
                      strokeDasharray="4 3"
                      points={arbPolylinePoints}
                    />
                  </>
                )}

                {/* Render all session columns (interactive click targets!) */}
                {runSummary.simulatedSessions.map((s, idx) => {
                  const cx = padLeft + (idx + 0.5) * colStep;
                  const revealed = idx < playheadIndex;
                  const cp = checkpointBySession.get(s.sessionIndex);
                  const cpAnswered = cp ? Boolean(decisionsByCheckpointId[cp.id]) : false;

                  const yHigh = yForPrice(s.high);
                  const yLow = yForPrice(s.low);
                  const yOpen = yForPrice(s.open);
                  const yClose = yForPrice(s.close);
                  const bodyTop = Math.min(yOpen, yClose);
                  const bodyH = Math.max(3, Math.abs(yClose - yOpen));
                  const isBull = s.close >= s.open;
                  const candleColor = isBull ? '#059669' : '#e11d48';
                  const barW = Math.max(8, Math.min(18, colStep * 0.54));

                  // Foreign Net Flow bar
                  const flowMid = flowTop + flowHeight / 2;
                  const flowBarH = Math.max(
                    2,
                    (Math.abs(s.foreignNetAdj) / maxAbsForeign) * (flowHeight * 0.44)
                  );
                  const flowBarY = s.foreignNetAdj >= 0 ? flowMid - flowBarH : flowMid;
                  const flowColor = s.foreignNetAdj >= 0 ? '#0284c7' : '#e11d48';

                  // Volume + FOMO bar
                  const volBarH = Math.max(3, (s.volumeLot / maxVol) * (volHeight - 8));
                  const fomoColor =
                    s.retailFomoAdj >= 75
                      ? '#d97706'
                      : s.retailFomoAdj >= 50
                        ? '#0284c7'
                        : '#64748b';

                  return (
                    <g
                      key={s.sessionIndex}
                      className="cursor-pointer"
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeScenario.id, s.sessionIndex);
                      }}
                    >
                      {/* Invisible full-column click hit area */}
                      <rect
                        x={padLeft + idx * colStep}
                        y={priceTop}
                        width={colStep}
                        height={volTop + volHeight - priceTop}
                        fill="transparent"
                      />

                      {/* Checkpoint Vertical Guide */}
                      {cp && (
                        <>
                          <line
                            x1={cx}
                            x2={cx}
                            y1={priceTop}
                            y2={volTop + volHeight}
                            stroke={cpAnswered ? '#059669' : '#d97706'}
                            strokeWidth="1.2"
                            strokeDasharray="3 3"
                            strokeOpacity={revealed ? 0.75 : 0.3}
                          />
                          <circle
                            cx={cx}
                            cy={priceTop + 8}
                            r={6.5}
                            fill={cpAnswered ? '#059669' : '#d97706'}
                            fillOpacity={revealed ? 1 : 0.45}
                          />
                          <text
                            x={cx}
                            y={priceTop + 11.2}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="700"
                            fill="#ffffff"
                          >
                            {activeScenario.checkpoints.findIndex((c) => c.id === cp.id) + 1}
                          </text>
                        </>
                      )}

                      {revealed && (
                        <>
                          {/* FCA or Pre-Closing Marker */}
                          {s.isPreClosingSpike && (
                            <rect
                              x={cx - barW / 2 - 2}
                              y={priceTop}
                              width={barW + 4}
                              height={priceHeight}
                              fill="#0284c7"
                              fillOpacity={0.08}
                            />
                          )}

                          {/* Candlestick Wick & Body */}
                          <line
                            x1={cx}
                            x2={cx}
                            y1={yHigh}
                            y2={yLow}
                            stroke={candleColor}
                            strokeWidth="1.6"
                          />
                          <rect
                            x={cx - barW / 2}
                            y={bodyTop}
                            width={barW}
                            height={bodyH}
                            rx={1.5}
                            fill={candleColor}
                            stroke={s.hitAra ? '#d97706' : s.hitArb ? '#991b1b' : candleColor}
                            strokeWidth={s.hitAra || s.hitArb ? 1.5 : 0}
                          />

                          {/* Foreign Net Flow Bar */}
                          <rect
                            x={cx - barW / 2}
                            y={flowBarY}
                            width={barW}
                            height={flowBarH}
                            rx={1}
                            fill={flowColor}
                            fillOpacity={0.78}
                          />

                          {/* Volume Bar tinted by FOMO intensity */}
                          <rect
                            x={cx - barW / 2}
                            y={volTop + volHeight - volBarH}
                            width={barW}
                            height={volBarH}
                            rx={1}
                            fill={fomoColor}
                            fillOpacity={0.72}
                          />
                        </>
                      )}

                      {/* Session Tick Label */}
                      {(idx % 2 === 0 || s.sessionIndex === playheadIndex || Boolean(cp)) && (
                        <text
                          x={cx}
                          y={427}
                          textAnchor="middle"
                          fontSize="9.5"
                          className={`font-mono ${
                            s.sessionIndex === playheadIndex
                              ? 'fill-[var(--wt-blue)] font-bold'
                              : 'fill-[var(--wt-muted)]'
                          }`}
                        >
                          {s.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Bandar Inventory Index Overlay Line */}
                {visibleSessions.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#7c3aed"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={bandarPolylinePoints}
                  />
                )}
              </svg>
            </div>

            {/* Dual-Coded Chart Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[var(--wt-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
                <span>Garis Putus ARA</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-rose-600 inline-block" aria-hidden="true" />
                <span>Garis Putus ARB</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-violet-600 inline-block" aria-hidden="true" />
                <span>Indeks Bandar Flow</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-sky-600 inline-block rounded-xs" aria-hidden="true" />
                <span>Foreign Net Buy (+) / Merah Sell (-)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded-full bg-amber-600 text-white text-[9px] font-bold inline-flex items-center justify-center">
                  1
                </span>
                <span>Klik kolom grafik untuk lompat sesi</span>
              </span>
            </div>
          </div>

          {/* Sandbox Regulation & Flow Parameters Panel */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3"
            data-testid="phenomenon-sandbox-controls"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Tuas Eksperimen Regulasi BEI &amp; Intensitas Arus
                </h3>
              </div>
              <span className="text-[11.5px] text-[var(--wt-muted)]">
                Ubah aturan untuk melihat dampak langsung ke pita ARA/ARB dan risiko likuiditas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Rezim ARA/ARB */}
              <div className="space-y-1.5">
                <div className="text-[12px] font-medium text-[var(--wt-text)]">
                  Rezim Batas Auto Rejection (ARA / ARB)
                </div>
                <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)]">
                  {(
                    [
                      { id: 'symmetrical', label: 'Simetris BEI' },
                      { id: 'asymmetrical', label: 'Asimetris (-7%)' },
                      { id: 'wide', label: 'Lebar (±35%)' },
                    ] as Array<{ id: AraArbRegime; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`sandbox-regime-${item.id}`}
                      onClick={() =>
                        onUpdateSandboxParams(activeScenario.id, { araArbRegime: item.id })
                      }
                      className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        sandboxParams.araArbRegime === item.id
                          ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Papan FCA Full Call Auction */}
              <div className="space-y-1.5">
                <div className="text-[12px] font-medium text-[var(--wt-text)]">
                  Papan Pemantauan Khusus (Full Call Auction)
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)]">
                  <button
                    type="button"
                    data-testid="sandbox-fca-off"
                    onClick={() =>
                      onUpdateSandboxParams(activeScenario.id, { fcaEnabled: false })
                    }
                    className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      !sandboxParams.fcaEnabled
                        ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    Papan Reguler
                  </button>
                  <button
                    type="button"
                    data-testid="sandbox-fca-on"
                    onClick={() =>
                      onUpdateSandboxParams(activeScenario.id, { fcaEnabled: true })
                    }
                    className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      sandboxParams.fcaEnabled
                        ? 'bg-[var(--wt-surface)] text-amber-700 dark:text-amber-300 shadow-xs'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    Aktifkan FCA (±10%)
                  </button>
                </div>
              </div>

              {/* Skala Tekanan Arus Asing */}
              <div className="space-y-1.5">
                <div className="text-[12px] font-medium text-[var(--wt-text)]">
                  Skala Tekanan Arus Dana Asing (Kyle Lambda):{' '}
                  <span className="font-mono text-[var(--wt-blue)]">
                    {sandboxParams.foreignFlowMultiplier}x
                  </span>
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)]">
                  {([0.5, 1, 1.5] as const).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      data-testid={`sandbox-foreign-${mult}`}
                      onClick={() =>
                        onUpdateSandboxParams(activeScenario.id, {
                          foreignFlowMultiplier: mult,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        sandboxParams.foreignFlowMultiplier === mult
                          ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      {mult === 0.5 ? '0.5x Tenang' : mult === 1 ? '1.0x Normal' : '1.5x Deras'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Intensitas Herding / FOMO Ritel */}
              <div className="space-y-1.5">
                <div className="text-[12px] font-medium text-[var(--wt-text)]">
                  Intensitas Herding &amp; FOMO Ritel
                </div>
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)]">
                  {(
                    [
                      { id: 'low', label: 'Tenang' },
                      { id: 'normal', label: 'Normal' },
                      { id: 'high', label: 'Euforia Tinggi' },
                    ] as Array<{ id: FomoIntensity; label: string }>
                  ).map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      data-testid={`sandbox-fomo-${lvl.id}`}
                      onClick={() =>
                        onUpdateSandboxParams(activeScenario.id, {
                          retailFomoIntensity: lvl.id,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        sandboxParams.retailFomoIntensity === lvl.id
                          ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Live Portfolio Equity & 3-Axis Competency Summary */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3"
            data-testid="phenomenon-summary-metrics"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Kinerja Simulasi &amp; Skor 3 Dimensi
                </h3>
              </div>
              <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                Modal Awal {formatMillionRp(activeScenario.initialCapitalIdr)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3">
                <div className="text-[11px] text-[var(--wt-muted)]">Ekuitas Anda</div>
                <div className="text-[15px] font-bold font-mono text-[var(--wt-text)] mt-0.5">
                  {formatMillionRp(runSummary.finalUserEquityIdr)}
                </div>
                <div
                  className={`text-[11.5px] font-mono font-medium ${
                    runSummary.userReturnPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {formatSignedPct(runSummary.userReturnPct)}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3">
                <div className="text-[11px] text-[var(--wt-muted)]">Strategi Optimal</div>
                <div className="text-[15px] font-bold font-mono text-[var(--wt-text)] mt-0.5">
                  {formatMillionRp(runSummary.finalOptimalEquityIdr)}
                </div>
                <div className="text-[11.5px] font-mono font-medium text-emerald-700 dark:text-emerald-300">
                  {formatSignedPct(runSummary.optimalReturnPct)}
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3">
                <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown</div>
                <div className="text-[15px] font-bold font-mono text-rose-700 dark:text-rose-300 mt-0.5">
                  -{runSummary.maxDrawdownPct.toLocaleString('id-ID')}%
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">Kedalaman turun</div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3">
                <div className="text-[11px] text-[var(--wt-muted)]">Skor Gabungan</div>
                <div className="text-[15px] font-bold font-mono text-[var(--wt-blue)] mt-0.5">
                  {runSummary.answeredCount > 0 ? `${runSummary.scores.composite}/100` : 'Belum diuji'}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">
                  {runSummary.answeredCount}/{runSummary.totalCheckpoints} checkpoint
                </div>
              </div>
            </div>

            {runSummary.answeredCount > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 tabular-nums">
                {[
                  { label: 'Pembacaan Arus & Bandar', val: runSummary.scores.flowReading },
                  { label: 'Kepatuhan Regulasi BEI', val: runSummary.scores.regulationCompliance },
                  { label: 'Ketahanan Bias Perilaku', val: runSummary.scores.behaviorDiscipline },
                ].map((axis) => (
                  <div key={axis.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="text-[var(--wt-muted)]">{axis.label}</span>
                      <span className="font-mono font-semibold text-[var(--wt-text)]">
                        {axis.val}/100
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--wt-blue-fill)] transition-all duration-200"
                        style={{ width: `${axis.val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT / BOTTOM DECK (~35% width -> 4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Timeline Playback & Live Session Brief */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="phenomenon-playback-controls"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--wt-text)]">
                Kontrol Lini Masa Pasar
              </span>
              <button
                type="button"
                data-testid="phenomenon-reset-btn"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Ulang
              </button>
            </div>

            {/* Play / Pause / Step / Speed */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="phenomenon-play-toggle"
                onClick={handleTogglePlay}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Jeda
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    {playheadIndex >= activeScenario.sessions.length ? 'Putar Ulang' : 'Putar'}
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="phenomenon-step-back"
                aria-label="Mundur 1 sesi"
                onClick={() => handleStep(-1)}
                disabled={playheadIndex <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Mundur
              </button>

              <button
                type="button"
                data-testid="phenomenon-step-forward"
                aria-label="Maju 1 sesi"
                onClick={() => handleStep(1)}
                disabled={playheadIndex >= activeScenario.sessions.length}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Maju
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                data-testid="phenomenon-speed-toggle"
                onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
                className="inline-flex items-center px-2.5 py-2 rounded-lg border border-[var(--wt-border)] text-[12px] font-mono font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap shrink-0"
              >
                {speedMultiplier}x
              </button>
            </div>

            {/* Session Scrubber Slider with explicit label + unit */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                <label htmlFor="phenomenon-session-slider">Posisi Sesi Aktif</label>
                <span className="font-mono font-semibold text-[var(--wt-text)]">
                  {currentSession.label} ({playheadIndex} dari {activeScenario.sessions.length} sesi)
                </span>
              </div>
              <input
                id="phenomenon-session-slider"
                type="range"
                min={1}
                max={activeScenario.sessions.length}
                step={1}
                value={playheadIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, Number(e.target.value));
                }}
                className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
              />
              <label className="flex items-center gap-2 text-[11.5px] text-[var(--wt-muted)] cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={autoPauseAtCheckpoint}
                  onChange={(e) => setAutoPauseAtCheckpoint(e.target.checked)}
                  className="rounded border-[var(--wt-border)] accent-[var(--wt-blue-fill)]"
                />
                <span>Jeda otomatis saat tiba di titik uji keputusan</span>
              </label>
            </div>

            {/* Current Session Telemetry Box */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-2">
              <p className="text-[12.5px] text-[var(--wt-text)] leading-relaxed">
                {currentSession.eventNote}
              </p>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11.5px] tabular-nums pt-1 border-t border-[var(--wt-border)]">
                <div className="flex justify-between">
                  <span className="text-[var(--wt-muted)]">Bandar Flow</span>
                  <span className="font-mono font-semibold text-violet-700 dark:text-violet-300">
                    {currentSession.bandarAdj > 0 ? `+${currentSession.bandarAdj}` : currentSession.bandarAdj}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--wt-muted)]">Foreign Sesi</span>
                  <span
                    className={`font-mono font-semibold ${
                      currentSession.foreignNetAdj >= 0
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {currentSession.foreignNetAdj >= 0
                      ? `+Rp${currentSession.foreignNetAdj}M`
                      : `-Rp${Math.abs(currentSession.foreignNetAdj)}M`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--wt-muted)]">Foreign Kum.</span>
                  <span className="font-mono font-semibold text-[var(--wt-text)]">
                    {currentSession.foreignCumBillionIdr >= 0
                      ? `+Rp${currentSession.foreignCumBillionIdr}M`
                      : `-Rp${Math.abs(currentSession.foreignCumBillionIdr)}M`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--wt-muted)]">Skor FOMO</span>
                  <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                    {currentSession.retailFomoAdj}/100
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Checkpoint Decision & Real-Time Debrief Card */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="phenomenon-checkpoint-panel"
          >
            <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-blue)]">
                Uji Keputusan Real-Time · Sesi {activeCheckpoint.sessionIndex}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, activeCheckpoint.sessionIndex);
                }}
                className="text-[11px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap shrink-0"
              >
                Lompat ke S{String(activeCheckpoint.sessionIndex).padStart(2, '0')}
              </button>
            </div>

            <div className="space-y-1.5">
              <h4 className="text-[14px] font-semibold text-[var(--wt-text)] leading-snug">
                {activeCheckpoint.title}
              </h4>
              <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
                {activeCheckpoint.prompt}
              </p>
            </div>

            <ul className="space-y-1 text-[11.5px] text-[var(--wt-text)] bg-[var(--wt-bg)]/55 rounded-lg border border-[var(--wt-border)] p-2.5">
              {activeCheckpoint.signalHighlights.map((sig, i) => (
                <li key={i} className="leading-snug">
                  • {sig}
                </li>
              ))}
            </ul>

            {/* 4 Tactical Options */}
            <div className="space-y-2">
              {activeCheckpoint.options.map((opt) => {
                const isSelected = selectedOption?.id === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`phenomenon-option-${opt.id}`}
                    onClick={() =>
                      onSelectDecision(
                        activeScenario.id,
                        activeCheckpoint.id,
                        opt.id,
                        opt.theoryId,
                        opt.outcome === 'optimal'
                      )
                    }
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors space-y-1 ${
                      isSelected
                        ? 'border-[var(--wt-border-active)] bg-[var(--wt-elevated)]/75'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/35 hover:bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-[var(--wt-blue)] pt-0.5 shrink-0">
                        {opt.code}.
                      </span>
                      <span className="text-[12.5px] font-medium text-[var(--wt-text)] leading-snug">
                        {opt.label}
                      </span>
                    </div>
                    <div className="pl-5 text-[11px] text-[var(--wt-muted)]">
                      Target porsi ekuitas: <span className="font-mono">{opt.exposurePct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Immediate Debrief After Selection */}
            {selectedOption && (
              <div
                className={`rounded-lg border p-3 space-y-2 ${
                  OUTCOME_DISPLAY[selectedOption.outcome].borderClass
                } ${OUTCOME_DISPLAY[selectedOption.outcome].bgClass}`}
                data-testid="phenomenon-debrief-box"
              >
                {(() => {
                  const meta = OUTCOME_DISPLAY[selectedOption.outcome];
                  const Icon = meta.Icon;
                  return (
                    <div
                      className={`flex items-center gap-1.5 text-[12.5px] font-semibold ${meta.textClass}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-normal">{selectedOption.biasLabel}</span>
                    </div>
                  );
                })()}
                <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                  {selectedOption.debriefExplanation}
                </p>
                <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">
                  Mekanisme BEI &amp; Mikrostruktur: {selectedOption.regulationOrMicroNote}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {playheadIndex < activeScenario.sessions.length && (
                    <button
                      type="button"
                      onClick={() => setIsPlaying(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[var(--wt-blue-fill)] text-white text-[11.5px] font-medium hover:opacity-95 whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3" />
                      Lanjut Putar Timeline
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenTheory(selectedOption.theoryId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3 h-3 text-[var(--wt-blue)]" />
                    Bedah Teori Terkait
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Linked Theories & Local Reflection Note */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="phenomenon-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Pustaka Teori Terhubung
              </div>
              <div className="space-y-1.5">
                {linkedTheoryCards.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenTheory(item.id)}
                    className="w-full text-left rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/55 px-3 py-2 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[var(--wt-text)] truncate">
                        {item.title}
                      </div>
                      <div className="text-[10.5px] text-[var(--wt-muted)] truncate">
                        {item.code} · {item.domainLabel}
                      </div>
                    </div>
                    <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--wt-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="phenomenon-reflection-textarea"
                  className="text-[12.5px] font-semibold text-[var(--wt-text)]"
                >
                  Catatan Refleksi Pribadi
                </label>
                <span className="text-[11px] text-[var(--wt-muted)]">Tersimpan lokal</span>
              </div>
              <textarea
                id="phenomenon-reflection-textarea"
                data-testid="phenomenon-reflection-input"
                rows={3}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
                placeholder="Catat pelajaran regulasi BEI, sinyal bandar/asing, atau pemicu bias FOMO yang Anda temukan pada eksperimen ini..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
