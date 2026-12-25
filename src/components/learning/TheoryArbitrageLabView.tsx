import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  ARBITRAGE_SCENARIOS,
  computeArbitrageSummary,
  getArbitrageScenarioById,
  type ArbitrageDecisionOutcome,
  type ArbitrageLabLocalState,
  type ArbitrageParams,
  type ArbitrageScenario,
  type ArbitrageVerdict,
} from '../../lib/theoryArbitrageLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryArbitrageLabViewProps {
  localState: ArbitrageLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onChangePlayhead: (scenarioId: string, playheadIndex: number) => void;
  onSelectStep: (scenarioId: string, stepOrder: 1 | 2 | 3 | 4) => void;
  onSelectDecision: (
    scenarioId: string,
    checkpointId: string,
    optionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (scenarioId: string, patch: Partial<ArbitrageParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  ArbitrageDecisionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Presisi Biaya',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Aman',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Tercekik Friksi / Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Ilusi Arbitrase',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  ArbitrageVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  peluang_bersih: {
    label: 'Peluang Spread Bersih Positif',
    desc: 'Celah kotor cukup lebar untuk menutup seluruh biaya, pajak, dan premi risiko.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: TrendingUp,
  },
  impas_friksi: {
    label: 'Efisien / Tercekik Biaya',
    desc: 'Selisih berada di dalam pita tanpa-arbitrase; tidak layak dikejar setelah friksi.',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  jebakan_arb: {
    label: 'Jebakan Ilusi / Limits to Arbitrage',
    desc: 'Risiko eksekusi, waktu tunggu, atau biaya melampaui selisih harga yang terlihat.',
    borderClass: 'border-rose-500/40',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: TrendingDown,
  },
};

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatPct(val: number, decimals = 2): string {
  return `${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatSignedPct(val: number, decimals = 2): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function TheoryArbitrageLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onChangePlayhead,
  onSelectStep,
  onSelectDecision,
  onChangeParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryArbitrageLabViewProps) {
  const [, setCatalogTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCausalPlaying, setIsCausalPlaying] = useState(false);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ARBITRAGE_SCENARIOS;
    const filtered = ARBITRAGE_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : ARBITRAGE_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: ArbitrageScenario = useMemo(
    () => getArbitrageScenarioById(localState.activeScenarioId),
    [localState.activeScenarioId]
  );

  const caseProgress = localState.scenarios[activeScenario.id];
  const playheadIndex = caseProgress?.playheadIndex ?? activeScenario.checkpoints[0].periodIndex;
  const activeStepOrder: 1 | 2 | 3 | 4 = caseProgress?.activeStepOrder ?? 1;
  const visitedOrders = caseProgress?.visitedStepOrders ?? [1];
  const decisions = caseProgress?.decisionsByCheckpointId ?? {};
  const params = caseProgress?.params ?? activeScenario.defaultParams;
  const reflectionNote = caseProgress?.reflectionNote ?? '';

  useEffect(() => {
    setIsPlaying(false);
    setIsCausalPlaying(false);
  }, [activeScenario.id]);

  // Step-by-step causal walkthrough auto-advance
  useEffect(() => {
    if (!isCausalPlaying) return;
    const timer = window.setInterval(() => {
      if (activeStepOrder >= 4) {
        setIsCausalPlaying(false);
        return;
      }
      onSelectStep(activeScenario.id, (activeStepOrder + 1) as 1 | 2 | 3 | 4);
    }, 1850);
    return () => window.clearInterval(timer);
  }, [isCausalPlaying, activeStepOrder, activeScenario.id, onSelectStep]);

  useEffect(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    for (const st of activeScenario.causalSteps) ids.add(st.linkedTheoryId);
    for (const cp of activeScenario.checkpoints) {
      for (const opt of cp.options) ids.add(opt.linkedTheoryId);
    }
    loadPartsForIds([...ids])
      .then(() => setCatalogTick((n) => n + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeScenario]);

  // Auto-advance timer pauses at unanswered checkpoints
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      const nextIdx = playheadIndex + 1;
      if (nextIdx >= activeScenario.timeline.length) {
        setIsPlaying(false);
        return;
      }
      onChangePlayhead(activeScenario.id, nextIdx);
      const hitCp = activeScenario.checkpoints.find((cp) => cp.periodIndex === nextIdx);
      if (hitCp && !decisions[hitCp.id]) {
        setIsPlaying(false);
      }
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, playheadIndex, activeScenario, decisions, onChangePlayhead]);

  const summary = useMemo(
    () => computeArbitrageSummary(activeScenario, playheadIndex, decisions, params),
    [activeScenario, playheadIndex, decisions, params]
  );

  const activeStep =
    activeScenario.causalSteps.find((st) => st.stepOrder === activeStepOrder) ??
    activeScenario.causalSteps[0];
  const stepTheory = getLoadedTheoryById(activeStep.linkedTheoryId);

  const activeCheckpoint = useMemo(() => {
    const exact = activeScenario.checkpoints.find((cp) => cp.periodIndex === playheadIndex);
    if (exact) return exact;
    const passed = activeScenario.checkpoints.filter((cp) => cp.periodIndex <= playheadIndex);
    return passed.length > 0 ? passed[passed.length - 1] : activeScenario.checkpoints[0];
  }, [activeScenario, playheadIndex]);

  const activeCpEval =
    summary.checkpointEvals.find((e) => e.checkpoint.id === activeCheckpoint.id) ??
    summary.checkpointEvals[0];
  const activePoint =
    summary.simulatedTimeline[playheadIndex] ?? summary.simulatedTimeline[0];

  const verdictMeta = VERDICT_META[summary.verdict];
  const VerdictIcon = verdictMeta.Icon;

  // Dual-Panel SVG Geometry
  // Top: Board A Price vs Board B / Parity Price
  // Bottom: Gross Spread Bars (%) vs Effective Cost + Risk Threshold Line (%)
  const svgW = 820;
  const svgH = 370;
  const padL = 62;
  const padR = 58;
  const plotW = svgW - padL - padR;

  const pTop = 28;
  const pBot = 180;
  const sTop = 218;
  const sBot = 330;

  const allPrices = summary.simulatedTimeline.flatMap((d) => [d.boardAPrice, d.boardBPrice]);
  const minP = Math.min(...allPrices) * 0.985;
  const maxP = Math.max(...allPrices) * 1.015;
  const spanP = Math.max(20, maxP - minP);

  const maxSpread = Math.max(
    4,
    summary.currentEffectiveCostPct * 1.35,
    ...summary.simulatedTimeline.map((d) => d.grossSpreadPct)
  ) * 1.1;

  const xForIdx = (idx: number) => padL + (idx / 15) * plotW;
  const yForPrice = (p: number) => pTop + ((maxP - p) / spanP) * (pBot - pTop);
  const yForSpread = (sp: number) => sBot - (Math.max(0, sp) / maxSpread) * (sBot - sTop);

  const lineA = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPrice(d.boardAPrice).toFixed(1)}`)
    .join(' ');
  const lineB = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPrice(d.boardBPrice).toFixed(1)}`)
    .join(' ');

  const costLineY = yForSpread(summary.currentEffectiveCostPct);
  const bandX1 = xForIdx(activeStep.highlightStartIdx) - 10;
  const bandX2 = xForIdx(activeStep.highlightEndIdx) + 10;
  const playX = xForIdx(playheadIndex);

  return (
    <div className="space-y-4" data-testid="arbitrage-lab-view">
      {/* Header & 4-Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--wt-muted)]">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--wt-blue-fill)]" />
              <span>Simulasi Lintas Papan BEI · Hukum Satu Harga &amp; Pita Tanpa-Arbitrase</span>
            </div>
            <h2 className="text-[18px] md:text-[20px] font-semibold tracking-tight text-[var(--wt-text)] leading-snug">
              Lab Arbitrase &amp; Efisiensi Pasar BEI
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed max-w-3xl">
              Bandingkan selisih harga kotor antara papan Reguler (T+2), Tunai (T+0), Negosiasi,
              paritas Waran/HMETD, hingga MTO dan diskon holding. Pahami kapan spread benar-benar
              menguntungkan dan kapan tercekik biaya transaksi serta risiko jeda waktu.
            </p>
          </div>
          <button
            type="button"
            data-testid="arbitrage-reset-btn"
            onClick={() => {
              setIsPlaying(false);
              setIsCausalPlaying(false);
              onResetScenario(activeScenario.id);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap self-start shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulang Skenario
          </button>
        </div>

        {/* 4-Scenario Selector */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          role="listbox"
          aria-label="Pilih skenario arbitrase dan efisiensi pasar BEI"
        >
          {visibleScenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            const scProg = localState.scenarios[sc.id];
            const visitedCnt = scProg?.visitedStepOrders.length ?? 1;
            const ansCnt = Object.keys(scProg?.decisionsByCheckpointId ?? {}).length;
            return (
              <button
                key={sc.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`arbitrage-scenario-${sc.id}`}
                onClick={() => onSelectScenario(sc.id)}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-medium text-[var(--wt-text)]">{sc.difficulty}</span>
                  <span>
                    Peta {visitedCnt}/4 · Aksi {ansCnt}/3
                  </span>
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-1">
                  {sc.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {sc.categoryTag}
                </div>
              </button>
            );
          })}
        </div>

        {/* Gross Illusion vs Net Reality */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Ilusi Spread Kotor di Layar
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.grossIllusionText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Realitas Bersih &amp; Tindakan Kunci
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.netRealityText} {activeScenario.actionSummary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (xl:col-span-7): Causal Map + Cross-Board Comparison + Convergence SVG + Playhead */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Step Causal Map */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat ({activeScenario.marketContext})
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="arbitrage-causal-play-btn"
                  onClick={() => {
                    if (!isCausalPlaying && activeStepOrder >= 4) {
                      onSelectStep(activeScenario.id, 1);
                    }
                    setIsCausalPlaying((p) => !p);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-all whitespace-nowrap shrink-0 ${
                    isCausalPlaying
                      ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)] text-white shadow-sm'
                      : 'border-[var(--wt-blue-fill)]/50 bg-[var(--wt-blue-fill)]/10 text-[var(--wt-blue-fill)] hover:bg-[var(--wt-blue-fill)]/15'
                  }`}
                >
                  {isCausalPlaying ? (
                    <>
                      <Pause className="w-3 h-3" />
                      Hentikan
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      Putar Alur
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={activeStepOrder === 1}
                  onClick={() => {
                    setIsCausalPlaying(false);
                    onSelectStep(
                      activeScenario.id,
                      Math.max(1, activeStepOrder - 1) as 1 | 2 | 3 | 4
                    );
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={activeStepOrder === 4}
                  onClick={() => {
                    setIsCausalPlaying(false);
                    onSelectStep(
                      activeScenario.id,
                      Math.min(4, activeStepOrder + 1) as 1 | 2 | 3 | 4
                    );
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Connected Step-by-Step Glow Pipeline Track */}
            <div className="hidden md:flex items-center px-3 pt-1 pb-0.5" aria-hidden="true">
              {activeScenario.causalSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeStepOrder;
                const isPast = step.stepOrder < activeStepOrder;
                const isConnectorActive = step.stepOrder < activeStepOrder;
                const isCurrentOutgoing = step.stepOrder === activeStepOrder && idx < 3;
                return (
                  <React.Fragment key={`track-${step.id}`}>
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setIsCausalPlaying(false);
                        onSelectStep(activeScenario.id, step.stepOrder);
                      }}
                      className={`relative flex items-center justify-center w-6 h-6 rounded-full border text-[10px] font-semibold tabular-nums transition-all duration-300 shrink-0 ${
                        isActive
                          ? 'wt-causal-beacon border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)] text-white scale-110 shadow-[0_0_12px_rgba(2,132,199,0.55)]'
                          : isPast
                            ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/18 text-[var(--wt-blue-fill)]'
                            : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-muted)]'
                      }`}
                    >
                      {isPast ? <CheckCircle2 className="w-3.5 h-3.5" /> : step.stepOrder}
                    </button>
                    {idx < 3 && (
                      <div className="flex-1 h-[3px] mx-1.5 rounded-full bg-[var(--wt-border)]/70 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ease-out ${
                            isConnectorActive
                              ? 'w-full bg-[var(--wt-blue-fill)] wt-causal-connector-beam'
                              : isCurrentOutgoing
                                ? 'w-1/2 bg-gradient-to-r from-[var(--wt-blue-fill)] to-transparent wt-causal-connector-beam'
                                : 'w-0 bg-[var(--wt-blue-fill)]'
                          }`}
                        />
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {activeScenario.causalSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeStepOrder;
                const isPast = step.stepOrder < activeStepOrder;
                const isVisited = visitedOrders.includes(step.stepOrder);
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`arbitrage-step-${step.stepOrder}`}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => {
                      setIsCausalPlaying(false);
                      onSelectStep(activeScenario.id, step.stepOrder);
                    }}
                    className={`wt-causal-node text-left rounded-lg border p-2.5 space-y-1 ${
                      isActive
                        ? 'wt-causal-node-active bg-[var(--wt-elevated)]/85'
                        : isPast
                          ? 'wt-causal-node-completed bg-[var(--wt-blue-fill)]/[0.06] hover:bg-[var(--wt-elevated)]/55'
                          : isVisited
                            ? 'border-[var(--wt-border)] bg-[var(--wt-bg)]/70 hover:bg-[var(--wt-elevated)]/40'
                            : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/35 hover:bg-[var(--wt-elevated)]/30 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-medium text-[var(--wt-muted)] tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 transition-colors duration-200 ${
                          isActive
                            ? 'text-[var(--wt-blue-fill)] font-semibold'
                            : isPast
                              ? 'text-[var(--wt-blue-fill)]/85 font-medium'
                              : ''
                        }`}
                      >
                        {isPast && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                        0{step.stepOrder} · {step.stageTag}
                      </span>
                      {idx < 3 && (
                        <ArrowRight
                          className={`w-3 h-3 hidden md:inline transition-colors duration-200 ${
                            isActive
                              ? 'text-[var(--wt-blue-fill)] wt-causal-arrow-active'
                              : isPast
                                ? 'text-[var(--wt-blue-fill)]/60'
                                : 'text-[var(--wt-muted)]'
                          }`}
                        />
                      )}
                    </div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                      {step.shortLabel}
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                      <span>
                        H{step.highlightStartIdx + 1}–H{step.highlightEndIdx + 1}
                      </span>
                      {isActive && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--wt-blue-fill)] shadow-[0_0_8px_rgba(2,132,199,0.9)]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div
              key={`${activeScenario.id}-step-${activeStep.stepOrder}`}
              className="wt-causal-detail-enter rounded-lg border border-[var(--wt-blue-fill)]/30 bg-[var(--wt-bg)]/60 p-3.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(2,132,199,0.12)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--wt-blue-fill)] tabular-nums">
                    <span>
                      Tahap 0{activeStep.stepOrder} · {activeStep.stageTag} · H
                      {activeStep.highlightStartIdx + 1}–H{activeStep.highlightEndIdx + 1}
                    </span>
                    <span className="inline-flex items-center gap-1" aria-hidden="true">
                      {[1, 2, 3, 4].map((dot) => (
                        <span
                          key={dot}
                          className={`h-1 rounded-full transition-all duration-300 ${
                            dot === activeStepOrder
                              ? 'w-3.5 bg-[var(--wt-blue-fill)]'
                              : dot < activeStepOrder
                                ? 'w-1.5 bg-[var(--wt-blue-fill)]/55'
                                : 'w-1.5 bg-[var(--wt-border)]'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <h4 className="text-[13.5px] font-semibold text-[var(--wt-text)] leading-snug">
                    {activeStep.title}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTheory(activeStep.linkedTheoryId)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3 h-3 text-[var(--wt-blue-fill)]" />
                  {stepTheory ? stepTheory.code : 'Buka Teori'}
                </button>
              </div>
              <p className="text-[12.5px] text-[var(--wt-text)] leading-relaxed">
                {activeStep.whyItHappens}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--wt-border)] text-[11.5px]">
                <div className="wt-causal-subcard-1 space-y-0.5">
                  <div className="font-semibold text-[var(--wt-text)]">Batas Friksi &amp; Risiko</div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.frictionLimit}
                  </div>
                </div>
                <div className="wt-causal-subcard-2 space-y-0.5">
                  <div className="font-semibold text-amber-700 dark:text-amber-300">
                    Jebakan Perilaku
                  </div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.behavioralTrap}
                  </div>
                </div>
                <div className="wt-causal-subcard-3 space-y-0.5">
                  <div className="font-semibold text-sky-700 dark:text-sky-300">
                    Petunjuk Grafik
                  </div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.visualCue}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Cross-Board Price Comparison Panel (3 boards live at playhead) */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                Perbandingan Harga Lintas Papan (Periode {activePoint.label})
              </h3>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                Biaya Efektif {formatPct(summary.currentEffectiveCostPct, 2)} · Spread Bersih{' '}
                <strong
                  className={
                    summary.currentNetSpreadPct >= 0.8
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : summary.currentNetSpreadPct >= -0.4
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-300'
                  }
                >
                  {formatSignedPct(summary.currentNetSpreadPct, 2)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 tabular-nums">
              {summary.boards.map((b, idx) => (
                <div
                  key={b.boardName}
                  className={`rounded-lg border p-3 space-y-1 ${
                    idx === 0
                      ? 'border-sky-500/40 bg-sky-500/10'
                      : idx === 1
                        ? 'border-[var(--wt-blue-fill)]/50 bg-[var(--wt-elevated)]/55'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/50'
                  }`}
                >
                  <div className="text-[11px] font-medium text-[var(--wt-muted)] truncate">
                    {b.boardName}
                  </div>
                  <div className="text-[18px] font-semibold text-[var(--wt-text)]">
                    {formatRp(b.price)}
                  </div>
                  <div className="text-[10.5px] text-[var(--wt-muted)]">
                    {b.settlementLabel} · Likuiditas {b.liquidityLevel}
                  </div>
                  <div className="text-[11px] font-medium text-[var(--wt-text)] pt-1 border-t border-[var(--wt-border)]/70">
                    {b.refSpreadNote}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Dual-Panel Convergence & No-Arbitrage Band SVG Chart */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Konvergensi Harga &amp; Pita Tanpa-Arbitrase (No-Arbitrage Band)
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                  {activePoint.label} · Kotor {formatPct(activePoint.grossSpreadPct, 2)} vs Ambang
                  Biaya+Risiko {formatPct(activePoint.effectiveCostPct, 2)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-500 inline-block" />
                  {activeScenario.boardALabel.split(' ')[0]}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                  {activeScenario.boardBLabel.split(' ')[0]}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" />
                  Ambang Biaya ({formatPct(summary.currentEffectiveCostPct, 2)})
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[560px] select-none"
                role="img"
                aria-label="Grafik konvergensi dua papan harga dan perbandingan batang spread kotor terhadap garis biaya friksi"
              >
                {/* Highlighted causal step band */}
                <rect
                  x={Math.max(padL, bandX1)}
                  y={pTop}
                  width={Math.max(18, Math.min(svgW - padR, bandX2) - Math.max(padL, bandX1))}
                  height={sBot - pTop}
                  fill="currentColor"
                  stroke="#0284c7"
                  strokeOpacity="0.32"
                  strokeWidth="1"
                  rx="4"
                  className="text-sky-500/12 wt-causal-band-transition wt-causal-band-glow"
                />
                <text
                  x={(Math.max(padL, bandX1) + Math.min(svgW - padR, bandX2)) / 2}
                  y={pTop - 10}
                  textAnchor="middle"
                  className="fill-sky-600 dark:fill-sky-300 text-[10px] font-semibold wt-causal-band-label"
                >
                  Tahap 0{activeStep.stepOrder} · {activeStep.stageTag}
                </text>

                {/* Price Grid */}
                {[0, 0.5, 1].map((frac, idx) => {
                  const pVal = minP + spanP * frac;
                  const yPos = yForPrice(pVal);
                  return (
                    <g key={idx}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={yPos}
                        y2={yPos}
                        stroke="currentColor"
                        className="text-[var(--wt-border)]"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={padL - 8}
                        y={yPos + 4}
                        textAnchor="end"
                        className="fill-[var(--wt-muted)] text-[10px] tabular-nums"
                      >
                        {Math.round(pVal).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Board A & B Price Curves */}
                <polyline fill="none" stroke="#0ea5e9" strokeWidth="2.4" points={lineA} />
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.4"
                  strokeDasharray="5 3"
                  points={lineB}
                />

                {/* Divider Label */}
                <text x={padL} y={204} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  Spread Kotor (%) vs Garis Ambang Biaya + Risiko (%)
                </text>

                {/* Spread Bars */}
                {summary.simulatedTimeline.map((pt, i) => {
                  const aboveCost = pt.grossSpreadPct >= pt.effectiveCostPct;
                  const barTop = yForSpread(pt.grossSpreadPct);
                  const barH = Math.max(2, sBot - barTop);
                  return (
                    <rect
                      key={`sp-${pt.periodIndex}`}
                      x={xForIdx(i) - 9}
                      y={barTop}
                      width="18"
                      height={barH}
                      rx="2"
                      fill={aboveCost ? '#10b981' : '#94a3b8'}
                      fillOpacity={i === playheadIndex ? 0.85 : 0.45}
                    />
                  );
                })}

                {/* Friction + Risk Threshold Line */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={costLineY}
                  y2={costLineY}
                  stroke="#f43f5e"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
                <text
                  x={svgW - padR + 6}
                  y={costLineY + 3}
                  className="fill-rose-600 dark:fill-rose-300 text-[9.5px] font-semibold tabular-nums"
                >
                  {formatPct(summary.currentEffectiveCostPct, 2)}
                </text>

                {/* Spread Axis Left */}
                <text x={padL - 8} y={sTop + 8} textAnchor="end" className="fill-[var(--wt-muted)] text-[9.5px] tabular-nums">
                  {formatPct(maxSpread, 1)}
                </text>
                <text x={padL - 8} y={sBot} textAnchor="end" className="fill-[var(--wt-muted)] text-[9.5px] tabular-nums">
                  0%
                </text>

                {/* Checkpoint Vertical Markers K1..K3 */}
                {activeScenario.checkpoints.map((cp) => {
                  const cx = xForIdx(cp.periodIndex);
                  const isAnswered = Boolean(decisions[cp.id]);
                  const isHere = activeCheckpoint.id === cp.id;
                  return (
                    <g key={cp.id}>
                      <line
                        x1={cx}
                        x2={cx}
                        y1={pTop}
                        y2={sBot}
                        stroke={isAnswered ? '#10b981' : '#f59e0b'}
                        strokeWidth={isHere ? '1.8' : '1.2'}
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />
                      <text
                        x={cx}
                        y={sBot + 15}
                        textAnchor="middle"
                        className={`text-[10px] font-semibold tabular-nums ${
                          isAnswered
                            ? 'fill-emerald-600 dark:fill-emerald-300'
                            : 'fill-amber-600 dark:fill-amber-300'
                        }`}
                      >
                        {cp.code}
                      </text>
                    </g>
                  );
                })}

                {/* Live Playhead Cursor */}
                <line x1={playX} x2={playX} y1={pTop} y2={sBot} stroke="#0284c7" strokeWidth="2" />
                <circle cx={playX} cy={yForPrice(activePoint.boardAPrice)} r="4" fill="#0ea5e9" />
                <circle cx={playX} cy={yForPrice(activePoint.boardBPrice)} r="4" fill="#10b981" />

                {/* X-axis Labels */}
                {summary.simulatedTimeline.map((pt, i) =>
                  i % 3 === 0 || i === 15 ? (
                    <text
                      key={`lbl-${pt.periodIndex}`}
                      x={xForIdx(i)}
                      y={svgH - 10}
                      textAnchor="middle"
                      className="fill-[var(--wt-muted)] text-[10px] tabular-nums"
                    >
                      {pt.label}
                    </text>
                  ) : null
                )}
              </svg>
            </div>

            {/* Real-Time Playhead Controls */}
            <div className="pt-3 border-t border-[var(--wt-border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="arbitrage-play-btn"
                    onClick={() => {
                      if (!isPlaying && playheadIndex >= 15) {
                        onChangePlayhead(activeScenario.id, 0);
                      }
                      setIsPlaying((p) => !p);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        Jeda
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        Putar Simulasi
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={playheadIndex <= 0}
                    onClick={() => {
                      setIsPlaying(false);
                      onChangePlayhead(activeScenario.id, Math.max(0, playheadIndex - 1));
                    }}
                    className="inline-flex items-center justify-center px-2 py-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40 whitespace-nowrap shrink-0"
                    aria-label="Mundur satu periode"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={playheadIndex >= 15}
                    onClick={() => {
                      setIsPlaying(false);
                      onChangePlayhead(activeScenario.id, Math.min(15, playheadIndex + 1));
                    }}
                    className="inline-flex items-center justify-center px-2 py-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40 whitespace-nowrap shrink-0"
                    aria-label="Maju satu periode"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {activeScenario.checkpoints.map((cp) => {
                    const isAnswered = Boolean(decisions[cp.id]);
                    const isSelected = activeCheckpoint.id === cp.id;
                    return (
                      <button
                        key={cp.id}
                        type="button"
                        data-testid={`arbitrage-jump-${cp.code}`}
                        onClick={() => {
                          setIsPlaying(false);
                          onChangePlayhead(activeScenario.id, cp.periodIndex);
                        }}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                          isSelected
                            ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)] text-[var(--wt-text)]'
                            : isAnswered
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/50 text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                        }`}
                      >
                        {cp.code} · H{cp.periodIndex + 1}
                        {isAnswered ? ' ✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--wt-muted)] tabular-nums">
                  <span>Geser Garis Waktu Konvergensi</span>
                  <span>
                    {activePoint.label}
                    {activePoint.eventTag ? ` · ${activePoint.eventTag}` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="arbitrage-playhead-slider"
                  min={0}
                  max={15}
                  step={1}
                  value={playheadIndex}
                  onChange={(e) => {
                    setIsPlaying(false);
                    onChangePlayhead(activeScenario.id, Number(e.target.value));
                  }}
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>
            </div>
          </section>

          {/* Cumulative Decision Run Summary */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Ringkasan Uji Keputusan ({summary.answeredCount}/3 Titik Kritis)
              </h3>
              <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                Selisih Disiplin +{formatPct(summary.disciplineEdgePct, 2)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px] tabular-nums">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3">
                <div className="text-[11px] text-[var(--wt-muted)]">Hasil Pilihan Anda</div>
                <div className="text-[16px] font-semibold text-[var(--wt-text)]">
                  {formatSignedPct(summary.playerNetReturnPct, 2)}
                </div>
              </div>
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3">
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                  Jalur Optimal (Disiplin)
                </div>
                <div className="text-[16px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {formatSignedPct(summary.optimalNetReturnPct, 2)}
                </div>
              </div>
              <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3">
                <div className="text-[11px] text-rose-700 dark:text-rose-300">
                  Jalur Terjebak Ilusi
                </div>
                <div className="text-[16px] font-semibold text-rose-700 dark:text-rose-300">
                  {formatSignedPct(summary.trapNetReturnPct, 2)}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT ZONE (xl:col-span-5): Efficiency Verdict + 2 Stress Sliders + Real-Time Checkpoints + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Efficiency Verdict */}
          <section
            data-testid="arbitrage-verdict-card"
            className={`rounded-xl border p-4 space-y-3 ${verdictMeta.borderClass} ${verdictMeta.bgClass}`}
          >
            <div className="flex items-start gap-2.5">
              <VerdictIcon className={`w-5 h-5 mt-0.5 shrink-0 ${verdictMeta.textClass}`} />
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Vonis Efisiensi &amp; Kelayakan Arbitrase
                </div>
                <h3 className={`text-[15px] font-semibold leading-snug ${verdictMeta.textClass}`}>
                  {verdictMeta.label}
                </h3>
                <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                  {verdictMeta.desc}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--wt-border)]/70 tabular-nums text-[11.5px]">
              <div>
                <div className="text-[var(--wt-muted)]">Spread Kotor</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {formatPct(summary.currentGrossSpreadPct, 2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Spread Bersih</div>
                <div className={`font-semibold ${verdictMeta.textClass}`}>
                  {formatSignedPct(summary.currentNetSpreadPct, 2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Skor Efisiensi</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {summary.efficiencyScore}/100
                </div>
              </div>
            </div>
          </section>

          {/* 2 Labeled Stress Sliders */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Uji Stres Biaya Friksi &amp; Risiko Eksekusi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onChangeParams(activeScenario.id, activeScenario.defaultParams)}
                className="text-[11px] font-medium text-[var(--wt-blue-fill)] hover:underline whitespace-nowrap shrink-0"
              >
                Reset Slider
              </button>
            </div>

            <div className="space-y-3.5">
              <label className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[var(--wt-text)]">
                    Total Friksi (Fee + Pajak + Spread + T+2)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {formatPct(params.totalFrictionPct, 2)}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="arbitrage-slider-friction"
                  min={0.2}
                  max={3.0}
                  step={0.05}
                  value={params.totalFrictionPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      totalFrictionPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>0,20% (Institusi)</span>
                  <span>1,15% (Ritel BEI)</span>
                  <span>3,00% (Tipis/Mahal)</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[var(--wt-text)]">
                    Risiko Gagal / Jeda Konvergensi (%)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {params.executionRiskPct}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="arbitrage-slider-risk"
                  min={0}
                  max={100}
                  step={2}
                  value={params.executionRiskPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      executionRiskPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>0% (Pasti Cepat)</span>
                  <span>50% (Jeda Sedang)</span>
                  <span>100% (Batal / Stagnan)</span>
                </div>
              </label>
            </div>
          </section>

          {/* Active Real-Time Checkpoint Card */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-[var(--wt-blue-fill)] tabular-nums">
                Titik Kritis {activeCheckpoint.code} · H{activeCheckpoint.periodIndex + 1}
              </div>
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)] leading-snug">
                {activeCheckpoint.headline}
              </h3>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                {activeCheckpoint.boardSituationNote}
              </p>
            </div>

            <div className="space-y-2">
              {activeCheckpoint.options.map((opt) => {
                const isSelected = activeCpEval.selectedOption?.id === opt.id;
                const meta = OUTCOME_META[opt.outcome];
                const Icon = meta.Icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`arbitrage-opt-${activeCheckpoint.code}-${opt.code}`}
                    onClick={() =>
                      onSelectDecision(
                        activeScenario.id,
                        activeCheckpoint.id,
                        opt.id,
                        opt.linkedTheoryId,
                        opt.outcome === 'optimal' || opt.outcome === 'prudent'
                      )
                    }
                    className={`w-full text-left rounded-lg border p-3 transition-colors space-y-1 ${
                      isSelected
                        ? `${meta.borderClass} ${meta.bgClass}`
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                        {opt.code}. {opt.label}
                      </span>
                      {isSelected && (
                        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.textClass}`} />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--wt-muted)] tabular-nums">
                      <span>{opt.styleTag}</span>
                      {isSelected && activeCpEval.effectiveReturnPct !== null && (
                        <span className={`font-semibold ${meta.textClass}`}>
                          {meta.label} · {formatSignedPct(activeCpEval.effectiveReturnPct, 2)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Instant Diagnostic Feedback */}
            {activeCpEval.selectedOption && (() => {
              const sel = activeCpEval.selectedOption;
              const meta = OUTCOME_META[sel.outcome];
              const SelIcon = meta.Icon;
              const th = getLoadedTheoryById(sel.linkedTheoryId);
              return (
                <div
                  className={`rounded-lg border p-3 space-y-2 ${meta.borderClass} ${meta.bgClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                      <SelIcon className={`w-4 h-4 ${meta.textClass}`} />
                      Diagnosis Pilihan {sel.code}: {meta.label}
                    </span>
                    <span className="text-[11px] font-semibold text-[var(--wt-text)] tabular-nums">
                      Skor {sel.disciplineScore}/100
                    </span>
                  </div>
                  <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                    {sel.whyOutcomeOccurs}
                  </p>
                  <div className="text-[11.5px] text-[var(--wt-text)] pt-1.5 border-t border-[var(--wt-border)]/70 leading-relaxed">
                    <strong>Aturan Playbook:</strong> {sel.playbookRule}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                      Dampak bersih {formatSignedPct(activeCpEval.effectiveReturnPct ?? 0, 2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenTheory(sel.linkedTheoryId)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue-fill)] hover:underline whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3 h-3" />
                      {th ? th.code : 'Teori Terkait'}
                    </button>
                  </div>
                </div>
              );
            })()}
          </section>

          {/* Why Summary & Related Theories */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2.5">
            <h3 className="text-[13px] font-semibold text-[var(--wt-text)]">
              Mengapa Terjadi &amp; Pustaka Teori Terkait
            </h3>
            <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
              {activeScenario.whySummary}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {activeScenario.relatedTheoryIds.map((tid) => {
                const th = getLoadedTheoryById(tid);
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onOpenTheory(tid)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-3 h-3 text-[var(--wt-blue-fill)]" />
                    {th ? `${th.code} · ${th.title.slice(0, 26)}` : tid}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Local Reflection Note */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="arbitrage-reflection-input"
                className="text-[13px] font-semibold text-[var(--wt-text)]"
              >
                Catatan Refleksi Pribadi (Lokal Browser)
              </label>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id="arbitrage-reflection-input"
              data-testid="arbitrage-reflection-input"
              maxLength={400}
              rows={3}
              value={reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat batas biaya broker + pajak Anda sendiri serta syarat katalis sebelum mengambil celah lintas papan..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:border-[var(--wt-blue-fill)]"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
