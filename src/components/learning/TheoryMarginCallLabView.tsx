import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  FORCED_SELL_EQUITY_THRESHOLD_PCT,
  MARGIN_CALL_EQUITY_THRESHOLD_PCT,
  MARGIN_CALL_SCENARIOS,
  computeMarginCallSummary,
  getMarginScenarioById,
  type MarginCallLabLocalState,
  type MarginCallParams,
  type MarginCallScenario,
  type MarginDecisionOutcome,
  type MarginVerdict,
} from '../../lib/theoryMarginCallLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryMarginCallLabViewProps {
  localState: MarginCallLabLocalState;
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
  onChangeParams: (scenarioId: string, patch: Partial<MarginCallParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  MarginDecisionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Kendali Risiko Penuh',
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
    label: 'Berisiko / Bias Emosi',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Likuidasi / Utang',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  MarginVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  aman_terkendali: {
    label: 'Zona Aman · Ekuitas > 35%',
    desc: 'Bantalan modal masih kuat menahan fluktuasi normal; tetap disiplin menjaga ukuran posisi dan likuiditas.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: ShieldCheck,
  },
  zona_margin_call: {
    label: 'Peringatan Margin Call · Ekuitas ≤ 35%',
    desc: 'Rasio utang (LTV) sudah menembus 65%. Tanpa pemangkasan posisi atau dana tambahan, risiko jual paksa meningkat tajam.',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: ShieldAlert,
  },
  likuidasi_paksa: {
    label: 'Forced Sell Aktif · Ekuitas ≤ 20%',
    desc: 'Rasio utang (LTV) mencapai ≥ 80%. Sistem broker berhak melikuidasi saham Anda di harga pasar tanpa menunggu persetujuan.',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: Flame,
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

function formatPct(val: number, decimals = 1): string {
  return `${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatSignedPct(val: number, decimals = 1): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function TheoryMarginCallLabView({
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
}: TheoryMarginCallLabViewProps) {
  const [, setCatalogTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCausalPlaying, setIsCausalPlaying] = useState(false);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return MARGIN_CALL_SCENARIOS;
    const filtered = MARGIN_CALL_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : MARGIN_CALL_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: MarginCallScenario = useMemo(
    () => getMarginScenarioById(localState.activeScenarioId),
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
      computeMarginCallSummary(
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

  const activeEval =
    summary.checkpointEvals.find((e) => e.checkpoint.id === activeCheckpoint.id) ??
    summary.checkpointEvals[0];

  const activePoint = summary.simulatedTimeline[playheadIndex] ?? summary.simulatedTimeline[0];
  const verdictMeta = VERDICT_META[summary.verdict];
  const VerdictIcon = verdictMeta.Icon;

  // Dual-panel SVG chart coordinates (Upper: Price + Forced Sell Volume, Lower: Equity Ratio %)
  const chartW = 700;
  const padL = 56;
  const padR = 24;
  const plotW = chartW - padL - padR;

  const pTop = 20;
  const pH = 148;
  const pBot = pTop + pH;

  const eqTop = pBot + 36;
  const eqH = 112;
  const eqBot = eqTop + eqH;
  const chartH = eqBot + 28;

  const allPrices = [
    ...summary.simulatedTimeline.map((d) => d.simulatedPrice),
    ...(summary.marginCallPrice > 0 ? [summary.marginCallPrice] : []),
    ...(summary.forcedSellPrice > 0 ? [summary.forcedSellPrice] : []),
  ];
  const pMinRaw = Math.min(...allPrices);
  const pMaxRaw = Math.max(...allPrices);
  const pPad = Math.max(40, (pMaxRaw - pMinRaw) * 0.14);
  const pMin = Math.max(0, pMinRaw - pPad);
  const pMax = pMaxRaw + pPad;

  const xForIdx = (idx: number) =>
    padL + (idx / Math.max(1, summary.simulatedTimeline.length - 1)) * plotW;
  const yForPrice = (val: number) =>
    pBot - ((val - pMin) / Math.max(1, pMax - pMin)) * pH;
  const yForEq = (pct: number) => eqBot - (Math.max(0, Math.min(100, pct)) / 100) * eqH;

  const priceLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPrice(d.simulatedPrice).toFixed(1)}`)
    .join(' ');

  const eqLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForEq(d.equityRatioPct).toFixed(1)}`)
    .join(' ');

  const eqArea = `${xForIdx(0).toFixed(1)},${eqBot.toFixed(1)} ${eqLine} ${xForIdx(
    summary.simulatedTimeline.length - 1
  ).toFixed(1)},${eqBot.toFixed(1)}`;

  const stepBandX = xForIdx(activeStep.highlightStartIdx);
  const stepBandEnd = xForIdx(activeStep.highlightEndIdx);
  const stepBandW = Math.max(18, stepBandEnd - stepBandX);
  const playX = xForIdx(playheadIndex);

  const barW = Math.max(10, plotW / 24);
  const mcY = yForEq(MARGIN_CALL_EQUITY_THRESHOLD_PCT);
  const fsY = yForEq(FORCED_SELL_EQUITY_THRESHOLD_PCT);

  const hasDebt = summary.currentDebtValue > 0.01;
  const mcPriceInRange = hasDebt && summary.marginCallPrice >= pMin && summary.marginCallPrice <= pMax;
  const fsPriceInRange = hasDebt && summary.forcedSellPrice >= pMin && summary.forcedSellPrice <= pMax;

  const completedCount = MARGIN_CALL_SCENARIOS.filter((s) => {
    const p = localState.scenarios[s.id];
    if (!p) return false;
    return s.checkpoints.every((cp) => Boolean(p.decisionsByCheckpointId[cp.id]));
  }).length;

  return (
    <div className="space-y-6" data-testid="margin-call-lab-view">
      {/* Compact Header & Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--wt-muted)]">
              Lab Margin Call &amp; Likuidasi Berantai · {completedCount}/{MARGIN_CALL_SCENARIOS.length} skenario selesai · Tersimpan lokal
            </p>
            <h2 className="mt-1 text-[20px] font-semibold tracking-tight text-[var(--wt-text)]">
              {activeScenario.title}
            </h2>
            <p className="mt-1.5 max-w-3xl text-[13.5px] leading-relaxed text-[var(--wt-muted)]">
              {activeScenario.whySummary}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setIsCausalPlaying(false);
                onResetScenario(activeScenario.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] px-3 py-1.5 text-[12px] font-medium text-[var(--wt-text)] transition-colors hover:bg-[var(--wt-hover)] whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Kasus
            </button>
          </div>
        </div>

        {/* Scenario Selector Tabs */}
        <div
          className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--wt-border)] pt-4"
          role="tablist"
          aria-label="Pilih skenario likuidasi margin"
        >
          {visibleScenarios.map((sc) => {
            const p = localState.scenarios[sc.id];
            const done = p
              ? sc.checkpoints.every((cp) => Boolean(p.decisionsByCheckpointId[cp.id]))
              : false;
            const isSelected = sc.id === activeScenario.id;
            return (
              <button
                key={sc.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`margin-scenario-${sc.id}`}
                onClick={() => onSelectScenario(sc.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-[var(--wt-accent)] bg-[var(--wt-accent)]/12 text-[var(--wt-text)]'
                    : 'border-[var(--wt-border)] bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:bg-[var(--wt-hover)] hover:text-[var(--wt-text)]'
                }`}
              >
                <span>{sc.shortTitle}</span>
                {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
              </button>
            );
          })}
        </div>

        {/* Concise Cascade Overview Row */}
        <div className="mt-3 grid gap-3 border-t border-[var(--wt-border)] pt-3 text-[12px] md:grid-cols-2">
          <div>
            <span className="font-semibold text-[var(--wt-text)]">Mekanisme Kaskade: </span>
            <span className="text-[var(--wt-muted)]">{activeScenario.cascadeMechanismText}</span>
          </div>
          <div>
            <span className="font-semibold text-[var(--wt-text)]">Tindakan Disiplin: </span>
            <span className="text-[var(--wt-muted)]">{activeScenario.actionSummary}</span>
          </div>
        </div>
      </section>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT ZONE (~60%): Animated Causal Map + Real-Time Dual SVG Cascade Chart */}
        <div className="space-y-6 xl:col-span-7">
          {/* Animated 4-Step Glow Causal Map */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[var(--wt-accent)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat Likuidasi Berantai
                </h3>
                <span className="text-[12px] text-[var(--wt-muted)]">
                  · Tahap {activeStepOrder}/4
                </span>
              </div>
              <button
                type="button"
                data-testid="margin-causal-autoplay"
                onClick={() => {
                  if (isCausalPlaying) {
                    setIsCausalPlaying(false);
                  } else {
                    if (activeStepOrder >= 4) {
                      onSelectStep(activeScenario.id, 1);
                    }
                    setIsCausalPlaying(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] px-3 py-1.5 text-[12px] font-medium text-[var(--wt-text)] transition-colors hover:bg-[var(--wt-hover)] whitespace-nowrap shrink-0"
              >
                {isCausalPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5 text-amber-500" />
                    Hentikan
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 text-[var(--wt-accent)]" />
                    Putar Alur
                  </>
                )}
              </button>
            </div>

            {/* Connected Beacon Track */}
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-4">
              {activeScenario.causalSteps.map((st, idx) => {
                const isActive = st.stepOrder === activeStepOrder;
                const isCompleted = visitedOrders.includes(st.stepOrder) && !isActive;
                return (
                  <div key={st.id} className="relative flex items-stretch">
                    <button
                      type="button"
                      data-testid={`margin-causal-step-${st.stepOrder}`}
                      onClick={() => {
                        setIsCausalPlaying(false);
                        onSelectStep(activeScenario.id, st.stepOrder);
                      }}
                      className={`wt-causal-node w-full rounded-lg border p-3 text-left transition-colors ${
                        isActive
                          ? 'wt-causal-node-active border-[var(--wt-accent)] bg-[var(--wt-accent)]/10 text-[var(--wt-text)]'
                          : isCompleted
                            ? 'wt-causal-node-completed border-emerald-500/35 bg-[var(--wt-elevated)] text-[var(--wt-text)]'
                            : 'border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 text-[var(--wt-muted)] hover:bg-[var(--wt-hover)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold tabular-nums text-[var(--wt-muted)]">
                          {st.stepOrder}. {st.stageTag}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isActive
                              ? 'wt-causal-beacon bg-[var(--wt-accent)]'
                              : isCompleted
                                ? 'bg-emerald-500'
                                : 'bg-[var(--wt-border)]'
                          }`}
                        />
                      </div>
                      <p className="mt-1 text-[12px] font-medium leading-snug text-[var(--wt-text)]">
                        {st.shortLabel}
                      </p>
                    </button>
                    {idx < 3 && (
                      <div
                        aria-hidden="true"
                        className={`pointer-events-none hidden items-center px-0.5 sm:flex ${
                          st.stepOrder < activeStepOrder ? 'wt-causal-connector-beam text-[var(--wt-accent)]' : ''
                        }`}
                      >
                        <ArrowRight
                          className={`h-3.5 w-3.5 ${
                            st.stepOrder < activeStepOrder
                              ? 'wt-causal-arrow-active text-[var(--wt-accent)]'
                              : 'text-[var(--wt-muted)]/50'
                          }`}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Causal Step Details */}
            <div
              key={`${activeScenario.id}-${activeStep.id}`}
              className="wt-causal-detail-enter mt-4 space-y-3 border-t border-[var(--wt-border)] pt-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                  {activeStep.title}
                </h4>
                <button
                  type="button"
                  onClick={() => onOpenTheory(activeStep.linkedTheoryId)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--wt-accent)] hover:underline whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {stepTheory ? stepTheory.code : 'Baca Teori'}
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <div className="wt-causal-subcard-1 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                  <p className="text-[11px] font-semibold text-[var(--wt-muted)]">
                    Mengapa Terjadi
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--wt-text)]">
                    {activeStep.whyItHappens}
                  </p>
                </div>
                <div className="wt-causal-subcard-2 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                  <p className="text-[11px] font-semibold text-[var(--wt-muted)]">
                    Efek Leverage &amp; Margin
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--wt-text)]">
                    {activeStep.leverageEffect}
                  </p>
                </div>
                <div className="wt-causal-subcard-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                  <p className="text-[11px] font-semibold text-[var(--wt-muted)]">
                    Jebakan Perilaku
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--wt-text)]">
                    {activeStep.behavioralTrap}
                  </p>
                </div>
              </div>
              <p className="text-[12px] text-[var(--wt-muted)]">
                Isyarat visual grafik: <span className="text-[var(--wt-text)]">{activeStep.visualCue}</span>
              </p>
            </div>
          </section>

          {/* Dual-Panel SVG Cascade Chart */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Grafik Kaskade Harga, Forced Sell &amp; Rasio Ekuitas
                </h3>
                <p className="text-[12px] text-[var(--wt-muted)] tabular-nums">
                  Periode {activePoint.label} · {activePoint.liquidityNote}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--wt-muted)]">
                <span>Garis Harga</span>
                <span>·</span>
                <span className="text-rose-600 dark:text-rose-400">Batang Forced Sell</span>
                <span>·</span>
                <span className="text-amber-600 dark:text-amber-400">MC 35%</span>
                <span>·</span>
                <span className="text-rose-600 dark:text-rose-400">FS 20%</span>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-auto w-full min-w-[520px] select-none"
                role="img"
                aria-label="Grafik kaskade harga saham, intensitas forced sell, dan rasio ekuitas akun margin"
              >
                {/* Upper Panel Background */}
                <rect
                  x={padL}
                  y={pTop}
                  width={plotW}
                  height={pH}
                  rx="6"
                  fill="var(--wt-elevated)"
                  opacity="0.55"
                />

                {/* Smooth causal stage highlight band (upper) */}
                <rect
                  className="wt-causal-band-transition wt-causal-band-glow"
                  x={stepBandX}
                  y={pTop}
                  width={stepBandW}
                  height={pH}
                  rx="4"
                  fill="var(--wt-accent)"
                  opacity="0.11"
                />

                {/* Horizontal price gridlines */}
                {[0, 0.5, 1].map((frac) => {
                  const y = pBot - frac * pH;
                  const val = pMin + frac * (pMax - pMin);
                  return (
                    <g key={`pg-${frac}`}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={y}
                        y2={y}
                        stroke="var(--wt-border)"
                        strokeDasharray="3 4"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="var(--wt-muted)"
                        fontSize="10"
                        className="tabular-nums"
                      >
                        {Math.round(val).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Forced sell intensity bars (scaled inside lower 45% of upper panel) */}
                {summary.simulatedTimeline.map((pt, idx) => {
                  const barH = (pt.forcedSellIntensity / 100) * (pH * 0.48);
                  if (barH <= 0.5) return null;
                  const x = xForIdx(idx) - barW / 2;
                  return (
                    <rect
                      key={`fs-${pt.periodIndex}`}
                      x={x}
                      y={pBot - barH}
                      width={barW}
                      height={barH}
                      rx="2"
                      fill="#e11d48"
                      opacity={idx <= playheadIndex ? 0.42 : 0.16}
                    />
                  );
                })}

                {/* Margin Call & Forced Sell Price trigger lines */}
                {mcPriceInRange && (
                  <g>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={yForPrice(summary.marginCallPrice)}
                      y2={yForPrice(summary.marginCallPrice)}
                      stroke="#d97706"
                      strokeDasharray="5 4"
                      strokeWidth="1.25"
                    />
                    <text
                      x={chartW - padR - 4}
                      y={yForPrice(summary.marginCallPrice) - 4}
                      textAnchor="end"
                      fill="#d97706"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      MC {formatRp(summary.marginCallPrice)}
                    </text>
                  </g>
                )}
                {fsPriceInRange && (
                  <g>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={yForPrice(summary.forcedSellPrice)}
                      y2={yForPrice(summary.forcedSellPrice)}
                      stroke="#e11d48"
                      strokeDasharray="4 3"
                      strokeWidth="1.25"
                    />
                    <text
                      x={chartW - padR - 4}
                      y={yForPrice(summary.forcedSellPrice) + 11}
                      textAnchor="end"
                      fill="#e11d48"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      FS {formatRp(summary.forcedSellPrice)}
                    </text>
                  </g>
                )}

                {/* Price polyline */}
                <polyline
                  points={priceLine}
                  fill="none"
                  stroke="var(--wt-accent)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Checkpoint Markers K1-K3 */}
                {activeScenario.checkpoints.map((cp) => {
                  const cx = xForIdx(cp.periodIndex);
                  const cy = yForPrice(summary.simulatedTimeline[cp.periodIndex].simulatedPrice);
                  const answered = Boolean(decisions[cp.id]);
                  const isCurr = cp.id === activeCheckpoint.id;
                  return (
                    <g
                      key={cp.id}
                      onClick={() => onChangePlayhead(activeScenario.id, cp.periodIndex)}
                      style={{ cursor: 'pointer' }}
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isCurr ? 7 : 5.5}
                        fill={answered ? '#10b981' : 'var(--wt-surface)'}
                        stroke={answered ? '#059669' : 'var(--wt-accent)'}
                        strokeWidth="2"
                      />
                      <text
                        x={cx}
                        y={Math.max(pTop + 10, cy - 10)}
                        textAnchor="middle"
                        fill="var(--wt-text)"
                        fontSize="9.5"
                        fontWeight="600"
                      >
                        {cp.code}
                      </text>
                    </g>
                  );
                })}

                {/* Playhead Cursor (Upper) */}
                <line
                  x1={playX}
                  x2={playX}
                  y1={pTop}
                  y2={eqBot}
                  stroke="var(--wt-text)"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  opacity="0.55"
                />
                <circle
                  cx={playX}
                  cy={yForPrice(activePoint.simulatedPrice)}
                  r="4.5"
                  fill="var(--wt-accent)"
                />

                {/* Panel Divider Label */}
                <text
                  x={padL}
                  y={eqTop - 10}
                  fill="var(--wt-muted)"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  Rasio Ekuitas Akun (%) · Leverage {formatX(params.leverageRatio)}
                </text>

                {/* Lower Panel Background */}
                <rect
                  x={padL}
                  y={eqTop}
                  width={plotW}
                  height={eqH}
                  rx="6"
                  fill="var(--wt-elevated)"
                  opacity="0.55"
                />

                {/* Forced sell danger zone fill (0..20%) */}
                <rect
                  x={padL}
                  y={fsY}
                  width={plotW}
                  height={eqBot - fsY}
                  rx="0"
                  fill="#e11d48"
                  opacity="0.09"
                />
                {/* Margin call warning zone fill (20..35%) */}
                <rect
                  x={padL}
                  y={mcY}
                  width={plotW}
                  height={fsY - mcY}
                  fill="#d97706"
                  opacity="0.09"
                />

                {/* Smooth causal band (lower) */}
                <rect
                  className="wt-causal-band-transition"
                  x={stepBandX}
                  y={eqTop}
                  width={stepBandW}
                  height={eqH}
                  rx="4"
                  fill="var(--wt-accent)"
                  opacity="0.08"
                />

                {/* Equity area + line */}
                <polygon
                  points={eqArea}
                  fill={
                    summary.currentStatus === 'forced_sell'
                      ? '#e11d48'
                      : summary.currentStatus === 'margin_call'
                        ? '#d97706'
                        : '#10b981'
                  }
                  opacity="0.14"
                />
                <polyline
                  points={eqLine}
                  fill="none"
                  stroke={
                    summary.currentStatus === 'forced_sell'
                      ? '#e11d48'
                      : summary.currentStatus === 'margin_call'
                        ? '#d97706'
                        : '#10b981'
                  }
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Threshold lines */}
                <line
                  x1={padL}
                  x2={chartW - padR}
                  y1={mcY}
                  y2={mcY}
                  stroke="#d97706"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                />
                <line
                  x1={padL}
                  x2={chartW - padR}
                  y1={fsY}
                  y2={fsY}
                  stroke="#e11d48"
                  strokeDasharray="4 3"
                  strokeWidth="1.2"
                />

                {/* Lower Y axis ticks */}
                {[0, 20, 35, 65, 100].map((val) => (
                  <text
                    key={`ey-${val}`}
                    x={padL - 8}
                    y={yForEq(val) + 3.5}
                    textAnchor="end"
                    fill={
                      val === 20
                        ? '#e11d48'
                        : val === 35
                          ? '#d97706'
                          : 'var(--wt-muted)'
                    }
                    fontSize="9.5"
                    fontWeight={val === 20 || val === 35 ? '600' : '400'}
                    className="tabular-nums"
                  >
                    {val}%
                  </text>
                ))}

                {/* Active playhead dot on equity curve */}
                <circle
                  cx={playX}
                  cy={yForEq(activePoint.equityRatioPct)}
                  r="4.5"
                  fill={
                    activePoint.status === 'forced_sell'
                      ? '#e11d48'
                      : activePoint.status === 'margin_call'
                        ? '#d97706'
                        : '#10b981'
                  }
                />

                {/* X-axis period labels */}
                {summary.simulatedTimeline.map((pt, idx) =>
                  idx % 2 === 0 || idx === summary.simulatedTimeline.length - 1 ? (
                    <text
                      key={`xl-${pt.periodIndex}`}
                      x={xForIdx(idx)}
                      y={chartH - 8}
                      textAnchor="middle"
                      fill="var(--wt-muted)"
                      fontSize="10"
                      className="tabular-nums"
                    >
                      {pt.label}
                    </text>
                  ) : null
                )}
              </svg>
            </div>

            {/* Playback & Scrubber Bar */}
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--wt-border)] pt-3">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Periode sebelumnya"
                  onClick={() => onChangePlayhead(activeScenario.id, Math.max(0, playheadIndex - 1))}
                  className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-1.5 text-[var(--wt-text)] transition-colors hover:bg-[var(--wt-hover)]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-testid="margin-play-toggle"
                  onClick={() => {
                    if (isPlaying) {
                      setIsPlaying(false);
                    } else {
                      if (playheadIndex >= activeScenario.timeline.length - 1) {
                        onChangePlayhead(activeScenario.id, 0);
                      }
                      setIsPlaying(true);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--wt-accent)] px-3 py-1.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? 'Jeda' : 'Putar'}
                </button>
                <button
                  type="button"
                  aria-label="Periode berikutnya"
                  onClick={() =>
                    onChangePlayhead(
                      activeScenario.id,
                      Math.min(activeScenario.timeline.length - 1, playheadIndex + 1)
                    )
                  }
                  className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-1.5 text-[var(--wt-text)] transition-colors hover:bg-[var(--wt-hover)]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={activeScenario.timeline.length - 1}
                step={1}
                value={playheadIndex}
                aria-label="Geser periode waktu simulasi"
                onChange={(e) => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, Number(e.target.value));
                }}
                className="h-2 min-w-[140px] flex-1 cursor-pointer accent-[var(--wt-accent)]"
              />
              <span className="text-[12px] font-semibold tabular-nums text-[var(--wt-text)] shrink-0">
                {activePoint.label} · {formatRp(activePoint.simulatedPrice)}
              </span>
            </div>

            {/* 3 Side-by-Side Comparison Metrics */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                <p className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Rasio Ekuitas / Utang (LTV)
                </p>
                <p className="mt-1 text-[17px] font-semibold tabular-nums text-[var(--wt-text)]">
                  {formatPct(summary.currentEquityRatioPct)}
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[var(--wt-muted)]">
                  LTV {formatPct(summary.currentLtvPct)} · Sisa modal {formatPct(summary.currentEquityValue)}
                </p>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                <p className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Batas Pemicu Akun
                </p>
                {hasDebt ? (
                  <>
                    <p className="mt-1 text-[14px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                      MC {formatRp(summary.marginCallPrice)} (−{formatPct(summary.dropToMarginCallPct)})
                    </p>
                    <p className="mt-0.5 text-[11px] tabular-nums text-rose-700 dark:text-rose-300">
                      FS {formatRp(summary.forcedSellPrice)} (−{formatPct(summary.dropToForcedSellPct)})
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-1 text-[14px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Kebal Margin Call
                    </p>
                    <p className="mt-0.5 text-[11px] text-[var(--wt-muted)]">
                      100% kas tunai tanpa pinjaman
                    </p>
                  </>
                )}
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                <p className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Asimetri Pemulihan Modal
                </p>
                <p className="mt-1 text-[17px] font-semibold tabular-nums text-[var(--wt-text)]">
                  {summary.recoveryNeededPct >= 999
                    ? 'Modal Habis'
                    : summary.recoveryNeededPct > 0
                      ? `+${formatPct(summary.recoveryNeededPct, 0)}`
                      : 'Impas (0%)'}
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[var(--wt-muted)]">
                  Drawdown {formatPct(summary.drawdownFromStartPct)} dari modal awal
                </p>
              </div>
            </div>

            {/* Cumulative Decision Comparison Strip */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--wt-border)] pt-3 text-[12px] sm:grid-cols-4">
              <div>
                <p className="text-[var(--wt-muted)]">Skor Disiplin</p>
                <p className="mt-0.5 font-semibold tabular-nums text-[var(--wt-text)]">
                  {summary.disciplineScore}/100 ({summary.answeredCount}/3)
                </p>
              </div>
              <div>
                <p className="text-[var(--wt-muted)]">Hasil Pilihan Anda</p>
                <p
                  className={`mt-0.5 font-semibold tabular-nums ${
                    summary.playerNetReturnPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {formatSignedPct(summary.playerNetReturnPct)}
                </p>
              </div>
              <div>
                <p className="text-[var(--wt-muted)]">Jalur Optimal</p>
                <p className="mt-0.5 font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatSignedPct(summary.optimalNetReturnPct)}
                </p>
              </div>
              <div>
                <p className="text-[var(--wt-muted)]">Jalur Jebakan</p>
                <p className="mt-0.5 font-semibold tabular-nums text-rose-700 dark:text-rose-300">
                  {formatSignedPct(summary.trapNetReturnPct)}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT ZONE (~40%): Status Card + Sliders + Checkpoints + Theories + Notes */}
        <div className="space-y-6 xl:col-span-5">
          {/* Live Account Verdict Card */}
          <section
            className={`rounded-xl border p-4 ${verdictMeta.borderClass} ${verdictMeta.bgClass}`}
          >
            <div className="flex items-start gap-2.5">
              <VerdictIcon className={`mt-0.5 h-5 w-5 shrink-0 ${verdictMeta.textClass}`} />
              <div className="min-w-0">
                <p className={`text-[13.5px] font-semibold ${verdictMeta.textClass}`}>
                  {verdictMeta.label}
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--wt-text)]">
                  {verdictMeta.desc}
                </p>
                <p className="mt-2 text-[11.5px] tabular-nums text-[var(--wt-muted)]">
                  Skor risiko akun: <span className="font-semibold text-[var(--wt-text)]">{summary.riskScore}/99</span>
                  {summary.firstMarginCallIdx !== null && (
                    <>
                      {' · '}MC pertama di <span className="font-semibold text-amber-700 dark:text-amber-300">H{summary.firstMarginCallIdx + 1}</span>
                    </>
                  )}
                  {summary.firstForcedSellIdx !== null && (
                    <>
                      {' · '}FS pertama di <span className="font-semibold text-rose-700 dark:text-rose-300">H{summary.firstForcedSellIdx + 1}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
          </section>

          {/* Parameter Sliders */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[var(--wt-accent)]" />
              <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                Uji Stres Leverage &amp; Guncangan Harga
              </h3>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-[12.5px]">
                  <label htmlFor="margin-leverage-slider" className="font-medium text-[var(--wt-text)]">
                    Rasio Leverage / Modal Pinjaman
                  </label>
                  <span className="font-semibold tabular-nums text-[var(--wt-accent)]">
                    {formatX(params.leverageRatio)} {params.leverageRatio <= 1.01 ? '(Tunai)' : '(Margin)'}
                  </span>
                </div>
                <input
                  id="margin-leverage-slider"
                  type="range"
                  min={1.0}
                  max={4.0}
                  step={0.25}
                  value={params.leverageRatio}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, { leverageRatio: Number(e.target.value) })
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--wt-accent)]"
                />
                <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[var(--wt-muted)]">
                  <span>1,0x Tunai</span>
                  <span>2,0x Batas BEI</span>
                  <span>4,0x Ekstrem</span>
                </div>
                {summary.isOverIdxLimit && (
                  <p className="mt-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11.5px] text-amber-800 dark:text-amber-200">
                    Di atas batas initial margin reguler BEI (2,0x). Pada rasio ini, koreksi tipis langsung memicu Margin Call.
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between text-[12.5px]">
                  <label htmlFor="margin-shock-slider" className="font-medium text-[var(--wt-text)]">
                    Kedalaman Guncangan Harga Awal
                  </label>
                  <span className="font-semibold tabular-nums text-[var(--wt-accent)]">
                    −{params.initialShockPct}%
                  </span>
                </div>
                <input
                  id="margin-shock-slider"
                  type="range"
                  min={10}
                  max={45}
                  step={5}
                  value={params.initialShockPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, { initialShockPct: Number(e.target.value) })
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--wt-accent)]"
                />
                <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[var(--wt-muted)]">
                  <span>−10% Ringan</span>
                  <span>−25% Koreksi Dalam</span>
                  <span>−45% Krisis</span>
                </div>
              </div>
            </div>
          </section>

          {/* Real-Time Checkpoint Decisions */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                Uji Keputusan Aksi
              </h3>
              <div className="flex items-center gap-1 rounded-lg bg-[var(--wt-elevated)] p-0.5">
                {activeScenario.checkpoints.map((cp) => {
                  const isCurr = cp.id === activeCheckpoint.id;
                  const done = Boolean(decisions[cp.id]);
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      data-testid={`margin-cp-tab-${cp.code}`}
                      onClick={() => onChangePlayhead(activeScenario.id, cp.periodIndex)}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isCurr
                          ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-sm'
                          : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      <span>{cp.code}</span>
                      {done && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
              <p className="text-[11px] font-semibold tabular-nums text-[var(--wt-muted)]">
                Titik Uji {activeCheckpoint.code} · Periode H{activeCheckpoint.periodIndex + 1}
              </p>
              <p className="mt-1 text-[13px] font-semibold leading-snug text-[var(--wt-text)]">
                {activeCheckpoint.headline}
              </p>
              <p className="mt-1 text-[12px] text-[var(--wt-muted)]">
                {activeCheckpoint.brokerNotice}
              </p>
            </div>

            <div className="mt-3 space-y-2">
              {activeCheckpoint.options.map((opt) => {
                const isPicked = activeEval?.selectedOption?.id === opt.id;
                const meta = OUTCOME_META[opt.outcome];
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`margin-opt-${activeCheckpoint.code}-${opt.label}`}
                    onClick={() =>
                      onSelectDecision(
                        activeScenario.id,
                        activeCheckpoint.id,
                        opt.id,
                        opt.linkedTheoryId,
                        opt.outcome === 'optimal' || opt.outcome === 'prudent'
                      )
                    }
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isPicked
                        ? `${meta.borderClass} ${meta.bgClass}`
                        : 'border-[var(--wt-border)] bg-[var(--wt-elevated)]/60 hover:bg-[var(--wt-hover)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-semibold text-[var(--wt-text)]">
                        {opt.label}
                      </span>
                      <span className="text-[12.5px] leading-snug text-[var(--wt-text)]">
                        {opt.actionText}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Instant Feedback Diagnosis */}
            {activeEval?.selectedOption && (() => {
              const sel = activeEval.selectedOption;
              const meta = OUTCOME_META[sel.outcome];
              const MetaIcon = meta.Icon;
              const linked = getLoadedTheoryById(sel.linkedTheoryId);
              return (
                <div className={`mt-4 rounded-lg border p-3.5 ${meta.borderClass} ${meta.bgClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${meta.textClass}`}>
                      <MetaIcon className="h-4 w-4 shrink-0" />
                      {meta.label}
                    </span>
                    <span className={`text-[12px] font-semibold tabular-nums ${meta.textClass}`}>
                      {formatSignedPct(activeEval.effectiveReturnPct ?? 0)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--wt-text)]">
                    {sel.diagnosis}
                  </p>
                  <p className="mt-1.5 text-[12px] text-[var(--wt-muted)]">
                    <span className="font-semibold text-[var(--wt-text)]">Aturan Playbook: </span>
                    {sel.playbookRule}
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenTheory(sel.linkedTheoryId)}
                    className="mt-2 inline-flex items-center gap-1 text-[12px] font-medium text-[var(--wt-accent)] hover:underline whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Buka Teori: {linked ? `${linked.code} · ${linked.title}` : sel.linkedTheoryId}
                  </button>
                </div>
              );
            })()}
          </section>

          {/* Related Theories */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
              Teori Terkait untuk Pendalaman
            </h3>
            <div className="mt-3 divide-y divide-[var(--wt-border)]">
              {activeScenario.relatedTheoryIds.map((tid) => {
                const t = getLoadedTheoryById(tid);
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => onOpenTheory(tid)}
                    className="flex w-full items-center justify-between gap-2 py-2 text-left text-[12.5px] transition-colors hover:text-[var(--wt-accent)]"
                  >
                    <span className="truncate text-[var(--wt-text)]">
                      {t ? `${t.code} · ${t.title}` : tid}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--wt-muted)]" />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Personal Reflection Notes */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="margin-reflection-note" className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Catatan Belajar Pribadi
              </label>
              <span className="text-[11px] tabular-nums text-[var(--wt-muted)]">
                {reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id="margin-reflection-note"
              rows={3}
              maxLength={400}
              value={reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat aturan leverage pribadi Anda atau tanda forced sell yang akan Anda waspadai..."
              className="mt-2 w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-2.5 text-[12.5px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:border-[var(--wt-accent)] focus:outline-none"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
