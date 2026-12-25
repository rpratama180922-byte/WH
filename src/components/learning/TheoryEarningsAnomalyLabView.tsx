import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  EARNINGS_ANOMALY_CASES,
  computeEarningsAnomalySimulation,
  getEarningsAnomalyCaseById,
  type EarningsActionOutcome,
  type EarningsAnomalyCase,
  type EarningsAnomalyLabLocalState,
  type EarningsSandboxParams,
  type EarningsTimelineStage,
} from '../../lib/theoryEarningsAnomalyLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryEarningsAnomalyLabViewProps {
  localState: EarningsAnomalyLabLocalState;
  searchQuery?: string;
  onSelectCase: (caseId: string) => void;
  onChangePlayhead: (caseId: string, playheadIndex: number) => void;
  onSelectAction: (
    caseId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (caseId: string, patch: Partial<EarningsSandboxParams>) => void;
  onChangeReflection: (caseId: string, note: string) => void;
  onResetCase: (caseId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_BADGE: Record<
  EarningsActionOutcome,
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
    label: 'Jebakan Perilaku',
    borderClass: 'border-rose-500/45',
    bgClass: 'bg-rose-500/10',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
};

const STAGE_LABEL: Record<EarningsTimelineStage, string> = {
  pra_rilis: 'Pra-Rilis (H-5..H-1)',
  hari_rilis: 'Hari Rilis (H0)',
  pasca_rilis: 'Pasca-Rilis (H+1..H+10)',
};

const CASH_VERDICT_META = {
  kuat: {
    label: 'Kas Kuat (Konversi Sehat)',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  memadai: {
    label: 'Memadai (Pantau Piutang)',
    textClass: 'text-amber-700 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  rapuh_akrual: {
    label: 'Rapuh Akrual (Waspada Semu)',
    textClass: 'text-rose-700 dark:text-rose-300',
    Icon: XCircle,
  },
} as const;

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

export function TheoryEarningsAnomalyLabView({
  localState,
  searchQuery = '',
  onSelectCase,
  onChangePlayhead,
  onSelectAction,
  onChangeParams,
  onChangeReflection,
  onResetCase,
  onOpenTheory,
}: TheoryEarningsAnomalyLabViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return EARNINGS_ANOMALY_CASES;
    const filtered = EARNINGS_ANOMALY_CASES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.shortTitle.toLowerCase().includes(q) ||
        c.anomalyTag.toLowerCase().includes(q) ||
        c.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : EARNINGS_ANOMALY_CASES;
  }, [searchQuery]);

  const activeCase: EarningsAnomalyCase = useMemo(
    () => getEarningsAnomalyCaseById(localState.activeCaseId),
    [localState.activeCaseId]
  );

  const caseProgress = localState.cases[activeCase.id];
  const playheadIndex = Math.max(
    1,
    Math.min(activeCase.sessions.length, caseProgress?.playheadIndex ?? 6)
  );
  const selectedActionId = caseProgress?.selectedActionId ?? null;
  const params = caseProgress?.params ?? activeCase.defaultParams;
  const reflectionNote = caseProgress?.reflectionNote ?? '';

  useEffect(() => {
    const ids = new Set<string>(activeCase.relatedTheoryIds);
    ids.add(activeCase.stageDiagnostics.pra_rilis.linkedTheoryId);
    ids.add(activeCase.stageDiagnostics.hari_rilis.linkedTheoryId);
    ids.add(activeCase.stageDiagnostics.pasca_rilis.linkedTheoryId);
    for (const a of activeCase.actions) ids.add(a.linkedTheoryId);
    loadPartsForIds([...ids])
      .then(() => setTheoryCatalogTick((t) => t + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeCase]);

  const simOutput = useMemo(
    () => computeEarningsAnomalySimulation(activeCase, selectedActionId, params),
    [activeCase, selectedActionId, params]
  );

  // Playback timer
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = speedMultiplier === 2 ? 550 : 980;
    const timer = window.setInterval(() => {
      if (playheadIndex >= simOutput.simulatedSessions.length) {
        setIsPlaying(false);
        return;
      }
      onChangePlayhead(activeCase.id, playheadIndex + 1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMultiplier, playheadIndex, simOutput.simulatedSessions.length, activeCase.id, onChangePlayhead]);

  const currentPoint =
    simOutput.simulatedSessions[playheadIndex - 1] ?? simOutput.simulatedSessions[0];
  const visibleSessions = simOutput.simulatedSessions.slice(0, playheadIndex);
  const isReleased = playheadIndex >= 6; // H0 is sessionIndex 6

  const currentStageDiagnostic = activeCase.stageDiagnostics[currentPoint.stage];
  const stageLinkedTheory = getLoadedTheoryById(currentStageDiagnostic.linkedTheoryId);
  const cashMeta = CASH_VERDICT_META[simOutput.cashQualityVerdict];
  const CashIcon = cashMeta.Icon;

  const selectedEval = simOutput.selectedEvaluation;
  const selectedOutcomeStyle = OUTCOME_BADGE[selectedEval.effectiveOutcome];
  const SelectedOutcomeIcon = selectedOutcomeStyle.Icon;

  // SVG Layout: Upper Price + Repricing Fair Value, Lower Institutional vs Retail Flow Bars
  const svgW = 820;
  const svgH = 344;
  const padL = 62;
  const padR = 24;
  const plotW = svgW - padL - padR;

  const priceTop = 24;
  const priceBot = 200;
  const flowTop = 228;
  const flowBot = 314;
  const flowMid = (flowTop + flowBot) / 2;

  const allPrices = simOutput.simulatedSessions.flatMap((s) => [s.price, s.fairValue]);
  const minPrice = Math.min(...allPrices) * 0.93;
  const maxPrice = Math.max(...allPrices) * 1.06;
  const priceSpan = Math.max(50, maxPrice - minPrice);

  const xForIdx = (idxZero: number) =>
    padL +
    (simOutput.simulatedSessions.length <= 1
      ? plotW / 2
      : (idxZero / (simOutput.simulatedSessions.length - 1)) * plotW);

  const yPrice = (v: number) => priceBot - ((v - minPrice) / priceSpan) * (priceBot - priceTop);

  const buildPath = (pts: Array<{ x: number; y: number }>) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const fullPricePath = buildPath(
    simOutput.simulatedSessions.map((s, i) => ({ x: xForIdx(i), y: yPrice(s.price) }))
  );
  const activePricePath = buildPath(
    visibleSessions.map((s, i) => ({ x: xForIdx(i), y: yPrice(s.price) }))
  );
  const fairValuePath = buildPath(
    simOutput.simulatedSessions.map((s, i) => ({ x: xForIdx(i), y: yPrice(s.fairValue) }))
  );

  const h0X = xForIdx(5); // sessionIndex 6 is index 5
  const playheadX = xForIdx(playheadIndex - 1);
  const barSlotW = plotW / simOutput.simulatedSessions.length;
  const flowBarW = Math.max(4, Math.min(10, barSlotW * 0.28));

  void theoryCatalogTick;

  return (
    <section
      className="space-y-4"
      data-testid="theory-earnings-anomaly-lab"
      aria-label="Lab Anomali Laba, Sell on News, PEAD dan Overreaksi Berita"
    >
      {/* Top Header, Case Switcher & Core Why/Action Strip */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-text)]">
                Lab Anomali Laba &amp; Overreaksi Berita
              </span>
              <span aria-hidden="true">·</span>
              <span>{EARNINGS_ANOMALY_CASES.length} Kasus Rilis Laporan</span>
              <span aria-hidden="true">·</span>
              <span>
                Posisi Waktu: {currentPoint.label} ({STAGE_LABEL[currentPoint.stage]})
              </span>
              <span aria-hidden="true">·</span>
              <span>Tersimpan lokal</span>
            </div>
            <h2 className="text-[19px] sm:text-[21px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              {activeCase.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              {activeCase.anomalyTag} — {activeCase.sectorContext}
            </p>
          </div>

          <button
            type="button"
            data-testid="earnings-reset-case-btn"
            onClick={() => {
              setIsPlaying(false);
              onResetCase(activeCase.id);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap self-start shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulang Skenario
          </button>
        </div>

        {/* 4-Scenario Switcher */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          role="listbox"
          aria-label="Pilih skenario anomali laba"
        >
          {visibleCases.map((c) => {
            const isSelected = c.id === activeCase.id;
            const cProg = localState.cases[c.id];
            const chosenAct = c.actions.find((a) => a.id === cProg?.selectedActionId);
            return (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`earnings-case-${c.id}`}
                onClick={() => {
                  setIsPlaying(false);
                  onSelectCase(c.id);
                }}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-medium text-[var(--wt-text)]">{c.difficulty}</span>
                  <span>
                    {chosenAct ? `Uji Aksi ${chosenAct.code}` : 'Belum diuji'}
                  </span>
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-1">
                  {c.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {c.anomalyTag}
                </div>
              </button>
            );
          })}
        </div>

        {/* Core Why & Playbook Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Mengapa Anomali Ini Terjadi?
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeCase.whySummary}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Tindakan Apa yang Harus Dilakukan?
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeCase.actionSummary}
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT STAGE: Live Earnings Board + Synchronized Price/Flow Chart + Action Comparison */}
        <div className="xl:col-span-7 space-y-4">
          {/* Live Earnings Release Board */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3.5"
            data-testid="earnings-live-board"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Papan Gerak Hidup Rilis Laba &amp; Kualitas Kas
                </h3>
              </div>
              <div className="flex items-center gap-2 text-[11.5px] font-mono tabular-nums text-[var(--wt-muted)]">
                <span className="font-semibold text-[var(--wt-text)]">
                  {currentPoint.label}
                </span>
                <span aria-hidden="true">·</span>
                <span>Harga {formatRp(currentPoint.price)}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    currentPoint.valuationSpreadPct > 6
                      ? 'text-amber-700 dark:text-amber-300 font-semibold'
                      : currentPoint.valuationSpreadPct < -6
                        ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-[var(--wt-text)]'
                  }
                >
                  Gap ke Wajar {formatSignedPct(currentPoint.valuationSpreadPct)}
                </span>
              </div>
            </div>

            {/* 4 Live Earnings Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
                <div className="text-[10.5px] font-medium text-[var(--wt-muted)]">
                  Konsensus Analis
                </div>
                <div className="text-[16px] font-semibold font-mono text-[var(--wt-text)]">
                  {formatSignedPct(activeCase.consensusEpsGrowthPct, 0)}
                </div>
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  Ekspektasi resmi awal
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
                <div className="text-[10.5px] font-medium text-[var(--wt-muted)]">
                  Whisper Tersirat
                </div>
                <div
                  className="text-[16px] font-semibold font-mono text-amber-700 dark:text-amber-300"
                  data-testid="earnings-dynamic-whisper"
                >
                  {formatSignedPct(simOutput.dynamicWhisperPct, 0)}
                </div>
                <div className="text-[10.5px] text-[var(--wt-muted)]">
                  Naik bila run-up pra-rilis tinggi
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
                <div className="text-[10.5px] font-medium text-[var(--wt-muted)]">
                  Laba Resmi (H0+)
                </div>
                {isReleased ? (
                  <>
                    <div
                      className={`text-[16px] font-semibold font-mono ${
                        activeCase.officialEpsGrowthPct >= 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatSignedPct(activeCase.officialEpsGrowthPct, 0)}
                    </div>
                    <div className="text-[10.5px] text-[var(--wt-muted)]">
                      vs Whisper: {formatSignedPct(simOutput.whisperSurprisePct, 0)}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-[13px] font-semibold font-mono text-[var(--wt-muted)] pt-0.5">
                      Menunggu H0
                    </div>
                    <div className="text-[10.5px] text-[var(--wt-muted)]">
                      Terbuka saat rilis resmi
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
                <div className="text-[10.5px] font-medium text-[var(--wt-muted)]">
                  Kualitas Kas (CFO/NI)
                </div>
                {isReleased ? (
                  <>
                    <div className={`text-[16px] font-semibold font-mono ${cashMeta.textClass}`}>
                      {params.cashQualityCfoPct}%
                    </div>
                    <div className={`inline-flex items-center gap-1 text-[10.5px] font-medium ${cashMeta.textClass}`}>
                      <CashIcon className="w-3 h-3 shrink-0" />
                      <span className="truncate">{cashMeta.label}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-[13px] font-semibold font-mono text-[var(--wt-muted)] pt-0.5">
                      Audit saat H0
                    </div>
                    <div className="text-[10.5px] text-[var(--wt-muted)]">
                      Cek baris Arus Kas Operasi
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Live Institutional vs Retail Flow Meter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)] text-[11.5px] tabular-nums">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--wt-text)]">
                    Arus Dana Institusi ({currentPoint.label})
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      currentPoint.instFlow >= 0
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {currentPoint.instFlow > 0 ? `+${currentPoint.instFlow}` : currentPoint.instFlow} (Kum.{' '}
                    {currentPoint.instCumFlow > 0
                      ? `+${currentPoint.instCumFlow}`
                      : currentPoint.instCumFlow}
                    )
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      currentPoint.instFlow >= 0 ? 'bg-emerald-600' : 'bg-rose-600'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, Math.abs(currentPoint.instFlow)))}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--wt-text)]">
                    Arus Emosi Ritel ({currentPoint.label})
                  </span>
                  <span
                    className={`font-mono font-semibold ${
                      currentPoint.retailFlow >= 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    {currentPoint.retailFlow > 0
                      ? `+${currentPoint.retailFlow}`
                      : currentPoint.retailFlow}{' '}
                    (Kum.{' '}
                    {currentPoint.retailCumFlow > 0
                      ? `+${currentPoint.retailCumFlow}`
                      : currentPoint.retailCumFlow}
                    )
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--wt-elevated)] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      currentPoint.retailFlow >= 0 ? 'bg-amber-500' : 'bg-sky-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, Math.abs(currentPoint.retailFlow)))}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Synchronized Price, Fair Value Repricing & Dual Flow Chart */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Jejak Harga vs Nilai Repricing Wajar &amp; Aliran Dana (H-5 s.d. H+10)
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Klik titik sesi mana pun pada grafik untuk melompat dan melihat reaksi institusi vs ritel
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wt-muted)]">
                <span className="inline-flex items-center gap-1 text-[var(--wt-blue)] font-medium">
                  <span className="w-3 h-0.5 bg-[var(--wt-blue-fill)] inline-block" />
                  Harga Aktual
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                  <span className="w-3 h-0.5 border-t-2 border-dashed border-emerald-600 inline-block" />
                  Nilai Wajar Repricing
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                  <span className="w-2 h-2 bg-amber-500 inline-block rounded-xs" />
                  Aliran Ritel
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                className="w-full min-w-[640px] h-auto select-none"
                data-testid="earnings-anomaly-chart"
                role="img"
                aria-label="Grafik harga saham, nilai repricing wajar, dan arus dana institusi vs ritel sepanjang rilis laba"
              >
                {/* Section Labels */}
                <text x={padL} y={14} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  HARGA PASAR VS NILAI WAJAR FUNDAMENTAL
                </text>
                <text x={padL} y={flowTop - 8} className="fill-[var(--wt-muted)] text-[10px] font-medium">
                  ARUS DANA: INSTITUSI (ATAS/HIJAU-MERAH) VS RITEL (KUNING/BIRU)
                </text>

                {/* Price Gridlines */}
                {[0, 0.5, 1].map((r) => {
                  const val = minPrice + r * priceSpan;
                  const y = priceBot - r * (priceBot - priceTop);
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

                {/* H0 Release Vertical Line */}
                <line
                  x1={h0X}
                  x2={h0X}
                  y1={priceTop}
                  y2={flowBot}
                  stroke="#d97706"
                  strokeWidth={1.3}
                  strokeDasharray="4 3"
                />
                <text
                  x={h0X + 4}
                  y={priceTop + 10}
                  className="fill-amber-700 dark:fill-amber-300 text-[9.5px] font-mono font-semibold"
                >
                  H0 RILIS
                </text>

                {/* Active Playhead Line */}
                <line
                  x1={playheadX}
                  x2={playheadX}
                  y1={priceTop}
                  y2={flowBot}
                  stroke="#0284c7"
                  strokeWidth={1.5}
                  opacity={0.75}
                />

                {/* Fair Value Repricing Line & Full Faint Price Trajectory */}
                <path
                  d={fairValuePath}
                  fill="none"
                  stroke="#059669"
                  strokeWidth={1.8}
                  strokeDasharray="5 4"
                  opacity={0.85}
                />
                <path
                  d={fullPricePath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={1.6}
                  opacity={0.22}
                />
                <path
                  d={activePricePath}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={2.8}
                />

                {/* Flow 0 Baseline */}
                <line
                  x1={padL}
                  x2={svgW - padR}
                  y1={flowMid}
                  y2={flowMid}
                  stroke="currentColor"
                  className="text-[var(--wt-border)]"
                />

                {/* Clickable Session Points + Dual Flow Bars */}
                {simOutput.simulatedSessions.map((s, idx) => {
                  const cx = xForIdx(idx);
                  const cy = yPrice(s.price);
                  const isVisited = s.sessionIndex <= playheadIndex;
                  const isCurrent = s.sessionIndex === playheadIndex;

                  const instH = (Math.abs(s.instFlow) / 100) * ((flowBot - flowTop) / 2 - 4);
                  const instY = s.instFlow >= 0 ? flowMid - instH : flowMid;
                  const retailH = (Math.abs(s.retailFlow) / 100) * ((flowBot - flowTop) / 2 - 4);
                  const retailY = s.retailFlow >= 0 ? flowMid - retailH : flowMid;

                  return (
                    <g
                      key={s.sessionIndex}
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeCase.id, s.sessionIndex);
                      }}
                      className="cursor-pointer"
                    >
                      <rect
                        x={cx - flowBarW - 1}
                        y={instY}
                        width={flowBarW}
                        height={Math.max(2, instH)}
                        fill={s.instFlow >= 0 ? '#059669' : '#dc2626'}
                        opacity={isVisited ? 0.9 : 0.3}
                        rx={1}
                      />
                      <rect
                        x={cx + 1}
                        y={retailY}
                        width={flowBarW}
                        height={Math.max(2, retailH)}
                        fill={s.retailFlow >= 0 ? '#d97706' : '#0284c7'}
                        opacity={isVisited ? 0.85 : 0.28}
                        rx={1}
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isCurrent ? 5.2 : 3.2}
                        fill={isCurrent ? '#0284c7' : isVisited ? '#0284c7' : '#94a3b8'}
                        stroke="#ffffff"
                        strokeWidth={isCurrent ? 1.8 : 1}
                        opacity={isVisited ? 1 : 0.45}
                      />
                      {(idx === 0 || idx === 5 || idx === 10 || idx === 15 || isCurrent) && (
                        <text
                          x={cx}
                          y={svgH - 6}
                          textAnchor="middle"
                          className={`text-[9.5px] font-mono ${
                            isCurrent
                              ? 'fill-[var(--wt-blue)] font-semibold'
                              : 'fill-[var(--wt-muted)]'
                          }`}
                        >
                          {s.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Real-Time Action Outcome Comparison Table */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] space-y-2.5"
              data-testid="earnings-action-comparison"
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
                  <div className="text-[11px] text-[var(--wt-muted)]">Slippage Hype</div>
                  <div className="font-semibold font-mono text-[var(--wt-text)]">
                    -{selectedEval.slippagePct.toFixed(2)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown</div>
                  <div className="font-semibold font-mono text-[var(--wt-text)]">
                    -{selectedEval.maxDrawdownPct.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--wt-muted)]">Keunggulan Disiplin</div>
                  <div className="font-semibold font-mono text-[var(--wt-blue)]">
                    +{simOutput.disciplineEdgePct.toFixed(1)}% vs Trap
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px] tabular-nums">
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

        {/* RIGHT DECK: Playback Controls + Live Stage Explanation + Real-Time Action Test + Sliders + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Timeline Playback & Session Headline */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Kontrol Gerak Papan Waktu
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    onChangePlayhead(activeCase.id, 6);
                  }}
                  className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-mono text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                >
                  Lompat H0
                </button>
                <button
                  type="button"
                  onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
                  className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-mono text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                >
                  {speedMultiplier}×
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="earnings-play-toggle"
                onClick={() => {
                  if (playheadIndex >= simOutput.simulatedSessions.length) {
                    onChangePlayhead(activeCase.id, 1);
                  }
                  setIsPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--wt-blue-fill)] text-white text-[12px] font-medium hover:opacity-95 transition-opacity shrink-0"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? 'Jeda' : 'Putar'}
              </button>
              <button
                type="button"
                disabled={playheadIndex <= 1}
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(activeCase.id, Math.max(1, playheadIndex - 1));
                }}
                className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                aria-label="Sesi sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={1}
                max={simOutput.simulatedSessions.length}
                step={1}
                data-testid="earnings-timeline-scrubber"
                aria-label="Geser waktu rilis laba H-5 hingga H+10"
                value={playheadIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  onChangePlayhead(activeCase.id, Number(e.target.value));
                }}
                className="flex-1 accent-[var(--wt-blue-fill)]"
              />
              <button
                type="button"
                disabled={playheadIndex >= simOutput.simulatedSessions.length}
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(
                    activeCase.id,
                    Math.min(simOutput.simulatedSessions.length, playheadIndex + 1)
                  );
                }}
                className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                aria-label="Sesi berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
              <div className="text-[11px] font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                Sesi {currentPoint.label} · {STAGE_LABEL[currentPoint.stage]}
              </div>
              <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                {currentPoint.headlineNote}
              </p>
            </div>
          </div>

          {/* Live Stage Diagnosis: Why It Happens & Action Guidance */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2.5"
            data-testid="earnings-stage-diagnosis"
          >
            <div className="text-[13.5px] font-semibold text-[var(--wt-text)]">
              {currentStageDiagnostic.title}
            </div>
            <div className="space-y-1.5 text-[12px]">
              <div>
                <span className="font-semibold text-[var(--wt-muted)] block">
                  Mengapa Terjadi Saat Ini:
                </span>
                <p className="text-[var(--wt-text)] leading-relaxed">
                  {currentStageDiagnostic.whyItHappens}
                </p>
              </div>
              <div className="pt-1 border-t border-[var(--wt-border)]">
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 block">
                  Tindakan yang Harus Dilakukan:
                </span>
                <p className="text-[var(--wt-text)] leading-relaxed">
                  {currentStageDiagnostic.whatActionToTake}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenTheory(currentStageDiagnostic.linkedTheoryId)}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Pelajari Teori:{' '}
              {stageLinkedTheory
                ? `${stageLinkedTheory.code} · ${stageLinkedTheory.title}`
                : currentStageDiagnostic.linkedTheoryId}{' '}
              →
            </button>
          </div>

          {/* Real-Time Action Test Buttons */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="earnings-action-buttons"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Uji Tindakan Real-Time di Papan Gerak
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
                    data-testid={`earnings-action-${act.id}`}
                    onClick={() => {
                      setIsPlaying(false);
                      onSelectAction(
                        activeCase.id,
                        act.id,
                        act.linkedTheoryId,
                        ev.effectiveOutcome === 'optimal' || ev.effectiveOutcome === 'prudent'
                      );
                    }}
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

            {/* Action Outcome Feedback */}
            <div
              className={`rounded-lg border ${selectedOutcomeStyle.borderClass} ${selectedOutcomeStyle.bgClass} p-3 space-y-1.5`}
              data-testid="earnings-action-feedback"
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

            {/* 2 What-If Parameter Sliders */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] space-y-2.5 text-[12px]"
              data-testid="earnings-sandbox-sliders"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[var(--wt-text)]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Uji Kondisi Ekspektasi &amp; Kualitas Kas
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Ekspektasi Run-Up Pra-Rilis</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {formatSignedPct(params.preRunupExpectationPct, 0)}
                  </span>
                </div>
                <input
                  type="range"
                  min={-10}
                  max={30}
                  step={1}
                  data-testid="earnings-slider-runup"
                  aria-label="Ekspektasi Run-Up Pra-Rilis (%)"
                  value={params.preRunupExpectationPct}
                  onChange={(e) =>
                    onChangeParams(activeCase.id, {
                      preRunupExpectationPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Kualitas Arus Kas (CFO/NI)</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {params.cashQualityCfoPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={140}
                  step={2}
                  data-testid="earnings-slider-cfo"
                  aria-label="Kualitas Arus Kas CFO dibanding Laba Bersih (%)"
                  value={params.cashQualityCfoPct}
                  onChange={(e) =>
                    onChangeParams(activeCase.id, {
                      cashQualityCfoPct: Number(e.target.value),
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
            data-testid="earnings-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Rujukan Teori Penjelas Anomali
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
                  htmlFor="earnings-reflection-input"
                  className="font-semibold text-[var(--wt-text)]"
                >
                  Catatan Belajar &amp; Aturan Eksekusi (Lokal)
                </label>
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  {reflectionNote.length}/400
                </span>
              </div>
              <textarea
                id="earnings-reflection-input"
                data-testid="earnings-reflection-textarea"
                rows={3}
                maxLength={400}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeCase.id, e.target.value)}
                placeholder="Catat aturan praktis Anda: bagaimana mengecek whisper pra-rilis dan rasio CFO/NI sebelum bereaksi di H0..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
