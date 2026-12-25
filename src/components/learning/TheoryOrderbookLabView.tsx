import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Layers,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  ORDERBOOK_SCENARIOS,
  computeOrderbookSimulation,
  getOrderbookScenarioById,
  type OrderbookActionOutcome,
  type OrderbookLabLocalState,
  type OrderbookParams,
  type OrderbookScenario,
  type OrderbookVerdict,
} from '../../lib/theoryOrderbookLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryOrderbookLabViewProps {
  localState: OrderbookLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onSelectStep: (scenarioId: string, stepOrder: 1 | 2 | 3 | 4) => void;
  onSelectAction: (
    scenarioId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (scenarioId: string, patch: Partial<OrderbookParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_META: Record<
  OrderbookActionOutcome,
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
    label: 'Optimal · Disiplin Arus',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    barClass: 'bg-emerald-500',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Aman',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    barClass: 'bg-sky-500',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Rentan Noise & Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    barClass: 'bg-amber-500',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Orderbook',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    barClass: 'bg-rose-500',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  OrderbookVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  valid: {
    label: 'Breakout / Arus Valid',
    desc: 'Pembatalan order rendah dan CVD/volume mendukung kelanjutan arah harga.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: TrendingUp,
  },
  rawan_manipulasi: {
    label: 'Rawan Manipulasi & Whipsaw',
    desc: 'Tanda dukungan orderbook mulai rapuh atau konfirmasi volume/CVD belum sejalan.',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  jebakan_orderbook: {
    label: 'Jebakan Orderbook / Fake Move',
    desc: 'Rasio penarikan order tinggi disertai divergensi CVD; hindari kejar harga dengan market order.',
    borderClass: 'border-rose-500/40',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: TrendingDown,
  },
};

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatLots(val: number): string {
  return Math.round(val).toLocaleString('id-ID');
}

function formatSignedPct(val: number, decimals = 2): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatPct(val: number, decimals = 2): string {
  return `${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function TheoryOrderbookLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onSelectStep,
  onSelectAction,
  onChangeParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryOrderbookLabViewProps) {
  const [, setCatalogTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ORDERBOOK_SCENARIOS;
    const filtered = ORDERBOOK_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.categoryTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : ORDERBOOK_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: OrderbookScenario = useMemo(
    () => getOrderbookScenarioById(localState.activeScenarioId),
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
    () =>
      computeOrderbookSimulation(
        activeScenario,
        activeStepOrder,
        selectedActionId,
        params
      ),
    [activeScenario, activeStepOrder, selectedActionId, params]
  );

  const activeStep =
    activeScenario.cascadeSteps.find((st) => st.stepOrder === activeStepOrder) ??
    activeScenario.cascadeSteps[0];
  const stepTheory = getLoadedTheoryById(activeStep.linkedTheoryId);

  const selectedEval = sim.selectedEvaluation;
  const selectedOutcomeMeta = OUTCOME_META[selectedEval.effectiveOutcome];
  const SelectedOutcomeIcon = selectedOutcomeMeta.Icon;

  const verdictMeta = VERDICT_META[sim.verdict];
  const VerdictIcon = verdictMeta.Icon;

  const actionTheory = getLoadedTheoryById(selectedEval.action.linkedTheoryId);

  // Dual-Panel SVG Geometry (Upper: Price & Key Level, Lower: Volume Bars & CVD Curve)
  const svgW = 820;
  const svgH = 360;
  const padL = 62;
  const padR = 54;
  const plotW = svgW - padL - padR;

  const pTop = 26;
  const pBot = 178;
  const vTop = 212;
  const vBot = 326;

  const allPrices = [...sim.simulatedBars.map((b) => b.price), activeScenario.keyLevelPrice];
  const minP = Math.min(...allPrices) * 0.992;
  const maxP = Math.max(...allPrices) * 1.008;
  const spanP = Math.max(20, maxP - minP);

  const maxVol = Math.max(...sim.simulatedBars.map((b) => b.volume), 40);
  const allCvd = [...sim.simulatedBars.map((b) => b.cvd), 0];
  const minCvd = Math.min(...allCvd) - 10;
  const maxCvd = Math.max(...allCvd) + 10;
  const spanCvd = Math.max(30, maxCvd - minCvd);

  const xForBar = (idx0: number) => padL + (idx0 / 15) * plotW;
  const yForPrice = (price: number) => pTop + ((maxP - price) / spanP) * (pBot - pTop);
  const yForVol = (vol: number) => vBot - (vol / maxVol) * (vBot - vTop) * 0.85;
  const yForCvd = (cvd: number) => vTop + ((maxCvd - cvd) / spanCvd) * (vBot - vTop);

  const pricePoints = sim.simulatedBars
    .map((b, i) => `${xForBar(i).toFixed(1)},${yForPrice(b.price).toFixed(1)}`)
    .join(' ');
  const cvdPoints = sim.simulatedBars
    .map((b, i) => `${xForBar(i).toFixed(1)},${yForCvd(b.cvd).toFixed(1)}`)
    .join(' ');

  const keyLevelY = yForPrice(activeScenario.keyLevelPrice);
  const zeroCvdY = yForCvd(0);

  // Active causal step highlight band
  const bandX1 = xForBar(Math.max(0, activeStep.highlightStartBar - 1)) - 10;
  const bandX2 = xForBar(Math.min(15, activeStep.highlightEndBar - 1)) + 10;

  // Orderbook max lot scale
  const maxBookLot = Math.max(
    1,
    ...sim.bidLadder.map((l) => l.visibleLots),
    ...sim.askLadder.map((l) => l.visibleLots)
  );

  // Action comparison bar scale
  const minRet = Math.min(0, ...sim.evaluations.map((e) => e.netReturnPct));
  const maxRet = Math.max(1, ...sim.evaluations.map((e) => e.netReturnPct));
  const retSpan = Math.max(4, maxRet - minRet);

  return (
    <div className="space-y-4" data-testid="orderbook-lab-view">
      {/* Header & 4-Scenario Switcher */}
      <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[var(--wt-muted)]">
              <Layers className="w-3.5 h-3.5 text-[var(--wt-blue-fill)]" />
              <span>Simulasi Mikrostruktur · Bid/Offer 5 Level &amp; Arus Order CVD</span>
            </div>
            <h2 className="text-[18px] md:text-[20px] font-semibold tracking-tight text-[var(--wt-text)] leading-snug">
              Lab Manipulasi Orderbook &amp; Fake Breakout
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed max-w-3xl">
              Bedah perbedaan antara tampilan tembok bid/offer di layar dan likuiditas yang
              benar-benar tersisa saat order ditarik. Amati divergensi volume &amp; CVD sebelum
              menentukan aturan eksekusi yang aman.
            </p>
          </div>
          <button
            type="button"
            data-testid="orderbook-reset-btn"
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
          aria-label="Pilih skenario manipulasi orderbook atau fake breakout"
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
                data-testid={`orderbook-scenario-${sc.id}`}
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

        {/* Screen Illusion vs Orderflow Reality */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Apa yang Terlihat di Layar
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.screenIllusionText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Realitas Arus Order &amp; Tindakan Kunci
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.orderflowRealityText} {activeScenario.actionSummary}
            </p>
          </div>
        </div>
      </section>

      {/* Main Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE (xl:col-span-7): Causal Map + Dual-Panel SVG + 5-Level Orderbook Ladder + Action Bars */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Step Causal Map */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--wt-blue-fill)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat ({activeScenario.tickerContext})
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
              {activeScenario.cascadeSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeStepOrder;
                const isVisited = visitedOrders.includes(step.stepOrder);
                return (
                  <button
                    key={step.id}
                    type="button"
                    data-testid={`orderbook-step-${step.stepOrder}`}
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
                      Bar {step.highlightStartBar}–{step.highlightEndBar}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Step Breakdown */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[var(--wt-blue-fill)] tabular-nums">
                    Tahap 0{activeStep.stepOrder} · {activeStep.stageTag} · Bar{' '}
                    {activeStep.highlightStartBar}–{activeStep.highlightEndBar}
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
                  <div className="font-semibold text-[var(--wt-text)]">Sinyal Mikrostruktur</div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.microstructureSignal}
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
                    Petunjuk Visual
                  </div>
                  <div className="text-[var(--wt-muted)] leading-relaxed">
                    {activeStep.visualCue}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Dual-Panel SVG: Price + Key Level (top), Volume + CVD (bottom) */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Grafik Harga, Volume &amp; Cumulative Volume Delta (CVD)
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Sorotan biru menandai fase aktif Tahap 0{activeStep.stepOrder}; bandingkan arah
                  harga dengan CVD untuk mendeteksi divergensi.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-500 inline-block" />
                  Harga
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-amber-500 inline-block" />
                  {activeScenario.keyLevelLabel} ({formatRp(activeScenario.keyLevelPrice)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-500 inline-block" />
                  CVD Arus Order
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full h-auto min-w-[560px] select-none"
                role="img"
                aria-label="Grafik harga intraday dengan garis level kunci, batang volume, dan kurva Cumulative Volume Delta"
              >
                {/* Active Step Highlight Band across both panels */}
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
                  y={pTop - 8}
                  textAnchor="middle"
                  className="fill-sky-600 dark:fill-sky-300 text-[10px] font-medium"
                >
                  Tahap 0{activeStep.stepOrder} · {activeStep.stageTag}
                </text>

                {/* Upper Panel Grid (Price) */}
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

                {/* Key Level Horizontal Reference */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={keyLevelY}
                  y2={keyLevelY}
                  stroke="#f59e0b"
                  strokeWidth="1.6"
                  strokeDasharray="6 4"
                />
                <text
                  x={svgW - padR + 6}
                  y={keyLevelY + 3}
                  className="fill-amber-600 dark:fill-amber-300 text-[9.5px] font-medium tabular-nums"
                >
                  {activeScenario.keyLevelPrice}
                </text>

                {/* Price Line */}
                <polyline
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth="2.5"
                  points={pricePoints}
                />
                {sim.simulatedBars.map((b, i) => (
                  <circle
                    key={b.barIndex}
                    cx={xForBar(i)}
                    cy={yForPrice(b.price)}
                    r={
                      b.barIndex >= activeStep.highlightStartBar &&
                      b.barIndex <= activeStep.highlightEndBar
                        ? 3.6
                        : 2.1
                    }
                    fill="#0ea5e9"
                  />
                ))}

                {/* Panel Divider Label */}
                <text
                  x={padL}
                  y={199}
                  className="fill-[var(--wt-muted)] text-[10px] font-medium"
                >
                  Volume Transaksi (batang) &amp; CVD Arus Order (garis)
                </text>

                {/* Zero CVD line */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={zeroCvdY}
                  y2={zeroCvdY}
                  stroke="currentColor"
                  className="text-[var(--wt-border)]"
                  strokeDasharray="2 3"
                />
                <text
                  x={svgW - padR + 6}
                  y={zeroCvdY + 3}
                  className="fill-[var(--wt-muted)] text-[9.5px] tabular-nums"
                >
                  CVD 0
                </text>

                {/* Volume Bars */}
                {sim.simulatedBars.map((b, i) => {
                  const prevP = i > 0 ? sim.simulatedBars[i - 1].price : b.price;
                  const isUp = b.price >= prevP;
                  const barTop = yForVol(b.volume);
                  const barH = Math.max(2, vBot - barTop);
                  return (
                    <rect
                      key={`vol-${b.barIndex}`}
                      x={xForBar(i) - 8}
                      y={barTop}
                      width="16"
                      height={barH}
                      rx="2"
                      fill={isUp ? '#10b981' : '#f43f5e'}
                      fillOpacity="0.28"
                    />
                  );
                })}

                {/* CVD Curve */}
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="2.3"
                  points={cvdPoints}
                />

                {/* CVD Axis Endpoints */}
                <text
                  x={padL - 8}
                  y={vTop + 8}
                  textAnchor="end"
                  className="fill-[var(--wt-muted)] text-[9.5px] tabular-nums"
                >
                  {Math.round(maxCvd)}
                </text>
                <text
                  x={padL - 8}
                  y={vBot}
                  textAnchor="end"
                  className="fill-[var(--wt-muted)] text-[9.5px] tabular-nums"
                >
                  {Math.round(minCvd)}
                </text>

                {/* X-axis Time Labels (every 3 bars + last) */}
                {sim.simulatedBars.map((b, i) =>
                  i % 3 === 0 || i === 15 ? (
                    <text
                      key={`t-${b.barIndex}`}
                      x={xForBar(i)}
                      y={svgH - 12}
                      textAnchor="middle"
                      className="fill-[var(--wt-muted)] text-[10px] tabular-nums"
                    >
                      {b.timeLabel}
                    </text>
                  ) : null
                )}
              </svg>
            </div>
          </section>

          {/* 5-Level Simulated Bid/Offer Depth Ladder */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Snapshot Orderbook Bid/Offer (5 Level · Tahap 0{activeStep.stepOrder})
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  {activeStep.orderbookSnapshot.note}
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] tabular-nums">
                <span className="text-[var(--wt-muted)]">
                  Rasio Tampak{' '}
                  <strong className="text-[var(--wt-text)]">
                    {sim.apparentBidAskRatio.toFixed(2)}×
                  </strong>
                </span>
                <span aria-hidden="true" className="text-[var(--wt-muted)]">
                  ·
                </span>
                <span className="text-[var(--wt-muted)]">
                  Rasio Riil{' '}
                  <strong
                    className={
                      sim.realBidAskRatio < sim.apparentBidAskRatio * 0.72
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                    }
                  >
                    {sim.realBidAskRatio.toFixed(2)}×
                  </strong>
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11.5px] tabular-nums">
              {/* BID Side */}
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <span>BID (Antrean Beli)</span>
                  <span>
                    Riil {formatLots(sim.bidRealTotalLots)} / {formatLots(sim.bidVisibleTotalLots)} lot
                  </span>
                </div>
                <div className="space-y-1.5">
                  {sim.bidLadder.map((lvl) => {
                    const totalW = Math.max(4, (lvl.visibleLots / maxBookLot) * 100);
                    const realW = Math.max(
                      0,
                      (lvl.realRemainingLots / Math.max(1, lvl.visibleLots)) * 100
                    );
                    return (
                      <div key={`bid-${lvl.price}`} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--wt-text)]">
                            {formatRp(lvl.price)}
                            {lvl.isSpoofWarning && (
                              <span className="ml-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                · Ditarik {lvl.pulledPct}%
                              </span>
                            )}
                          </span>
                          <span className="text-[var(--wt-muted)]">
                            <strong className="text-[var(--wt-text)]">
                              {formatLots(lvl.realRemainingLots)}
                            </strong>{' '}
                            / {formatLots(lvl.visibleLots)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded bg-[var(--wt-surface)] overflow-hidden">
                          <div
                            className="h-full bg-amber-500/30 border-r border-dashed border-amber-500 transition-all duration-200"
                            style={{ width: `${totalW}%` }}
                          >
                            <div
                              className="h-full bg-emerald-500 transition-all duration-200"
                              style={{ width: `${realW}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* OFFER Side */}
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  <span>OFFER (Antrean Jual)</span>
                  <span>
                    Riil {formatLots(sim.askRealTotalLots)} / {formatLots(sim.askVisibleTotalLots)} lot
                  </span>
                </div>
                <div className="space-y-1.5">
                  {sim.askLadder.map((lvl) => {
                    const totalW = Math.max(4, (lvl.visibleLots / maxBookLot) * 100);
                    const realW = Math.max(
                      0,
                      (lvl.realRemainingLots / Math.max(1, lvl.visibleLots)) * 100
                    );
                    return (
                      <div key={`ask-${lvl.price}`} className="space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--wt-text)]">
                            {formatRp(lvl.price)}
                            {lvl.isSpoofWarning && (
                              <span className="ml-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                · Ditarik {lvl.pulledPct}%
                              </span>
                            )}
                          </span>
                          <span className="text-[var(--wt-muted)]">
                            <strong className="text-[var(--wt-text)]">
                              {formatLots(lvl.realRemainingLots)}
                            </strong>{' '}
                            / {formatLots(lvl.visibleLots)}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded bg-[var(--wt-surface)] overflow-hidden">
                          <div
                            className="h-full bg-amber-500/30 border-r border-dashed border-amber-500 transition-all duration-200"
                            style={{ width: `${totalW}%` }}
                          >
                            <div
                              className="h-full bg-rose-500 transition-all duration-200"
                              style={{ width: `${realW}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="text-[11px] text-[var(--wt-muted)] flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                Bid Riil Tersisa
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-500/35 border border-dashed border-amber-500 inline-block" />
                Bagian Antrean Rentan Ditarik (Spoof)
              </span>
            </div>
          </section>

          {/* Action Comparison Bars A-D */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Perbandingan Hasil Bersih (%) Antar Pilihan Aksi A–D
              </h3>
              <span className="text-[11.5px] font-medium text-sky-700 dark:text-sky-300 tabular-nums">
                Selisih Disiplin +{formatPct(sim.disciplineEdgePct, 2)}
              </span>
            </div>
            <div className="space-y-2">
              {sim.evaluations.map((ev) => {
                const meta = OUTCOME_META[ev.effectiveOutcome];
                const barW = Math.max(
                  8,
                  ((ev.netReturnPct - minRet) / retSpan) * 100
                );
                const isChosen = selectedEval.action.id === ev.action.id;
                return (
                  <div key={ev.action.id} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11.5px] tabular-nums">
                      <span className="text-[var(--wt-text)] truncate">
                        <span className="font-semibold">Aksi {ev.action.code}</span> ·{' '}
                        {ev.action.executionStyle}
                        {isChosen ? ' · Dipilih' : ''}
                      </span>
                      <span className={`font-semibold whitespace-nowrap shrink-0 ${meta.textClass}`}>
                        {formatSignedPct(ev.netReturnPct, 2)} (slippage {formatPct(ev.slippagePct, 2)})
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-[var(--wt-bg)] border border-[var(--wt-border)] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${meta.barClass} ${
                          isChosen ? 'opacity-100' : 'opacity-65'
                        }`}
                        style={{ width: `${barW}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT ZONE (xl:col-span-5): Verdict + 2 Stress Sliders + Action Buttons + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Signal Authenticity Verdict */}
          <section
            data-testid="orderbook-verdict-card"
            className={`rounded-xl border p-4 space-y-3 ${verdictMeta.borderClass} ${verdictMeta.bgClass}`}
          >
            <div className="flex items-start gap-2.5">
              <VerdictIcon className={`w-5 h-5 mt-0.5 shrink-0 ${verdictMeta.textClass}`} />
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-[var(--wt-muted)]">
                  Vonis Keaslian Sinyal Orderbook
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
                <div className="text-[var(--wt-muted)]">Skor Keaslian</div>
                <div className="font-semibold text-[var(--wt-text)]">
                  {sim.authenticityScore}/100
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Risiko Whipsaw</div>
                <div className={`font-semibold ${verdictMeta.textClass}`}>
                  {sim.whipsawRiskPct}%
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Batas Disiplin</div>
                <div className="font-semibold text-sky-700 dark:text-sky-300">
                  +{formatPct(sim.disciplineEdgePct, 2)}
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
                  Uji Stres Likuiditas &amp; Arus Order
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
                    Rasio Order Ditarik / Palsu (%)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {params.spoofCancelRatioPct}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="orderbook-slider-spoof"
                  min={0}
                  max={90}
                  step={2}
                  value={params.spoofCancelRatioPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      spoofCancelRatioPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>0% (Riil Penuh)</span>
                  <span>45% (Rapuh)</span>
                  <span>90% (Spoof Berat)</span>
                </div>
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="font-medium text-[var(--wt-text)]">
                    Konfirmasi Volume &amp; CVD (%)
                  </span>
                  <span className="font-semibold text-[var(--wt-blue-fill)] tabular-nums">
                    {params.volumeCvdConfirmPct > 0 ? '+' : ''}
                    {params.volumeCvdConfirmPct}%
                  </span>
                </div>
                <input
                  type="range"
                  data-testid="orderbook-slider-cvd"
                  min={-100}
                  max={100}
                  step={5}
                  value={params.volumeCvdConfirmPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      volumeCvdConfirmPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
                <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>−100% (Divergensi Jual)</span>
                  <span>0% (Netral)</span>
                  <span>+100% (Akumulasi Kuat)</span>
                </div>
              </label>
            </div>
          </section>

          {/* 4 Action Test Buttons A-D */}
          <section className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-0.5">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Uji Aksi: Pilih Strategi Eksekusi Anda
              </h3>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                Return bersih dan slippage dihitung otomatis dari kondisi orderbook &amp; CVD saat ini.
              </p>
            </div>

            <div className="space-y-2">
              {sim.evaluations.map((ev) => {
                const isSelected = selectedEval.action.id === ev.action.id;
                const meta = OUTCOME_META[ev.effectiveOutcome];
                const Icon = meta.Icon;
                return (
                  <button
                    key={ev.action.id}
                    type="button"
                    data-testid={`orderbook-action-${ev.action.code}`}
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
                        {ev.action.isMarketOrder ? 'Market' : 'Limit'} · Slippage{' '}
                        {formatPct(ev.slippagePct, 2)} ·{' '}
                        <strong className="text-[var(--wt-text)]">
                          {formatSignedPct(ev.netReturnPct, 2)}
                        </strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Diagnostic Panel */}
            <div
              className={`rounded-lg border p-3 space-y-2 ${selectedOutcomeMeta.borderClass} ${selectedOutcomeMeta.bgClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                  <SelectedOutcomeIcon className={`w-4 h-4 ${selectedOutcomeMeta.textClass}`} />
                  Diagnosis Aksi {selectedEval.action.code}: {selectedEval.action.executionStyle}
                </div>
                <span className="text-[11px] font-semibold text-[var(--wt-text)] tabular-nums">
                  Skor {selectedEval.disciplineScore}/100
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
                  Bersih {formatSignedPct(selectedEval.netReturnPct, 2)} · Slippage{' '}
                  {formatPct(selectedEval.slippagePct, 2)}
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
                htmlFor="orderbook-reflection-input"
                className="text-[13px] font-semibold text-[var(--wt-text)]"
              >
                Catatan Refleksi Pribadi (Lokal Browser)
              </label>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id="orderbook-reflection-input"
              data-testid="orderbook-reflection-input"
              maxLength={400}
              rows={3}
              value={reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat syarat konfirmasi orderbook, volume, atau CVD yang wajib Anda cek sebelum mengejar breakout..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:border-[var(--wt-blue-fill)]"
            />
          </section>
        </div>
      </div>
    </div>
  );
}
