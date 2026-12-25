import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  GitBranch,
  Layers,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  CROSS_LIQUIDITY_SCENARIOS,
  computeCrossLiquiditySummary,
  getCrossLiquidityScenarioById,
  type CrossLiquidityLabLocalState,
  type CrossLiquidityOutcome,
  type CrossLiquidityParams,
  type CrossLiquidityScenario,
  type CrossLiquidityVerdict,
} from '../../lib/theoryCrossLiquidityLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryCrossLiquidityLabViewProps {
  localState: CrossLiquidityLabLocalState;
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
  onChangeParams: (scenarioId: string, patch: Partial<CrossLiquidityParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  CrossLiquidityOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Eksekusi Efisien',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Hemat Slippage',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Bias Eksekusi / Prematur',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Tembok / Slippage Berat',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  CrossLiquidityVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  likuiditas_dalam_aman: {
    label: 'Likuiditas Seimbang · Spread Sehat',
    desc: 'Antrean terlihat dan cadangan tersembunyi relatif wajar; eksekusi bertahap dapat berjalan dengan biaya dampak rendah.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: ShieldCheck,
  },
  tembok_iceberg_terdeteksi: {
    label: 'Tembok Iceberg / Hidden Wall Aktif',
    desc: 'Porsi likuiditas tersembunyi mendominasi orderbook. Hindari market sweep; gunakan limit order atau tunggu pengisian ulang berhenti.',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: EyeOff,
  },
  vakum_likuiditas_rawan_slippage: {
    label: 'Vakum Likuiditas · Rawan Slippage',
    desc: 'Ukuran order blok jauh melampaui depth tersedia sehingga berisiko menembus beberapa tick sekaligus dengan dampak harga tinggi.',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: AlertTriangle,
  },
};

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatLots(val: number): string {
  return Math.round(val).toLocaleString('id-ID');
}

