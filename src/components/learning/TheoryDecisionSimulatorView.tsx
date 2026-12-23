import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Lock,
  RotateCcw,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  BEI_DECISION_SCENARIOS,
  computeScenarioRunSummary,
  loadScenarioProgressMap,
  recordScenarioChoiceProgress,
  resetScenarioRunProgress,
  saveScenarioProgressMap,
  type MarketDecisionScenario,
  type ScenarioChoice,
  type ScenarioChoiceOutcome,
  type ScenarioProgressMap,
} from '../../lib/theoryDecisionScenarios.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryDecisionSimulatorViewProps {
  searchQuery?: string;
  selectedScenarioId?: string | null;
  onSelectScenario?: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
  onCreditTheoryMastery?: (theoryId: string, isOptimal: boolean) => void;
}

const OUTCOME_META: Record<
  ScenarioChoiceOutcome,
  {
    label: string;
    cardBorder: string;
    cardBg: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Keputusan Optimal',
    cardBorder: 'border-emerald-500/45',
    cardBg: 'bg-emerald-500/8',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  acceptable: {
    label: 'Cukup Terukur',
    cardBorder: 'border-sky-500/40',
    cardBg: 'bg-sky-500/8',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Berisiko Tinggi',
    cardBorder: 'border-amber-500/45',
    cardBg: 'bg-amber-500/8',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Pasar',
    cardBorder: 'border-rose-500/45',
    cardBg: 'bg-rose-500/8',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

function formatIdrCompact(amount: number): string {
  const jutaan = amount / 1_000_000;
  return `Rp${jutaan.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} jt`;
}

function formatSignedPct(val: number): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toLocaleString('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  })}%`;
}

function findNextStageIndex(
  scenario: MarketDecisionScenario,
  stageChoices: Record<string, string>
): number {
  const firstUnanswered = scenario.stages.findIndex((st) => !stageChoices[st.id]);
  if (firstUnanswered >= 0) return firstUnanswered;
  return scenario.stages.length - 1;
}

export function TheoryDecisionSimulatorView({
  searchQuery = '',
  selectedScenarioId = null,
  onSelectScenario,
  onOpenTheory,
  onCreditTheoryMastery,
}: TheoryDecisionSimulatorViewProps) {
  const [progressMap, setProgressMap] = useState<ScenarioProgressMap>(() =>
    loadScenarioProgressMap()
  );
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [internalScenarioId, setInternalScenarioId] = useState<string>(
    selectedScenarioId ?? BEI_DECISION_SCENARIOS[0].id
  );
  const [activeStageIdx, setActiveStageIdx] = useState<number>(0);
  const [, setPartsLoadedTick] = useState(0);

  const effectiveScenarioId = selectedScenarioId ?? internalScenarioId;

  const sectors = useMemo(
    () => Array.from(new Set(BEI_DECISION_SCENARIOS.map((s) => s.sectorTag))),
    []
  );

  // Preload all related theory chunks so debrief citations show exact theory titles
  const allRelatedTheoryIds = useMemo(() => {
    const set = new Set<string>();
    for (const sc of BEI_DECISION_SCENARIOS) {
      for (const tid of sc.relatedTheoryIds) set.add(tid);
      for (const st of sc.stages) {
        for (const ch of st.choices) set.add(ch.theoryId);
      }
    }
    return Array.from(set);
  }, []);

  useEffect(() => {
    let active = true;
    loadPartsForIds(allRelatedTheoryIds)
      .then(() => {
        if (active) setPartsLoadedTick((n) => n + 1);
      })
      .catch(() => {
        // Fallback labels remain usable
      });
    return () => {
      active = false;
    };
  }, [allRelatedTheoryIds]);

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BEI_DECISION_SCENARIOS.filter((sc) => {
      if (selectedSector !== 'ALL' && sc.sectorTag !== selectedSector) return false;
      if (!q) return true;
      const hay = [
        sc.title,
        sc.subtitle,
        sc.sectorTag,
        sc.tickers.join(' '),
        sc.briefingSummary,
        sc.stages.map((st) => `${st.title} ${st.situationBrief}`).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [selectedSector, searchQuery]);

  const activeScenario = useMemo(() => {
    const matched = BEI_DECISION_SCENARIOS.find((s) => s.id === effectiveScenarioId);
    if (matched) return matched;
    return filteredScenarios[0] ?? BEI_DECISION_SCENARIOS[0];
  }, [effectiveScenarioId, filteredScenarios]);

  const activeRecord = progressMap[activeScenario.id];
  const stageChoices = activeRecord?.stageChoices ?? {};

  // Keep active stage synchronized when switching scenarios
  useEffect(() => {
    const rec = progressMap[activeScenario.id];
    setActiveStageIdx(findNextStageIndex(activeScenario, rec?.stageChoices ?? {}));
    // Only run on scenario change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeScenario.id]);

  const summary = useMemo(
    () => computeScenarioRunSummary(activeScenario, stageChoices),
    [activeScenario, stageChoices]
  );

  const safeStageIdx = Math.min(Math.max(0, activeStageIdx), activeScenario.stages.length - 1);
  const currentStage = activeScenario.stages[safeStageIdx];
  const currentStagePickedId = stageChoices[currentStage.id] ?? null;
  const currentSelectedChoice =
    currentStage.choices.find((c) => c.id === currentStagePickedId) ?? null;
  const currentOptimalChoice =
    currentStage.choices.find((c) => c.outcome === 'optimal') ?? currentStage.choices[0];

  // Overall stats across all scenarios
  const globalStats = useMemo(() => {
    const records = Object.values(progressMap);
    const completed = records.filter((r) => r.completed);
    const avgComposite =
      completed.length > 0
        ? Math.round(
            completed.reduce((acc, r) => acc + r.compositeScore, 0) / completed.length
          )
        : 0;
    const totalDecisions = records.reduce(
      (acc, r) => acc + Object.keys(r.stageChoices).length,
      0
    );
    return {
      completedCount: completed.length,
      avgComposite,
      totalDecisions,
    };
  }, [progressMap]);

  const selectScenario = (scenarioId: string) => {
    setInternalScenarioId(scenarioId);
    onSelectScenario?.(scenarioId);
  };

  const handleChooseOption = (choice: ScenarioChoice) => {
    if (currentSelectedChoice) return;
    const nextMap = recordScenarioChoiceProgress(
      activeScenario,
      progressMap,
      currentStage.id,
      choice.id
    );
    setProgressMap(nextMap);
    saveScenarioProgressMap(nextMap);
    onCreditTheoryMastery?.(choice.theoryId, choice.outcome === 'optimal');
  };

  const handleResetScenario = () => {
    const nextMap = resetScenarioRunProgress(activeScenario.id, progressMap);
    setProgressMap(nextMap);
    saveScenarioProgressMap(nextMap);
    setActiveStageIdx(0);
  };

  const handleAdvanceStage = () => {
    if (safeStageIdx < activeScenario.stages.length - 1) {
      setActiveStageIdx(safeStageIdx + 1);
    }
  };

  const nextScenario = useMemo(() => {
    const idx = BEI_DECISION_SCENARIOS.findIndex((s) => s.id === activeScenario.id);
    if (idx < 0) return BEI_DECISION_SCENARIOS[0];
    return BEI_DECISION_SCENARIOS[(idx + 1) % BEI_DECISION_SCENARIOS.length];
  }, [activeScenario.id]);

  // SVG Equity Curve geometry
  const chartGeometry = useMemo(() => {
    const width = 560;
    const height = 210;
    const padL = 58;
    const padR = 20;
    const padT = 18;
    const padB = 30;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const allVals = [
      ...summary.optimalEquitySeries,
      ...summary.benchmarkEquitySeries,
      ...summary.userEquitySeries,
    ];
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const span = Math.max(15_000_000, rawMax - rawMin);
    const yMin = Math.max(20_000_000, rawMin - span * 0.14);
    const yMax = rawMax + span * 0.14;

    const totalPoints = activeScenario.stages.length + 1;
    const xForStep = (step: number) =>
      padL + (step / Math.max(1, totalPoints - 1)) * plotW;
    const yForVal = (val: number) =>
      padT + ((yMax - val) / Math.max(1, yMax - yMin)) * plotH;

    const toPath = (series: number[]) =>
      series
        .map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${xForStep(idx).toFixed(1)} ${yForVal(v).toFixed(1)}`)
        .join(' ');

    const ticks = [yMin, (yMin + yMax) / 2, yMax];

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      xForStep,
      yForVal,
      optimalPath: toPath(summary.optimalEquitySeries),
      benchmarkPath: toPath(summary.benchmarkEquitySeries),
      userPath: toPath(summary.userEquitySeries),
      ticks,
    };
  }, [activeScenario.stages.length, summary]);

  const activeAccent = activeScenario.accentHex ?? '#0284c7';

  return (
    <section
      className="space-y-4"
      data-testid="theory-decision-simulator-view"
      aria-label="Mode simulasi keputusan pasar BEI"
    >
      {/* Header & Global Telemetry Strip */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
              <h2 className="text-[16px] font-semibold text-[var(--wt-text)]">
                Mode Simulasi Keputusan Pasar BEI
              </h2>
            </div>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              Latih refleks alokasi modal Rp100 juta pada delapan episode krisis, siklus komoditas, corporate action, dan jebakan likuiditas BEI dalam tiga babak keputusan bertahap.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0 text-[11.5px] tabular-nums">
            <div className="px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60">
              <span className="text-[var(--wt-muted)]">Selesai: </span>
              <span className="font-semibold text-[var(--wt-text)]">
                {globalStats.completedCount}/{BEI_DECISION_SCENARIOS.length}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60">
              <span className="text-[var(--wt-muted)]">Skor Rata-Rata: </span>
              <span className="font-semibold text-[var(--wt-text)]">
                {globalStats.completedCount > 0 ? `${globalStats.avgComposite}/100` : '—'}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60">
              <span className="text-[var(--wt-muted)]">Keputusan: </span>
              <span className="font-semibold text-[var(--wt-text)]">
                {globalStats.totalDecisions}/{BEI_DECISION_SCENARIOS.length * 3}
              </span>
            </div>
          </div>
        </div>

        {/* Sector Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--wt-border)]">
          <button
            type="button"
            onClick={() => setSelectedSector('ALL')}
            className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              selectedSector === 'ALL'
                ? 'bg-[var(--wt-blue-fill)] text-white'
                : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
            }`}
          >
            Semua Skenario ({BEI_DECISION_SCENARIOS.length})
          </button>
          {sectors.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setSelectedSector(sec)}
              className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                selectedSector === sec
                  ? 'bg-[var(--wt-blue-fill)] text-white'
                  : 'border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
              }`}
            >
              {sec}
            </button>
          ))}
        </div>

        {/* Scenario Selector Deck */}
        {filteredScenarios.length === 0 ? (
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-4 text-center text-[12.5px] text-[var(--wt-muted)]">
            Tidak ada skenario simulasi yang cocok dengan kata kunci atau filter sektor Anda.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {filteredScenarios.map((sc) => {
              const rec = progressMap[sc.id];
              const answeredCount = rec ? Object.keys(rec.stageChoices).length : 0;
              const isSelected = sc.id === activeScenario.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`simulator-select-${sc.id}`}
                  onClick={() => selectScenario(sc.id)}
                  className={`text-left rounded-lg border p-3 transition-colors flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'border-[var(--wt-blue)] bg-[var(--wt-blue)]/8'
                      : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/55 hover:bg-[var(--wt-elevated)]/40'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                      <span className="font-medium truncate">{sc.sectorTag}</span>
                      <span className="font-mono shrink-0">{sc.difficulty}</span>
                    </div>
                    <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                      {sc.title}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--wt-border)]/70 text-[11px] tabular-nums">
                    <span className="font-mono text-[var(--wt-muted)] truncate">
                      {sc.tickers.join(', ')}
                    </span>
                    {rec?.completed ? (
                      <span
                        className={`font-semibold shrink-0 ${
                          rec.totalReturnPct >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatSignedPct(rec.totalReturnPct)} · {rec.compositeScore}
                      </span>
                    ) : answeredCount > 0 ? (
                      <span className="font-medium text-[var(--wt-blue)] shrink-0">
                        Babak {answeredCount}/{sc.stages.length}
                      </span>
                    ) : (
                      <span className="text-[var(--wt-muted)] shrink-0">Mulai →</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (60%): Interactive Stage, Market Data, Equity Curve */}
        <div
          style={{ '--card-accent': activeAccent } as React.CSSProperties}
          className="lg:col-span-7 wt-library-card rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] overflow-hidden"
        >
          <div
            className="wt-library-spine w-full"
            style={{ backgroundColor: activeAccent }}
          />

          <div className="p-4 sm:p-5 space-y-4">
            {/* Scenario Context Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-semibold" style={{ color: activeAccent }}>
                    {activeScenario.sectorTag}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeScenario.difficulty}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="font-mono text-[var(--wt-text)]">
                    {activeScenario.tickers.join(', ')}
                  </span>
                </div>
                <h3 className="text-[17px] font-semibold tracking-tight text-[var(--wt-text)]">
                  {activeScenario.title}
                </h3>
                <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
                  {activeScenario.briefingSummary}
                </p>
              </div>

              {summary.completedCount > 0 && (
                <button
                  type="button"
                  data-testid="simulator-reset-btn"
                  onClick={handleResetScenario}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0 self-start"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Ulangi
                </button>
              )}
            </div>

            {/* 3-Stage Stepper */}
            <div
              className="grid grid-cols-3 gap-2"
              role="tablist"
              aria-label="Tahapan babak simulasi"
            >
              {activeScenario.stages.map((st, idx) => {
                const isAnswered = Boolean(stageChoices[st.id]);
                const priorAnswered =
                  idx === 0 || Boolean(stageChoices[activeScenario.stages[idx - 1].id]);
                const unlocked = isAnswered || priorAnswered;
                const isActive = idx === safeStageIdx;

                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={!unlocked}
                    data-testid={`simulator-stage-tab-${st.stageNumber}`}
                    onClick={() => unlocked && setActiveStageIdx(idx)}
                    className={`text-left rounded-lg border px-3 py-2 transition-colors ${
                      isActive
                        ? 'border-[var(--wt-blue)] bg-[var(--wt-blue)]/8'
                        : unlocked
                          ? 'border-[var(--wt-border)] bg-[var(--wt-bg)]/60 hover:bg-[var(--wt-elevated)]/40'
                          : 'border-[var(--wt-border)]/60 bg-[var(--wt-bg)]/30 opacity-55 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10.5px] tabular-nums">
                      <span className="font-semibold text-[var(--wt-text)]">
                        Babak {st.stageNumber}
                      </span>
                      {isAnswered ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : !unlocked ? (
                        <Lock className="w-3 h-3 text-[var(--wt-muted)] shrink-0" />
                      ) : (
                        <span className="text-[var(--wt-blue)] font-medium">Aktif</span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--wt-muted)] truncate mt-0.5">
                      {st.dateWindow}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Situation & Metrics */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold text-[var(--wt-blue)]">
                  {currentStage.dateWindow}
                </span>
                <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                  Benchmark Babak {currentStage.stageNumber}:{' '}
                  <span className="font-semibold text-[var(--wt-text)]">
                    {formatSignedPct(currentStage.benchmarkStageReturnPct)}
                  </span>
                </span>
              </div>

              <h4 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                {currentStage.title}
              </h4>

              <p className="text-[13px] text-[var(--wt-muted)] leading-relaxed">
                {currentStage.situationBrief}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {currentStage.marketMetrics.map((m) => (
                  <div
                    key={m.label}
                    className="rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] px-3 py-2"
                  >
                    <div className="text-[10.5px] text-[var(--wt-muted)]">{m.label}</div>
                    <div className="text-[12px] font-semibold font-mono text-[var(--wt-text)] tabular-nums mt-0.5">
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Equity Curve SVG Visualization */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/45 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                  <TrendingUp className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                  <span>Kurva Ekuitas Simulasi (Modal Awal Rp100,0 jt)</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--wt-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 bg-[#0284c7] inline-block" />
                    Pilihan Anda
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-500 inline-block" />
                    Jalur Optimal
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-0.5 border-t-2 border-dotted border-slate-500 inline-block" />
                    Benchmark
                  </span>
                </div>
              </div>

              <div className="w-full overflow-x-auto">
                <svg
                  viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                  className="w-full h-auto min-w-[340px]"
                  role="img"
                  aria-label="Grafik perbandingan nilai portofolio Anda terhadap jalur optimal dan benchmark"
                >
                  {/* Horizontal Grid Lines & Y-Axis Labels */}
                  {chartGeometry.ticks.map((tickVal, idx) => {
                    const y = chartGeometry.yForVal(tickVal);
                    return (
                      <g key={idx}>
                        <line
                          x1={chartGeometry.padL}
                          x2={chartGeometry.width - chartGeometry.padR}
                          y1={y}
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity={0.12}
                          strokeDasharray="3 3"
                        />
                        <text
                          x={chartGeometry.padL - 8}
                          y={y + 3.5}
                          textAnchor="end"
                          className="fill-[var(--wt-muted)] text-[10px] font-mono tabular-nums"
                        >
                          {Math.round(tickVal / 1_000_000)} jt
                        </text>
                      </g>
                    );
                  })}

                  {/* Stage X-Axis Labels */}
                  {[0, 1, 2, 3].map((step) => {
                    const x = chartGeometry.xForStep(step);
                    return (
                      <text
                        key={step}
                        x={x}
                        y={chartGeometry.height - 8}
                        textAnchor="middle"
                        className="fill-[var(--wt-muted)] text-[10px] font-mono"
                      >
                        {step === 0 ? 'Awal' : `Babak ${step}`}
                      </text>
                    );
                  })}

                  {/* Optimal Path */}
                  <path
                    d={chartGeometry.optimalPath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    strokeOpacity={0.85}
                  />

                  {/* Benchmark Path */}
                  <path
                    d={chartGeometry.benchmarkPath}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth={1.75}
                    strokeDasharray="2 3"
                    strokeOpacity={0.8}
                  />

                  {/* User Path */}
                  <path
                    d={chartGeometry.userPath}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth={2.75}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* User Nodes */}
                  {summary.userEquitySeries.map((val, step) => {
                    const cx = chartGeometry.xForStep(step);
                    const cy = chartGeometry.yForVal(val);
                    return (
                      <g key={step}>
                        <circle
                          cx={cx}
                          cy={cy}
                          r={4.2}
                          fill="#0284c7"
                          stroke="var(--wt-surface)"
                          strokeWidth={1.5}
                        />
                        {step === summary.userEquitySeries.length - 1 && step > 0 && (
                          <text
                            x={cx}
                            y={cy - 10}
                            textAnchor={step === 3 ? 'end' : 'middle'}
                            className="fill-[var(--wt-text)] text-[10px] font-mono font-semibold tabular-nums"
                          >
                            {formatIdrCompact(val)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Numeric Telemetry Readouts */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-[var(--wt-border)]/70">
                <div>
                  <div className="text-[10.5px] text-[var(--wt-muted)]">Modal Anda Saat Ini</div>
                  <div className="text-[13px] font-semibold font-mono text-[var(--wt-text)] tabular-nums">
                    {formatIdrCompact(summary.finalEquityIdr)}
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[var(--wt-muted)]">Imbal Hasil Kumulatif</div>
                  <div
                    className={`text-[13px] font-semibold font-mono tabular-nums ${
                      summary.totalReturnPct >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatSignedPct(summary.totalReturnPct)}
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[var(--wt-muted)]">Drawdown Terburuk</div>
                  <div className="text-[13px] font-semibold font-mono text-[var(--wt-text)] tabular-nums">
                    -{summary.maxDrawdownPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[10.5px] text-[var(--wt-muted)]">Jalur Optimal (3 Babak)</div>
                  <div className="text-[13px] font-semibold font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatSignedPct(summary.optimalTotalReturnPct)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE (40%): Decision Deck, Consequence Debrief, Final 3-Axis Report */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[14px] font-semibold text-[var(--wt-text)]">
                Pilih Keputusan Anda · Babak {currentStage.stageNumber}
              </h4>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {currentSelectedChoice ? 'Terkunci' : '4 Opsi Taktis'}
              </span>
            </div>

            <div className="space-y-2.5">
              {currentStage.choices.map((choice) => {
                const isPicked = currentSelectedChoice?.id === choice.id;
                const isOptimalReveal =
                  Boolean(currentSelectedChoice) && choice.outcome === 'optimal';
                const meta = OUTCOME_META[choice.outcome];
                const OutcomeIcon = meta.Icon;

                let borderStyle =
                  'border-[var(--wt-border)] bg-[var(--wt-bg)]/55 hover:border-[var(--wt-blue)]/60 hover:bg-[var(--wt-elevated)]/40';
                if (isPicked) {
                  borderStyle = `${meta.cardBorder} ${meta.cardBg}`;
                } else if (isOptimalReveal) {
                  borderStyle = 'border-emerald-500/40 bg-emerald-500/5';
                } else if (currentSelectedChoice) {
                  borderStyle = 'border-[var(--wt-border)] bg-[var(--wt-bg)]/35 opacity-75';
                }

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={Boolean(currentSelectedChoice)}
                    data-testid={`simulator-choice-${choice.id}`}
                    onClick={() => handleChooseOption(choice)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors space-y-1.5 ${borderStyle}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className="w-5 h-5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-mono font-semibold text-[var(--wt-text)] inline-flex items-center justify-center shrink-0 mt-0.5">
                          {choice.code}
                        </span>
                        <span className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug">
                          {choice.label}
                        </span>
                      </div>

                      {currentSelectedChoice && (
                        <span
                          className={`text-[11.5px] font-mono font-semibold tabular-nums shrink-0 ${
                            choice.portfolioReturnPct >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedPct(choice.portfolioReturnPct)}
                        </span>
                      )}
                    </div>

                    <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed pl-7">
                      {choice.tacticalRationale}
                    </p>

                    {(isPicked || isOptimalReveal) && (
                      <div className="pl-7 pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className={`inline-flex items-center gap-1 font-semibold ${meta.textClass}`}>
                          <OutcomeIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{isPicked ? `Pilihan Anda · ${meta.label}` : meta.label}</span>
                        </span>
                        <span className="font-mono text-[var(--wt-muted)] tabular-nums">
                          Max DD: -{choice.stageDrawdownPct}%
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Consequence & Theory Debrief Reveal */}
            {currentSelectedChoice && (
              <div
                data-testid="simulator-debrief-card"
                className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 p-3.5 space-y-2.5"
              >
                <div className="text-[11.5px] font-semibold text-[var(--wt-text)]">
                  Konsekuensi Pasar &amp; Bedah Teori
                </div>
                <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                  {currentSelectedChoice.consequenceSummary}
                </p>
                <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                  {currentSelectedChoice.debriefNote}
                </p>

                {currentSelectedChoice.id !== currentOptimalChoice.id && (
                  <div className="rounded-md border border-emerald-500/30 bg-emerald-500/6 px-2.5 py-2 text-[11.5px] text-[var(--wt-text)]">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      Catatan Opsi Optimal ({currentOptimalChoice.code}):{' '}
                    </span>
                    {currentOptimalChoice.debriefNote}
                  </div>
                )}

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  {(() => {
                    const loaded = getLoadedTheoryById(currentSelectedChoice.theoryId);
                    return (
                      <button
                        type="button"
                        data-testid={`simulator-open-theory-${currentSelectedChoice.theoryId}`}
                        onClick={() => onOpenTheory(currentSelectedChoice.theoryId)}
                        className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-blue)] hover:underline text-left"
                      >
                        <BookOpen className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {loaded
                            ? `Buka ${loaded.code}: ${loaded.title}`
                            : `Buka Teori ${currentSelectedChoice.theoryId}`}
                        </span>
                      </button>
                    );
                  })()}

                  {safeStageIdx < activeScenario.stages.length - 1 && (
                    <button
                      type="button"
                      data-testid="simulator-next-stage-btn"
                      onClick={handleAdvanceStage}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                    >
                      <span>Lanjut Babak {safeStageIdx + 2}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Completed 3-Axis Competency Summary & Terminal Bridge */}
          {summary.isCompleted && (
            <div
              data-testid="simulator-final-report"
              className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--wt-blue)]">
                    <Award className="w-3.5 h-3.5" />
                    <span>Rapor Kompetensi 3 Sumbu</span>
                  </div>
                  <h4 className="text-[15px] font-semibold text-[var(--wt-text)]">
                    Skor Komposit: {summary.compositeScore}/100
                  </h4>
                </div>
                <span className="text-[12px] font-mono font-semibold text-[var(--wt-muted)] tabular-nums">
                  Benchmark: {formatSignedPct(summary.benchmarkTotalReturnPct)}
                </span>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    label: 'Ketajaman Valuasi & Fundamental',
                    value: summary.axisScores.valuation,
                    barClass: 'bg-sky-600 dark:bg-sky-400',
                  },
                  {
                    label: 'Disiplin Risiko & Sizing',
                    value: summary.axisScores.risk,
                    barClass: 'bg-emerald-600 dark:bg-emerald-400',
                  },
                  {
                    label: 'Ketahanan Perilaku Pasar',
                    value: summary.axisScores.behavior,
                    barClass: 'bg-amber-600 dark:bg-amber-400',
                  },
                ].map((axis) => (
                  <div key={axis.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                      <span className="text-[var(--wt-muted)]">{axis.label}</span>
                      <span className="font-mono font-semibold text-[var(--wt-text)]">
                        {axis.value}/100
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${axis.barClass}`}
                        style={{ width: `${Math.min(100, Math.max(0, axis.value))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--wt-border)] flex flex-wrap items-center gap-2">
                <Link
                  to={activeScenario.bridgeRoute.to}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap"
                >
                  {activeScenario.bridgeRoute.label}
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
                {activeScenario.secondaryBridge && (
                  <Link
                    to={activeScenario.secondaryBridge.to}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 text-[var(--wt-text)] text-[12px] font-medium hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                  >
                    {activeScenario.secondaryBridge.label}
                    <ArrowUpRight className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
                  </Link>
                )}
                <button
                  type="button"
                  data-testid="simulator-next-scenario-btn"
                  onClick={() => selectScenario(nextScenario.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap ml-auto"
                >
                  <span>Skenario Berikutnya</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
