import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gauge,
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
  CYCLICAL_VALUATION_SCENARIOS,
  computeCyclicalValuationSummary,
  getCyclicalScenarioById,
  type CyclicalDecisionOutcome,
  type CyclicalValuationLabLocalState,
  type CyclicalValuationParams,
  type CyclicalValuationScenario,
  type CyclicalVerdict,
} from '../../lib/theoryCyclicalValuationLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryCyclicalValuationLabViewProps {
  localState: CyclicalValuationLabLocalState;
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
  onChangeParams: (scenarioId: string, patch: Partial<CyclicalValuationParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  CyclicalDecisionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Paham Paradoks Siklus',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Berbasis Data',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Bias Indikator / Prematur',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Terjebak PE Murah / Puncak Siklus',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  CyclicalVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  diskon_siklus_nyata: {
    label: 'Diskon Siklus Nyata (Cek Neraca)',
    desc: 'P/BV berada di batas bawah historis relatif terhadap nilai wajar; ideal untuk riset akumulasi kontrarian.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: TrendingUp,
  },
  area_netral_uji_roe: {
    label: 'Area Tengah · Uji ROE vs Biaya Modal',
    desc: 'Valuasi berada di tengah pita; arah berikutnya sangat ditentukan tren laba dan biaya modal (CoE).',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  jebakan_pe_murah: {
    label: 'Waspada Jebakan PE Murah / PBV Puncak',
    desc: 'Laba yang memuncak menekan P/E agar terlihat murah, padahal P/BV sudah mahal di atas band historis.',
    borderClass: 'border-rose-500/40',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: TrendingDown,
  },
};

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatX(val: number, decimals = 2): string {
  return `${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}x`;
}

function formatSignedPct(val: number, decimals = 1): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function TheoryCyclicalValuationLabView({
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
}: TheoryCyclicalValuationLabViewProps) {
  const [, setCatalogTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCausalPlaying, setIsCausalPlaying] = useState(false);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CYCLICAL_VALUATION_SCENARIOS;
    const filtered = CYCLICAL_VALUATION_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : CYCLICAL_VALUATION_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: CyclicalValuationScenario = useMemo(
    () => getCyclicalScenarioById(localState.activeScenarioId),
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

  // Auto-advance playhead pauses at unanswered checkpoints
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
    }, 680);
    return () => window.clearInterval(timer);
  }, [isPlaying, playheadIndex, activeScenario, decisions, onChangePlayhead]);

  const summary = useMemo(
    () =>
      computeCyclicalValuationSummary(
        activeScenario,
        playheadIndex,
        decisions,
        params
      ),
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

  // Dual-Panel Historical PE Band vs PBV Band SVG Geometry
  const svgW = 820;
  const svgH = 390;
  const padL = 62;
  const padR = 62;
  const plotW = svgW - padL - padR;

  const peTop = 28;
  const peBot = 174;
  const pbTop = 216;
  const pbBot = 348;

  const allPes = [
    activeScenario.peBand.lowBand,
    activeScenario.peBand.highBand,
    ...summary.simulatedTimeline.map((d) => Math.min(d.peRatio, activeScenario.peBand.highBand * 1.9)),
  ];
  const minPe = Math.max(0, Math.min(...allPes) * 0.8);
  const maxPe = Math.max(...allPes) * 1.08;
  const spanPe = Math.max(4, maxPe - minPe);

  const allPbvs = [
    activeScenario.pbvBand.lowBand,
    activeScenario.pbvBand.highBand,
    ...summary.simulatedTimeline.flatMap((d) => [d.pbvRatio, Math.min(d.fairPbvGordon, 3.6)]),
  ];
  const minPb = Math.max(0, Math.min(...allPbvs) * 0.85);
  const maxPb = Math.max(...allPbvs) * 1.08;
  const spanPb = Math.max(0.4, maxPb - minPb);

  const xForIdx = (idx: number) => padL + (idx / 15) * plotW;
  const yForPe = (v: number) =>
    peTop + ((maxPe - Math.min(maxPe, Math.max(minPe, v))) / spanPe) * (peBot - peTop);
  const yForPb = (v: number) =>
    pbTop + ((maxPb - Math.min(maxPb, Math.max(minPb, v))) / spanPb) * (pbBot - pbTop);

  const peLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPe(d.peRatio).toFixed(1)}`)
    .join(' ');
  const pbLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPb(d.pbvRatio).toFixed(1)}`)
    .join(' ');
  const fairPbLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPb(d.fairPbvGordon).toFixed(1)}`)
    .join(' ');

  const bandX1 = xForIdx(activeStep.highlightStartIdx) - 10;
  const bandX2 = xForIdx(activeStep.highlightEndIdx) + 10;
  const playX = xForIdx(playheadIndex);

  return (
    <div className="space-y-4" data-testid="cyclical-valuation-lab-view">
      {/* Header & 4-Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--wt-muted)]">
              <Gauge className="w-3.5 h-3.5 text-[var(--wt-blue-fill)]" />
              <span>Simulasi Paradoks Valuasi · P/E Band vs P/BV Band Historis</span>
            </div>
            <h2 className="text-[18px] md:text-[20px] font-semibold tracking-tight text-[var(--wt-text)] leading-snug">
              Lab Valuasi Siklikal &amp; Jebakan PE vs PBV Band
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed max-w-3xl">
              Pahami mengapa saham komoditas sering tampak super murah di rasio P/E tepat di puncak
              harga, namun tampak mahal di dasar siklus. Bandingkan pita historis P/E vs P/BV serta
              nilai wajar Gordon P/B terhadap biaya modal (CoE) secara waktu nyata.
            </p>
          </div>
          <button
            type="button"
            data-testid="cyclical-reset-btn"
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
          aria-label="Pilih skenario jebakan valuasi siklikal PE vs PBV"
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
                data-testid={`cyclical-scenario-${sc.id}`}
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

        {/* PE Illusion vs PBV Reality */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Ilusi Angka PE / Diskon di Layar
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.peIllusionText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Realitas PBV Band &amp; Tindakan Kunci
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.pbvRealityText} {activeScenario.actionSummary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (xl:col-span-7): Causal Map + PE vs PBV Band Chart + Comparison Cards + Summary */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Step Causal Map with Step-by-Step Glow */}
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
                  data-testid="cyclical-causal-play-btn"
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
                const isCurrentOutgoing = step.stepOrder === activeStepOrder && idx < 3;
                return (
                  <React.Fragment key={`cyc-track-${step.id}`}>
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
                            isPast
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
                    data-testid={`cyclical-step-${step.stepOrder}`}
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
                  <div className="font-semibold text-[var(--wt-text)]">Paradoks Multiples</div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.multipleParadox}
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

          {/* Dual-Panel Historical PE vs PBV Band Comparison SVG Chart */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Perbandingan Historis P/E Band vs P/BV Band
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                  {activePoint.label} · Harga {formatRp(summary.currentPrice)} · BVPS{' '}
                  {formatRp(activePoint.bookValuePerShare)} · EPS Disesuaikan{' '}
                  {formatRp(activePoint.adjustedEps)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block" />
                  P/E Aktual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-500 inline-block" />
                  P/BV Aktual
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                  Gordon P/B Wajar
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[560px] select-none"
                role="img"
                aria-label="Perbandingan pita historis PE band di panel atas dan PBV band bersama kurva Gordon PB wajar di panel bawah"
              >
                {/* Highlighted causal step band */}
                <rect
                  x={Math.max(padL, bandX1)}
                  y={peTop}
                  width={Math.max(18, Math.min(svgW - padR, bandX2) - Math.max(padL, bandX1))}
                  height={pbBot - peTop}
                  fill="currentColor"
                  stroke="#0284c7"
                  strokeOpacity="0.32"
                  strokeWidth="1"
                  rx="4"
                  className="text-sky-500/12 wt-causal-band-transition wt-causal-band-glow"
                />
                <text
                  x={(Math.max(padL, bandX1) + Math.min(svgW - padR, bandX2)) / 2}
                  y={peTop - 10}
                  textAnchor="middle"
                  className="fill-sky-600 dark:fill-sky-300 text-[10px] font-semibold wt-causal-band-label"
                >
                  Tahap 0{activeStep.stepOrder} · {activeStep.stageTag}
                </text>

                {/* TOP: PE Historical Band */}
                <rect
                  x={padL}
                  y={yForPe(activeScenario.peBand.highBand)}
                  width={plotW}
                  height={Math.max(
                    4,
                    yForPe(activeScenario.peBand.lowBand) -
                      yForPe(activeScenario.peBand.highBand)
                  )}
                  fill="#f59e0b"
                  fillOpacity="0.08"
                />
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPe(activeScenario.peBand.highBand)}
                  y2={yForPe(activeScenario.peBand.highBand)}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  strokeOpacity="0.65"
                />
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPe(activeScenario.peBand.mean)}
                  y2={yForPe(activeScenario.peBand.mean)}
                  stroke="#64748b"
                  strokeDasharray="3 4"
                  strokeOpacity="0.7"
                />
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPe(activeScenario.peBand.lowBand)}
                  y2={yForPe(activeScenario.peBand.lowBand)}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeOpacity="0.65"
                />
                <text
                  x={padL - 8}
                  y={yForPe(activeScenario.peBand.highBand) + 3}
                  textAnchor="end"
                  className="fill-rose-600 dark:fill-rose-300 text-[9px] tabular-nums"
                >
                  {formatX(activeScenario.peBand.highBand, 1)}
                </text>
                <text
                  x={padL - 8}
                  y={yForPe(activeScenario.peBand.mean) + 3}
                  textAnchor="end"
                  className="fill-[var(--wt-muted)] text-[9px] tabular-nums"
                >
                  {formatX(activeScenario.peBand.mean, 1)}
                </text>
                <text
                  x={padL - 8}
                  y={yForPe(activeScenario.peBand.lowBand) + 3}
                  textAnchor="end"
                  className="fill-emerald-600 dark:fill-emerald-300 text-[9px] tabular-nums"
                >
                  {formatX(activeScenario.peBand.lowBand, 1)}
                </text>
                <text x={svgW - padR + 6} y={peTop + 10} className="fill-amber-600 dark:fill-amber-300 text-[9.5px] font-semibold">
                  P/E Band
                </text>

                <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" points={peLine} />

                {/* Divider Label */}
                <text x={padL} y={201} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  P/BV Band Historis (−1 SD / Rata-Rata / +1 SD) vs Gordon P/B Wajar
                </text>

                {/* BOTTOM: PBV Historical Band */}
                <rect
                  x={padL}
                  y={yForPb(activeScenario.pbvBand.highBand)}
                  width={plotW}
                  height={Math.max(
                    4,
                    yForPb(activeScenario.pbvBand.lowBand) -
                      yForPb(activeScenario.pbvBand.highBand)
                  )}
                  fill="#0ea5e9"
                  fillOpacity="0.08"
                />
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPb(activeScenario.pbvBand.highBand)}
                  y2={yForPb(activeScenario.pbvBand.highBand)}
                  stroke="#f43f5e"
                  strokeDasharray="4 4"
                  strokeOpacity="0.65"
                />
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPb(activeScenario.pbvBand.mean)}
                  y2={yForPb(activeScenario.pbvBand.mean)}
                  stroke="#64748b"
                  strokeDasharray="3 4"
                  strokeOpacity="0.7"
                />
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPb(activeScenario.pbvBand.lowBand)}
                  y2={yForPb(activeScenario.pbvBand.lowBand)}
                  stroke="#10b981"
                  strokeDasharray="4 4"
                  strokeOpacity="0.65"
                />
                <text
                  x={padL - 8}
                  y={yForPb(activeScenario.pbvBand.highBand) + 3}
                  textAnchor="end"
                  className="fill-rose-600 dark:fill-rose-300 text-[9px] tabular-nums"
                >
                  {formatX(activeScenario.pbvBand.highBand, 2)}
                </text>
                <text
                  x={padL - 8}
                  y={yForPb(activeScenario.pbvBand.mean) + 3}
                  textAnchor="end"
                  className="fill-[var(--wt-muted)] text-[9px] tabular-nums"
                >
                  {formatX(activeScenario.pbvBand.mean, 2)}
                </text>
                <text
                  x={padL - 8}
                  y={yForPb(activeScenario.pbvBand.lowBand) + 3}
                  textAnchor="end"
                  className="fill-emerald-600 dark:fill-emerald-300 text-[9px] tabular-nums"
                >
                  {formatX(activeScenario.pbvBand.lowBand, 2)}
                </text>
                <text x={svgW - padR + 6} y={pbTop + 10} className="fill-sky-600 dark:fill-sky-300 text-[9.5px] font-semibold">
                  P/BV Band
                </text>

                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2"
                  strokeDasharray="5 3"
                  points={fairPbLine}
                />
                <polyline fill="none" stroke="#0ea5e9" strokeWidth="2.6" points={pbLine} />

                {/* Checkpoint Vertical Markers */}
                {activeScenario.checkpoints.map((cp) => {
                  const cx = xForIdx(cp.periodIndex);
                  const isAnswered = Boolean(decisions[cp.id]);
                  const isHere = activeCheckpoint.id === cp.id;
                  return (
                    <g key={cp.id}>
                      <line
                        x1={cx}
                        x2={cx}
                        y1={peTop}
                        y2={pbBot}
                        stroke={isAnswered ? '#10b981' : '#f59e0b'}
                        strokeWidth={isHere ? '1.8' : '1.2'}
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />
                      <text
                        x={cx}
                        y={pbBot + 16}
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
                <line x1={playX} x2={playX} y1={peTop} y2={pbBot} stroke="#0284c7" strokeWidth="2" />
                <circle cx={playX} cy={yForPe(activePoint.peRatio)} r="4" fill="#f59e0b" />
                <circle cx={playX} cy={yForPb(activePoint.pbvRatio)} r="4" fill="#0ea5e9" />
                <circle cx={playX} cy={yForPb(activePoint.fairPbvGordon)} r="3.5" fill="#10b981" />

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

            {/* 3 Side-by-Side PE vs PBV Signal Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--wt-border)] tabular-nums text-[12px]">
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-0.5">
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  P/E Saat Ini (Mean {formatX(activeScenario.peBand.mean, 1)})
                </div>
                <div className="text-[16px] font-semibold text-amber-700 dark:text-amber-300">
                  {formatX(summary.currentPe, 2)}
                </div>
                <div className="text-[10.5px] text-[var(--wt-text)]">{summary.pePositionLabel}</div>
              </div>
              <div className="rounded-lg border border-sky-500/35 bg-sky-500/10 p-2.5 space-y-0.5">
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  P/BV Saat Ini (Mean {formatX(activeScenario.pbvBand.mean, 2)})
                </div>
                <div className="text-[16px] font-semibold text-sky-700 dark:text-sky-300">
                  {formatX(summary.currentPbv, 2)}
                </div>
                <div className="text-[10.5px] text-[var(--wt-text)]">
                  {summary.pbvPositionLabel}
                </div>
              </div>
              <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-2.5 space-y-0.5">
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  ROE vs CoE ({params.costOfEquityPct.toFixed(1)}%)
                </div>
                <div className="text-[16px] font-semibold text-emerald-700 dark:text-emerald-300">
                  {summary.currentRoePct.toFixed(1)}%
                </div>
                <div className="text-[10.5px] text-[var(--wt-text)]">
                  Gordon P/B Wajar {formatX(summary.currentFairPbv, 2)}
                </div>
              </div>
            </div>

            {/* Real-Time Playhead Controls */}
            <div className="pt-3 border-t border-[var(--wt-border)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="cyclical-play-btn"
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
                        data-testid={`cyclical-jump-${cp.code}`}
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
                  <span>Geser Garis Waktu Siklus Valuasi</span>
                  <span>
                    {activePoint.label} · {activePoint.cycleTag}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="cyclical-playhead-slider"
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
                Keunggulan Disiplin {formatSignedPct(summary.disciplineEdgePct, 2)}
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
                  Jalur Terjebak PE Murah
                </div>
                <div className="text-[16px] font-semibold text-rose-700 dark:text-rose-300">
                  {formatSignedPct(summary.trapNetReturnPct, 2)}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT ZONE (xl:col-span-5): Verdict + 2 Stress Sliders + Real-Time Checkpoints + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Verdict */}
          <section
            data-testid="cyclical-verdict-card"
            className={`rounded-xl border p-4 space-y-3 ${verdictMeta.borderClass} ${verdictMeta.bgClass}`}
          >
            <div className="flex items-start gap-2.5">
              <VerdictIcon className={`w-5 h-5 mt-0.5 shrink-0 ${verdictMeta.textClass}`} />
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Vonis Valuasi Siklikal ({activePoint.label})
                </div>
                <h3 className={`text-[15px] font-semibold leading-snug ${verdictMeta.textClass}`}>
                  {verdictMeta.label}
                </h3>
                <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                  {verdictMeta.desc}
                </p>
                {summary.paradoxDetected && (
                  <p className="text-[11.5px] font-medium text-[var(--wt-blue-fill)] pt-0.5">
                    {summary.paradoxExplanation}
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--wt-border)]/70 tabular-nums text-[11.5px]">
              <div>
                <div className="text-[var(--wt-muted)]">P/E vs P/BV</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {formatX(summary.currentPe, 1)} / {formatX(summary.currentPbv, 2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Gordon Wajar</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {formatX(summary.currentFairPbv, 2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Skor Risiko</div>
                <div className={`font-semibold ${verdictMeta.textClass}`}>
                  {summary.riskScore}/100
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
                  Uji Stres Laba Siklus &amp; Biaya Modal (CoE)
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
                    Siklus Harga Komoditas / EPS (%)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {formatSignedPct(params.earningsCyclePct, 0)}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="cyclical-slider-cycle"
                  min={-50}
                  max={50}
                  step={5}
                  value={params.earningsCyclePct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      earningsCyclePct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>−50% (Resesi Laba)</span>
                  <span>0% (Normal)</span>
                  <span>+50% (Boom Puncak)</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[var(--wt-text)]">
                    Suku Bunga / Biaya Modal Ekuitas (%)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {params.costOfEquityPct.toFixed(1)}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="cyclical-slider-coe"
                  min={6}
                  max={14}
                  step={0.5}
                  value={params.costOfEquityPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      costOfEquityPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>6,0% (Bunga Rendah)</span>
                  <span>10,0% (Normal)</span>
                  <span>14,0% (Ketat)</span>
                </div>
              </label>
            </div>
          </section>

          {/* Real-Time Decision Checkpoint Card */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-1">
              <div className="text-[11px] font-medium text-[var(--wt-blue-fill)] tabular-nums">
                Titik Kritis {activeCheckpoint.code} · H{activeCheckpoint.periodIndex + 1}
              </div>
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)] leading-snug">
                {activeCheckpoint.headline}
              </h3>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                {activeCheckpoint.valuationNote}
              </p>
            </div>

            <div className="space-y-2">
              {activeCheckpoint.options.map((opt) => {
                const isSelected = activeCpEval.selectedOption?.id === opt.id;
                const meta = OUTCOME_META[opt.outcome];
                const Icon = meta.Icon;
                const optTheory = getLoadedTheoryById(opt.linkedTheoryId);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`cyclical-option-${opt.id}`}
                    onClick={() =>
                      onSelectDecision(
                        activeScenario.id,
                        activeCheckpoint.id,
                        opt.id,
                        opt.linkedTheoryId,
                        opt.outcome === 'optimal' || opt.outcome === 'prudent'
                      )
                    }
                    className={`w-full text-left rounded-lg border p-3 transition-all space-y-1.5 ${
                      isSelected
                        ? `${meta.borderClass} ${meta.bgClass}`
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`inline-flex items-center justify-center w-5 h-5 rounded-md text-[11px] font-semibold shrink-0 mt-0.5 ${
                          isSelected
                            ? 'bg-[var(--wt-blue-fill)] text-white'
                            : 'border border-[var(--wt-border)] text-[var(--wt-muted)]'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="text-[12px] font-medium text-[var(--wt-text)] leading-snug flex-1">
                        {opt.actionText}
                      </span>
                      {isSelected && <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.textClass}`} />}
                    </div>

                    {isSelected && (
                      <div className="pl-7 space-y-1.5 text-[11.5px]">
                        <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span className={`font-semibold ${meta.textClass}`}>
                            Dampak{' '}
                            {formatSignedPct(
                              activeCpEval.effectiveReturnPct ?? opt.baseReturnPct,
                              2
                            )}{' '}
                            · Disiplin {opt.disciplineScore}/100
                          </span>
                        </div>
                        <p className="text-[var(--wt-text)] leading-relaxed">{opt.diagnosis}</p>
                        <p className="text-[var(--wt-muted)] leading-relaxed">
                          <strong className="text-[var(--wt-text)]">Aturan Eksekusi:</strong>{' '}
                          {opt.playbookRule}
                        </p>
                        {optTheory && (
                          <span
                            role="link"
                            tabIndex={0}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTheory(opt.linkedTheoryId);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                e.stopPropagation();
                                onOpenTheory(opt.linkedTheoryId);
                              }
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue-fill)] hover:underline cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                            Pelajari {optTheory.code} · {optTheory.title}
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Related Theories & Reflection */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-2">
              <div className="text-[12px] font-semibold text-[var(--wt-text)]">
                Teori Terkait di Hub
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeScenario.relatedTheoryIds.map((tid) => {
                  const t = getLoadedTheoryById(tid);
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onOpenTheory(tid)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3 h-3 text-[var(--wt-blue-fill)]" />
                      {t ? `${t.code} · ${t.title}` : tid}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1.5 pt-2 border-t border-[var(--wt-border)]">
              <div className="flex items-center justify-between text-[11.5px]">
                <span className="font-semibold text-[var(--wt-text)]">
                  Catatan Belajar &amp; Aturan Pribadi
                </span>
                <span className="text-[var(--wt-muted)] tabular-nums">
                  {reflectionNote.length}/400
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={400}
                data-testid="cyclical-reflection-input"
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
                placeholder="Catat aturan Anda saat membaca PE rendah di komoditas atau PBV rendah di properti/bank..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-2.5 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:border-[var(--wt-blue-fill)]"
              />
            </label>
          </section>
        </div>
      </div>
    </div>
  );
}