function formatSignedPct(val: number, decimals = 1): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function TheoryCrossLiquidityLabView({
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
}: TheoryCrossLiquidityLabViewProps) {
  const [, setCatalogTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isCausalPlaying, setIsCausalPlaying] = useState(false);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CROSS_LIQUIDITY_SCENARIOS;
    const filtered = CROSS_LIQUIDITY_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : CROSS_LIQUIDITY_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: CrossLiquidityScenario = useMemo(
    () => getCrossLiquidityScenarioById(localState.activeScenarioId),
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
      computeCrossLiquiditySummary(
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

  const maxLadderLots = Math.max(
    1,
    ...summary.depthLadder.map((row) => row.totalLots)
  );
  const offerRows = summary.depthLadder.filter((r) => r.side === 'offer');
  const bidRows = summary.depthLadder.filter((r) => r.side === 'bid');

  // Compact SVG timeline chart (Price + Block Cross Volume + Hidden Share %)
  const chartW = 700;
  const padL = 56;
  const padR = 40;
  const plotW = chartW - padL - padR;

  const pTop = 20;
  const pH = 128;
  const pBot = pTop + pH;

  const hTop = pBot + 32;
  const hH = 74;
  const hBot = hTop + hH;
  const chartH = hBot + 26;

  const allPrices = summary.simulatedTimeline.map((d) => d.midPrice);
  const pMinRaw = Math.min(...allPrices);
  const pMaxRaw = Math.max(...allPrices);
  const pPad = Math.max(20, (pMaxRaw - pMinRaw) * 0.2);
  const pMin = Math.max(0, pMinRaw - pPad);
  const pMax = pMaxRaw + pPad;

  const maxBlockCross = Math.max(
    1,
    ...summary.simulatedTimeline.map((d) => d.blockCrossLots)
  );

  const xForIdx = (idx: number) =>
    padL + (idx / Math.max(1, summary.simulatedTimeline.length - 1)) * plotW;
  const yForPrice = (val: number) =>
    pBot - ((val - pMin) / Math.max(1, pMax - pMin)) * pH;
  const yForHidden = (pct: number) =>
    hBot - (Math.max(0, Math.min(100, pct)) / 100) * hH;

  const priceLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPrice(d.midPrice).toFixed(1)}`)
    .join(' ');
  const hiddenLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForHidden(d.hiddenSharePct).toFixed(1)}`)
    .join(' ');

  const stepBandX = xForIdx(activeStep.highlightStartIdx);
  const stepBandEnd = xForIdx(activeStep.highlightEndIdx);
  const stepBandW = Math.max(18, stepBandEnd - stepBandX);
  const playX = xForIdx(playheadIndex);
  const barW = Math.max(10, plotW / 24);

  const completedCount = CROSS_LIQUIDITY_SCENARIOS.filter((s) => {
    const p = localState.scenarios[s.id];
    if (!p) return false;
    return s.checkpoints.every((cp) => Boolean(p.decisionsByCheckpointId[cp.id]));
  }).length;

  return (
    <div className="space-y-6" data-testid="cross-liquidity-lab-view">
      {/* Header & Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-[var(--wt-muted)]">
              Lab Likuiditas Silang &amp; Penetrasi Blok · {completedCount}/{CROSS_LIQUIDITY_SCENARIOS.length} skenario selesai · Tersimpan lokal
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

        {/* Scenario Tabs */}
        <div
          className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--wt-border)] pt-4"
          role="tablist"
          aria-label="Pilih skenario likuiditas silang"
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
                data-testid={`xlq-scenario-${sc.id}`}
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

        <div className="mt-3 grid gap-3 border-t border-[var(--wt-border)] pt-3 text-[12px] md:grid-cols-2">
          <div>
            <span className="font-semibold text-[var(--wt-text)]">Hidden vs Visible: </span>
            <span className="text-[var(--wt-muted)]">{activeScenario.hiddenVsVisibleSummary}</span>
          </div>
          <div>
            <span className="font-semibold text-[var(--wt-text)]">Strategi Eksekusi: </span>
            <span className="text-[var(--wt-muted)]">{activeScenario.actionSummary}</span>
          </div>
        </div>
      </section>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT ZONE: Causal Map + Orderbook Depth vs Hidden Walls + Timeline Chart */}
        <div className="space-y-6 xl:col-span-7">
          {/* Animated 4-Step Glow Causal Map */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-[var(--wt-accent)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat Likuiditas Silang
                </h3>
                <span className="text-[12px] text-[var(--wt-muted)]">
                  · Tahap {activeStepOrder}/4
                </span>
              </div>
              <button
                type="button"
                data-testid="xlq-causal-autoplay"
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

            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-4">
              {activeScenario.causalSteps.map((st, idx) => {
                const isActive = st.stepOrder === activeStepOrder;
                const isCompleted = visitedOrders.includes(st.stepOrder) && !isActive;
                return (
                  <div key={st.id} className="relative flex items-stretch">
                    <button
                      type="button"
                      data-testid={`xlq-causal-step-${st.stepOrder}`}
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
                    Dinamika Orderbook
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--wt-text)]">
                    {activeStep.depthDynamics}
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
                Isyarat visual: <span className="text-[var(--wt-text)]">{activeStep.visualCue}</span>
              </p>
            </div>
          </section>

          {/* Interactive Orderbook Depth vs Hidden Walls Ladder */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[var(--wt-accent)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Orderbook Depth vs Hidden Walls (Periode {activePoint.label})
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--wt-muted)]">
                <span>Solid = Terlihat</span>
                <span>·</span>
                <span className="text-amber-600 dark:text-amber-400">Tinted = Hidden Wall</span>
                <span>·</span>
                <span className="text-[var(--wt-text)] font-medium">
                  Arah Blok: {activeScenario.targetSide === 'buy' ? 'Beli ↑' : 'Jual ↓'}
                </span>
              </div>
            </div>

            <div className="mt-3 space-y-1.5">
              {/* Offer Rows (Level 5 down to 1) */}
              {offerRows.map((row) => {
                const visPct = (row.visibleLots / maxLadderLots) * 100;
                const hidPct = (row.hiddenLots / maxLadderLots) * 100;
                return (
                  <div
                    key={`off-${row.level}`}
                    className={`grid grid-cols-[78px_1fr_92px] items-center gap-2 rounded-md border px-2 py-1 text-[11.5px] tabular-nums transition-colors ${
                      row.isPenetrated
                        ? 'border-rose-500/40 bg-rose-500/8'
                        : 'border-transparent bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                      <span>{formatRp(row.price)}</span>
                    </div>
                    <div className="relative flex h-5 items-center overflow-hidden rounded bg-[var(--wt-elevated)]">
                      <div
                        className="h-full bg-rose-500/65 transition-all duration-200"
                        style={{ width: `${Math.min(100, visPct)}%` }}
                        title={`Offer terlihat: ${formatLots(row.visibleLots)} lot`}
                      />
                      <div
                        className="h-full bg-amber-500/55 transition-all duration-200"
                        style={{ width: `${Math.min(100 - Math.min(100, visPct), hidPct)}%` }}
                        title={`Hidden wall (iceberg): ${formatLots(row.hiddenLots)} lot`}
                      />
                      {(row.isHiddenWallAnchor || row.isPenetrated) && (
                        <span className="pointer-events-none absolute right-2 text-[10px] font-semibold text-[var(--wt-text)]">
                          {row.isHiddenWallAnchor ? 'Tembok Iceberg' : 'Tersapu Blok'}
                        </span>
                      )}
                    </div>
                    <div className="text-right text-[11px] text-[var(--wt-muted)]">
                      <span className="font-medium text-[var(--wt-text)]">{formatLots(row.visibleLots)}</span>
                      <span> +{formatLots(row.hiddenLots)}</span>
                    </div>
                  </div>
                );
              })}

              {/* Mid-Price Spread Divider */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)] px-3 py-1.5 text-[12px] tabular-nums">
                <span className="font-semibold text-[var(--wt-text)]">
                  Mid {formatRp(summary.currentPrice)} · Fraksi Rp{activeScenario.tickSize}
                </span>
                <span className="text-[var(--wt-muted)]">
                  Hidden share: <span className="font-semibold text-amber-700 dark:text-amber-300">{summary.currentHiddenSharePct}%</span> · Penetrasi: <span className="font-semibold text-[var(--wt-text)]">{summary.currentPenetrationTicks} tick</span>
                </span>
              </div>

              {/* Bid Rows (Level 1 down to 5) */}
              {bidRows.map((row) => {
                const visPct = (row.visibleLots / maxLadderLots) * 100;
                const hidPct = (row.hiddenLots / maxLadderLots) * 100;
                return (
                  <div
                    key={`bid-${row.level}`}
                    className={`grid grid-cols-[78px_1fr_92px] items-center gap-2 rounded-md border px-2 py-1 text-[11.5px] tabular-nums transition-colors ${
                      row.isPenetrated
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-transparent bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                      <span>{formatRp(row.price)}</span>
                    </div>
                    <div className="relative flex h-5 items-center overflow-hidden rounded bg-[var(--wt-elevated)]">
                      <div
                        className="h-full bg-emerald-500/65 transition-all duration-200"
                        style={{ width: `${Math.min(100, visPct)}%` }}
                        title={`Bid terlihat: ${formatLots(row.visibleLots)} lot`}
                      />
                      <div
                        className="h-full bg-amber-500/55 transition-all duration-200"
                        style={{ width: `${Math.min(100 - Math.min(100, visPct), hidPct)}%` }}
                        title={`Reserve bid tersembunyi: ${formatLots(row.hiddenLots)} lot`}
                      />
                      {(row.isHiddenWallAnchor || row.isPenetrated) && (
                        <span className="pointer-events-none absolute right-2 text-[10px] font-semibold text-[var(--wt-text)]">
                          {row.isHiddenWallAnchor ? 'Reserve Bid' : 'Tersapu Blok'}
                        </span>
                      )}
                    </div>
                    <div className="text-right text-[11px] text-[var(--wt-muted)]">
                      <span className="font-medium text-[var(--wt-text)]">{formatLots(row.visibleLots)}</span>
                      <span> +{formatLots(row.hiddenLots)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex justify-between text-[11px] tabular-nums text-[var(--wt-muted)]">
              <span>Format angka: Terlihat + Hidden (lot)</span>
              <span>
                Blok uji: {formatLots(params.blockSizeLots)} lot · Slippage est. {summary.currentSlippageBps} bps
              </span>
            </div>
          </section>

          {/* Compact Timeline Chart: Mid-Price + Block Cross Volume + Hidden Share % */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Dinamika Harga, Volume Blok &amp; Porsi Hidden Wall
                </h3>
                <p className="text-[12px] text-[var(--wt-muted)] tabular-nums">
                  {activePoint.label} · {activePoint.tapeNote}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-[var(--wt-muted)]">
                <span>Harga</span>
                <span>·</span>
                <span className="text-sky-600 dark:text-sky-400">Volume Blok</span>
                <span>·</span>
                <span className="text-amber-600 dark:text-amber-400">Hidden Share %</span>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="h-auto w-full min-w-[520px] select-none"
                role="img"
                aria-label="Grafik pergerakan harga, volume blok silang, dan persentase likuiditas tersembunyi"
              >
                <rect
                  x={padL}
                  y={pTop}
                  width={plotW}
                  height={pH}
                  rx="6"
                  fill="var(--wt-elevated)"
                  opacity="0.55"
                />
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

                {summary.simulatedTimeline.map((pt, idx) => {
                  const barH = (pt.blockCrossLots / maxBlockCross) * (pH * 0.44);
                  return (
                    <rect
                      key={`bc-${pt.periodIndex}`}
                      x={xForIdx(idx) - barW / 2}
                      y={pBot - barH}
                      width={barW}
                      height={barH}
                      rx="2"
                      fill="#0284c7"
                      opacity={idx <= playheadIndex ? 0.38 : 0.14}
                    />
                  );
                })}

                <polyline
                  points={priceLine}
                  fill="none"
                  stroke="var(--wt-accent)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {activeScenario.checkpoints.map((cp) => {
                  const cx = xForIdx(cp.periodIndex);
                  const cy = yForPrice(summary.simulatedTimeline[cp.periodIndex].midPrice);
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

                <text
                  x={padL}
                  y={hTop - 10}
                  fill="var(--wt-muted)"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  Porsi Hidden Wall (%) terhadap Total Depth
                </text>
                <rect
                  x={padL}
                  y={hTop}
                  width={plotW}
                  height={hH}
                  rx="6"
                  fill="var(--wt-elevated)"
                  opacity="0.55"
                />
                <rect
                  className="wt-causal-band-transition"
                  x={stepBandX}
                  y={hTop}
                  width={stepBandW}
                  height={hH}
                  rx="4"
                  fill="var(--wt-accent)"
                  opacity="0.08"
                />
                <line
                  x1={padL}
                  x2={chartW - padR}
                  y1={yForHidden(52)}
                  y2={yForHidden(52)}
                  stroke="#d97706"
                  strokeDasharray="4 3"
                  strokeWidth="1.1"
                />
                <polyline
                  points={hiddenLine}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {[0, 50, 100].map((val) => (
                  <text
                    key={`hy-${val}`}
                    x={padL - 8}
                    y={yForHidden(val) + 3.5}
                    textAnchor="end"
                    fill="var(--wt-muted)"
                    fontSize="9.5"
                    className="tabular-nums"
                  >
                    {val}%
                  </text>
                ))}

                <line
                  x1={playX}
                  x2={playX}
                  y1={pTop}
                  y2={hBot}
                  stroke="var(--wt-text)"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                  opacity="0.55"
                />
                <circle cx={playX} cy={yForPrice(activePoint.midPrice)} r="4.5" fill="var(--wt-accent)" />
                <circle cx={playX} cy={yForHidden(activePoint.hiddenSharePct)} r="4" fill="#d97706" />

                {summary.simulatedTimeline.map((pt, idx) =>
                  idx % 2 === 0 || idx === summary.simulatedTimeline.length - 1 ? (
                    <text
                      key={`xl-${pt.periodIndex}`}
                      x={xForIdx(idx)}
                      y={chartH - 7}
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
                  data-testid="xlq-play-toggle"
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
                {activePoint.label} · {formatRp(activePoint.midPrice)}
              </span>
            </div>

            {/* 3 Execution Summary Metrics */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                <p className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Serapan Blok (Visible / Hidden)
                </p>
                <p className="mt-1 text-[16px] font-semibold tabular-nums text-[var(--wt-text)]">
                  {Math.round(summary.currentVisibleFillPct)}% / {Math.round(summary.currentHiddenFillPct)}%
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[var(--wt-muted)]">
                  Sisa tak terisi: {Math.round(summary.currentUnfilledPct)}%
                </p>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                <p className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Estimasi Slippage / Penetrasi
                </p>
                <p className="mt-1 text-[16px] font-semibold tabular-nums text-[var(--wt-text)]">
                  {summary.currentSlippageBps} bps · {summary.currentPenetrationTicks} tick
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[var(--wt-muted)]">
                  Dampak harga ~{(summary.currentSlippageBps / 100).toFixed(2)}%
                </p>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-3">
                <p className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Skor Kyle Lambda (Dampak)
                </p>
                <p className="mt-1 text-[16px] font-semibold tabular-nums text-[var(--wt-text)]">
                  {summary.kyleLambdaScore.toFixed(2)}
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-[var(--wt-muted)]">
                  Makin tinggi = makin sensitif geser harga
                </p>
              </div>
            </div>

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

        {/* RIGHT ZONE: Verdict + Sliders + Decision Checkpoints + Theories + Notes */}
        <div className="space-y-6 xl:col-span-5">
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
                  Skor risiko eksekusi: <span className="font-semibold text-[var(--wt-text)]">{summary.riskScore}/98</span> · Visible {formatLots(summary.currentVisibleBidLots)} / {formatLots(summary.currentVisibleOfferLots)} lot
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[var(--wt-accent)]" />
              <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                Uji Stres Ukuran Blok &amp; Hidden Wall
              </h3>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-[12.5px]">
                  <label htmlFor="xlq-block-slider" className="font-medium text-[var(--wt-text)]">
                    Ukuran Order Blok
                  </label>
                  <span className="font-semibold tabular-nums text-[var(--wt-accent)]">
                    {formatLots(params.blockSizeLots)} lot
                  </span>
                </div>
                <input
                  id="xlq-block-slider"
                  type="range"
                  min={5000}
                  max={80000}
                  step={5000}
                  value={params.blockSizeLots}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, { blockSizeLots: Number(e.target.value) })
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--wt-accent)]"
                />
                <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[var(--wt-muted)]">
                  <span>5.000 lot</span>
                  <span>40.000 lot</span>
                  <span>80.000 lot</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-[12.5px]">
                  <label htmlFor="xlq-hidden-slider" className="font-medium text-[var(--wt-text)]">
                    Rasio Hidden Wall / Iceberg
                  </label>
                  <span className="font-semibold tabular-nums text-[var(--wt-accent)]">
                    {params.hiddenWallRatio.toFixed(1)}x depth
                  </span>
                </div>
                <input
                  id="xlq-hidden-slider"
                  type="range"
                  min={0.5}
                  max={5.0}
                  step={0.5}
                  value={params.hiddenWallRatio}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, { hiddenWallRatio: Number(e.target.value) })
                  }
                  className="mt-2 h-2 w-full cursor-pointer accent-[var(--wt-accent)]"
                />
                <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[var(--wt-muted)]">
                  <span>0,5x Tipis</span>
                  <span>2,5x Iceberg</span>
                  <span>5,0x Tebal</span>
                </div>
              </div>
            </div>
          </section>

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
                      data-testid={`xlq-cp-tab-${cp.code}`}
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
                Titik Uji {activeCheckpoint.code} · Periode M{activeCheckpoint.periodIndex + 1}
              </p>
              <p className="mt-1 text-[13px] font-semibold leading-snug text-[var(--wt-text)]">
                {activeCheckpoint.headline}
              </p>
              <p className="mt-1 text-[12px] text-[var(--wt-muted)]">
                {activeCheckpoint.orderbookNotice}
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
                    data-testid={`xlq-opt-${activeCheckpoint.code}-${opt.label}`}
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

          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="xlq-reflection-note" className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Catatan Belajar Pribadi
              </label>
              <span className="text-[11px] tabular-nums text-[var(--wt-muted)]">
                {reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id="xlq-reflection-note"
              rows={3}
              maxLength={400}
              value={reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat tanda hidden wall atau strategi pemecahan order blok yang ingin Anda terapkan..."
              className="mt-2 w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)] p-2.5 text-[12.5px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:border-[var(--wt-accent)] focus:outline-none"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
