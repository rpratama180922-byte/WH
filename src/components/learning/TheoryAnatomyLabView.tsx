import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  ANATOMY_PHENOMENON_CASES,
  getAnatomyCaseById,
  simulateAnatomyActionImpact,
  type AnatomyActionOutcome,
  type AnatomyImpactParams,
  type AnatomyLabLocalState,
  type PhenomenonAnatomyCase,
} from '../../lib/theoryAnatomyLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryAnatomyLabViewProps {
  localState: AnatomyLabLocalState;
  searchQuery?: string;
  onSelectCase: (caseId: string) => void;
  onSelectCausalStep: (caseId: string, stepOrder: 1 | 2 | 3 | 4) => void;
  onSelectAction: (
    caseId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeImpactParams: (caseId: string, patch: Partial<AnatomyImpactParams>) => void;
  onTogglePlaybookItem: (caseId: string, itemId: string) => void;
  onChangeReflection: (caseId: string, note: string) => void;
  onResetCase: (caseId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_BADGE: Record<
  AnatomyActionOutcome,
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
    label: 'Terukur & Aman',
    borderClass: 'border-sky-500/45',
    bgClass: 'bg-sky-500/10',
    textClass: 'text-sky-700 dark:text-sky-300',
    Icon: ShieldCheck,
  },
  risky: {
    label: 'Berisiko Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Perilaku',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

function formatSignedPct(val: number): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;
}

export function TheoryAnatomyLabView({
  localState,
  searchQuery = '',
  onSelectCase,
  onSelectCausalStep,
  onSelectAction,
  onChangeImpactParams,
  onTogglePlaybookItem,
  onChangeReflection,
  onResetCase,
  onOpenTheory,
}: TheoryAnatomyLabViewProps) {
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ANATOMY_PHENOMENON_CASES;
    const filtered = ANATOMY_PHENOMENON_CASES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.patternBadgeText.toLowerCase().includes(q) ||
        c.behaviorSummaryText.toLowerCase().includes(q) ||
        c.keyQuestionWhy.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : ANATOMY_PHENOMENON_CASES;
  }, [searchQuery]);

  const activeCase: PhenomenonAnatomyCase = useMemo(
    () => getAnatomyCaseById(localState.activeCaseId),
    [localState.activeCaseId]
  );

  const progressEntry = localState.cases[activeCase.id];
  const activeCausalOrder = progressEntry?.activeCausalStepOrder ?? 1;
  const visitedOrders = progressEntry?.visitedCausalStepOrders ?? [1];
  const selectedActionId = progressEntry?.selectedActionId ?? null;
  const impactParams = progressEntry?.impactParams ?? activeCase.defaultImpactParams;
  const checkedPlaybookIds = progressEntry?.checkedPlaybookIds ?? [];
  const reflectionNote = progressEntry?.reflectionNote ?? '';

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

  const activeCausalStep =
    activeCase.causalSteps.find((s) => s.stepOrder === activeCausalOrder) ??
    activeCase.causalSteps[0];

  const impactResult = useMemo(
    () => simulateAnatomyActionImpact(activeCase, selectedActionId, impactParams),
    [activeCase, selectedActionId, impactParams]
  );

  // SVG Layout: Left 62% OHLC Pattern + Causal Zone Highlight, Right 38% Forward Action Impact Trajectory
  const svgW = 840;
  const svgH = 330;
  const padL = 58;
  const dividerX = 520;
  const padR = 46;
  const priceTop = 26;
  const priceBot = 248;
  const volTop = 262;
  const volBot = 304;

  const allOhlcPrices = activeCase.bars.flatMap((b) => [b.high, b.low]);
  allOhlcPrices.push(activeCase.referenceLevelPrice);
  const minBarPrice = Math.min(...allOhlcPrices) * 0.96;
  const maxBarPrice = Math.max(...allOhlcPrices) * 1.04;
  const barPriceSpan = Math.max(20, maxBarPrice - minBarPrice);

  const leftPlotW = dividerX - padL - 16;
  const barStepW = leftPlotW / activeCase.bars.length;
  const xBarCenter = (idxZero: number) => padL + barStepW * (idxZero + 0.5);
  const yBarPrice = (p: number) =>
    priceBot - ((p - minBarPrice) / barPriceSpan) * (priceBot - priceTop);

  const maxVolRel = Math.max(200, ...activeCase.bars.map((b) => b.volumeRel));
  const yVol = (v: number) => volBot - (v / maxVolRel) * (volBot - volTop);

  // Right Zone: Forward Impact % Curves
  const fwdStartX = dividerX + 20;
  const fwdPlotW = svgW - padR - fwdStartX;
  const allFwdReturns = impactResult.forwardSteps.flatMap((f) => [
    f.selectedReturnPct,
    f.optimalReturnPct,
    f.trapReturnPct,
    0,
  ]);
  const minRet = Math.min(...allFwdReturns, -5) * 1.12;
  const maxRet = Math.max(...allFwdReturns, 5) * 1.12;
  const retSpan = Math.max(6, maxRet - minRet);

  const xFwd = (stepIdxZero: number) =>
    fwdStartX +
    (impactResult.forwardSteps.length <= 1
      ? fwdPlotW / 2
      : (stepIdxZero / (impactResult.forwardSteps.length - 1)) * fwdPlotW);
  const yFwd = (pct: number) => priceBot - ((pct - minRet) / retSpan) * (priceBot - priceTop);

  const buildFwdPath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xFwd(i).toFixed(1)},${yFwd(v).toFixed(1)}`).join(' ');

  const optPath = buildFwdPath(impactResult.forwardSteps.map((s) => s.optimalReturnPct));
  const trapPath = buildFwdPath(impactResult.forwardSteps.map((s) => s.trapReturnPct));
  const selPath = buildFwdPath(impactResult.forwardSteps.map((s) => s.selectedReturnPct));

  const hlStartX = xBarCenter(Math.max(0, activeCausalStep.highlightBarStart - 1)) - barStepW * 0.48;
  const hlEndX = xBarCenter(Math.min(activeCase.bars.length - 1, activeCausalStep.highlightBarEnd - 1)) + barStepW * 0.48;

  const activeLinkedTheory = getLoadedTheoryById(activeCausalStep.linkedTheoryId);
  const actionOutcomeStyle = OUTCOME_BADGE[impactResult.selectedAction.outcome];
  const ActionOutcomeIcon = actionOutcomeStyle.Icon;
  void theoryCatalogTick;

  return (
    <section
      className="space-y-4"
      data-testid="theory-anatomy-lab"
      aria-label="Lab Anatomi Fenomena: Pola, Sebab-Akibat dan Playbook Aksi"
    >
      {/* Top Header & Case Switcher */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-text)]">
                Lab Anatomi Fenomena Pasar
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Simpul Dibedah: {visitedOrders.length}/4
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Checklist Siap: {checkedPlaybookIds.length}/{activeCase.playbookChecklist.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>Tersimpan lokal</span>
            </div>
            <h2 className="text-[19px] sm:text-[21px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              {activeCase.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              {activeCase.patternBadgeText} — {activeCase.behaviorSummaryText}
            </p>
          </div>

          <button
            type="button"
            data-testid="anatomy-reset-case-btn"
            onClick={() => onResetCase(activeCase.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap self-start shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulang Kasus
          </button>
        </div>

        {/* Phenomenon Case Selector Grid */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2.5"
          role="listbox"
          aria-label="Pilih kasus anatomi fenomena"
        >
          {visibleCases.map((c) => {
            const isSelected = c.id === activeCase.id;
            const cProg = localState.cases[c.id];
            const visitedCnt = cProg?.visitedCausalStepOrders.length ?? 1;
            const checkedCnt = cProg?.checkedPlaybookIds.length ?? 0;
            return (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`anatomy-case-${c.id}`}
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
                    {visitedCnt}/4 · {checkedCnt}/{c.playbookChecklist.length}
                  </span>
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-1">
                  {c.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {c.sectorContext}
                </div>
              </button>
            );
          })}
        </div>

        {/* Core Question -> Core Action Summary Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Pertanyaan Inti: Mengapa Terjadi?
            </div>
            <p className="text-[12.5px] font-medium text-[var(--wt-text)] leading-snug">
              {activeCase.keyQuestionWhy}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Ringkasan Tindakan: Apa yang Harus Dilakukan?
            </div>
            <p className="text-[12.5px] font-medium text-[var(--wt-text)] leading-snug">
              {activeCase.keyAnswerAction}
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT STAGE: Interactive 4-Node Causal Map + Synchronized Pattern & Payoff Chart */}
        <div className="xl:col-span-7 space-y-4">
          {/* Interactive 4-Node Causal Chain Map */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5"
            data-testid="anatomy-causal-map"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[14.5px] font-semibold text-[var(--wt-text)]">
                  Peta Sebab-Akibat Interaktif (Klik Tiap Tahap)
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={activeCausalOrder <= 1}
                  onClick={() =>
                    onSelectCausalStep(
                      activeCase.id,
                      Math.max(1, activeCausalOrder - 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                  aria-label="Tahap sebab-akibat sebelumnya"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={activeCausalOrder >= 4}
                  onClick={() =>
                    onSelectCausalStep(
                      activeCase.id,
                      Math.min(4, activeCausalOrder + 1) as 1 | 2 | 3 | 4
                    )
                  }
                  className="p-1.5 rounded-md border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                  aria-label="Tahap sebab-akibat berikutnya"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 4 Connected Causal Nodes */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-stretch">
              {activeCase.causalSteps.map((step, idx) => {
                const isActive = step.stepOrder === activeCausalOrder;
                const isVisited = visitedOrders.includes(step.stepOrder);
                return (
                  <div key={step.id} className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      data-testid={`anatomy-causal-node-${step.stepOrder}`}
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

            {/* Active Causal Node Explanation Card */}
            <div
              className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-3.5 space-y-2.5"
              data-testid="anatomy-causal-explanation"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  {activeCausalStep.stepOrder}. {activeCausalStep.title}
                </div>
                <span className="text-[11px] font-mono text-[var(--wt-blue)] tabular-nums">
                  Fokus Bar B{String(activeCausalStep.highlightBarStart).padStart(2, '0')}–B
                  {String(activeCausalStep.highlightBarEnd).padStart(2, '0')}
                </span>
              </div>

              <p className="text-[12.5px] text-[var(--wt-text)] leading-relaxed">
                {activeCausalStep.whyItHappens}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--wt-border)] text-[11.5px]">
                <div>
                  <span className="font-semibold text-[var(--wt-muted)] block">
                    Pemicu Psikologi / Mikrostruktur
                  </span>
                  <span className="text-[var(--wt-text)]">{activeCausalStep.microOrPsychDriver}</span>
                </div>
                <div>
                  <span className="font-semibold text-[var(--wt-muted)] block">
                    Jejak Visual pada Grafik
                  </span>
                  <span className="text-[var(--wt-text)]">{activeCausalStep.visualCueOnChart}</span>
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onOpenTheory(activeCausalStep.linkedTheoryId)}
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Buka Teori: {activeLinkedTheory ? `${activeLinkedTheory.code} · ${activeLinkedTheory.title}` : activeCausalStep.linkedTheoryId} →
                </button>
              </div>
            </div>
          </div>

          {/* Synchronized Pattern OHLC + Action Impact Trajectory SVG Canvas */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Visualisasi Pola Harga (Sorotan Kausal) & Proyeksi Dampak Tindakan
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Kiri: struktur candlestick & volume · Kanan: perbandingan hasil +10 sesi tiap pilihan aksi
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                  <span className="w-3 h-0.5 bg-emerald-600 inline-block" />
                  Playbook Optimal
                </span>
                <span className="inline-flex items-center gap-1 text-[var(--wt-blue)] font-medium">
                  <span className="w-3 h-0.5 bg-[var(--wt-blue-fill)] inline-block" />
                  Aksi Anda ({impactResult.selectedAction.code})
                </span>
                <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
                  <span className="w-3 h-0.5 bg-rose-600 inline-block" />
                  Jebakan Impulsif
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[640px] h-auto select-none"
                data-testid="anatomy-pattern-chart"
                role="img"
                aria-label="Grafik pola harga beserta sorotan sebab-akibat dan proyeksi dampak tindakan"
              >
                {/* Section Labels */}
                <text x={padL} y={14} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  POLA HARGA & VOLUME (ZONA SOROTAN KAUSAL TAHAP 0{activeCausalStep.stepOrder})
                </text>
                <text x={fwdStartX} y={14} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  DAMPAK PILIHAN AKSI (+10 SESI)
                </text>

                {/* Highlight Zone Behind Active Causal Bars */}
                <rect
                  x={hlStartX}
                  y={priceTop}
                  width={Math.max(barStepW, hlEndX - hlStartX)}
                  height={volBot - priceTop}
                  fill="rgba(2, 132, 199, 0.11)"
                  stroke="#0284c7"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  rx={4}
                />

                {/* Price Horizontal Gridlines */}
                {[0, 0.5, 1].map((r) => {
                  const pVal = minBarPrice + r * barPriceSpan;
                  const y = priceBot - r * (priceBot - priceTop);
                  return (
                    <g key={`p-grid-${r}`}>
                      <line
                        x1={padL}
                        x2={dividerX - 10}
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
                        {Math.round(pVal).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Reference Level Line */}
                <line
                  x1={padL}
                  x2={dividerX - 10}
                  y1={yBarPrice(activeCase.referenceLevelPrice)}
                  y2={yBarPrice(activeCase.referenceLevelPrice)}
                  stroke="#d97706"
                  strokeWidth={1.3}
                  strokeDasharray="5 3"
                />
                <text
                  x={padL + 4}
                  y={yBarPrice(activeCase.referenceLevelPrice) - 5}
                  className="fill-amber-700 dark:fill-amber-300 text-[9.5px] font-mono"
                >
                  {activeCase.referenceLevelLabel}
                </text>

                {/* OHLC Candlesticks & Volume Bars */}
                {activeCase.bars.map((b, i) => {
                  const cx = xBarCenter(i);
                  const isUp = b.close >= b.open;
                  const color = isUp ? '#059669' : '#dc2626';
                  const bodyTop = yBarPrice(Math.max(b.open, b.close));
                  const bodyBot = yBarPrice(Math.min(b.open, b.close));
                  const bodyH = Math.max(2.5, bodyBot - bodyTop);
                  const candleW = Math.max(6, barStepW * 0.48);
                  const vTop = yVol(b.volumeRel);
                  const inHighlight =
                    b.barIndex >= activeCausalStep.highlightBarStart &&
                    b.barIndex <= activeCausalStep.highlightBarEnd;
                  return (
                    <g key={b.barIndex} opacity={inHighlight ? 1 : 0.72}>
                      <line
                        x1={cx}
                        x2={cx}
                        y1={yBarPrice(b.high)}
                        y2={yBarPrice(b.low)}
                        stroke={color}
                        strokeWidth={1.5}
                      />
                      <rect
                        x={cx - candleW / 2}
                        y={bodyTop}
                        width={candleW}
                        height={bodyH}
                        fill={color}
                        rx={1.5}
                      />
                      <rect
                        x={cx - candleW / 2}
                        y={vTop}
                        width={candleW}
                        height={Math.max(2, volBot - vTop)}
                        fill={inHighlight ? '#0284c7' : color}
                        opacity={inHighlight ? 0.85 : 0.45}
                        rx={1}
                      />
                      {(i === 0 || i === activeCase.bars.length - 1 || i % 3 === 0) && (
                        <text
                          x={cx}
                          y={svgH - 6}
                          textAnchor="middle"
                          className="fill-[var(--wt-muted)] text-[9.5px] font-mono"
                        >
                          {b.label}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* Divider between Pattern and Forward Impact */}
                <line
                  x1={dividerX}
                  x2={dividerX}
                  y1={priceTop}
                  y2={volBot}
                  stroke="currentColor"
                  className="text-[var(--wt-border)]"
                  strokeWidth={1.5}
                />

                {/* Right Zone: 0% Baseline & Percentage Grid */}
                <line
                  x1={fwdStartX}
                  x2={svgW - padR}
                  y1={yFwd(0)}
                  y2={yFwd(0)}
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]"
                  strokeDasharray="3 3"
                  opacity={0.6}
                />
                <text
                  x={svgW - padR + 6}
                  y={yFwd(0) + 3}
                  className="fill-[var(--wt-muted)] text-[9.5px] font-mono"
                >
                  0%
                </text>

                <path d={trapPath} fill="none" stroke="#dc2626" strokeWidth={2} strokeDasharray="4 3" />
                <path d={optPath} fill="none" stroke="#059669" strokeWidth={2.3} />
                <path d={selPath} fill="none" stroke="#0284c7" strokeWidth={2.6} />

                {/* End Dots & Labels */}
                {[
                  { val: impactResult.optimalNetReturnPct, color: '#059669' },
                  { val: impactResult.trapNetReturnPct, color: '#dc2626' },
                  { val: impactResult.netReturnPct, color: '#0284c7' },
                ].map((pt, idx) => (
                  <g key={`end-${idx}`}>
                    <circle
                      cx={xFwd(impactResult.forwardSteps.length - 1)}
                      cy={yFwd(pt.val)}
                      r={3.5}
                      fill={pt.color}
                    />
                  </g>
                ))}

                <text
                  x={svgW - padR + 6}
                  y={yFwd(impactResult.optimalNetReturnPct) + 3}
                  className="fill-emerald-700 dark:fill-emerald-300 text-[10px] font-mono font-semibold"
                >
                  {formatSignedPct(impactResult.optimalNetReturnPct)}
                </text>
                <text
                  x={svgW - padR + 6}
                  y={yFwd(impactResult.trapNetReturnPct) + 3}
                  className="fill-rose-600 dark:fill-rose-400 text-[10px] font-mono font-semibold"
                >
                  {formatSignedPct(impactResult.trapNetReturnPct)}
                </text>

                <text
                  x={fwdStartX}
                  y={svgH - 6}
                  className="fill-[var(--wt-muted)] text-[9.5px] font-mono"
                >
                  +S01
                </text>
                <text
                  x={svgW - padR}
                  y={svgH - 6}
                  textAnchor="end"
                  className="fill-[var(--wt-muted)] text-[9.5px] font-mono"
                >
                  +S10
                </text>
              </svg>
            </div>

            {/* Action Impact Quantitative Strip */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] grid grid-cols-2 sm:grid-cols-5 gap-3 text-[12px] tabular-nums"
              data-testid="anatomy-impact-metrics"
            >
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Proyeksi Net Return</div>
                <div
                  className={`font-semibold font-mono ${
                    impactResult.netReturnPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatSignedPct(impactResult.netReturnPct)}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Biaya Slippage</div>
                <div className="font-semibold font-mono text-[var(--wt-text)]">
                  -{impactResult.slippageCostPct.toFixed(2)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown</div>
                <div className="font-semibold font-mono text-[var(--wt-text)]">
                  -{impactResult.maxDrawdownPct.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Risiko Terjebak</div>
                <div className="font-semibold font-mono text-[var(--wt-text)]">
                  {impactResult.trapProbabilityPct}%
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--wt-muted)]">Selisih Playbook vs Trap</div>
                <div className="font-semibold font-mono text-[var(--wt-blue)]">
                  +{impactResult.playbookEdgePct.toFixed(1)}%
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT DECK: Action Impact Simulator + Market Sliders + Playbook Checklist + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Action Impact Simulator */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="anatomy-action-simulator"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Uji Tindakan & Lihat Dampaknya
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[var(--wt-muted)] tabular-nums">
                R:R {impactResult.riskRewardRatio.toFixed(2)}×
              </span>
            </div>

            <div className="space-y-1.5">
              {activeCase.actions.map((act) => {
                const isSelected = impactResult.selectedAction.id === act.id;
                const isExplicitlyChosen = selectedActionId === act.id;
                return (
                  <button
                    key={act.id}
                    type="button"
                    data-testid={`anatomy-action-${act.id}`}
                    onClick={() =>
                      onSelectAction(
                        activeCase.id,
                        act.id,
                        act.linkedTheoryId,
                        act.outcome === 'optimal' || act.outcome === 'prudent'
                      )
                    }
                    className={`w-full text-left rounded-lg border px-3 py-2 text-[12px] transition-colors ${
                      isExplicitlyChosen
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)]/10 text-[var(--wt-text)]'
                        : isSelected
                          ? 'border-[var(--wt-text)]/35 bg-[var(--wt-elevated)]/45 text-[var(--wt-text)]'
                          : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/55'
                    }`}
                  >
                    <span className="font-medium leading-snug">
                      <span className="font-mono font-semibold mr-1.5">{act.code}.</span>
                      {act.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Action Feedback Card */}
            <div
              className={`rounded-lg border ${actionOutcomeStyle.borderClass} ${actionOutcomeStyle.bgClass} p-3 space-y-1.5`}
              data-testid="anatomy-action-feedback"
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${actionOutcomeStyle.textClass}`}>
                  <ActionOutcomeIcon className="w-3.5 h-3.5" />
                  {actionOutcomeStyle.label}
                </span>
                <span className="text-[11px] font-mono text-[var(--wt-muted)]">
                  Skor Disiplin: {impactResult.selectedAction.impactProfile.disciplineScore}/100
                </span>
              </div>
              <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                {impactResult.selectedAction.whyOutcomeOccurs}
              </p>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                Panduan Eksekusi: {impactResult.selectedAction.actionGuidance}
              </p>
            </div>

            {/* Market Condition Sliders */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] space-y-2.5 text-[12px]"
              data-testid="anatomy-impact-sliders"
            >
              <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--wt-text)]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Uji Kondisi Pasar (What-If)
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Kedalaman Likuiditas Orderbook</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {impactParams.liquidityDepthPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  data-testid="anatomy-slider-liquidity"
                  aria-label="Kedalaman Likuiditas Orderbook (%)"
                  value={impactParams.liquidityDepthPct}
                  onChange={(e) =>
                    onChangeImpactParams(activeCase.id, {
                      liquidityDepthPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Tekanan Emosi Kerumunan (FOMO/Panik)</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {impactParams.crowdEmotionPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  step={5}
                  data-testid="anatomy-slider-emotion"
                  aria-label="Tekanan Emosi Kerumunan (%)"
                  value={impactParams.crowdEmotionPct}
                  onChange={(e) =>
                    onChangeImpactParams(activeCase.id, {
                      crowdEmotionPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>
            </div>
          </div>

          {/* Step-by-Step Playbook Action Checklist */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="anatomy-playbook-checklist"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ListChecks className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Checklist Tindakan Sebelum Eksekusi
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[var(--wt-muted)] tabular-nums">
                {checkedPlaybookIds.length}/{activeCase.playbookChecklist.length}
              </span>
            </div>

            <div className="space-y-2">
              {activeCase.playbookChecklist.map((item) => {
                const isChecked = checkedPlaybookIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`anatomy-checklist-${item.id}`}
                    onClick={() => onTogglePlaybookItem(activeCase.id, item.id)}
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors flex items-start gap-2.5 ${
                      isChecked
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--wt-muted)] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-0.5 min-w-0">
                      <div className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                        {item.order}. {item.actionTitle}
                      </div>
                      <div className="text-[11px] text-[var(--wt-muted)] leading-snug">
                        Cara cek: {item.howToVerify}
                      </div>
                      <div className="text-[11px] text-[var(--wt-muted)] leading-snug">
                        Alasan: {item.whyRequired}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Related Theories & Reflection Notes */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="anatomy-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Rujukan Teori Pembentuk Fenomena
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
                <label htmlFor="anatomy-reflection-input" className="font-semibold text-[var(--wt-text)]">
                  Catatan Pembelajaran Pribadi (Lokal)
                </label>
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  {reflectionNote.length}/400
                </span>
              </div>
              <textarea
                id="anatomy-reflection-input"
                data-testid="anatomy-reflection-textarea"
                rows={3}
                maxLength={400}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeCase.id, e.target.value)}
                placeholder="Ringkas dengan bahasa sendiri: mengapa fenomena ini muncul dan aturan apa yang akan Anda pakai..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
