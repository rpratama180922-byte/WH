import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  VALUE_TRAP_CASES,
  computeValueTrapSimulation,
  getValueTrapCaseById,
  type ValueTrapActionOutcome,
  type ValueTrapCase,
  type ValueTrapLabLocalState,
  type ValueTrapSandboxParams,
  type ValueTrapVerdict,
} from '../../lib/theoryValueTrapLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryValueTrapLabViewProps {
  localState: ValueTrapLabLocalState;
  searchQuery?: string;
  onSelectCase: (caseId: string) => void;
  onSelectCausalStep: (caseId: string, stepOrder: 1 | 2 | 3 | 4) => void;
  onSelectAction: (
    caseId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (caseId: string, patch: Partial<ValueTrapSandboxParams>) => void;
  onChangeReflection: (caseId: string, note: string) => void;
  onResetCase: (caseId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_BADGE: Record<
  ValueTrapActionOutcome,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  optimal: {
    label: 'Optimal · Playbook',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  prudent: {
    label: 'Terukur & Disiplin',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Rentan Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Valuasi',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const VERDICT_META: Record<
  ValueTrapVerdict,
  {
    label: string;
    desc: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  pencipta_nilai: {
    label: 'Pencipta Nilai (ROIC > WACC & Kas Kuat)',
    desc: 'Setiap pertumbuhan aset meningkatkan nilai intrinsik per saham.',
    borderClass: 'border-emerald-500/40',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: TrendingUp,
  },
  netral_rentan: {
    label: 'Netral / Rentan (Margin Tipis)',
    desc: 'Pertumbuhan baru nyaris sebatas menutup biaya modal; pantau ketat arus kas.',
    borderClass: 'border-amber-500/40',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  penghancur_nilai: {
    label: 'Penghancur Nilai (Risiko Value Trap)',
    desc: 'Imbal hasil modal di bawah biaya modal atau arus kas bebas negatif.',
    borderClass: 'border-rose-500/40',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: TrendingDown,
  },
};

function formatSignedPct(val: number, decimals = 1): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

export function TheoryValueTrapLabView({
  localState,
  searchQuery = '',
  onSelectCase,
  onSelectCausalStep,
  onSelectAction,
  onChangeParams,
  onChangeReflection,
  onResetCase,
  onOpenTheory,
}: TheoryValueTrapLabViewProps) {
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return VALUE_TRAP_CASES;
    const filtered = VALUE_TRAP_CASES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.shortTitle.toLowerCase().includes(q) ||
        c.categoryTag.toLowerCase().includes(q) ||
        c.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : VALUE_TRAP_CASES;
  }, [searchQuery]);

  const activeCase: ValueTrapCase = useMemo(
    () => getValueTrapCaseById(localState.activeCaseId),
    [localState.activeCaseId]
  );

  const caseProgress = localState.cases[activeCase.id];
  const activeStepOrder = caseProgress?.activeCausalStepOrder ?? 1;
  const visitedOrders = caseProgress?.visitedCausalStepOrders ?? [1];
  const selectedActionId = caseProgress?.selectedActionId ?? null;
  const params = caseProgress?.params ?? activeCase.defaultParams;
  const reflectionNote = caseProgress?.reflectionNote ?? '';

  useEffect(() => {
    const ids = new Set<string>(activeCase.relatedTheoryIds);
    for (const s of activeCase.causalSteps) ids.add(s.linkedTheoryId);
    for (const a of activeCase.actions) ids.add(a.linkedTheoryId);
    loadPartsForIds([...ids])
      .then(() => setTheoryCatalogTick((t) => t + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeCase]);

  const simOutput = useMemo(
    () => computeValueTrapSimulation(activeCase, selectedActionId, params),
    [activeCase, selectedActionId, params]
  );

  const activeCausalStep =
    activeCase.causalSteps.find((s) => s.stepOrder === activeStepOrder) ??
    activeCase.causalSteps[0];
  const stepLinkedTheory = getLoadedTheoryById(activeCausalStep.linkedTheoryId);

  const selectedEval = simOutput.selectedEvaluation;
  const selectedOutcomeStyle = OUTCOME_BADGE[selectedEval.effectiveOutcome];
  const SelectedOutcomeIcon = selectedOutcomeStyle.Icon;

  const verdictMeta = VERDICT_META[simOutput.verdict];
  const VerdictIcon = verdictMeta.Icon;

  // Dual-Panel SVG Geometry (Upper: Price vs Intrinsic Value, Lower: Decision Equity Curves A-D)
  const svgW = 820;
  const svgH = 380;
  const padL = 62;
  const padR = 54;
  const plotW = svgW - padL - padR;

  const pTop = 26;
  const pBot = 176;
  const eqTop = 212;
  const eqBot = 350;

  const allPrices = simOutput.simulatedQuarters.flatMap((q) => [q.price, q.intrinsicValue]);
  const minPrice = Math.min(...allPrices) * 0.92;
  const maxPrice = Math.max(...allPrices) * 1.07;
  const priceSpan = Math.max(50, maxPrice - minPrice);

  const allReturns = simOutput.evaluations.flatMap((e) => [
    ...e.equityCurvePct.map((p) => p.cumReturnPct),
    0,
  ]);
  const minRet = Math.min(...allReturns, -5) * 1.1;
  const maxRet = Math.max(...allReturns, 5) * 1.12;
  const retSpan = Math.max(10, maxRet - minRet);

  const xQ = (idxZero: number) => padL + (idxZero / 11) * plotW;
  const yPrice = (v: number) => pBot - ((v - minPrice) / priceSpan) * (pBot - pTop);
  const yRet = (pct: number) => eqBot - ((pct - minRet) / retSpan) * (eqBot - eqTop);

  const buildPath = (pts: Array<{ x: number; y: number }>) =>
    pts.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');

  const pricePath = buildPath(
    simOutput.simulatedQuarters.map((q, i) => ({ x: xQ(i), y: yPrice(q.price) }))
  );
  const intrinsicPath = buildPath(
    simOutput.simulatedQuarters.map((q, i) => ({ x: xQ(i), y: yPrice(q.intrinsicValue) }))
  );

  const hlX1 = xQ(Math.max(0, activeCausalStep.highlightStartQ - 1)) - 12;
  const hlX2 = xQ(Math.min(11, activeCausalStep.highlightEndQ - 1)) + 12;

  const optPath = buildPath(
    simOutput.optimalEvaluation.equityCurvePct.map((p, i) => ({ x: xQ(i), y: yRet(p.cumReturnPct) }))
  );
  const trapPath = buildPath(
    simOutput.trapEvaluation.equityCurvePct.map((p, i) => ({ x: xQ(i), y: yRet(p.cumReturnPct) }))
  );
  const selPath = buildPath(
    selectedEval.equityCurvePct.map((p, i) => ({ x: xQ(i), y: yRet(p.cumReturnPct) }))
  );

  const qSample =
    simOutput.simulatedQuarters[Math.min(11, Math.max(0, activeCausalStep.highlightEndQ - 1))];

  void theoryCatalogTick;

  return (
    <section
      className="space-y-4"
      data-testid="theory-value-trap-lab"
      aria-label="Lab Jebakan Valuasi (Value Trap) vs Pertumbuhan Semu"
    >
      {/* Top Header, Case Switcher & Illusion vs Reality Contrast */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-text)]">
                Lab Jebakan Valuasi vs Pertumbuhan Semu
              </span>
              <span aria-hidden="true">·</span>
              <span>Simpul Dibedah: {visitedOrders.length}/4</span>
              <span aria-hidden="true">·</span>
              <span>Horizon: 12 Kuartal (3 Tahun)</span>
              <span aria-hidden="true">·</span>
              <span>Tersimpan lokal</span>
            </div>
            <h2 className="text-[19px] sm:text-[21px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              {activeCase.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              {activeCase.categoryTag} — {activeCase.sectorContext}
            </p>
          </div>

          <button
            type="button"
            data-testid="valuetrap-reset-case-btn"
            onClick={() => onResetCase(activeCase.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap self-start shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulang Kasus
          </button>
        </div>

        {/* 4-Case Selector */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          role="listbox"
          aria-label="Pilih kasus jebakan valuasi atau pertumbuhan semu"
        >
          {visibleCases.map((c) => {
            const isSelected = c.id === activeCase.id;
            const cProg = localState.cases[c.id];
            const visitedCnt = cProg?.visitedCausalStepOrders.length ?? 1;
            const chosenAct = c.actions.find((a) => a.id === cProg?.selectedActionId);
            return (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`valuetrap-case-${c.id}`}
                onClick={() => onSelectCase(c.id)}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-medium text-[var(--wt-text)]">{c.difficulty}</span>
                  <span>
                    {visitedCnt}/4 · {chosenAct ? `Aksi ${chosenAct.code}` : 'Belum uji'}
                  </span>
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-1">
                  {c.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {c.categoryTag}
                </div>
              </button>
            );
          })}
        </div>

        {/* Surface Illusion vs Economic Reality Contrast */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Ilusi Angka Luar (Headline)
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeCase.surfaceIllusionText}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Realitas Ekonomi &amp; Tindakan Utama
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeCase.economicRealityText} {activeCase.actionSummary}
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT STAGE: 4-Node Causal Chain Map + Dual-Panel Chart + Comparison Strip */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Node Causal Chain Map */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5"
            data-testid="valuetrap-causal-map"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat Berantai (Klik Tiap Simpul)
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeStepOrder <= 1}
                  onClick={() =>
                    onSelectCausalStep(
                      activeCase.id,
                      Math.max(1, activeStepOrder - 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                  aria-label="Simpul sebab-akibat sebelumnya"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={activeStepOrder >= 4}
                  onClick={() =>
                    onSelectCausalStep(
                      activeCase.id,
                      Math.min(4, activeStepOrder + 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                  aria-label="Simpul sebab-akibat berikutnya"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-stretch">
              {activeCase.causalSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeStepOrder;
                const isVisited = visitedOrders.includes(step.stepOrder);
                return (
                  <div key={step.id} className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      data-testid={`valuetrap-causal-node-${step.stepOrder}`}
                      onClick={() => onSelectCausalStep(activeCase.id, step.stepOrder)}
                      className={`flex-1 text-left rounded-lg border p-2.5 transition-colors space-y-1 ${
                        isActive
                          ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10'
                          : isVisited
                            ? 'border-emerald-500/35 bg-emerald-500/5 hover:bg-[var(--wt-elevated)]/45'
                            : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10.5px] font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            isActive ? 'text-[var(--wt-blue)]' : 'text-[var(--wt-muted)]'
                          }`}
                        >
                          0{step.stepOrder} · {step.stageTag}
                        </span>
                        {isVisited && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                        {step.shortLabel}
                      </div>
                    </button>
                    {idx < 3 && (
                      <div className="hidden sm:flex items-center text-[var(--wt-muted)] shrink-0">
                        <ArrowRight className="w-3.5 h-3.5" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Active Causal Explanation Card */}
            <div
              className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-3.5 space-y-2.5"
              data-testid="valuetrap-causal-explanation"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  {activeCausalStep.stepOrder}. {activeCausalStep.title}
                </div>
                <span className="text-[11px] font-mono text-[var(--wt-blue)] tabular-nums">
                  Sorotan Q{activeCausalStep.highlightStartQ}–Q{activeCausalStep.highlightEndQ}
                </span>
              </div>

              <p className="text-[12.5px] text-[var(--wt-text)] leading-relaxed">
                {activeCausalStep.whyItHappens}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--wt-border)] text-[11.5px]">
                <div>
                  <span className="font-semibold text-[var(--wt-muted)] block">
                    Pemicu Fundamental
                  </span>
                  <span className="text-[var(--wt-text)]">{activeCausalStep.fundamentalDriver}</span>
                </div>
                <div>
                  <span className="font-semibold text-[var(--wt-muted)] block">
                    Jebakan Perilaku Investor
                  </span>
                  <span className="text-[var(--wt-text)]">{activeCausalStep.behavioralTrap}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11.5px]">
                <span className="text-[var(--wt-muted)]">
                  {activeCausalStep.visualCueOnChart}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTheory(activeCausalStep.linkedTheoryId)}
                  className="inline-flex items-center gap-1.5 font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {stepLinkedTheory
                    ? `${stepLinkedTheory.code} · ${stepLinkedTheory.title}`
                    : activeCausalStep.linkedTheoryId}{' '}
                  →
                </button>
              </div>
            </div>
          </div>

          {/* Synchronized Dual-Panel SVG Chart */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Harga vs Nilai Intrinsik &amp; Perbandingan Hasil Keputusan (12 Kuartal)
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Atas: erosi/tumbuh nilai intrinsik dengan sorotan simpul 0{activeCausalStep.stepOrder} · Bawah: perbandingan kurva keputusan A–D
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
                <span className="inline-flex items-center gap-1 text-[var(--wt-blue)] font-medium">
                  <span className="w-3 h-0.5 bg-[var(--wt-blue-fill)] inline-block" />
                  Harga / Aksi ({selectedEval.action.code})
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                  <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-600 inline-block" />
                  Intrinsik / Optimal
                </span>
                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                  <span className="w-3 h-0.5 border-t-2 border-dashed border-rose-600 inline-block" />
                  Jebakan
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[640px] h-auto select-none"
                data-testid="valuetrap-dual-chart"
                role="img"
                aria-label="Grafik harga pasar vs nilai intrinsik dan perbandingan hasil keputusan selama 12 kuartal"
              >
                {/* Active Causal Quarter Band Highlight */}
                <rect
                  x={Math.max(padL, hlX1)}
                  y={pTop}
                  width={Math.min(svgW - padR, hlX2) - Math.max(padL, hlX1)}
                  height={eqBot - pTop}
                  fill="rgba(2, 132, 199, 0.08)"
                  stroke="#0284c7"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  rx={4}
                />

                {/* Section Labels */}
                <text x={padL} y={14} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  HARGA PASAR VS NILAI INTRINSIK PER SAHAM (RP)
                </text>
                <text x={padL} y={eqTop - 10} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  PERBANDINGAN KINERJA KUMULATIF KEPUTUSAN (%)
                </text>

                {/* Upper Price Gridlines */}
                {[0, 0.5, 1].map((r) => {
                  const val = minPrice + r * priceSpan;
                  const y = pBot - r * (pBot - pTop);
                  return (
                    <g key={`pgrid-${r}`}>
                      <line
                        x1={padL}
                        x2={svgW - padR}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        className="text-[var(--wt-border)]"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={padL - 8}
                        y={y + 3}
                        textAnchor="end"
                        className="fill-[var(--wt-muted)] text-[10px] font-mono"
                      >
                        {Math.round(val).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                <path
                  d={intrinsicPath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
                <path d={pricePath} fill="none" stroke="#0284c7" strokeWidth={2.6} />

                {/* End Dots for Price & Intrinsic */}
                <circle
                  cx={xQ(11)}
                  cy={yPrice(simOutput.simulatedQuarters[11].intrinsicValue)}
                  r={3.5}
                  fill="#059669"
                />
                <circle
                  cx={xQ(11)}
                  cy={yPrice(simOutput.simulatedQuarters[11].price)}
                  r={3.5}
                  fill="#0284c7"
                />

                {/* Lower Equity 0% Baseline */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={yRet(0)}
                  y2={yRet(0)}
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]"
                  strokeDasharray="3 3"
                  opacity={0.65}
                />
                <text
                  x={padL - 8}
                  y={yRet(0) + 3}
                  textAnchor="end"
                  className="fill-[var(--wt-muted)] text-[10px] font-mono"
                >
                  0%
                </text>

                <path
                  d={trapPath}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                />
                <path d={optPath} fill="none" stroke="#059669" strokeWidth={2.2} />
                <path d={selPath} fill="none" stroke="#0284c7" strokeWidth={2.8} />

                {/* End Return Labels */}
                <text
                  x={svgW - padR + 6}
                  y={yRet(simOutput.optimalEvaluation.netReturnPct) + 3}
                  className="fill-emerald-700 dark:fill-emerald-300 text-[10px] font-mono font-semibold"
                >
                  {formatSignedPct(simOutput.optimalEvaluation.netReturnPct)}
                </text>
                <text
                  x={svgW - padR + 6}
                  y={yRet(simOutput.trapEvaluation.netReturnPct) + 3}
                  className="fill-rose-600 dark:fill-rose-400 text-[10px] font-mono font-semibold"
                >
                  {formatSignedPct(simOutput.trapEvaluation.netReturnPct)}
                </text>

                {/* X-Axis Quarter Labels */}
                {simOutput.simulatedQuarters.map((q, idx) => (
                  <text
                    key={q.quarterIndex}
                    x={xQ(idx)}
                    y={svgH - 8}
                    textAnchor="middle"
                    className={`text-[9.5px] font-mono ${
                      q.quarterIndex >= activeCausalStep.highlightStartQ &&
                      q.quarterIndex <= activeCausalStep.highlightEndQ
                        ? 'fill-[var(--wt-blue)] font-semibold'
                        : 'fill-[var(--wt-muted)]'
                    }`}
                  >
                    {q.label}
                  </text>
                ))}
              </svg>
            </div>

            {/* Active Quarter Highlight Note */}
            {qSample && (
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px] tabular-nums">
                <span className="text-[var(--wt-text)]">
                  <span className="font-mono font-semibold text-[var(--wt-blue)]">
                    {qSample.label}
                  </span>{' '}
                  · {qSample.headlineMetricLabel} — {qSample.quarterNote}
                </span>
                <span className="font-mono text-[var(--wt-muted)] shrink-0">
                  Harga {formatRp(qSample.price)} vs Intrinsik {formatRp(qSample.intrinsicValue)}
                </span>
              </div>
            )}

            {/* Quantitative Comparison Strip */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] space-y-2.5"
              data-testid="valuetrap-comparison-strip"
            >
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px] tabular-nums">
                <div>
                  <div className="text-[11px] text-[var(--wt-muted)]">
                    Return Aksi ({selectedEval.action.code})
                  </div>
                  <div
                    className={`font-semibold font-mono ${
                      selectedEval.netReturnPct >= 0
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatSignedPct(selectedEval.netReturnPct)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown</div>
                  <div className="font-semibold font-mono text-[var(--wt-text)]">
                    -{selectedEval.maxDrawdownPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--wt-muted)]">Opportunity Cost</div>
                  <div className="font-semibold font-mono text-[var(--wt-text)]">
                    -{selectedEval.opportunityCostPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--wt-muted)]">Keunggulan Disiplin</div>
                  <div className="font-semibold font-mono text-[var(--wt-blue)]">
                    +{simOutput.disciplineEdgePct.toFixed(1)}% vs Trap
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] tabular-nums">
                {simOutput.evaluations.map((ev) => {
                  const isChosen = selectedEval.action.id === ev.action.id;
                  return (
                    <div
                      key={ev.action.id}
                      className={`rounded-md border px-2.5 py-1.5 ${
                        isChosen
                          ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10'
                          : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-mono">
                        <span className="font-semibold text-[var(--wt-text)]">
                          Aksi {ev.action.code}
                        </span>
                        <span
                          className={`font-semibold ${
                            ev.netReturnPct >= 0
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {formatSignedPct(ev.netReturnPct)}
                        </span>
                      </div>
                      <div className="text-[10px] text-[var(--wt-muted)] truncate">
                        {ev.action.timingLabel}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT DECK: Verdict + Decision Comparison Buttons + Sliders + Related Theories & Notes */}
        <div className="xl:col-span-5 space-y-4">
          {/* Dynamic Business Quality Verdict Card */}
          <div
            className={`rounded-xl border ${verdictMeta.borderClass} ${verdictMeta.bgClass} p-4 space-y-1.5`}
            data-testid="valuetrap-verdict-card"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${verdictMeta.textClass}`}>
                <VerdictIcon className="w-4 h-4 shrink-0" />
                {verdictMeta.label}
              </span>
              <span className="text-[11px] font-mono text-[var(--wt-muted)] tabular-nums shrink-0">
                Indeks {formatSignedPct(simOutput.annualValueCreationPct)}/thn
              </span>
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {verdictMeta.desc}
            </p>
          </div>

          {/* 4 Decision Test Buttons */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="valuetrap-action-buttons"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Uji &amp; Bandingkan Keputusan (3 Tahun)
              </h3>
              <span className="text-[11px] font-mono text-[var(--wt-muted)] tabular-nums">
                Skor {selectedEval.action.disciplineScore}/100
              </span>
            </div>

            <div className="space-y-1.5">
              {simOutput.evaluations.map((ev) => {
                const act = ev.action;
                const isExplicitlyChosen = selectedActionId === act.id;
                const isCurrentView = selectedEval.action.id === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`valuetrap-action-${act.id}`}
                    onClick={() =>
                      onSelectAction(
                        activeCase.id,
                        act.id,
                        act.linkedTheoryId,
                        ev.effectiveOutcome === 'optimal' || ev.effectiveOutcome === 'prudent'
                      )
                    }
                    className={`w-full text-left rounded-lg border px-3 py-2 text-[12px] transition-colors space-y-0.5 ${
                      isExplicitlyChosen
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10 text-[var(--wt-text)]'
                        : isCurrentView
                          ? 'border-[var(--wt-text)]/35 bg-[var(--wt-elevated)]/45 text-[var(--wt-text)]'
                          : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-[11px] text-[var(--wt-blue)]">
                        {act.code}. {act.timingLabel}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold tabular-nums ${
                          ev.netReturnPct >= 0
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatSignedPct(ev.netReturnPct)}
                      </span>
                    </div>
                    <div className="font-medium leading-snug">{act.label}</div>
                  </button>
                );
              })}
            </div>

            <div
              className={`rounded-lg border ${selectedOutcomeStyle.borderClass} ${selectedOutcomeStyle.bgClass} p-3 space-y-1.5`}
              data-testid="valuetrap-action-feedback"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${selectedOutcomeStyle.textClass}`}
                >
                  <SelectedOutcomeIcon className="w-3.5 h-3.5" />
                  {selectedOutcomeStyle.label}
                </span>
                <span className="text-[11px] font-mono text-[var(--wt-muted)] tabular-nums">
                  Net {formatSignedPct(selectedEval.netReturnPct)}
                </span>
              </div>
              <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                {selectedEval.action.whyOutcomeOccurs}
              </p>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                Aturan Playbook: {selectedEval.action.actionPlaybookRule}
              </p>
            </div>

            {/* 2 Labeled What-If Sliders */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] space-y-2.5 text-[12px]"
              data-testid="valuetrap-sandbox-sliders"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[var(--wt-text)]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Uji Kualitas Bisnis (What-If)
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Spread ROIC − WACC</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {formatSignedPct(params.roicWaccSpreadPct)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={12}
                  step={0.5}
                  data-testid="valuetrap-slider-roic"
                  aria-label="Spread ROIC dikurangi WACC (%)"
                  value={params.roicWaccSpreadPct}
                  onChange={(e) =>
                    onChangeParams(activeCase.id, {
                      roicWaccSpreadPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Konversi Kas Bebas (FCF Yield)</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {formatSignedPct(params.fcfYieldPct)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-6}
                  max={12}
                  step={0.5}
                  data-testid="valuetrap-slider-fcf"
                  aria-label="Konversi Kas Bebas FCF Yield (%)"
                  value={params.fcfYieldPct}
                  onChange={(e) =>
                    onChangeParams(activeCase.id, {
                      fcfYieldPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>
            </div>
          </div>

          {/* Related Theories & Local Reflection Notes */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="valuetrap-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Rujukan Teori Penjelas Valuasi
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeCase.relatedTheoryIds.map((tid) => {
                  const t = getLoadedTheoryById(tid);
                  return (
                    <button
                      key={tid}
                      type="button"
                      onClick={() => onOpenTheory(tid)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--wt-border)] text-[11.5px] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap"
                    >
                      <BookOpen className="w-3 h-3 text-[var(--wt-blue)]" />
                      {t ? `${t.code} · ${t.title}` : tid}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[var(--wt-border)]">
              <div className="flex items-center justify-between text-[12px]">
                <label
                  htmlFor="valuetrap-reflection-input"
                  className="font-semibold text-[var(--wt-text)]"
                >
                  Aturan Pribadi Anti Value Trap (Lokal)
                </label>
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  {reflectionNote.length}/400
                </span>
              </div>
              <textarea
                id="valuetrap-reflection-input"
                data-testid="valuetrap-reflection-textarea"
                rows={3}
                maxLength={400}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeCase.id, e.target.value)}
                placeholder="Ringkas syarat wajib Anda sebelum membeli saham bervaluasi murah atau bertumbuh cepat..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
