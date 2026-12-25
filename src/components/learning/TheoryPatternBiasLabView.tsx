import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  PATTERN_BIAS_CASES,
  getPatternCaseById,
  runPatternBehavioralMonteCarlo,
  type PatternChallengeCase,
  type PatternLabLocalState,
  type PatternMonteCarloParams,
} from '../../lib/theoryPatternBiasLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheoryPatternBiasLabViewProps {
  localState: PatternLabLocalState;
  searchQuery?: string;
  onSelectCase: (caseId: string) => void;
  onSubmitGuess: (
    caseId: string,
    optionId: string,
    theoryId: string,
    isCorrect: boolean
  ) => void;
  onToggleReveal: (caseId: string, revealed: boolean) => void;
  onChangeSliders: (caseId: string, patch: Partial<PatternMonteCarloParams>) => void;
  onChangeReflection: (caseId: string, note: string) => void;
  onResetCase: (caseId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

function formatRp(val: number): string {
  return `Rp${Math.round(val).toLocaleString('id-ID')}`;
}

function formatSignedPct(val: number): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })}%`;
}

export function TheoryPatternBiasLabView({
  localState,
  searchQuery = '',
  onSelectCase,
  onSubmitGuess,
  onToggleReveal,
  onChangeSliders,
  onChangeReflection,
  onResetCase,
  onOpenTheory,
}: TheoryPatternBiasLabViewProps) {
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return PATTERN_BIAS_CASES;
    const filtered = PATTERN_BIAS_CASES.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.sectorContext.toLowerCase().includes(q) ||
        c.options.some(
          (o) =>
            o.patternName.toLowerCase().includes(q) ||
            o.cognitiveTrap.toLowerCase().includes(q)
        )
    );
    return filtered.length > 0 ? filtered : PATTERN_BIAS_CASES;
  }, [searchQuery]);

  const activeCase: PatternChallengeCase = useMemo(
    () => getPatternCaseById(localState.activeCaseId),
    [localState.activeCaseId]
  );

  const caseEntry = localState.cases[activeCase.id];
  const params = caseEntry?.params ?? activeCase.defaultParams;
  const revealed = Boolean(caseEntry?.revealed);
  const selectedOptionId = caseEntry?.selectedOptionId ?? null;
  const selectedOption =
    activeCase.options.find((o) => o.id === selectedOptionId) ?? null;
  const reflectionNote = caseEntry?.reflectionNote ?? '';

  useEffect(() => {
    const ids = new Set<string>(activeCase.relatedTheoryIds);
    for (const o of activeCase.options) ids.add(o.linkedTheoryId);
    loadPartsForIds([...ids])
      .then(() => setTheoryCatalogTick((t) => t + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeCase]);

  const mcOutput = useMemo(
    () => runPatternBehavioralMonteCarlo(activeCase, params, 120),
    [activeCase, params]
  );

  const lastMaskedBar = activeCase.maskedBars[activeCase.maskedBars.length - 1];
  const totalBars = activeCase.maskedBars.length + activeCase.revealedBars.length;

  // Chart SVG dimensions
  const chartW = 820;
  const priceTop = 22;
  const priceH = 248;
  const volTop = 290;
  const volH = 66;
  const padL = 58;
  const padR = 24;
  const plotW = chartW - padL - padR;
  const colW = plotW / Math.max(1, totalBars);

  const { minP, maxP, maxVol } = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    let mv = 120;
    for (const b of activeCase.maskedBars) {
      lo = Math.min(lo, b.low);
      hi = Math.max(hi, b.high);
      mv = Math.max(mv, b.volumeRel);
    }
    if (revealed) {
      for (const b of activeCase.revealedBars) {
        lo = Math.min(lo, b.low);
        hi = Math.max(hi, b.high);
        mv = Math.max(mv, b.volumeRel);
      }
      for (const step of mcOutput.percentiles) {
        lo = Math.min(lo, step.p10, step.biasedP10);
        hi = Math.max(hi, step.p90);
      }
    } else {
      lo = lo * 0.94;
      hi = hi * 1.06;
    }
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) {
      lo = 800;
      hi = 1400;
    }
    return { minP: lo * 0.985, maxP: hi * 1.015, maxVol: mv };
  }, [activeCase, revealed, mcOutput]);

  const yPrice = (p: number) =>
    priceTop + ((maxP - p) / Math.max(1, maxP - minP)) * priceH;

  const xCenter = (idxZeroBased: number) => padL + (idxZeroBased + 0.5) * colW;
  const inflectionX = padL + activeCase.maskedBars.length * colW;

  // Build SVG polygons for P10-P90 and P25-P75 Monte Carlo cones
  const { coneOuterPoints, coneInnerPoints, discMedianPoints, biasMedianPoints } =
    useMemo(() => {
      const startIdx = activeCase.maskedBars.length - 1;
      const startX = xCenter(startIdx);
      const startY = yPrice(mcOutput.startPrice);

      const upperOuter: string[] = [`${startX.toFixed(1)},${startY.toFixed(1)}`];
      const lowerOuter: string[] = [];
      const upperInner: string[] = [`${startX.toFixed(1)},${startY.toFixed(1)}`];
      const lowerInner: string[] = [];
      const discPts: string[] = [`${startX.toFixed(1)},${startY.toFixed(1)}`];
      const biasPts: string[] = [`${startX.toFixed(1)},${startY.toFixed(1)}`];

      mcOutput.percentiles.forEach((pt, idx) => {
        const cx = xCenter(activeCase.maskedBars.length + idx);
        upperOuter.push(`${cx.toFixed(1)},${yPrice(pt.p90).toFixed(1)}`);
        lowerOuter.unshift(`${cx.toFixed(1)},${yPrice(pt.p10).toFixed(1)}`);

        upperInner.push(`${cx.toFixed(1)},${yPrice(pt.p75).toFixed(1)}`);
        lowerInner.unshift(`${cx.toFixed(1)},${yPrice(pt.p25).toFixed(1)}`);

        discPts.push(`${cx.toFixed(1)},${yPrice(pt.p50).toFixed(1)}`);
        biasPts.push(`${cx.toFixed(1)},${yPrice(pt.biasedP50).toFixed(1)}`);
      });

      return {
        coneOuterPoints: [...upperOuter, ...lowerOuter].join(' '),
        coneInnerPoints: [...upperInner, ...lowerInner].join(' '),
        discMedianPoints: discPts.join(' '),
        biasMedianPoints: biasPts.join(' '),
      };
    }, [activeCase.maskedBars.length, mcOutput, minP, maxP]);

  const linkedTheoryCards = useMemo(() => {
    void theoryCatalogTick;
    return activeCase.relatedTheoryIds.map((tid) => {
      const loaded = getLoadedTheoryById(tid);
      return {
        id: tid,
        title: loaded?.title ?? tid.toUpperCase(),
        code: loaded?.code ?? tid,
        domainLabel: loaded?.domainLabel ?? 'Pustaka WealthRio',
      };
    });
  }, [activeCase, theoryCatalogTick]);

  const accuracyPct =
    localState.stats.totalAttempted > 0
      ? Math.round((localState.stats.correctCount / localState.stats.totalAttempted) * 100)
      : 0;

  return (
    <section
      className="space-y-4"
      data-testid="theory-pattern-bias-lab-view"
      aria-label="Lab Pola & Bias: Tebak Pola Grafik Historis dan Simulasi Monte Carlo Perilaku"
    >
      {/* Top Header & 5 Pattern Case Cards */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] font-medium text-[var(--wt-blue)]">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>Lab Pola &amp; Bias Kognitif</span>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--wt-muted)]">
                Tebak Pola Grafik Buta &amp; Simulasi Kipas Monte Carlo Perilaku Ritel
              </span>
            </div>
            <h2 className="text-[18px] sm:text-[20px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              Uji Ketajaman Membaca Pola &amp; Dampak Bias pada Distribusi Probabilitas
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[var(--wt-muted)] tabular-nums">
            <span>
              Akurasi:{' '}
              <strong className="text-[var(--wt-text)] font-mono">
                {localState.stats.correctCount}/{localState.stats.totalAttempted} ({accuracyPct}%)
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              Rentetan:{' '}
              <strong className="text-[var(--wt-text)] font-mono">
                {localState.stats.currentStreak}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Simpan lokal browser</span>
          </div>
        </div>

        {/* 5 Case Selector Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {visibleCases.map((c) => {
            const entry = localState.cases[c.id];
            const isActive = c.id === activeCase.id;
            const status =
              entry?.isCorrect === true
                ? 'correct'
                : entry?.isCorrect === false
                  ? 'wrong'
                  : 'pending';

            return (
              <button
                key={c.id}
                type="button"
                data-testid={`pattern-case-${c.id}`}
                onClick={() => onSelectCase(c.id)}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isActive
                    ? 'border-[var(--wt-border-active)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[11px] tabular-nums">
                  <span className="text-[var(--wt-muted)] font-medium truncate">
                    {c.difficulty}
                  </span>
                  {status === 'correct' && (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Tepat
                    </span>
                  )}
                  {status === 'wrong' && (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium whitespace-nowrap shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                      Ditinjau
                    </span>
                  )}
                  {status === 'pending' && (
                    <span className="text-[var(--wt-muted)] whitespace-nowrap shrink-0">
                      Belum diuji
                    </span>
                  )}
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-2">
                  {c.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {c.sectorContext}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT / TOP INTERACTIVE STAGE (~65%, 8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Unified Historical Pattern + Forward Monte Carlo Fan Chart Card */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-[var(--wt-border)] pb-3">
              <div className="space-y-1 min-w-0">
                <h3 className="text-[16px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
                  {activeCase.title}
                </h3>
                <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
                  {activeCase.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="pattern-toggle-reveal"
                  onClick={() => onToggleReveal(activeCase.id, !revealed)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--wt-border)] text-[12px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors whitespace-nowrap shrink-0"
                >
                  {revealed ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-[var(--wt-muted)]" />
                      Tutup Zona Uji
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                      Mode Eksplorasi
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Dual-coded Context Strip */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span>
                Titik Uji:{' '}
                <strong className="font-mono text-[var(--wt-text)]">
                  Bar 14 ({formatRp(lastMaskedBar.close)})
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Simulasi:{' '}
                <strong className="font-mono text-[var(--wt-text)]">
                  120 jalur × 12 sesi ke depan
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-[var(--wt-text)]">
                {revealed ? (
                  <>
                    <Activity className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Kipas Monte Carlo &amp; Hasil Terbuka
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    Mode Uji Buta (Kelanjutan Disembunyikan)
                  </>
                )}
              </span>
            </div>

            {/* SVG Pattern + Monte Carlo Fan Chart */}
            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/60 p-2 overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} 376`}
                className="w-full min-w-[620px] h-auto select-none"
                role="img"
                aria-label="Grafik pola candlestick historis dengan kipas probabilitas Monte Carlo Strategi Disiplin melawan Akun Bias Kognitif"
                data-testid="pattern-bias-chart"
              >
                <text
                  x={padL}
                  y={14}
                  fontSize="10.5"
                  fill="currentColor"
                  className="text-[var(--wt-muted)] font-medium"
                >
                  Data Historis (Bar 01–14) &amp; Proyeksi Kipas Monte Carlo P10–P90 (Bar 15–26)
                </text>
                <text
                  x={padL}
                  y={282}
                  fontSize="10.5"
                  fill="currentColor"
                  className="text-[var(--wt-muted)] font-medium"
                >
                  Volume Relatif (% Rata-Rata = 100)
                </text>

                {/* Price Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const pVal = minP + (maxP - minP) * (1 - t);
                  const yy = priceTop + t * priceH;
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        x2={chartW - padR}
                        y1={yy}
                        y2={yy}
                        stroke="currentColor"
                        strokeOpacity={0.12}
                        strokeDasharray="2 3"
                      />
                      <text
                        x={padL - 6}
                        y={yy + 3.5}
                        textAnchor="end"
                        fontSize="10"
                        className="font-mono fill-[var(--wt-muted)]"
                      >
                        {Math.round(pVal).toLocaleString('id-ID')}
                      </text>
                    </g>
                  );
                })}

                {/* Monte Carlo Fan Zone & Inflection Line */}
                <line
                  x1={inflectionX}
                  x2={inflectionX}
                  y1={priceTop}
                  y2={volTop + volH}
                  stroke="#d97706"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <text
                  x={inflectionX - 4}
                  y={priceTop + 12}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="600"
                  fill="#d97706"
                >
                  Titik Uji (B14)
                </text>

                {/* Masked Curtain OR Revealed Monte Carlo Fan + Future Candlesticks */}
                {!revealed ? (
                  <g>
                    <rect
                      x={inflectionX}
                      y={priceTop}
                      width={chartW - padR - inflectionX}
                      height={volTop + volH - priceTop}
                      fill="currentColor"
                      fillOpacity={0.06}
                      rx={4}
                    />
                    <text
                      x={inflectionX + (chartW - padR - inflectionX) / 2}
                      y={priceTop + priceH / 2 - 8}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="600"
                      className="fill-[var(--wt-text)]"
                    >
                      Zona Uji Probabilitas Tertutup
                    </text>
                    <text
                      x={inflectionX + (chartW - padR - inflectionX) / 2}
                      y={priceTop + priceH / 2 + 12}
                      textAnchor="middle"
                      fontSize="11"
                      className="fill-[var(--wt-muted)]"
                    >
                      Pilih jawaban di sebelah kanan untuk membuka
                    </text>
                    <text
                      x={inflectionX + (chartW - padR - inflectionX) / 2}
                      y={priceTop + priceH / 2 + 27}
                      textAnchor="middle"
                      fontSize="11"
                      className="fill-[var(--wt-muted)]"
                    >
                      kelanjutan harga &amp; simulasi kipas Monte Carlo
                    </text>
                  </g>
                ) : (
                  <g>
                    {/* P10-P90 Outer Fan */}
                    <polygon
                      points={coneOuterPoints}
                      fill="#0284c7"
                      fillOpacity={0.11}
                    />
                    {/* P25-P75 Inner Fan */}
                    <polygon
                      points={coneInnerPoints}
                      fill="#059669"
                      fillOpacity={0.15}
                    />

                    {/* 10 Sample Stochastic Paths */}
                    {mcOutput.samplePaths.map((path, pIdx) => {
                      const startX = xCenter(activeCase.maskedBars.length - 1);
                      const startY = yPrice(mcOutput.startPrice);
                      const pts = [
                        `${startX.toFixed(1)},${startY.toFixed(1)}`,
                        ...path.map((val, sIdx) => {
                          const cx = xCenter(activeCase.maskedBars.length + sIdx);
                          return `${cx.toFixed(1)},${yPrice(val).toFixed(1)}`;
                        }),
                      ].join(' ');
                      return (
                        <polyline
                          key={pIdx}
                          fill="none"
                          stroke="#0284c7"
                          strokeOpacity={0.22}
                          strokeWidth="1"
                          points={pts}
                        />
                      );
                    })}

                    {/* Revealed Actual Candlesticks */}
                    {activeCase.revealedBars.map((b, rIdx) => {
                      const idx = activeCase.maskedBars.length + rIdx;
                      const cx = xCenter(idx);
                      const barW = Math.max(7, Math.min(15, colW * 0.55));
                      const yH = yPrice(b.high);
                      const yL = yPrice(b.low);
                      const yO = yPrice(b.open);
                      const yC = yPrice(b.close);
                      const isBull = b.close >= b.open;
                      const cCol = isBull ? '#059669' : '#e11d48';
                      const vH = Math.max(3, (b.volumeRel / maxVol) * (volH - 8));
                      return (
                        <g key={b.barIndex} opacity={0.82}>
                          <line x1={cx} x2={cx} y1={yH} y2={yL} stroke={cCol} strokeWidth="1.4" />
                          <rect
                            x={cx - barW / 2}
                            y={Math.min(yO, yC)}
                            width={barW}
                            height={Math.max(2.5, Math.abs(yC - yO))}
                            rx={1.2}
                            fill={cCol}
                          />
                          <rect
                            x={cx - barW / 2}
                            y={volTop + volH - vH}
                            width={barW}
                            height={vH}
                            rx={1}
                            fill={cCol}
                            fillOpacity={0.45}
                          />
                          {idx % 3 === 0 && (
                            <text
                              x={cx}
                              y={370}
                              textAnchor="middle"
                              fontSize="9.5"
                              className="font-mono fill-[var(--wt-muted)]"
                            >
                              {b.label}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {/* Bold Median P50 Disciplined Line vs Dashed Biased Median Line */}
                    <polyline
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={discMedianPoints}
                    />
                    <polyline
                      fill="none"
                      stroke="#e11d48"
                      strokeWidth="2.2"
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={biasMedianPoints}
                    />
                  </g>
                )}

                {/* Masked Historical Candlesticks (Bars 1..14) */}
                {activeCase.maskedBars.map((b, idx) => {
                  const cx = xCenter(idx);
                  const barW = Math.max(7, Math.min(15, colW * 0.55));
                  const yH = yPrice(b.high);
                  const yL = yPrice(b.low);
                  const yO = yPrice(b.open);
                  const yC = yPrice(b.close);
                  const isBull = b.close >= b.open;
                  const cCol = isBull ? '#059669' : '#e11d48';
                  const vH = Math.max(3, (b.volumeRel / maxVol) * (volH - 8));
                  return (
                    <g key={b.barIndex}>
                      <line x1={cx} x2={cx} y1={yH} y2={yL} stroke={cCol} strokeWidth="1.5" />
                      <rect
                        x={cx - barW / 2}
                        y={Math.min(yO, yC)}
                        width={barW}
                        height={Math.max(2.5, Math.abs(yC - yO))}
                        rx={1.2}
                        fill={cCol}
                      />
                      <rect
                        x={cx - barW / 2}
                        y={volTop + volH - vH}
                        width={barW}
                        height={vH}
                        rx={1}
                        fill={b.volumeRel >= 150 ? '#d97706' : '#64748b'}
                        fillOpacity={0.72}
                      />
                      {(idx % 3 === 0 || idx === activeCase.maskedBars.length - 1) && (
                        <text
                          x={cx}
                          y={370}
                          textAnchor="middle"
                          fontSize="9.5"
                          className={`font-mono ${
                            idx === activeCase.maskedBars.length - 1
                              ? 'fill-amber-600 dark:fill-amber-400 font-bold'
                              : 'fill-[var(--wt-muted)]'
                          }`}
                        >
                          {b.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Dual-Coded Chart Legend */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-[var(--wt-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-emerald-600 inline-block" aria-hidden="true" />
                <span>Median P50 Strategi Disiplin</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 border-b-2 border-dashed border-rose-600 inline-block" aria-hidden="true" />
                <span>Median P50 Akun Bias Kognitif</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-2.5 bg-sky-500/20 border border-sky-500/40 inline-block rounded-xs" aria-hidden="true" />
                <span>Kipas Probabilitas P10–P90</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-amber-600 inline-block rounded-xs" aria-hidden="true" />
                <span>Lonjakan Volume ≥ 150%</span>
              </span>
            </div>
          </div>

          {/* Monte Carlo Behavioral Comparison Metrics */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-3"
            data-testid="pattern-mc-comparison"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                Distribusi Probabilitas Monte Carlo: Disiplin vs Akun Bias Kognitif
              </h3>
              <span className="text-[11.5px] text-[var(--wt-muted)] tabular-nums">
                Horizon 12 sesi · Seed #{params.simulationSeed}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] text-[var(--wt-muted)]">Median P50 Disiplin</div>
                <div
                  className={`text-[16px] font-bold font-mono ${
                    mcOutput.disciplined.medianReturnPct >= 0
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {formatSignedPct(mcOutput.disciplined.medianReturnPct)}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">
                  Win rate {mcOutput.disciplined.winRatePct}%
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] text-[var(--wt-muted)]">Median P50 Akun Bias</div>
                <div
                  className={`text-[16px] font-bold font-mono ${
                    mcOutput.biased.medianReturnPct >= 0
                      ? 'text-sky-700 dark:text-sky-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {formatSignedPct(mcOutput.biased.medianReturnPct)}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">
                  Win rate {mcOutput.biased.winRatePct}%
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] text-[var(--wt-muted)]">Risiko Rugi Ekstrem (≥15%)</div>
                <div className="text-[15px] font-bold font-mono text-rose-700 dark:text-rose-300">
                  {mcOutput.biased.tailLossRiskPct}% (Bias)
                </div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono">
                  vs {mcOutput.disciplined.tailLossRiskPct}% (Disiplin)
                </div>
              </div>

              <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/50 p-3 space-y-1">
                <div className="text-[11px] text-[var(--wt-muted)]">Kesenjangan Perilaku</div>
                <div className="text-[16px] font-bold font-mono text-[var(--wt-blue)]">
                  {formatSignedPct(mcOutput.behavioralGapPct)}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">
                  Keunggulan bebas bias
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT / BOTTOM DECK (~35%, 4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Blind Pattern & Cognitive Trap Quiz Card */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="pattern-quiz-panel"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12.5px] font-semibold text-[var(--wt-blue)]">
                Tebak Pola &amp; Jebakan Kognitif
              </span>
              <button
                type="button"
                data-testid="pattern-reset-case-btn"
                onClick={() => onResetCase(activeCase.id)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Ulangi
              </button>
            </div>

            <p className="text-[12.5px] text-[var(--wt-text)] leading-relaxed">
              {activeCase.promptQuestion}
            </p>

            <ul className="space-y-1 text-[11.5px] text-[var(--wt-muted)] bg-[var(--wt-bg)]/55 rounded-lg border border-[var(--wt-border)] p-2.5">
              {activeCase.clueNotes.map((clue, idx) => (
                <li key={idx} className="leading-snug">
                  • {clue}
                </li>
              ))}
            </ul>

            <div className="space-y-2">
              {activeCase.options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`pattern-option-${opt.id}`}
                    onClick={() =>
                      onSubmitGuess(activeCase.id, opt.id, opt.linkedTheoryId, opt.isCorrect)
                    }
                    className={`w-full text-left rounded-lg border p-2.5 transition-colors space-y-0.5 ${
                      isSelected
                        ? opt.isCorrect
                          ? 'border-emerald-500/50 bg-emerald-500/10'
                          : 'border-amber-500/50 bg-amber-500/10'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/40 hover:bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-[var(--wt-blue)] pt-0.5 shrink-0">
                        {opt.code}.
                      </span>
                      <span className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug">
                        {opt.patternName}
                      </span>
                    </div>
                    <div className="pl-5 text-[11px] text-[var(--wt-muted)]">
                      Jebakan: {opt.cognitiveTrap}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedOption && (
              <div
                className={`rounded-lg border p-3 space-y-2 ${
                  selectedOption.isCorrect
                    ? 'border-emerald-500/45 bg-emerald-500/10'
                    : 'border-rose-500/45 bg-rose-500/10'
                }`}
                data-testid="pattern-quiz-debrief"
              >
                <div
                  className={`flex items-center gap-1.5 text-[12.5px] font-semibold ${
                    selectedOption.isCorrect
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {selectedOption.isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Tebakan Tepat · {selectedOption.patternName}</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Belum Tepat · Waspada {selectedOption.cognitiveTrap}</span>
                    </>
                  )}
                </div>
                <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                  {selectedOption.explanation}
                </p>
                <p className="text-[11.5px] text-[var(--wt-muted)] leading-relaxed">
                  Mekanisme Psikologis: {selectedOption.biasMechanism}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenTheory(selectedOption.linkedTheoryId)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11.5px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                  Buka Teori Terkait di Ruang Baca
                </button>
              </div>
            )}
          </div>

          {/* 4 Live Parameter Sliders for Monte Carlo */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="pattern-mc-sliders"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
                <span className="text-[13px] font-semibold text-[var(--wt-text)]">
                  Parameter Simulasi Monte Carlo
                </span>
              </div>
              <button
                type="button"
                data-testid="pattern-mc-reseed"
                onClick={() =>
                  onChangeSliders(activeCase.id, {
                    simulationSeed: (params.simulationSeed || 1) + 17,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] whitespace-nowrap shrink-0"
              >
                <Shuffle className="w-3 h-3 text-[var(--wt-blue)]" />
                Acak Sampel
              </button>
            </div>

            <div className="space-y-3">
              {/* Slider 1: Volatility */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <label htmlFor="mc-slider-vol" className="text-[var(--wt-muted)]">
                    Volatilitas Rezim (σ)
                  </label>
                  <span className="font-mono font-semibold text-[var(--wt-text)]">
                    {params.volatilityPct.toFixed(1)}% / sesi
                  </span>
                </div>
                <input
                  id="mc-slider-vol"
                  data-testid="mc-slider-volatility"
                  type="range"
                  min={1.5}
                  max={6.0}
                  step={0.5}
                  value={params.volatilityPct}
                  onChange={(e) =>
                    onChangeSliders(activeCase.id, { volatilityPct: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
                />
              </div>

              {/* Slider 2: FOMO Drift Bias */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <label htmlFor="mc-slider-fomo" className="text-[var(--wt-muted)]">
                    Intensitas FOMO / Herding
                  </label>
                  <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                    {params.fomoDriftBias} / 100
                  </span>
                </div>
                <input
                  id="mc-slider-fomo"
                  data-testid="mc-slider-fomo"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={params.fomoDriftBias}
                  onChange={(e) =>
                    onChangeSliders(activeCase.id, { fomoDriftBias: Number(e.target.value) })
                  }
                  className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
                />
              </div>

              {/* Slider 3: Loss Aversion Lambda */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <label htmlFor="mc-slider-lambda" className="text-[var(--wt-muted)]">
                    Loss Aversion (λ Kahneman-Tversky)
                  </label>
                  <span className="font-mono font-semibold text-rose-700 dark:text-rose-300">
                    {params.lossAversionLambda.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="mc-slider-lambda"
                  data-testid="mc-slider-lambda"
                  type="range"
                  min={1.0}
                  max={3.2}
                  step={0.1}
                  value={params.lossAversionLambda}
                  onChange={(e) =>
                    onChangeSliders(activeCase.id, {
                      lossAversionLambda: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
                />
              </div>

              {/* Slider 4: Stop-Loss Discipline */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11.5px] tabular-nums">
                  <label htmlFor="mc-slider-stop" className="text-[var(--wt-muted)]">
                    Batas Disiplin Cut-Loss
                  </label>
                  <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                    -{params.stopDisciplinePct}%
                  </span>
                </div>
                <input
                  id="mc-slider-stop"
                  data-testid="mc-slider-stop"
                  type="range"
                  min={3}
                  max={18}
                  step={1}
                  value={params.stopDisciplinePct}
                  onChange={(e) =>
                    onChangeSliders(activeCase.id, {
                      stopDisciplinePct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)] cursor-pointer"
                />
              </div>

              <button
                type="button"
                data-testid="pattern-mc-reset-sliders"
                onClick={() => onChangeSliders(activeCase.id, activeCase.defaultParams)}
                className="w-full py-1.5 rounded-lg border border-[var(--wt-border)] text-[11.5px] font-medium text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] transition-colors"
              >
                Kembalikan Parameter Bawaan
              </button>
            </div>
          </div>

          {/* Linked Theories & Local Reflection Note */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="pattern-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Teori Pola &amp; Psikologi Rujukan
              </div>
              <div className="space-y-1.5">
                {linkedTheoryCards.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenTheory(item.id)}
                    className="w-full text-left rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/55 px-3 py-2 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[var(--wt-text)] truncate">
                        {item.title}
                      </div>
                      <div className="text-[10.5px] text-[var(--wt-muted)] truncate">
                        {item.code} · {item.domainLabel}
                      </div>
                    </div>
                    <BookOpen className="w-3.5 h-3.5 text-[var(--wt-blue)] shrink-0" />
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--wt-border)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="pattern-reflection-textarea"
                  className="text-[12.5px] font-semibold text-[var(--wt-text)]"
                >
                  Catatan Evaluasi Pola &amp; Bias
                </label>
                <span className="text-[11px] text-[var(--wt-muted)]">Tersimpan lokal</span>
              </div>
              <textarea
                id="pattern-reflection-textarea"
                data-testid="pattern-reflection-input"
                rows={3}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeCase.id, e.target.value)}
                placeholder="Catat ciri visual yang membedakan pola ini dan cara menahan dorongan bias FOMO/Loss Aversion..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
