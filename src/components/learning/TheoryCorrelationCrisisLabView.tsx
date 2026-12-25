import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Grid,
  Network,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  CORRELATION_CRISIS_SCENARIOS,
  computeCorrelationCrisisSimulation,
  getCorrelationCrisisScenarioById,
  type CorrelationActionOutcome,
  type CorrelationCrisisLabLocalState,
  type CorrelationCrisisParams,
  type CorrelationCrisisVerdict,
  type MatrixDisplayMode,
} from '../../lib/theoryCorrelationCrisisLab.ts';
import { getLoadedTheoryById, loadPartsForIds } from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryCorrelationCrisisLabViewProps {
  localState: CorrelationCrisisLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onSelectStep: (scenarioId: string, stepOrder: 1 | 2 | 3 | 4) => void;
  onChangeMatrixMode: (scenarioId: string, mode: MatrixDisplayMode) => void;
  onSelectAction: (
    scenarioId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (scenarioId: string, patch: Partial<CorrelationCrisisParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const VERDICT_META: Record<
  CorrelationCrisisVerdict,
  {
    label: string;
    subtitle: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  kokoh: {
    label: 'Kokoh · Terdiversifikasi Sejati',
    subtitle: 'Sumber risiko cukup terpisah atau penyangga kas memadai saat krisis.',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: ShieldCheck,
  },
  rentan_terkonsentrasi: {
    label: 'Rentan · Mulai Terkonsentrasi',
    subtitle: 'Manfaat diversifikasi menyusut tajam ketika tekanan likuiditas meluas.',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  korelasi_runtuh: {
    label: 'Korelasi Runtuh · Satu Taruhan Tunggal',
    subtitle: 'Aset bergerak serempak saat krisis; diversifikasi nominal gagal melindungi.',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: ShieldAlert,
  },
};

const OUTCOME_META: Record<
  CorrelationActionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    stroke: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Playbook',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    stroke: '#059669',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Disiplin',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    stroke: '#0284C7',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Rentan Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    stroke: '#D97706',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Krisis',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    stroke: '#E11D48',
    Icon: XCircle,
  },
};

const DIFF_LABELS: Record<'PEMULA' | 'MENENGAH' | 'LANJUTAN', string> = {
  PEMULA: 'Pemula',
  MENENGAH: 'Menengah',
  LANJUTAN: 'Lanjutan',
};

function fmtSignedPct(value: number): string {
  const fixed = value.toFixed(1).replace('.', ',');
  return value > 0 ? `+${fixed}%` : `${fixed}%`;
}

function fmtCorr(value: number): string {
  const fixed = value.toFixed(2).replace('.', ',');
  return value > 0 ? `+${fixed}` : fixed;
}

function cellColorStyle(val: number, isDiag: boolean): React.CSSProperties {
  if (isDiag) {
    return { backgroundColor: 'rgba(100, 116, 139, 0.16)' };
  }
  if (val >= 0.65) {
    const alpha = 0.18 + ((val - 0.65) / 0.35) * 0.42;
    return { backgroundColor: `rgba(225, 29, 72, ${alpha.toFixed(2)})` };
  }
  if (val >= 0.35) {
    const alpha = 0.12 + ((val - 0.35) / 0.30) * 0.24;
    return { backgroundColor: `rgba(217, 119, 6, ${alpha.toFixed(2)})` };
  }
  if (val >= 0) {
    const alpha = 0.06 + (val / 0.35) * 0.12;
    return { backgroundColor: `rgba(2, 132, 199, ${alpha.toFixed(2)})` };
  }
  const alpha = 0.12 + (Math.min(0.6, Math.abs(val)) / 0.6) * 0.28;
  return { backgroundColor: `rgba(5, 150, 105, ${alpha.toFixed(2)})` };
}

interface CorrelationMatrixTableProps {
  title: string;
  subtitle: string;
  labels: [string, string, string, string, string];
  matrix: number[][];
  avgCorr: number;
  effBets: number;
}

function CorrelationMatrixTable({
  title,
  subtitle,
  labels,
  matrix,
  avgCorr,
  effBets,
}: CorrelationMatrixTableProps) {
  return (
    <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-2.5 min-w-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">{title}</div>
          <div className="text-[11px] text-[var(--wt-muted)]">{subtitle}</div>
        </div>
        <div className="text-right shrink-0 tabular-nums">
          <div className="text-[11px] font-mono font-semibold text-[var(--wt-text)]">
            r̄ {fmtCorr(avgCorr)}
          </div>
          <div className="text-[10.5px] text-[var(--wt-muted)]">
            {effBets.toFixed(1).replace('.', ',')} taruhan bebas
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-[10.5px] tabular-nums">
          <thead>
            <tr>
              <th className="p-1 text-left text-[var(--wt-muted)] font-normal w-[68px]" />
              {labels.map((lbl) => (
                <th
                  key={lbl}
                  className="p-1 text-center font-medium text-[var(--wt-muted)] truncate max-w-[60px]"
                  title={lbl}
                >
                  {lbl.slice(0, 7)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={labels[i]}>
                <th
                  className="p-1 text-left font-medium text-[var(--wt-text)] truncate max-w-[68px] pr-1.5"
                  title={labels[i]}
                >
                  {labels[i]}
                </th>
                {row.map((val, j) => {
                  const isDiag = i === j;
                  return (
                    <td
                      key={`${i}-${j}`}
                      style={cellColorStyle(val, isDiag)}
                      className={`p-1 text-center font-mono border border-[var(--wt-border)]/70 rounded-xs ${
                        isDiag
                          ? 'text-[var(--wt-muted)] font-normal'
                          : val >= 0.65
                            ? 'text-rose-900 dark:text-rose-100 font-semibold'
                            : val <= -0.1
                              ? 'text-emerald-900 dark:text-emerald-100 font-semibold'
                              : 'text-[var(--wt-text)] font-medium'
                      }`}
                      title={`${labels[i]} vs ${labels[j]}: ${fmtCorr(val)}`}
                    >
                      {val.toFixed(2).replace('.', ',')}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function TheoryCorrelationCrisisLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onSelectStep,
  onChangeMatrixMode,
  onSelectAction,
  onChangeParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryCorrelationCrisisLabViewProps) {
  const [theoryRefreshTick, setTheoryRefreshTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CORRELATION_CRISIS_SCENARIOS;
    const matches = CORRELATION_CRISIS_SCENARIOS.filter((s) =>
      `${s.title} ${s.shortTitle} ${s.categoryTag} ${s.assetContext} ${s.whySummary}`
        .toLowerCase()
        .includes(q)
    );
    return matches.length > 0 ? matches : CORRELATION_CRISIS_SCENARIOS;
  }, [searchQuery]);

  const activeScenario = useMemo(() => {
    const found = visibleScenarios.find((s) => s.id === localState.activeScenarioId);
    return found ?? getCorrelationCrisisScenarioById(localState.activeScenarioId);
  }, [localState.activeScenarioId, visibleScenarios]);

  const scenarioState =
    localState.scenarios[activeScenario.id] ?? {
      scenarioId: activeScenario.id,
      activeStepOrder: 1 as const,
      visitedStepOrders: [1 as const],
      selectedActionId: null,
      matrixMode: 'side_by_side' as MatrixDisplayMode,
      params: { ...activeScenario.defaultParams },
      reflectionNote: '',
      updatedAtIso: new Date().toISOString(),
    };

  const simulation = useMemo(
    () =>
      computeCorrelationCrisisSimulation(
        activeScenario,
        scenarioState.selectedActionId,
        scenarioState.params
      ),
    [activeScenario, scenarioState.selectedActionId, scenarioState.params]
  );

  const activeStep = useMemo(
    () =>
      activeScenario.transmissionSteps.find(
        (st) => st.stepOrder === scenarioState.activeStepOrder
      ) ?? activeScenario.transmissionSteps[0],
    [activeScenario.transmissionSteps, scenarioState.activeStepOrder]
  );

  const allLinkedTheoryIds = useMemo(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    for (const st of activeScenario.transmissionSteps) ids.add(st.linkedTheoryId);
    for (const a of activeScenario.actions) ids.add(a.linkedTheoryId);
    return Array.from(ids);
  }, [activeScenario]);

  useEffect(() => {
    let cancelled = false;
    void loadPartsForIds(allLinkedTheoryIds).then(() => {
      if (!cancelled) setTheoryRefreshTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [allLinkedTheoryIds]);

  const resolveTheory = (id: string) => {
    void theoryRefreshTick;
    return getLoadedTheoryById(id);
  };

  const verdictInfo = VERDICT_META[simulation.verdict];
  const VerdictIcon = verdictInfo.Icon;

  const activeActionEval = simulation.selectedEvaluation;
  const activeActionMeta = OUTCOME_META[activeActionEval.effectiveOutcome];
  const ActiveActionIcon = activeActionMeta.Icon;
  const hasChosenAction = scenarioState.selectedActionId !== null;

  // Dual-panel SVG chart dimensions
  const chartW = 700;
  const topChartH = 195;
  const botChartH = 175;
  const padL = 48;
  const padR = 18;
  const padT = 18;
  const padB = 26;
  const plotW = chartW - padL - padR;

  const topPlotH = topChartH - padT - padB;
  const botPlotH = botChartH - padT - padB;

  const periodCount = simulation.simulatedPeriods.length;
  const xForIndex = (idx: number) =>
    padL + (periodCount <= 1 ? 0 : (idx / (periodCount - 1)) * plotW);

  const topMinMax = useMemo(() => {
    const vals: number[] = [100];
    for (const p of simulation.simulatedPeriods) {
      vals.push(p.naivePortfolioIndex, p.hedgedPortfolioIndex);
    }
    const min = Math.floor((Math.min(...vals) - 4) / 5) * 5;
    const max = Math.ceil((Math.max(...vals) + 4) / 5) * 5;
    return { min, max: Math.max(max, min + 10) };
  }, [simulation.simulatedPeriods]);

  const yForTop = (val: number) =>
    padT + ((topMinMax.max - val) / (topMinMax.max - topMinMax.min)) * topPlotH;

  const yForCorr = (corr: number) => {
    // Map -0.35..1.00 cleanly across top chart
    const clamped = Math.max(-0.35, Math.min(1, corr));
    return padT + ((1 - clamped) / 1.35) * topPlotH;
  };

  const botMinMax = useMemo(() => {
    const vals: number[] = [0];
    for (const ev of simulation.evaluations) {
      for (const pt of ev.equityCurvePct) vals.push(pt.cumReturnPct);
    }
    const min = Math.floor((Math.min(...vals) - 4) / 5) * 5;
    const max = Math.ceil((Math.max(...vals) + 4) / 5) * 5;
    return { min, max: Math.max(max, min + 10) };
  }, [simulation.evaluations]);

  const yForBot = (val: number) =>
    padT + ((botMinMax.max - val) / (botMinMax.max - botMinMax.min)) * botPlotH;

  const highlightX1 = xForIndex(Math.max(0, activeStep.highlightStartP - 1));
  const highlightX2 = xForIndex(Math.min(periodCount - 1, activeStep.highlightEndP - 1));

  const naivePath = simulation.simulatedPeriods
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xForIndex(idx).toFixed(1)},${yForTop(p.naivePortfolioIndex).toFixed(1)}`)
    .join(' ');
  const hedgedPath = simulation.simulatedPeriods
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xForIndex(idx).toFixed(1)},${yForTop(p.hedgedPortfolioIndex).toFixed(1)}`)
    .join(' ');
  const corrPath = simulation.simulatedPeriods
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${xForIndex(idx).toFixed(1)},${yForCorr(p.rollingCorr).toFixed(1)}`)
    .join(' ');

  const isDefaultParams =
    Math.abs(scenarioState.params.crisisCorrTarget - activeScenario.defaultParams.crisisCorrTarget) <
      0.005 && scenarioState.params.cashBufferPct === activeScenario.defaultParams.cashBufferPct;

  const completedStepsCount = scenarioState.visitedStepOrders.length;

  return (
    <section
      className="space-y-4"
      data-testid="correlation-crisis-lab-view"
      aria-label="Lab Ilusi Diversifikasi & Korelasi Saat Krisis"
    >
      {/* Scenario Switcher & Header */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-blue)]">
                Lab Korelasi Krisis
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeScenario.categoryTag}</span>
              <span aria-hidden="true">·</span>
              <span>{DIFF_LABELS[activeScenario.difficulty]}</span>
              <span aria-hidden="true">·</span>
              <span>{completedStepsCount}/4 tahap dijelajahi</span>
            </div>
            <h2 className="text-[19px] sm:text-[22px] font-semibold tracking-tight text-[var(--wt-text)] [text-wrap:balance]">
              {activeScenario.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)]">
              {activeScenario.assetContext} — Seluruh riwayat, skor keputusan, dan catatan disimpan lokal di perangkat ini.
            </p>
          </div>
          <button
            type="button"
            data-testid="corrlab-reset-btn"
            onClick={() => onResetScenario(activeScenario.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors self-start whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulangi Skenario
          </button>
        </div>

        {/* Scenario Selector Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--wt-border)]"
          role="tablist"
          aria-label="Pilih skenario krisis korelasi"
        >
          {visibleScenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            const scProg = localState.scenarios[sc.id];
            const hasDecision = Boolean(scProg?.selectedActionId);
            return (
              <button
                key={sc.id}
                type="button"
                role="tab"
                data-testid={`corrlab-case-tab-${sc.id}`}
                aria-selected={isSelected}
                onClick={() => onSelectScenario(sc.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)] text-white'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {hasDecision && (
                  <CheckCircle2
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  />
                )}
                <span>{sc.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Illusion vs Reality Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
              Ilusi di Masa Tenang
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--wt-text)]">
              {activeScenario.calmIllusionText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
              Realitas Saat Krisis
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--wt-text)]">
              {activeScenario.crisisRealityText}
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE: Transmission Chain + 5x5 Matrix + Dual Chart */}
        <div className="xl:col-span-7 space-y-4 min-w-0">
          {/* 4-Stage Causal Transmission Chain */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5"
            data-testid="corrlab-transmission-map"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--wt-text)]">
                <Network className="w-4 h-4 text-[var(--wt-blue)]" />
                <span>Peta Transmisi Berantai</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                <span>
                  Fase aktif: P{activeStep.highlightStartP}–P{activeStep.highlightEndP}
                </span>
                <button
                  type="button"
                  aria-label="Tahap transmisi sebelumnya"
                  disabled={scenarioState.activeStepOrder <= 1}
                  onClick={() =>
                    onSelectStep(
                      activeScenario.id,
                      Math.max(1, scenarioState.activeStepOrder - 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="p-1 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Tahap transmisi berikutnya"
                  disabled={scenarioState.activeStepOrder >= 4}
                  onClick={() =>
                    onSelectStep(
                      activeScenario.id,
                      Math.min(4, scenarioState.activeStepOrder + 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="p-1 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {activeScenario.transmissionSteps.map((step, idx) => {
                const isActive = step.stepOrder === scenarioState.activeStepOrder;
                const isVisited = scenarioState.visitedStepOrders.includes(step.stepOrder);
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`corrlab-step-btn-${step.stepOrder}`}
                    onClick={() => onSelectStep(activeScenario.id, step.stepOrder)}
                    className={`relative text-left p-3 rounded-lg border transition-colors ${
                      isActive
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue)]/10'
                        : isVisited
                          ? 'border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 hover:bg-[var(--wt-elevated)]'
                          : 'border-[var(--wt-border)] bg-[var(--wt-bg)] hover:bg-[var(--wt-elevated)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] text-[var(--wt-muted)] tabular-nums mb-1">
                      <span className={isActive ? 'font-semibold text-[var(--wt-blue)]' : ''}>
                        0{step.stepOrder}. {step.stageTag}
                      </span>
                      {idx < 3 && (
                        <ArrowRight className="w-3 h-3 opacity-50 hidden lg:block shrink-0" />
                      )}
                    </div>
                    <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                      {step.shortLabel}
                    </div>
                    <div className="mt-1 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                      P{step.highlightStartP}–P{step.highlightEndP}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Transmission Node Explanation */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  0{activeStep.stepOrder}. {activeStep.title}
                </h3>
                {(() => {
                  const th = resolveTheory(activeStep.linkedTheoryId);
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenTheory(activeStep.linkedTheoryId)}
                      className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap shrink-0"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      {th ? th.code : activeStep.linkedTheoryId}
                    </button>
                  );
                })()}
              </div>
              <p className="text-[12.5px] leading-relaxed text-[var(--wt-text)] max-w-[70ch]">
                {activeStep.whyItHappens}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1 text-[12px]">
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
                    Pemicu Fundamental
                  </div>
                  <p className="text-[var(--wt-text)] leading-relaxed">
                    {activeStep.fundamentalTrigger}
                  </p>
                </div>
                <div className="space-y-0.5">
                  <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
                    Bias Perilaku Pelaku Pasar
                  </div>
                  <p className="text-[var(--wt-text)] leading-relaxed">
                    {activeStep.behavioralTrap}
                  </p>
                </div>
              </div>
              <div className="text-[11.5px] text-[var(--wt-muted)] pt-1 border-t border-[var(--wt-border)]">
                Petunjuk pada grafik: {activeStep.visualCue}
              </div>
            </div>
          </div>

          {/* 5x5 Correlation Matrix Panel */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="corrlab-matrix-panel"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--wt-text)]">
                <Grid className="w-4 h-4 text-[var(--wt-blue)]" />
                <span>Matriks Korelasi 5×5: Masa Tenang vs Krisis</span>
              </div>
              <div
                className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--wt-elevated)] self-start"
                role="tablist"
                aria-label="Mode tampilan matriks korelasi"
              >
                {[
                  { id: 'side_by_side' as const, label: 'Berdampingan' },
                  { id: 'calm' as const, label: 'Masa Tenang' },
                  { id: 'crisis' as const, label: 'Saat Krisis' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    data-testid={`corrlab-matrix-mode-${m.id}`}
                    aria-selected={scenarioState.matrixMode === m.id}
                    onClick={() => onChangeMatrixMode(activeScenario.id, m.id)}
                    className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      scenarioState.matrixMode === m.id
                        ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                        : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`grid grid-cols-1 gap-3 ${
                scenarioState.matrixMode === 'side_by_side' ? 'lg:grid-cols-2' : ''
              }`}
            >
              {(scenarioState.matrixMode === 'side_by_side' ||
                scenarioState.matrixMode === 'calm') && (
                <CorrelationMatrixTable
                  title="Rezim Masa Tenang"
                  subtitle="Korelasi historis saat likuiditas normal"
                  labels={activeScenario.assetLabels}
                  matrix={activeScenario.calmMatrix}
                  avgCorr={simulation.calmAvgCorr}
                  effBets={simulation.calmEffectiveBets}
                />
              )}
              {(scenarioState.matrixMode === 'side_by_side' ||
                scenarioState.matrixMode === 'crisis') && (
                <CorrelationMatrixTable
                  title="Rezim Saat Krisis (Uji Stres)"
                  subtitle={`Target r̄ ${fmtCorr(simulation.dynamicCrisisAvgCorr)} · Efek kas → ${fmtCorr(simulation.effectiveAvgCorrWithCash)}`}
                  labels={activeScenario.assetLabels}
                  matrix={simulation.dynamicCrisisMatrix}
                  avgCorr={simulation.effectiveAvgCorrWithCash}
                  effBets={simulation.crisisEffectiveBets}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--wt-muted)] pt-1">
              <span>Skala korelasi:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-xs bg-emerald-500/35 border border-[var(--wt-border)]" />
                Lindung nilai (&lt; 0,00)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-xs bg-sky-500/20 border border-[var(--wt-border)]" />
                Mandiri (0,00–0,34)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-xs bg-amber-500/30 border border-[var(--wt-border)]" />
                Rentan (0,35–0,64)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-3 h-3 rounded-xs bg-rose-500/45 border border-[var(--wt-border)]" />
                Menyatu (≥ 0,65)
              </span>
            </div>
          </div>

          {/* Dual-Panel SVG Chart: Portfolio vs Rolling Corr & Action Curves */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="corrlab-dual-chart"
          >
            <div className="space-y-0.5">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Panel Atas: Portofolio Naif vs Terlindungi &amp; Lonjakan Korelasi
              </h3>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-emerald-600" />
                  Struktur Terlindungi (Indeks)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-rose-600" />
                  Portofolio Naif (Indeks)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block w-3 h-0.5 bg-sky-600" />
                  Korelasi Bergulir (garis putus)
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${topChartH}`}
                className="w-full h-auto min-w-[420px] block"
                role="img"
                aria-label="Grafik perbandingan portofolio naif, portofolio terlindungi, dan lonjakan korelasi bergulir selama 12 periode"
              >
                {/* Highlighted active transmission phase */}
                <rect
                  x={highlightX1}
                  y={padT}
                  width={Math.max(12, highlightX2 - highlightX1)}
                  height={topPlotH}
                  fill="rgba(59, 130, 246, 0.11)"
                />
                {/* Horizontal gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + t * topPlotH;
                  const val = topMinMax.max - t * (topMinMax.max - topMinMax.min);
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.12"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-[var(--wt-muted)] text-[10px] font-mono tabular-nums"
                      >
                        {Math.round(val)}
                      </text>
                    </g>
                  );
                })}
                {/* Baseline 100 */}
                {topMinMax.min <= 100 && topMinMax.max >= 100 && (
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={yForTop(100)}
                    y2={yForTop(100)}
                    stroke="currentColor"
                    strokeOpacity="0.28"
                  />
                )}
                <path
                  d={corrPath}
                  fill="none"
                  stroke="#0284C7"
                  strokeWidth="1.8"
                  strokeDasharray="5 4"
                  opacity="0.88"
                />
                <path d={naivePath} fill="none" stroke="#E11D48" strokeWidth="2.3" />
                <path d={hedgedPath} fill="none" stroke="#059669" strokeWidth="2.5" />
                {simulation.simulatedPeriods.map((p, idx) => (
                  <text
                    key={p.label}
                    x={xForIndex(idx)}
                    y={topChartH - 8}
                    textAnchor="middle"
                    className="fill-[var(--wt-muted)] text-[10px] font-mono tabular-nums"
                  >
                    {p.label}
                  </text>
                ))}
              </svg>
            </div>

            <div className="pt-2 border-t border-[var(--wt-border)] space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Panel Bawah: Perbandingan Imbal Hasil Kumulatif Aksi (A–D)
                </h3>
                <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                  Selisih disiplin optimal vs jebakan: {fmtSignedPct(simulation.disciplineEdgePct)}
                </span>
              </div>
              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartW} ${botChartH}`}
                  className="w-full h-auto min-w-[420px] block"
                  role="img"
                  aria-label="Grafik perbandingan imbal hasil kumulatif keempat pilihan keputusan A sampai D"
                >
                  <rect
                    x={highlightX1}
                    y={padT}
                    width={Math.max(12, highlightX2 - highlightX1)}
                    height={botPlotH}
                    fill="rgba(59, 130, 246, 0.08)"
                  />
                  {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                    const y = padT + t * botPlotH;
                    const val = botMinMax.max - t * (botMinMax.max - botMinMax.min);
                    return (
                      <g key={t}>
                        <line
                          x1={padL}
                          x2={chartW - padR}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity="0.12"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          className="fill-[var(--wt-muted)] text-[10px] font-mono tabular-nums"
                        >
                          {val > 0 ? `+${Math.round(val)}%` : `${Math.round(val)}%`}
                        </text>
                      </g>
                    );
                  })}
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={yForBot(0)}
                    y2={yForBot(0)}
                    stroke="currentColor"
                    strokeOpacity="0.3"
                  />
                  {simulation.evaluations.map((ev) => {
                    const isFocused = ev.action.id === activeActionEval.action.id;
                    const stroke = OUTCOME_META[ev.effectiveOutcome].stroke;
                    const d = ev.equityCurvePct
                      .map(
                        (pt, idx) =>
                          `${idx === 0 ? 'M' : 'L'}${xForIndex(idx).toFixed(1)},${yForBot(pt.cumReturnPct).toFixed(1)}`
                      )
                      .join(' ');
                    return (
                      <path
                        key={ev.action.id}
                        d={d}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isFocused ? 2.8 : 1.5}
                        opacity={isFocused ? 1 : 0.42}
                      />
                    );
                  })}
                  {simulation.simulatedPeriods.map((p, idx) => (
                    <text
                      key={p.label}
                      x={xForIndex(idx)}
                      y={botChartH - 8}
                      textAnchor="middle"
                      className="fill-[var(--wt-muted)] text-[10px] font-mono tabular-nums"
                    >
                      {p.label}
                    </text>
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Verdict, Stress Sliders, Actions A-D, Theories & Reflection */}
        <div className="xl:col-span-5 space-y-4 min-w-0">
          {/* Resilience Verdict Card */}
          <div
            className={`rounded-xl border p-4 space-y-3 ${verdictInfo.borderClass} ${verdictInfo.bgClass}`}
            data-testid="corrlab-verdict-card"
          >
            <div className="flex items-start gap-2.5">
              <VerdictIcon className={`w-5 h-5 mt-0.5 shrink-0 ${verdictInfo.textClass}`} />
              <div className="space-y-0.5 min-w-0">
                <div className={`text-[13.5px] font-semibold ${verdictInfo.textClass}`}>
                  {verdictInfo.label}
                </div>
                <p className="text-[12px] text-[var(--wt-text)]/90 leading-snug">
                  {verdictInfo.subtitle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-current/15 text-[11.5px] tabular-nums">
              <div>
                <div className="text-[var(--wt-muted)]">Korelasi Krisis</div>
                <div className="text-[15px] font-mono font-semibold text-[var(--wt-text)]">
                  {fmtCorr(simulation.effectiveAvgCorrWithCash)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Lonjakan vs Tenang</div>
                <div className="text-[15px] font-mono font-semibold text-[var(--wt-text)]">
                  {fmtCorr(simulation.corrJumpDelta)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Taruhan Independen</div>
                <div className="text-[15px] font-mono font-semibold text-[var(--wt-text)]">
                  {simulation.crisisEffectiveBets.toFixed(1).replace('.', ',')}/5
                </div>
              </div>
            </div>
          </div>

          {/* Stress Test Sliders */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--wt-text)]">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue)]" />
                <span>Uji Stres Parameter</span>
              </div>
              {!isDefaultParams && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeParams(activeScenario.id, { ...activeScenario.defaultParams })
                  }
                  className="text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap shrink-0"
                >
                  Kembalikan Default
                </button>
              )}
            </div>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[var(--wt-text)]">
                  Target Korelasi Krisis (r̄)
                </span>
                <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                  {fmtCorr(scenarioState.params.crisisCorrTarget)}
                </span>
              </div>
              <input
                type="range"
                data-testid="corrlab-slider-corr"
                min={-0.2}
                max={0.95}
                step={0.02}
                value={scenarioState.params.crisisCorrTarget}
                onChange={(e) =>
                  onChangeParams(activeScenario.id, {
                    crisisCorrTarget: Number(e.target.value),
                  })
                }
                className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
              />
              <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                <span>−0,20 (Hedging kuat)</span>
                <span>+0,95 (Kontagion total)</span>
              </div>
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[var(--wt-text)]">
                  Penyangga Kas Defensif (%)
                </span>
                <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                  {scenarioState.params.cashBufferPct}%
                </span>
              </div>
              <input
                type="range"
                data-testid="corrlab-slider-cash"
                min={0}
                max={40}
                step={5}
                value={scenarioState.params.cashBufferPct}
                onChange={(e) =>
                  onChangeParams(activeScenario.id, {
                    cashBufferPct: Number(e.target.value),
                  })
                }
                className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
              />
              <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                <span>0% (Penuh risiko)</span>
                <span>40% (Konservatif siaga)</span>
              </div>
            </label>
          </div>

          {/* 4 Tactical Action Test Buttons (A-D) */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Uji Skenario Aksi (A–D)
              </h3>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                Pilih satu tindakan untuk membandingkan return akhir, Max Drawdown, dan kebutuhan balik modal.
              </p>
            </div>

            <div className="space-y-2">
              {simulation.evaluations.map((ev) => {
                const isSelected = scenarioState.selectedActionId === ev.action.id;
                const meta = OUTCOME_META[ev.effectiveOutcome];
                const Icon = meta.Icon;
                const isPositive = ev.netReturnPct >= 0;
                return (
                  <button
                    key={ev.action.id}
                    type="button"
                    data-testid={`corrlab-action-btn-${ev.action.code}`}
                    onClick={() =>
                      onSelectAction(
                        activeScenario.id,
                        ev.action.id,
                        ev.action.linkedTheoryId,
                        ev.effectiveOutcome === 'optimal' || ev.effectiveOutcome === 'prudent'
                      )
                    }
                    className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1.5 ${
                      isSelected
                        ? `${meta.borderClass} ${meta.bgClass}`
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/60 hover:bg-[var(--wt-elevated)]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                        <span className="font-mono mr-1.5">{ev.action.code}.</span>
                        {ev.action.label}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 tabular-nums ${
                          isPositive
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {isPositive ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        {fmtSignedPct(ev.netReturnPct)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--wt-muted)] tabular-nums">
                      <span>{ev.action.timingLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>DD -{ev.maxDrawdownPct.toFixed(1).replace('.', ',')}%</span>
                      <span aria-hidden="true">·</span>
                      <span>CVaR {fmtSignedPct(ev.cvar95Pct)}</span>
                      {hasChosenAction && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className={`inline-flex items-center gap-1 font-medium ${meta.textClass}`}>
                            <Icon className="w-3 h-3" />
                            {meta.label}
                          </span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Post-Selection Diagnostic Feedback */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 p-3 space-y-2 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 font-semibold ${activeActionMeta.textClass}`}>
                  <ActiveActionIcon className="w-4 h-4" />
                  Opsi {activeActionEval.action.code} · {activeActionMeta.label}
                </span>
                <span className="font-mono text-[11px] text-[var(--wt-muted)] tabular-nums">
                  Balik modal: +{activeActionEval.recoveryNeededPct.toFixed(1).replace('.', ',')}%
                </span>
              </div>
              <p className="text-[var(--wt-text)] leading-relaxed">
                {activeActionEval.action.whyOutcomeOccurs}
              </p>
              <div className="pt-1.5 border-t border-[var(--wt-border)] text-[11.5px]">
                <span className="font-semibold text-[var(--wt-text)]">Aturan Tindakan: </span>
                <span className="text-[var(--wt-muted)]">
                  {activeActionEval.action.actionPlaybookRule}
                </span>
              </div>
              {activeActionEval.opportunityCostPct > 0 && (
                <div className="text-[11px] text-amber-700 dark:text-amber-300 tabular-nums">
                  Biaya peluang dibanding opsi terbaik: −
                  {activeActionEval.opportunityCostPct.toFixed(1).replace('.', ',')}%
                </div>
              )}
            </div>
          </div>

          {/* Core Summary & Verified Theory Links */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--wt-text)]">
                Ringkasan Sebab &amp; Tindakan Kunci
              </div>
              <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                {activeScenario.whySummary}
              </p>
              <p className="text-[12px] text-[var(--wt-text)] leading-relaxed font-medium">
                Tindakan utama: {activeScenario.actionSummary}
              </p>
            </div>

            <div className="pt-2 border-t border-[var(--wt-border)] space-y-1.5">
              <div className="text-[11.5px] font-semibold text-[var(--wt-muted)]">
                Teori Terkait di Ruang Baca
              </div>
              <div className="flex flex-col gap-1.5">
                {activeScenario.relatedTheoryIds.map((tid) => {
                  const th = resolveTheory(tid);
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onOpenTheory(tid)}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 text-left text-[12px] hover:bg-[var(--wt-elevated)] transition-colors"
                    >
                      <span className="truncate text-[var(--wt-text)] font-medium">
                        {th ? `${th.code} · ${th.title}` : tid}
                      </span>
                      <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Local Reflection Journal */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`corrlab-reflection-${activeScenario.id}`}
                className="text-[13px] font-semibold text-[var(--wt-text)]"
              >
                Catatan Refleksi Pribadi
              </label>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {scenarioState.reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id={`corrlab-reflection-${activeScenario.id}`}
              data-testid="corrlab-reflection-textarea"
              rows={3}
              maxLength={400}
              value={scenarioState.reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat sumber risiko mana yang paling tumpang tindih di portofolio Anda dan aturan kas/rebalancing yang akan dipakai..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
