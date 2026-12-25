import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  CORPORATE_ACTION_SCENARIOS,
  computeCorporateActionRunSummary,
  computeOrderSlippagePct,
  getCorporateActionScenarioById,
  type CorporateActionLabLocalState,
  type CorporateActionLiquidityParams,
  type CorporateActionOutcome,
  type LiquidityVerdict,
} from '../../lib/theoryCorporateActionLab.ts';
import { getLoadedTheoryById, loadPartsForIds } from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryCorporateActionLabViewProps {
  localState: CorporateActionLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onChangePlayhead: (scenarioId: string, playheadIndex: number) => void;
  onSelectDecision: (
    scenarioId: string,
    checkpointId: string,
    optionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (scenarioId: string, patch: Partial<CorporateActionLiquidityParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const VERDICT_META: Record<
  LiquidityVerdict,
  {
    label: string;
    subtitle: string;
    borderClass: string;
    bgClass: string;
    textClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  efisien: {
    label: 'Eksekusi Efisien · Likuiditas Dalam',
    subtitle: 'Biaya spread dan dampak pasar masih rendah untuk ukuran order ini.',
    borderClass: 'border-emerald-500/45',
    bgClass: 'bg-emerald-500/10',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: ShieldCheck,
  },
  tergerus_biaya: {
    label: 'Waspada · Hasil Tergerus Biaya',
    subtitle: 'Slippage mulai memakan porsi return berarti; wajib pakai limit order bertahap.',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  jebakan_likuiditas: {
    label: 'Jebakan Likuiditas · Slippage Tinggi',
    subtitle: 'Satu market order besar akan menyapu buku order dan memangkas hasil bersih tajam.',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: ShieldAlert,
  },
};

const OUTCOME_META: Record<
  CorporateActionOutcome,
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
    label: 'Rentan Bias',
    borderClass: 'border-amber-500/45',
    bgClass: 'bg-amber-500/10',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  trap: {
    label: 'Jebakan Pasar',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const DIFF_LABELS: Record<'PEMULA' | 'MENENGAH' | 'LANJUTAN', string> = {
  PEMULA: 'Pemula',
  MENENGAH: 'Menengah',
  LANJUTAN: 'Lanjutan',
};

function fmtIdr(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function fmtSignedPct(val: number): string {
  const fixed = val.toFixed(1).replace('.', ',');
  return val > 0 ? `+${fixed}%` : `${fixed}%`;
}

function fmtPct(val: number, digits = 2): string {
  return `${val.toFixed(digits).replace('.', ',')}%`;
}

export function TheoryCorporateActionLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onChangePlayhead,
  onSelectDecision,
  onChangeParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheoryCorporateActionLabViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [theoryRefreshTick, setTheoryRefreshTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return CORPORATE_ACTION_SCENARIOS;
    const matches = CORPORATE_ACTION_SCENARIOS.filter((s) =>
      `${s.title} ${s.shortTitle} ${s.categoryTag} ${s.issuerContext} ${s.whySummary}`
        .toLowerCase()
        .includes(q)
    );
    return matches.length > 0 ? matches : CORPORATE_ACTION_SCENARIOS;
  }, [searchQuery]);

  const activeScenario = useMemo(() => {
    const found = visibleScenarios.find((s) => s.id === localState.activeScenarioId);
    return found ?? getCorporateActionScenarioById(localState.activeScenarioId);
  }, [localState.activeScenarioId, visibleScenarios]);

  const scenarioState =
    localState.scenarios[activeScenario.id] ?? {
      scenarioId: activeScenario.id,
      playheadIndex: activeScenario.checkpoints[0].dayIndex,
      decisionsByCheckpointId: {},
      params: { ...activeScenario.defaultParams },
      reflectionNote: '',
      updatedAtIso: new Date().toISOString(),
    };

  const summary = useMemo(
    () =>
      computeCorporateActionRunSummary(
        activeScenario,
        scenarioState.decisionsByCheckpointId,
        scenarioState.params
      ),
    [activeScenario, scenarioState.decisionsByCheckpointId, scenarioState.params]
  );

  // Stop autoplay on scenario change
  useEffect(() => {
    setIsPlaying(false);
  }, [activeScenario.id]);

  // Autoplay loop across 14 trading days
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      if (scenarioState.playheadIndex >= activeScenario.days.length - 1) {
        setIsPlaying(false);
        return;
      }
      onChangePlayhead(activeScenario.id, scenarioState.playheadIndex + 1);
    }, 950);
    return () => window.clearInterval(timer);
  }, [isPlaying, scenarioState.playheadIndex, activeScenario.id, activeScenario.days.length, onChangePlayhead]);

  const allLinkedTheoryIds = useMemo(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    for (const cp of activeScenario.checkpoints) {
      for (const opt of cp.options) ids.add(opt.linkedTheoryId);
    }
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

  const activeDay =
    activeScenario.days[scenarioState.playheadIndex] ?? activeScenario.days[0];

  // Focus nearest checkpoint to playhead
  const activeCheckpoint = useMemo(() => {
    let best = activeScenario.checkpoints[0];
    let bestDist = Math.abs(best.dayIndex - scenarioState.playheadIndex);
    for (const cp of activeScenario.checkpoints) {
      const dist = Math.abs(cp.dayIndex - scenarioState.playheadIndex);
      if (dist < bestDist) {
        best = cp;
        bestDist = dist;
      }
    }
    return best;
  }, [activeScenario.checkpoints, scenarioState.playheadIndex]);

  const activeCheckpointEval =
    summary.checkpointEvals.find((ev) => ev.checkpointId === activeCheckpoint.id) ??
    summary.checkpointEvals[0];

  const verdictInfo = VERDICT_META[summary.liquidityVerdict];
  const VerdictIcon = verdictInfo.Icon;

  // Timeline SVG dimensions
  const chartW = 700;
  const priceChartH = 225;
  const eqChartH = 165;
  const padL = 58;
  const padR = 18;
  const padT = 20;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const pricePlotH = priceChartH - padT - padB;
  const eqPlotH = eqChartH - padT - padB;

  const dayCount = activeScenario.days.length;
  const xForDay = (idx: number) =>
    padL + (dayCount <= 1 ? 0 : (idx / (dayCount - 1)) * plotW);

  const priceMinMax = useMemo(() => {
    const vals: number[] = [];
    for (const d of activeScenario.days) {
      vals.push(d.marketPrice, d.theoreticalPrice);
    }
    const min = Math.floor((Math.min(...vals) * 0.94) / 20) * 20;
    const max = Math.ceil((Math.max(...vals) * 1.05) / 20) * 20;
    return { min, max: Math.max(max, min + 50) };
  }, [activeScenario.days]);

  const yForPrice = (val: number) =>
    padT + ((priceMinMax.max - val) / (priceMinMax.max - priceMinMax.min)) * pricePlotH;

  const eqMinMax = useMemo(() => {
    const vals: number[] = [100];
    for (const pt of summary.equitySeries) {
      vals.push(pt.playerEquity, pt.optimalEquity, pt.trapEquity);
    }
    const min = Math.floor((Math.min(...vals) - 3) / 5) * 5;
    const max = Math.ceil((Math.max(...vals) + 3) / 5) * 5;
    return { min, max: Math.max(max, min + 10) };
  }, [summary.equitySeries]);

  const yForEq = (val: number) =>
    padT + ((eqMinMax.max - val) / (eqMinMax.max - eqMinMax.min)) * eqPlotH;

  const marketPath = activeScenario.days
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${xForDay(i).toFixed(1)},${yForPrice(d.marketPrice).toFixed(1)}`)
    .join(' ');
  const theoPath = activeScenario.days
    .map((d, i) => `${i === 0 ? 'M' : 'L'}${xForDay(i).toFixed(1)},${yForPrice(d.theoreticalPrice).toFixed(1)}`)
    .join(' ');

  const optEqPath = summary.equitySeries
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xForDay(i).toFixed(1)},${yForEq(pt.optimalEquity).toFixed(1)}`)
    .join(' ');
  const trapEqPath = summary.equitySeries
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xForDay(i).toFixed(1)},${yForEq(pt.trapEquity).toFixed(1)}`)
    .join(' ');
  const playerEqPath = summary.equitySeries
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${xForDay(i).toFixed(1)},${yForEq(pt.playerEquity).toFixed(1)}`)
    .join(' ');

  const isDefaultParams =
    scenarioState.params.orderShareOfAdvPct === activeScenario.defaultParams.orderShareOfAdvPct &&
    Math.abs(scenarioState.params.spreadPct - activeScenario.defaultParams.spreadPct) < 0.05;

  const playheadX = xForDay(scenarioState.playheadIndex);

  return (
    <section
      className="space-y-4"
      data-testid="corporate-action-lab-view"
      aria-label="Lab Jebakan Aksi Korporasi & Likuiditas Tipis"
    >
      {/* Header & Scenario Switcher */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-blue)]">
                Lab Aksi Korporasi
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeScenario.categoryTag}</span>
              <span aria-hidden="true">·</span>
              <span>{DIFF_LABELS[activeScenario.difficulty]}</span>
              <span aria-hidden="true">·</span>
              <span>{summary.completedCount}/3 titik kritis dijawab</span>
            </div>
            <h2 className="text-[19px] sm:text-[22px] font-semibold tracking-tight text-[var(--wt-text)] [text-wrap:balance]">
              {activeScenario.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)]">
              {activeScenario.issuerContext} — Seluruh keputusan, skor disiplin, dan catatan disimpan lokal di browser ini.
            </p>
          </div>
          <button
            type="button"
            data-testid="calab-reset-btn"
            onClick={() => {
              setIsPlaying(false);
              onResetScenario(activeScenario.id);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors self-start whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulangi Skenario
          </button>
        </div>

        {/* Scenario Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--wt-border)]"
          role="tablist"
          aria-label="Pilih kasus aksi korporasi"
        >
          {visibleScenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            const scProg = localState.scenarios[sc.id];
            const answered = scProg ? Object.keys(scProg.decisionsByCheckpointId).length : 0;
            return (
              <button
                key={sc.id}
                type="button"
                role="tab"
                data-testid={`calab-case-tab-${sc.id}`}
                aria-selected={isSelected}
                onClick={() => onSelectScenario(sc.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-fill)] text-white'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]'
                }`}
              >
                {answered === sc.checkpoints.length && (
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

        {/* Headline Illusion vs Market Mechanics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
              Ilusi di Judul Berita
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--wt-text)]">
              {activeScenario.headlineIllusion}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 px-3.5 py-2.5 space-y-1">
            <div className="text-[11px] font-semibold text-[var(--wt-muted)]">
              Mekanika Pasar Sebenarnya
            </div>
            <p className="text-[12.5px] leading-relaxed text-[var(--wt-text)]">
              {activeScenario.marketMechanicsReality}
            </p>
          </div>
        </div>
      </div>

      {/* Two-Zone Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT ZONE: 14-Day Timeline & Equity Comparison */}
        <div className="xl:col-span-7 space-y-4 min-w-0">
          {/* Interactive Timeline Chart */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="calab-timeline-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Garis Waktu 14 Hari Bursa: Harga Pasar vs Harga Teoretis
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block w-3 h-0.5 bg-sky-600" />
                    Harga Pasar (Rp)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block w-3 h-0.5 bg-amber-600" />
                    Harga Teoretis Acuan (garis putus)
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {activeScenario.checkpoints.map((cp) => {
                  const answered = Boolean(scenarioState.decisionsByCheckpointId[cp.id]);
                  const isNear = activeCheckpoint.id === cp.id;
                  return (
                    <button
                      key={cp.id}
                      type="button"
                      data-testid={`calab-jump-${cp.code}`}
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeScenario.id, cp.dayIndex);
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        isNear
                          ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue)]/10 text-[var(--wt-blue)]'
                          : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                      }`}
                    >
                      {answered && (
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      )}
                      {cp.code}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${priceChartH}`}
                className="w-full h-auto min-w-[420px] block"
                role="img"
                aria-label="Grafik garis waktu 14 hari perdagangan harga pasar dibanding harga teoretis"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + t * pricePlotH;
                  const val = priceMinMax.max - t * (priceMinMax.max - priceMinMax.min);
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
                        {Math.round(val).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Playhead guide line */}
                <line
                  x1={playheadX}
                  x2={playheadX}
                  y1={padT}
                  y2={padT + pricePlotH}
                  stroke="#3B82F6"
                  strokeWidth="1.5"
                  strokeOpacity="0.55"
                />

                <path
                  d={theoPath}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
                <path d={marketPath} fill="none" stroke="#0284C7" strokeWidth="2.5" />

                {/* Checkpoint pins */}
                {activeScenario.checkpoints.map((cp) => {
                  const cx = xForDay(cp.dayIndex);
                  const cy = yForPrice(activeScenario.days[cp.dayIndex].marketPrice);
                  const answered = Boolean(scenarioState.decisionsByCheckpointId[cp.id]);
                  const isFocused = cp.id === activeCheckpoint.id;
                  return (
                    <g
                      key={cp.id}
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeScenario.id, cp.dayIndex);
                      }}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isFocused ? 7 : 5.5}
                        fill={answered ? '#059669' : '#0284C7'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={cx}
                        y={cy - 11}
                        textAnchor="middle"
                        className="fill-[var(--wt-text)] text-[10px] font-semibold"
                      >
                        {cp.code}
                      </text>
                    </g>
                  );
                })}

                {/* X-axis labels */}
                {activeScenario.days.map((d, i) => (
                  <text
                    key={d.label}
                    x={xForDay(i)}
                    y={priceChartH - 8}
                    textAnchor="middle"
                    className={`text-[9.5px] font-mono tabular-nums ${
                      i === scenarioState.playheadIndex
                        ? 'fill-[var(--wt-blue)] font-semibold'
                        : 'fill-[var(--wt-muted)]'
                    }`}
                  >
                    {d.label}
                  </text>
                ))}
              </svg>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1 border-t border-[var(--wt-border)]">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Hari sebelumnya"
                  disabled={scenarioState.playheadIndex <= 0}
                  onClick={() => {
                    setIsPlaying(false);
                    onChangePlayhead(activeScenario.id, Math.max(0, scenarioState.playheadIndex - 1));
                  }}
                  className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="calab-play-btn"
                  onClick={() => {
                    if (scenarioState.playheadIndex >= activeScenario.days.length - 1) {
                      onChangePlayhead(activeScenario.id, 0);
                    }
                    setIsPlaying((p) => !p);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Jeda' : 'Putar'}
                </button>
                <button
                  type="button"
                  aria-label="Hari berikutnya"
                  disabled={scenarioState.playheadIndex >= activeScenario.days.length - 1}
                  onClick={() => {
                    setIsPlaying(false);
                    onChangePlayhead(
                      activeScenario.id,
                      Math.min(activeScenario.days.length - 1, scenarioState.playheadIndex + 1)
                    );
                  }}
                  className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] disabled:opacity-40 hover:bg-[var(--wt-elevated)] transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-w-0 flex items-center gap-3">
                <input
                  type="range"
                  aria-label="Geser hari perdagangan"
                  data-testid="calab-playhead-slider"
                  min={0}
                  max={activeScenario.days.length - 1}
                  step={1}
                  value={scenarioState.playheadIndex}
                  onChange={(e) => {
                    setIsPlaying(false);
                    onChangePlayhead(activeScenario.id, Number(e.target.value));
                  }}
                  className="flex-1 accent-[var(--wt-blue-fill)] cursor-pointer"
                />
                <span className="text-[12px] font-mono font-semibold text-[var(--wt-text)] tabular-nums shrink-0">
                  {activeDay.label}
                </span>
              </div>
            </div>

            {/* Active Day Snapshot Strip */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 p-3 space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11.5px] tabular-nums">
                <div>
                  <div className="text-[var(--wt-muted)]">Harga Pasar</div>
                  <div className="font-mono font-semibold text-[var(--wt-text)]">
                    {fmtIdr(activeDay.marketPrice)}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--wt-muted)]">Harga Teoretis</div>
                  <div className="font-mono font-semibold text-[var(--wt-text)]">
                    {fmtIdr(activeDay.theoreticalPrice)}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--wt-muted)]">Volume Relatif</div>
                  <div className="font-mono font-semibold text-[var(--wt-text)]">
                    {activeDay.relativeVolume.toFixed(1).replace('.', ',')}× ADV
                  </div>
                </div>
                <div>
                  <div className="text-[var(--wt-muted)]">Spread Efektif</div>
                  <div className="font-mono font-semibold text-[var(--wt-text)]">
                    {fmtPct(activeDay.effectiveSpreadPct, 1)}
                  </div>
                </div>
              </div>
              <p className="text-[12px] text-[var(--wt-text)] pt-1.5 border-t border-[var(--wt-border)]">
                {activeDay.eventNote}
              </p>
            </div>
          </div>

          {/* Equity Curve Comparison Chart */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2.5"
            data-testid="calab-equity-chart"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Perbandingan Nilai Portofolio (Basis 100 · Setelah Slippage)
              </h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)] tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-3 h-0.5 bg-sky-600" />
                  Pilihan Anda ({fmtSignedPct(summary.playerNetReturnPct)})
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-3 h-0.5 bg-emerald-600" />
                  Optimal ({fmtSignedPct(summary.optimalNetReturnPct)})
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="inline-block w-3 h-0.5 bg-rose-600" />
                  Jebakan ({fmtSignedPct(summary.trapNetReturnPct)})
                </span>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${eqChartH}`}
                className="w-full h-auto min-w-[420px] block"
                role="img"
                aria-label="Grafik perbandingan nilai portofolio pemain terhadap jalur optimal dan jalur jebakan"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const y = padT + t * eqPlotH;
                  const val = eqMinMax.max - t * (eqMinMax.max - eqMinMax.min);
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
                <line
                  x1={padL}
                  x2={chartW - padR}
                  y1={yForEq(100)}
                  y2={yForEq(100)}
                  stroke="currentColor"
                  strokeOpacity="0.28"
                />
                <path d={trapEqPath} fill="none" stroke="#E11D48" strokeWidth="1.9" strokeDasharray="4 3" />
                <path d={optEqPath} fill="none" stroke="#059669" strokeWidth="2.1" opacity="0.8" />
                <path d={playerEqPath} fill="none" stroke="#0284C7" strokeWidth="2.8" />
                {summary.equitySeries.map((pt, i) => (
                  <text
                    key={pt.label}
                    x={xForDay(i)}
                    y={eqChartH - 8}
                    textAnchor="middle"
                    className="fill-[var(--wt-muted)] text-[9.5px] font-mono tabular-nums"
                  >
                    {pt.label}
                  </text>
                ))}
              </svg>
            </div>
          </div>
        </div>

        {/* RIGHT ZONE: Verdict, Checkpoint Decisions, Liquidity Sliders, Theories, Reflection */}
        <div className="xl:col-span-5 space-y-4 min-w-0">
          {/* Liquidity Verdict Card */}
          <div
            className={`rounded-xl border p-4 space-y-3 ${verdictInfo.borderClass} ${verdictInfo.bgClass}`}
            data-testid="calab-verdict-card"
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
                <div className="text-[var(--wt-muted)]">Market Order</div>
                <div className="text-[15px] font-mono font-semibold text-rose-700 dark:text-rose-300">
                  −{fmtPct(summary.baseMarketOrderSlippagePct)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Limit Order</div>
                <div className="text-[15px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                  −{fmtPct(summary.limitOrderSlippagePct)}
                </div>
              </div>
              <div>
                <div className="text-[var(--wt-muted)]">Skor Disiplin</div>
                <div className="text-[15px] font-mono font-semibold text-[var(--wt-text)]">
                  {summary.completedCount > 0 ? `${summary.disciplineScore}/100` : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Active Checkpoint Decision Card */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="calab-checkpoint-card"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                <span className="font-semibold text-[var(--wt-blue)]">
                  Titik Kritis {activeCheckpoint.code} · {activeCheckpoint.stageTitle}
                </span>
                <span>{summary.completedCount}/3 selesai</span>
              </div>
              <p className="text-[13px] font-semibold text-[var(--wt-text)] leading-snug">
                {activeCheckpoint.prompt}
              </p>
              <p className="text-[11.5px] text-[var(--wt-muted)]">
                Petunjuk: {activeCheckpoint.trapHint}
              </p>
            </div>

            <div className="space-y-2">
              {activeCheckpoint.options.map((opt) => {
                const isSelected =
                  scenarioState.decisionsByCheckpointId[activeCheckpoint.id] === opt.id;
                const hasAnsweredThis = Boolean(
                  scenarioState.decisionsByCheckpointId[activeCheckpoint.id]
                );
                const meta = OUTCOME_META[opt.outcome];
                const Icon = meta.Icon;
                const estSlip = computeOrderSlippagePct(
                  scenarioState.params.orderShareOfAdvPct,
                  scenarioState.params.spreadPct,
                  opt.slippageMultiplier
                );
                const netEst = opt.baseReturnDeltaPct - estSlip;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`calab-option-${activeCheckpoint.code}-${opt.code}`}
                    onClick={() =>
                      onSelectDecision(
                        activeScenario.id,
                        activeCheckpoint.id,
                        opt.id,
                        opt.linkedTheoryId,
                        opt.outcome === 'optimal' || opt.outcome === 'prudent'
                      )
                    }
                    className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1.5 ${
                      isSelected
                        ? `${meta.borderClass} ${meta.bgClass}`
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/60 hover:bg-[var(--wt-elevated)]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[var(--wt-text)] leading-snug">
                        <span className="font-mono mr-1.5">{opt.code}.</span>
                        {opt.label}
                      </span>
                      {hasAnsweredThis && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-mono font-semibold whitespace-nowrap shrink-0 tabular-nums ${
                            netEst >= 0
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {netEst >= 0 ? (
                            <TrendingUp className="w-3.5 h-3.5" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5" />
                          )}
                          {fmtSignedPct(netEst)}
                        </span>
                      )}
                    </div>
                    {hasAnsweredThis && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--wt-muted)] tabular-nums">
                        <span className={`inline-flex items-center gap-1 font-medium ${meta.textClass}`}>
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Slippage −{fmtPct(estSlip)}</span>
                        <span aria-hidden="true">·</span>
                        <span>Skor {opt.disciplinePoints}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {activeCheckpointEval?.selectedOption && (
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/35 p-3 space-y-1.5 text-[12px]">
                <div className="font-semibold text-[var(--wt-text)]">
                  Mengapa Terjadi (Opsi {activeCheckpointEval.selectedOption.code})
                </div>
                <p className="text-[var(--wt-text)] leading-relaxed">
                  {activeCheckpointEval.selectedOption.whyOutcomeOccurs}
                </p>
                <div className="pt-1 border-t border-[var(--wt-border)] text-[11.5px]">
                  <span className="font-semibold text-[var(--wt-text)]">Aturan Playbook: </span>
                  <span className="text-[var(--wt-muted)]">
                    {activeCheckpointEval.selectedOption.playbookRule}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Liquidity Stress Sliders */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--wt-text)]">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue)]" />
                <span>Stres Likuiditas &amp; Ukuran Order</span>
              </div>
              {!isDefaultParams && (
                <button
                  type="button"
                  onClick={() =>
                    onChangeParams(activeScenario.id, { ...activeScenario.defaultParams })
                  }
                  className="text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline whitespace-nowrap shrink-0"
                >
                  Reset Slider
                </button>
              )}
            </div>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[var(--wt-text)]">
                  Ukuran Order vs Volume Harian (ADV)
                </span>
                <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                  {scenarioState.params.orderShareOfAdvPct}% ADV
                </span>
              </div>
              <input
                type="range"
                data-testid="calab-slider-adv"
                min={1}
                max={35}
                step={1}
                value={scenarioState.params.orderShareOfAdvPct}
                onChange={(e) =>
                  onChangeParams(activeScenario.id, {
                    orderShareOfAdvPct: Number(e.target.value),
                  })
                }
                className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
              />
              <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                <span>1% (Ritel ringan)</span>
                <span>35% (Blok sangat besar)</span>
              </div>
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[var(--wt-text)]">
                  Bid–Ask Spread Saham (%)
                </span>
                <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                  {fmtPct(scenarioState.params.spreadPct, 1)}
                </span>
              </div>
              <input
                type="range"
                data-testid="calab-slider-spread"
                min={0.2}
                max={6.0}
                step={0.2}
                value={scenarioState.params.spreadPct}
                onChange={(e) =>
                  onChangeParams(activeScenario.id, {
                    spreadPct: Number(e.target.value),
                  })
                }
                className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
              />
              <div className="flex justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                <span>0,2% (Blue-chip dalam)</span>
                <span>6,0% (Buku order tipis)</span>
              </div>
            </label>
          </div>

          {/* Formula, Core Takeaway & Verified Theory Links */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="space-y-1.5">
              <div className="text-[12px] font-semibold text-[var(--wt-text)]">
                Rumus &amp; Pelajaran Inti
              </div>
              <div className="rounded-md bg-[var(--wt-elevated)]/45 border border-[var(--wt-border)] px-3 py-2 font-mono text-[11.5px] text-[var(--wt-text)] break-words">
                {activeScenario.formulaNote}
              </div>
              <p className="text-[12px] text-[var(--wt-muted)] leading-relaxed">
                {activeScenario.whySummary}
              </p>
              <p className="text-[12px] text-[var(--wt-text)] font-medium leading-relaxed">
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
                htmlFor={`calab-reflection-${activeScenario.id}`}
                className="text-[13px] font-semibold text-[var(--wt-text)]"
              >
                Catatan Refleksi Pribadi
              </label>
              <span className="text-[11px] text-[var(--wt-muted)] tabular-nums">
                {scenarioState.reflectionNote.length}/400
              </span>
            </div>
            <textarea
              id={`calab-reflection-${activeScenario.id}`}
              data-testid="calab-reflection-textarea"
              rows={3}
              maxLength={400}
              value={scenarioState.reflectionNote}
              onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
              placeholder="Catat aturan cek harga teoretis, free float, dan pemakaian limit order sebelum masuk pada aksi korporasi berikutnya..."
              className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
