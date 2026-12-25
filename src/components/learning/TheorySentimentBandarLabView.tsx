import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Newspaper,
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
  SENTIMENT_BANDAR_SCENARIOS,
  computeSentimentBandarSummary,
  getSentimentBandarScenarioById,
  type BandarDecisionOutcome,
  type BandarPhaseVerdict,
  type SentimentBandarLabLocalState,
  type SentimentBandarParams,
  type SentimentBandarScenario,
} from '../../lib/theorySentimentBandarLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheorySentimentBandarLabViewProps {
  localState: SentimentBandarLabLocalState;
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
  onChangeParams: (scenarioId: string, patch: Partial<SentimentBandarParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  BandarDecisionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    barClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Selaras Arus',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    barClass: 'bg-emerald-500',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Disiplin',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    barClass: 'bg-sky-500',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Terpengaruh Narasi',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    barClass: 'bg-amber-500',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Pom-Pom / Panik',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-500',
    Icon: XCircle,
  },
};

const PHASE_META: Record<
  BandarPhaseVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  akumulasi_senyap: {
    label: 'Fase Akumulasi Senyap',
    desc: 'Top-3 broker terus menyerap saat media masih sepi atau pesimis.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: TrendingUp,
  },
  markup_sehat: {
    label: 'Fase Markup Sehat',
    desc: 'Akumulasi broker dan nada pemberitaan bergerak searah mendukung tren.',
    borderClass: 'border-sky-500/40',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: CheckCircle2,
  },
  distribusi_euforia: {
    label: 'Fase Distribusi di Euforia',
    desc: 'Media sangat optimistis, namun broker pengendali justru melepas barang.',
    borderClass: 'border-rose-500/40',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: TrendingDown,
  },
  netral_transisi: {
    label: 'Fase Transisi / Netral',
    desc: 'Arah arus broker dan sentimen media belum membentuk sinyal ekstrem.',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
};

function formatSignedPct(val: number, decimals = 1): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatSignedNum(val: number): string {
  return `${val > 0 ? '+' : ''}${Math.round(val)}`;
}

