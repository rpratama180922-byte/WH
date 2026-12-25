import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Repeat,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  INITIAL_CAPITAL_IDR,
  OVERTRADING_SCENARIOS,
  computeOvertradingSimulation,
  getOvertradingScenarioById,
  type OvertradingActionOutcome,
  type OvertradingLabLocalState,
  type OvertradingParams,
  type OvertradingScenario,
  type OvertradingVerdict,
} from '../../lib/theoryOvertradingLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryOvertradingLabViewProps {
  localState: OvertradingLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onSelectStep: (scenarioId: string, stepOrder: 1 | 2 | 3 | 4) => void;
  onSelectAction: (
    scenarioId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (scenarioId: string, patch: Partial<OvertradingParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  OvertradingActionOutcome,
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
    label: 'Optimal · Disiplin Tenang',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    barClass: 'bg-emerald-500',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Terkendali',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    barClass: 'bg-sky-500',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Bocor Friksi & Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    barClass: 'bg-amber-500',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Overtrading',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-500',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  OvertradingVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  sehat_efisien: {
    label: 'Eksekusi Sehat & Efisien',
    desc: 'Total drag tahunan di bawah 1,2%; compounding 10 tahun tetap utuh.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: TrendingUp,
  },
  friksi_meningkat: {
    label: 'Friksi Mulai Menggerus',
    desc: 'Total drag 1,2%–3,5%/tahun; biaya dan salah waktu diam-diam memotong hasil.',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  erosi_berat: {
    label: 'Erosi Berat Overtrading',
    desc: 'Total drag ≥3,5%/tahun; sebagian besar hasil compounding berpindah ke biaya & bias.',
    borderClass: 'border-rose-500/40',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: TrendingDown,
  },
};

function formatIdr(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatIdrJt(val: number): string {
  const jt = val / 1_000_000;
  return `Rp${jt.toLocaleString('id-ID', {
    minimumFractionDigits: jt >= 100 ? 0 : 1,
    maximumFractionDigits: jt >= 100 ? 0 : 1,
  })} jt`;
}

function formatPct(val: number, decimals = 2): string {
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

export function TheoryOvertradingLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onSelectStep,
  onSelectAction,
  onChangeParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryOvertradingLabViewProps) {
  const [, setCatalogTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return OVERTRADING_SCENARIOS;
    const filtered = OVERTRADING_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : OVERTRADING_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: OvertradingScenario = useMemo(
    () => getOvertradingScenarioById(localState.activeScenarioId),
    [localState.activeScenarioId]
  );

  const caseProgress = localState.scenarios[activeScenario.id];
  const activeStepOrder: 1 | 2 | 3 | 4 = caseProgress?.activeStepOrder ?? 1;
  const visitedOrders = caseProgress?.visitedStepOrders ?? [1];
  const selectedActionId = caseProgress?.selectedActionId ?? null;
  const params = caseProgress?.params ?? activeScenario.defaultParams;
  const reflectionNote = caseProgress?.reflectionNote ?? '';

  useEffect(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    for (const st of activeScenario.cascadeSteps) ids.add(st.linkedTheoryId);
    for (const act of activeScenario.actions) ids.add(act.linkedTheoryId);
    loadPartsForIds([...ids])
      .then(() => setCatalogTick((n) => n + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeScenario]);

  const sim = useMemo(
    () => computeOvertradingSimulation(activeScenario, selectedActionId, params),
    [activeScenario, selectedActionId, params]
  );

  const activeStep =
    activeScenario.cascadeSteps.find((st) => st.stepOrder === activeStepOrder) ??
    activeScenario.cascadeSteps[0];
  const stepTheory = getLoadedTheoryById(activeStep.linkedTheoryId);

  const selectedEval = sim.selectedEvaluation;
  const selectedActionOutcomeMeta = OUTCOME_META[selectedEval.action.outcome];
  const SelectedActionIcon = selectedActionOutcomeMeta.Icon;

  const verdictMeta = VERDICT_META[sim.verdict];
  const VerdictIcon = verdictMeta.Icon;

  // 10-Year Compounding Wealth SVG Chart Geometry
  const svgW = 820;
  const svgH = 310;
  const padL = 72;
  const padR = 26;
  const padT = 28;
  const padB = 40;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const allWealthValues = [
    INITIAL_CAPITAL_IDR,
    ...sim.years.flatMap((y) => [
      y.grossWealthIdr,
      y.feeOnlyWealthIdr,
      y.activeWealthIdr,
      y.disciplinedWealthIdr,
    ]),
  ];
  const minW = Math.min(...allWealthValues) * 0.92;
  const maxW = Math.max(...allWealthValues) * 1.06;
  const spanW = Math.max(20_000_000, maxW - minW);

  const xForYearIdx = (idx: number) => padL + (idx / 10) * plotW; // idx 0 = T0 (modal awal), 1..10 = T1..T10
  const yForWealth = (val: number) => padT + ((maxW - val) / spanW) * plotH;

  const buildPolyline = (getter: (yIdx: number) => number) => {
    const pts = [`${xForYearIdx(0).toFixed(1)},${yForWealth(INITIAL_CAPITAL_IDR).toFixed(1)}`];
    for (let i = 0; i < 10; i++) {
      pts.push(`${xForYearIdx(i + 1).toFixed(1)},${yForWealth(getter(i)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const grossLine = buildPolyline((i) => sim.years[i].grossWealthIdr);
  const feeOnlyLine = buildPolyline((i) => sim.years[i].feeOnlyWealthIdr);
  const activeLine = buildPolyline((i) => sim.years[i].activeWealthIdr);
  const disciplinedLine = buildPolyline((i) => sim.years[i].disciplinedWealthIdr);

  // Highlight band for active cascade step (highlightStartY..highlightEndY)
  const bandX1 = xForYearIdx(Math.max(0, activeStep.highlightStartY - 1));
  const bandX2 = xForYearIdx(activeStep.highlightEndY);

  // Y-axis grid ticks (5 evenly spaced)
  const yTicks = Array.from({ length: 5 }, (_, i) => minW + (spanW * i) / 4);

  // Erosion breakdown shares relative to total lost IDR
  const totalLostSafe = Math.max(1, sim.totalLostIdr);
  const feeSharePct = Math.round((sim.totalFeeTaxDragIdr / totalLostSafe) * 100);
  const gapSharePct = Math.max(0, 100 - feeSharePct);

  // Action comparison bar max
  const maxActionWealth = Math.max(
    sim.finalGrossIdr,
    ...sim.evaluations.map((e) => e.finalWealthIdr)
  );

  // Selected action theory lookup
  const actionTheory = getLoadedTheoryById(selectedEval.action.linkedTheoryId);

  return (
    <div className="space-y-4" data-testid="overtrading-lab-view">
      {/* Header & Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--wt-muted)]">
              <Repeat className="w-3.5 h-3.5 text-[var(--wt-blue-fill)]" />
              <span>Simulasi Kaskade 10 Tahun · Modal Awal {formatIdrJt(INITIAL_CAPITAL_IDR)}</span>
            </div>
            <h2 className="text-[18px] md:text-[20px] font-semibold tracking-tight text-[var(--wt-text)] leading-snug">
              Lab Erosi Overtrading &amp; Bias Eksekusi Investor
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed max-w-3xl">
              Telusuri bagaimana biaya transaksi kecil dan keputusan reaktif berlipat menjadi
              kebocoran puluhan juta rupiah selama 10 tahun, lalu uji aturan eksekusi mana yang
              menjaga hasil compounding.
            </p>
          </div>
          <button
            type="button"
            data-testid="overtrading-reset-btn"
            onClick={() => onResetScenario(activeScenario.id)}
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
          aria-label="Pilih skenario overtrading dan bias eksekusi"
        >
          {visibleScenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            const scProg = localState.scenarios[sc.id];
            const visitedCnt = scProg?.visitedStepOrders.length ?? 1;
            const chosenAct = sc.actions.find((a) => a.id === scProg?.selectedActionId);
            return (
              <button
                key={sc.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`overtrading-scenario-${sc.id}`}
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
                    {visitedCnt}/4 · {chosenAct ? `Aksi ${chosenAct.code}` : 'Belum uji'}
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

        {/* Moment Thought vs 10-Year Reality Contrast */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Bisikan Sesaat di Layar Trading
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.momentThoughtText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Realitas Majemuk 10 Tahun &amp; Tindakan Kunci
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.tenYearRealityText} {activeScenario.actionSummary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (xl:col-span-7): Cascade Map + 10Y Wealth Chart + Erosion Breakdown */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Step Cascade Chain */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Peta Kaskade Berantai ({activeScenario.investorContext})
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

            {/* 4 Connected Nodes */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {activeScenario.cascadeSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeStepOrder;
                const isVisited = visitedOrders.includes(step.stepOrder);
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`overtrading-step-${step.stepOrder}`}
                    onClick={() => onSelectStep(activeScenario.id, step.stepOrder)}
                    className={`relative text-left rounded-lg border p-2.5 transition-colors space-y-1 ${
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
                      Tahun T{step.highlightStartY}–T{step.highlightEndY}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Node Detail */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[var(--wt-blue-fill)] tabular-nums">
                    Tahap 0{activeStep.stepOrder} · {activeStep.stageTag} · Rentang T
                    {activeStep.highlightStartY}–T{activeStep.highlightEndY}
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
                  <div className="font-semibold text-[var(--wt-text)]">Mekanisme Erosi</div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.erosionMechanism}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-semibold text-amber-700 dark:text-amber-300">
                    Jebakan Perilaku
                  </div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.behavioralTrap}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-semibold text-sky-700 dark:text-sky-300">
                    Sinyal di Grafik
                  </div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.visualCue}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 10-Year Compounding Wealth SVG Chart */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Kurva Kekayaan 10 Tahun (Modal Awal {formatIdrJt(INITIAL_CAPITAL_IDR)})
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Area berbayang menandai rentang tahun T{activeStep.highlightStartY}–T
                  {activeStep.highlightEndY} dari tahap kaskade aktif.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-slate-400 inline-block" />
                  Bruto ({formatPct(activeScenario.grossAnnualReturnPct, 1)}/thn)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                  Disiplin Tenang
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block" />
                  Stlh Fee &amp; Pajak
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" />
                  Aktif (Fee + Bias)
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[540px] select-none"
                role="img"
                aria-label="Grafik perbandingan kekayaan 10 tahun antara return bruto, disiplin tenang, setelah biaya, dan overtrading aktif"
              >
                {/* Highlighted Cascade Band */}
                <rect
                  x={bandX1}
                  y={padT}
                  width={Math.max(8, bandX2 - bandX1)}
                  height={plotH}
                  fill="currentColor"
                  className="text-sky-500/10"
                />
                <text
                  x={(bandX1 + bandX2) / 2}
                  y={padT - 8}
                  textAnchor="middle"
                  className="fill-sky-600 dark:fill-sky-300 text-[10px] font-medium"
                >
                  Tahap 0{activeStep.stepOrder} (T{activeStep.highlightStartY}–T
                  {activeStep.highlightEndY})
                </text>

                {/* Horizontal Grid & Y Labels */}
                {yTicks.map((tv, i) => {
                  const yPos = yForWealth(tv);
                  return (
                    <g key={i}>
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
                        {formatIdrJt(tv)}
                      </text>
                    </g>
                  );
                })}

                {/* X-axis Labels */}
                {Array.from({ length: 11 }, (_, idx) => {
                  const xPos = xForYearIdx(idx);
                  return (
                    <text
                      key={idx}
                      x={xPos}
                      y={svgH - 14}
                      textAnchor="middle"
                      className="fill-[var(--wt-muted)] text-[10.5px] tabular-nums"
                    >
                      {idx === 0 ? 'Awal' : `T${idx}`}
                    </text>
                  );
                })}

                {/* Curves */}
                <polyline
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  points={grossLine}
                />
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.4"
                  points={disciplinedLine}
                />
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2.2"
                  points={feeOnlyLine}
                />
                <polyline
                  fill="none"
                  stroke="#f43f5e"
                  strokeWidth="2.6"
                  points={activeLine}
                />

                {/* T10 Endpoint Markers */}
                {[
                  { val: sim.finalGrossIdr, color: '#94a3b8' },
                  { val: sim.finalDisciplinedIdr, color: '#10b981' },
                  { val: sim.years[9].feeOnlyWealthIdr, color: '#f59e0b' },
                  { val: sim.finalActiveIdr, color: '#f43f5e' },
                ].map((pt, i) => (
                  <circle
                    key={i}
                    cx={xForYearIdx(10)}
                    cy={yForWealth(pt.val)}
                    r="4"
                    fill={pt.color}
                  />
                ))}
              </svg>
            </div>

            {/* Key T10 Values Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--wt-border)] text-[11.5px] tabular-nums">
              <div>
                <div className="text-[var(--wt-muted)]">Potensi Bruto (T10)</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {formatIdrJt(sim.finalGrossIdr)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Disiplin Tenang (T10)</div>
                <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                  {formatIdrJt(sim.finalDisciplinedIdr)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Aktif Fee + Bias (T10)</div>
                <div className="font-semibold text-rose-700 dark:text-rose-300">
                  {formatIdrJt(sim.finalActiveIdr)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Keunggulan Disiplin</div>
                <div className="font-semibold text-sky-700 dark:text-sky-300">
                  +{formatIdrJt(sim.disciplineEdgeIdr)}
                </div>
              </div>
            </div>
          </section>

          {/* Erosion Breakdown & Action Comparison Bars */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Dekomposisi Erosi Kekayaan 10 Tahun
                </h3>
                <span className="text-[12px] font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                  Total Hilang {formatIdr(sim.totalLostIdr)} ({formatPct(sim.lostShareOfGrossPct, 1)}{' '}
                  potensi laba)
                </span>
              </div>

              {/* Stacked Proportion Bar */}
              <div className="h-3.5 w-full rounded-md overflow-hidden flex bg-[var(--wt-bg)] border border-[var(--wt-border)]">
                <div
                  className="bg-amber-500 h-full transition-all duration-300"
                  style={{ width: `${feeSharePct}%` }}
                  title={`Fee, Pajak & Spread: ${formatIdr(sim.totalFeeTaxDragIdr)}`}
                />
                <div
                  className="bg-rose-500 h-full transition-all duration-300"
                  style={{ width: `${gapSharePct}%` }}
                  title={`Behavior Gap (Salah Waktu): ${formatIdr(sim.totalBehaviorGapIdr)}`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11.5px] tabular-nums">
                <div className="flex items-center justify-between rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 px-3 py-2">
                  <span className="inline-flex items-center gap-2 text-[var(--wt-text)]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 shrink-0" />
                    Fee, Pajak &amp; Spread
                  </span>
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    −{formatIdrJt(sim.totalFeeTaxDragIdr)} ({feeSharePct}%)
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 px-3 py-2">
                  <span className="inline-flex items-center gap-2 text-[var(--wt-text)]">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 shrink-0" />
                    Behavior Gap (Timing)
                  </span>
                  <span className="font-semibold text-rose-700 dark:text-rose-300">
                    −{formatIdrJt(sim.totalBehaviorGapIdr)} ({gapSharePct}%)
                  </span>
                </div>
              </div>
            </div>

            {/* Action Comparison Bars A-D */}
            <div className="space-y-2 pt-3 border-t border-[var(--wt-border)]">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Perbandingan Kekayaan Akhir (T10) Antar Pilihan Aksi A–D
              </div>
              <div className="space-y-2">
                {sim.evaluations.map((ev) => {
                  const meta = OUTCOME_META[ev.action.outcome];
                  const barPct = Math.max(8, (ev.finalWealthIdr / Math.max(1, maxActionWealth)) * 100);
                  const isChosen = selectedEval.action.id === ev.action.id;
                  return (
                    <div key={ev.action.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
                        <span className="text-[var(--wt-text)] truncate">
                          <span className="font-semibold">Aksi {ev.action.code}</span> ·{' '}
                          {ev.action.habitLabel}
                          {isChosen ? ' · Dipilih' : ''}
                        </span>
                        <span className={`font-semibold whitespace-nowrap shrink-0 ${meta.textClass}`}>
                          {formatIdrJt(ev.finalWealthIdr)} ({formatSignedPct(ev.totalReturnPct, 0)})
                        </span>
                      </div>
                      <div className="h-2.5 w-full rounded bg-[var(--wt-bg)] border border-[var(--wt-border)] overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${meta.barClass} ${
                            isChosen ? 'opacity-100' : 'opacity-65'
                          }`}
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT ZONE (xl:col-span-5): Verdict + 2 Stress Sliders + Action Test Buttons + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Health Verdict */}
          <section
            data-testid="overtrading-verdict-card"
            className={`rounded-xl border p-4 space-y-3 ${verdictMeta.borderClass} ${verdictMeta.bgClass}`}
          >
            <div className="flex items-start gap-2.5">
              <VerdictIcon className={`w-5 h-5 mt-0.5 shrink-0 ${verdictMeta.textClass}`} />
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Vonis Kesehatan Eksekusi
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
                <div className="text-[var(--wt-muted)]">Drag / Thn</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  −{formatPct(sim.annualTotalDragPct, 2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Bersih / Thn</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {formatPct(sim.annualNetReturnPct, 2)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Total Hilang</div>
                <div className={`font-semibold ${verdictMeta.textClass}`}>
                  {formatIdrJt(sim.totalLostIdr)}
                </div>
              </div>
            </div>
          </section>

          {/* 2 Labeled Friction Sliders */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Uji Stres Frekuensi &amp; Biaya Transaksi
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
                    Turnover Portofolio (%/tahun)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {params.turnoverPctPerYear}%/thn ({(params.turnoverPctPerYear / 100).toFixed(1)}×)
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="overtrading-slider-turnover"
                  min={10}
                  max={600}
                  step={10}
                  value={params.turnoverPctPerYear}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      turnoverPctPerYear: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>10% (Sangat Tenang)</span>
                  <span>200% (Aktif)</span>
                  <span>600% (Harian/Pekan)</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[var(--wt-text)]">
                    Friksi per Putaran (Fee + Pajak + Spread)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {formatPct(params.roundTripFrictionPct, 2)}
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="overtrading-slider-friction"
                  min={0.2}
                  max={2.0}
                  step={0.05}
                  value={params.roundTripFrictionPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      roundTripFrictionPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>0,20% (Efisien)</span>
                  <span>0,80% (Umum BEI)</span>
                  <span>2,00% (Tipis/Spread Lebar)</span>
                </div>
              </label>
            </div>
          </section>

          {/* 4 Action Test Buttons A-D */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Uji Aksi: Pilih Aturan Eksekusi Anda
              </h3>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                Setiap pilihan mengubah turnover efektif dan behavior gap sesuai slider saat ini.
              </p>
            </div>

            <div className="space-y-2">
              {sim.evaluations.map((ev) => {
                const isSelected = selectedEval.action.id === ev.action.id;
                const meta = OUTCOME_META[ev.action.outcome];
                const Icon = meta.Icon;
                return (
                  <button
                    key={ev.action.id}
                    type="button"
                    data-testid={`overtrading-action-${ev.action.code}`}
                    onClick={() =>
                      onSelectAction(
                        activeScenario.id,
                        ev.action.id,
                        ev.action.linkedTheoryId,
                        ev.action.outcome === 'optimal' || ev.action.outcome === 'prudent'
                      )
                    }
                    className={`w-full text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                      isSelected
                        ? `${meta.borderClass} ${meta.bgClass}`
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                        {ev.action.code}. {ev.action.label}
                      </div>
                      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${meta.textClass}`} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] tabular-nums">
                      <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
                      <span className="text-[var(--wt-muted)]">
                        Fee {formatPct(ev.annualFeeDragPct, 2)} · Gap{' '}
                        {formatPct(ev.annualBehaviorGapPct, 2)} · T10{' '}
                        <strong className="text-[var(--wt-text)]">
                          {formatIdrJt(ev.finalWealthIdr)}
                        </strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Diagnostic Feedback for Selected Action */}
            <div
              className={`rounded-lg border p-3 space-y-2 ${selectedActionOutcomeMeta.borderClass} ${selectedActionOutcomeMeta.bgClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                  <SelectedActionIcon className={`w-4 h-4 ${selectedActionOutcomeMeta.textClass}`} />
                  Diagnosis Aksi {selectedEval.action.code}: {selectedEval.action.habitLabel}
                </div>
                <span className="text-[11px] font-semibold text-[var(--wt-text)] tabular-nums">
                  Skor {selectedEval.action.disciplineScore}/100
                </span>
              </div>
              <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                {selectedEval.action.whyOutcomeOccurs}
              </p>
              <div className="text-[11.5px] text-[var(--wt-text)] pt-1.5 border-t border-[var(--wt-border)]/70 leading-relaxed">
                <strong>Aturan Playbook:</strong> {selectedEval.action.actionPlaybookRule}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                  Return bersih {formatPct(selectedEval.annualNetReturnPct, 2)}/thn · Hilang vs
                  bruto {formatIdrJt(selectedEval.totalErosionVsGrossIdr)}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTheory(selectedEval.action.linkedTheoryId)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--wt-blue-fill)] hover:underline whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3 h-3" />
                  {actionTheory ? actionTheory.code : 'Teori Terkait'}
                </button>
              </div>
            </div>
          </section>

          {/* Summary & Related Theories */}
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
                htmlFor="overtrading-reflection-input"
                className="text-[13px] font-semibold text-[var(--wt-text)]"
              >
                Catatan Refleksi Pribadi (Lokal Browser)
              </label>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id="overtrading-reflection-input"
              data-testid="overtrading-reflection-input"
              maxLength={400}
              rows={3}
              value={reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat batas turnover tahunan atau aturan jeda Anda sendiri sebelum menekan tombol beli/jual..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:border-[var(--wt-blue-fill)]"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