export function TheorySentimentBandarLabView({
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
}: TheorySentimentBandarLabViewProps) {
  const [, setCatalogTick] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SENTIMENT_BANDAR_SCENARIOS;
    const filtered = SENTIMENT_BANDAR_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : SENTIMENT_BANDAR_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: SentimentBandarScenario = useMemo(
    () => getSentimentBandarScenarioById(localState.activeScenarioId),
    [localState.activeScenarioId]
  );

  const caseProgress = localState.scenarios[activeScenario.id];
  const playheadIndex = caseProgress?.playheadIndex ?? activeScenario.checkpoints[0].periodIndex;
  const activeStepOrder: 1 | 2 | 3 | 4 = caseProgress?.activeStepOrder ?? 1;
  const visitedOrders = caseProgress?.visitedStepOrders ?? [1];
  const decisions = caseProgress?.decisionsByCheckpointId ?? {};
  const params = caseProgress?.params ?? activeScenario.defaultParams;
  const reflectionNote = caseProgress?.reflectionNote ?? '';

  // Stop playback when switching scenarios
  useEffect(() => {
    setIsPlaying(false);
  }, [activeScenario.id]);

  // Load real theory catalog entries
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

  // Real-time auto-advance timer; pauses automatically on unanswered checkpoints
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
    () => computeSentimentBandarSummary(activeScenario, decisions, params),
    [activeScenario, decisions, params]
  );

  const activeStep =
    activeScenario.causalSteps.find((st) => st.stepOrder === activeStepOrder) ??
    activeScenario.causalSteps[0];
  const stepTheory = getLoadedTheoryById(activeStep.linkedTheoryId);

  // Pick nearest checkpoint for the decision card (exact match or latest passed, else first)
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

  const phaseMeta = PHASE_META[summary.phaseVerdict];
  const PhaseIcon = phaseMeta.Icon;

  // Dual-Panel SVG Geometry
  // Upper Panel: Cumulative Price Return (%) vs Top-3 Broker Accumulation Index
  // Lower Panel: Volume Bars vs Media Sentiment Curve (-100..+100)
  const svgW = 820;
  const svgH = 380;
  const padL = 62;
  const padR = 58;
  const plotW = svgW - padL - padR;

  const pTop = 28;
  const pBot = 186;
  const vTop = 224;
  const vBot = 340;

  const allPriceVals = [...summary.simulatedTimeline.map((d) => d.cumPriceReturnPct), 0];
  const minP = Math.min(...allPriceVals) - 4;
  const maxP = Math.max(...allPriceVals) + 6;
  const spanP = Math.max(15, maxP - minP);

  const allBrokerVals = [...summary.simulatedTimeline.map((d) => d.brokerAccumIdx), 0];
  const minB = Math.min(...allBrokerVals) - 15;
  const maxB = Math.max(...allBrokerVals) + 15;
  const spanB = Math.max(40, maxB - minB);

  const maxVol = Math.max(...summary.simulatedTimeline.map((d) => d.volumeLotsK), 40);

  const xForIdx = (idx: number) => padL + (idx / 15) * plotW;
  const yForPrice = (v: number) => pTop + ((maxP - v) / spanP) * (pBot - pTop);
  const yForBroker = (v: number) => pTop + ((maxB - v) / spanB) * (pBot - pTop);
  const yForVol = (v: number) => vBot - (v / maxVol) * (vBot - vTop) * 0.88;
  const yForSent = (v: number) => vTop + ((100 - v) / 200) * (vBot - vTop);

  const priceLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForPrice(d.cumPriceReturnPct).toFixed(1)}`)
    .join(' ');
  const brokerLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForBroker(d.brokerAccumIdx).toFixed(1)}`)
    .join(' ');
  const sentLine = summary.simulatedTimeline
    .map((d, i) => `${xForIdx(i).toFixed(1)},${yForSent(d.mediaSentiment).toFixed(1)}`)
    .join(' ');

  const bandX1 = xForIdx(activeStep.highlightStartIdx) - 10;
  const bandX2 = xForIdx(activeStep.highlightEndIdx) + 10;
  const playX = xForIdx(playheadIndex);

  return (
    <div className="space-y-4" data-testid="sentiment-bandar-lab-view">
      {/* Header & 4-Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--wt-muted)]">
              <Newspaper className="w-3.5 h-3.5 text-[var(--wt-blue-fill)]" />
              <span>Simulasi Bandarmologi · Sentimen Media vs Arus Broker Top-3</span>
            </div>
            <h2 className="text-[18px] md:text-[20px] font-semibold tracking-tight text-[var(--wt-text)] leading-snug">
              Lab Sentimen Media &amp; Akumulasi Bandar
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed max-w-3xl">
              Pahami mengapa saham kerap naik saat berita sepi dan justru berbalik turun di puncak
              euforia media. Jalankan simulasi waktu nyata dari H1 hingga H16 untuk melatih
              keputusan aksi di setiap titik kritis.
            </p>
          </div>
          <button
            type="button"
            data-testid="sentiment-bandar-reset-btn"
            onClick={() => {
              setIsPlaying(false);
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
          aria-label="Pilih skenario sentimen media dan akumulasi bandar"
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
                data-testid={`sentiment-bandar-scenario-${sc.id}`}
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

        {/* Headline Illusion vs Bandar Reality */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Narasi Media &amp; Obrolan Pasar
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.headlineIllusionText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Realitas Arus Broker &amp; Tindakan Kunci
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.bandarRealityText} {activeScenario.actionSummary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (xl:col-span-7): Causal Map + Cumulative Price/Volume/Broker SVG + Real-Time Playhead */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Step Causal Map */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat ({activeScenario.issuerContext})
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeStepOrder === 1}
                  onClick={() =>
                    onSelectStep(
                      activeScenario.id,
                      Math.max(1, activeStepOrder - 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Sebelumnya
                </button>
                <button
                  type="button"
                  disabled={activeStepOrder === 4}
                  onClick={() =>
                    onSelectStep(
                      activeScenario.id,
                      Math.min(4, activeStepOrder + 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Berikutnya
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {activeScenario.causalSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeStepOrder;
                const isVisited = visitedOrders.includes(step.stepOrder);
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`sentiment-bandar-step-${step.stepOrder}`}
                    onClick={() => onSelectStep(activeScenario.id, step.stepOrder)}
                    className={`text-left rounded-lg border p-2.5 transition-colors space-y-1 ${
                      isActive
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)]/75'
                        : isVisited
                          ? 'border-[var(--wt-border)] bg-[var(--wt-bg)]/70 hover:bg-[var(--wt-elevated)]/40'
                          : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/35 hover:bg-[var(--wt-elevated)]/30 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10.5px] font-medium text-[var(--wt-muted)] tabular-nums">
                      <span className={isActive ? 'text-[var(--wt-blue-fill)] font-semibold' : ''}>
                        0{step.stepOrder} · {step.stageTag}
                      </span>
                      {idx < 3 && (
                        <ArrowRight className="w-3 h-3 text-[var(--wt-muted)] hidden md:inline" />
                      )}
                    </div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                      {step.shortLabel}
                    </div>
                    <div className="text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                      H{step.highlightStartIdx + 1}–H{step.highlightEndIdx + 1}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[var(--wt-blue-fill)] tabular-nums">
                    Tahap 0{activeStep.stepOrder} · {activeStep.stageTag} · H
                    {activeStep.highlightStartIdx + 1}–H{activeStep.highlightEndIdx + 1}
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
                <div className="space-y-0.5">
                  <div className="font-semibold text-[var(--wt-text)]">Jejak Arus Broker</div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.brokerFlowCue}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-700 dark:text-amber-300">
                    Jebakan Narasi Media
                  </div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.mediaBiasTrap}
                  </div>
                </div>
                <div className="space-y-0.5">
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

          {/* Dual-Panel SVG: Cumulative Price vs Broker Accum (top) & Volume vs Media Sentiment (bottom) */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Grafik Volume vs Harga Kumulatif &amp; Akumulasi Top-3 Broker
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                  Posisi aktif: <strong>{activePoint.label}</strong> · Harga{' '}
                  {formatSignedPct(activePoint.cumPriceReturnPct, 1)} · Broker{' '}
                  {formatSignedNum(activePoint.brokerAccumIdx)} · Volume {activePoint.volumeLotsK}k
                  lot · Sentimen {formatSignedNum(activePoint.mediaSentiment)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-500 inline-block" />
                  Harga Kumulatif (%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                  Akumulasi Top-3
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block" />
                  Sentimen Media
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[560px] select-none"
                role="img"
                aria-label="Grafik harga kumulatif dibanding indeks akumulasi broker Top-3, batang volume harian, dan kurva sentimen media"
              >
                {/* Active causal step band */}
                <rect
                  x={Math.max(padL, bandX1)}
                  y={pTop}
                  width={Math.max(18, Math.min(svgW - padR, bandX2) - Math.max(padL, bandX1))}
                  height={vBot - pTop}
                  fill="currentColor"
                  className="text-sky-500/10"
                />
                <text
                  x={(Math.max(padL, bandX1) + Math.min(svgW - padR, bandX2)) / 2}
                  y={pTop - 10}
                  textAnchor="middle"
                  className="fill-sky-600 dark:fill-sky-300 text-[10px] font-medium"
                >
                  Tahap 0{activeStep.stepOrder} · {activeStep.stageTag}
                </text>

                {/* Upper panel grid (Price %) */}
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
                        className="fill-sky-600 dark:fill-sky-300 text-[10px] tabular-nums"
                      >
                        {formatSignedPct(pVal, 0)}
                      </text>
                    </g>
                  );
                })}

                {/* Broker Axis Right */}
                {[0, 0.5, 1].map((frac, idx) => {
                  const bVal = minB + spanB * frac;
                  const yPos = yForBroker(bVal);
                  return (
                    <text
                      key={`b-${idx}`}
                      x={svgW - padR + 8}
                      y={yPos + 4}
                      textAnchor="start"
                      className="fill-emerald-600 dark:fill-emerald-300 text-[10px] tabular-nums"
                    >
                      {formatSignedNum(bVal)}
                    </text>
                  );
                })}

                {/* Zero line price */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForPrice(0)}
                  y2={yForPrice(0)}
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]/35"
                  strokeDasharray="4 4"
                />

                {/* Cumulative Price & Broker Lines */}
                <polyline
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="2.5"
                  points={priceLine}
                />
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.3"
                  strokeDasharray="5 3"
                  points={brokerLine}
                />

                {/* Panel Divider Label */}
                <text
                  x={padL}
                  y={210}
                  className="fill-[var(--wt-muted)] text-[10px] font-medium"
                >
                  Volume Transaksi (batang, ribu lot) &amp; Indeks Sentimen Media (−100 s.d. +100)
                </text>

                {/* Neutral Sentiment 0 Line */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yForSent(0)}
                  y2={yForSent(0)}
                  stroke="currentColor"
                  className="text-[var(--wt-border)]"
                  strokeDasharray="2 3"
                />
                <text
                  x={svgW - padR + 8}
                  y={yForSent(0) + 3}
                  className="fill-[var(--wt-muted)] text-[9.5px] tabular-nums"
                >
                  0
                </text>
                <text
                  x={svgW - padR + 8}
                  y={vTop + 8}
                  className="fill-amber-600 dark:fill-amber-300 text-[9.5px] tabular-nums"
                >
                  +100
                </text>
                <text
                  x={svgW - padR + 8}
                  y={vBot}
                  className="fill-amber-600 dark:fill-amber-300 text-[9.5px] tabular-nums"
                >
                  −100
                </text>

                {/* Volume Bars */}
                {summary.simulatedTimeline.map((pt, i) => {
                  const prevP =
                    i > 0 ? summary.simulatedTimeline[i - 1].cumPriceReturnPct : pt.cumPriceReturnPct;
                  const isUp = pt.cumPriceReturnPct >= prevP;
                  const barTop = yForVol(pt.volumeLotsK);
                  const barH = Math.max(3, vBot - barTop);
                  return (
                    <rect
                      key={`vol-${pt.periodIndex}`}
                      x={xForIdx(i) - 9}
                      y={barTop}
                      width="18"
                      height={barH}
                      rx="2"
                      fill={isUp ? '#10b981' : '#f43f5e'}
                      fillOpacity={i === playheadIndex ? 0.55 : 0.25}
                    />
                  );
                })}

                {/* Media Sentiment Curve */}
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.3"
                  points={sentLine}
                />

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
                        y2={vBot}
                        stroke={isAnswered ? '#10b981' : '#f59e0b'}
                        strokeWidth={isHere ? '1.8' : '1.2'}
                        strokeDasharray="3 3"
                        opacity="0.7"
                      />
                      <text
                        x={cx}
                        y={vBot + 15}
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
                <line
                  x1={playX}
                  x2={playX}
                  y1={pTop}
                  y2={vBot}
                  stroke="#0284c7"
                  strokeWidth="2"
                />
                <circle
                  cx={playX}
                  cy={yForPrice(activePoint.cumPriceReturnPct)}
                  r="4.5"
                  fill="#0ea5e9"
                />
                <circle
                  cx={playX}
                  cy={yForBroker(activePoint.brokerAccumIdx)}
                  r="4"
                  fill="#10b981"
                />

                {/* X-axis Labels */}
                {summary.simulatedTimeline.map((pt, i) =>
                  i % 3 === 0 || i === 15 ? (
                    <text
                      key={`lbl-${pt.periodIndex}`}
                      x={xForIdx(i)}
                      y={svgH - 8}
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
                    data-testid="sentiment-bandar-play-btn"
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
                    aria-label="Mundur satu hari"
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
                    aria-label="Maju satu hari"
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
                        data-testid={`sentiment-bandar-jump-${cp.code}`}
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
                  <span>Geser Garis Waktu Sesi</span>
                  <span>
                    {activePoint.label}
                    {activePoint.eventTag ? ` · ${activePoint.eventTag}` : ''}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="sentiment-bandar-playhead-slider"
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
                Selisih Disiplin +{formatSignedPct(summary.disciplineEdgePct, 1).replace('+', '')}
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
                  Jalur Terjebak Hype
                </div>
                <div className="text-[16px] font-semibold text-rose-700 dark:text-rose-300">
                  {formatSignedPct(summary.trapNetReturnPct, 2)}
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT ZONE (xl:col-span-5): Phase Verdict + 2 Stress Sliders + Real-Time Checkpoint Decisions + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Phase Verdict Card */}
          <section
            data-testid="sentiment-bandar-verdict-card"
            className={`rounded-xl border p-4 space-y-3 ${phaseMeta.borderClass} ${phaseMeta.bgClass}`}
          >
            <div className="flex items-start gap-2.5">
              <PhaseIcon className={`w-5 h-5 mt-0.5 shrink-0 ${phaseMeta.textClass}`} />
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Vonis Fase Bandarmologi &amp; Sentimen
                </div>
                <h3 className={`text-[15px] font-semibold leading-snug ${phaseMeta.textClass}`}>
                  {phaseMeta.label}
                </h3>
                <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                  {phaseMeta.desc}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--wt-border)]/70 tabular-nums text-[11.5px]">
              <div>
                <div className="text-[var(--wt-muted)]">Divergensi</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {formatSignedNum(summary.divergenceIndex)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Konsentrasi Top-3</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {summary.top3ConcentrationPct}%
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Skor Disiplin</div>
                <div className={`font-semibold ${phaseMeta.textClass}`}>
                  {summary.answeredCount > 0 ? `${summary.disciplineScore}/100` : '—'}
                </div>
              </div>
            </div>
          </section>

          {/* 2 Labeled Sliders */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Uji Stres Narasi Media &amp; Arus Broker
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
                    Intensitas Sentimen / Hype Media
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {formatSignedNum(params.mediaHypePct)}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="sentiment-bandar-slider-media"
                  min={-100}
                  max={100}
                  step={2}
                  value={params.mediaHypePct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      mediaHypePct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>−100% (Panik/Sepi)</span>
                  <span>0% (Netral)</span>
                  <span>+100% (Euforia/Viral)</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[var(--wt-text)]">
                    Arus Akumulasi Top-3 Broker
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {formatSignedNum(params.brokerAccumPct)}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="sentiment-bandar-slider-broker"
                  min={-100}
                  max={100}
                  step={2}
                  value={params.brokerAccumPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      brokerAccumPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>−100% (Distribusi Masif)</span>
                  <span>0% (Seimbang)</span>
                  <span>+100% (Akumulasi Kuat)</span>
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
              <p className="text-[12px] italic text-[var(--wt-muted)]">
                {activeCheckpoint.mediaHeadlineQuote}
              </p>
              <p className="text-[11.5px] text-[var(--wt-text)] pt-1">
                <strong>Catatan Arus Broker:</strong> {activeCheckpoint.brokerTapeNote}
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
                    data-testid={`sentiment-bandar-opt-${activeCheckpoint.code}-${opt.code}`}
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
                      {isSelected && activeCpEval.effectiveReturnDeltaPct !== null && (
                        <span className={`font-semibold ${meta.textClass}`}>
                          {meta.label} · {formatSignedPct(activeCpEval.effectiveReturnDeltaPct, 2)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Instant Diagnostic Feedback once answered */}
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
                      Dampak bersih {formatSignedPct(activeCpEval.effectiveReturnDeltaPct ?? 0, 2)}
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
                htmlFor="sentiment-bandar-reflection-input"
                className="text-[13px] font-semibold text-[var(--wt-text)]"
              >
                Catatan Refleksi Pribadi (Lokal Browser)
              </label>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id="sentiment-bandar-reflection-input"
              data-testid="sentiment-bandar-reflection-input"
              maxLength={400}
              rows={3}
              value={reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat aturan Anda saat membaca berita viral vs memeriksa arus broker Top-3 dan volume..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:border-[var(--wt-blue-fill)]"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
