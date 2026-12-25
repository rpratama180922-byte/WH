import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import {
  ROTATION_QUADRANT_META,
  SECTOR_ROTATION_SCENARIOS,
  computeSectorRotationSimulation,
  getSectorRotationScenarioById,
  type RotationActionOutcome,
  type RotationPhaseKey,
  type RotationSandboxParams,
  type SectorRotationLabLocalState,
  type SectorRotationScenario,
} from '../../lib/theorySectorRotationLab.ts';
import {
  getLoadedTheoryById,
  loadPartsForIds,
} from '../../lib/investmentTheoriesLoader.ts';

export interface TheorySectorRotationLabViewProps {
  localState: SectorRotationLabLocalState;
  searchQuery?: string;
  onSelectScenario: (scenarioId: string) => void;
  onChangePlayhead: (scenarioId: string, playheadIndex: number) => void;
  onFocusSector: (scenarioId: string, sectorId: string) => void;
  onSelectAction: (
    scenarioId: string,
    actionId: string,
    theoryId: string,
    isOptimalOrPrudent: boolean
  ) => void;
  onChangeParams: (scenarioId: string, patch: Partial<RotationSandboxParams>) => void;
  onChangeReflection: (scenarioId: string, note: string) => void;
  onResetScenario: (scenarioId: string) => void;
  onOpenTheory: (theoryId: string) => void;
}

const OUTCOME_BADGE: Record<
  RotationActionOutcome,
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

const PHASE_LABEL: Record<RotationPhaseKey, string> = {
  awal_rotasi: 'Awal Rotasi (M01–M04)',
  puncak_divergensi: 'Divergensi Arus (M05–M08)',
  normalisasi: 'Normalisasi (M09–M12)',
};

function formatSignedPct(val: number, decimals = 1): string {
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

function formatSignedFlow(val: number): string {
  if (val > 0) return `+${val}`;
  return String(val);
}

export function TheorySectorRotationLabView({
  localState,
  searchQuery = '',
  onSelectScenario,
  onChangePlayhead,
  onFocusSector,
  onSelectAction,
  onChangeParams,
  onChangeReflection,
  onResetScenario,
  onOpenTheory,
}: TheorySectorRotationLabViewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [theoryCatalogTick, setTheoryCatalogTick] = useState(0);

  const visibleScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SECTOR_ROTATION_SCENARIOS;
    const filtered = SECTOR_ROTATION_SCENARIOS.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.macroTag.toLowerCase().includes(q) ||
        s.whySummary.toLowerCase().includes(q)
    );
    return filtered.length > 0 ? filtered : SECTOR_ROTATION_SCENARIOS;
  }, [searchQuery]);

  const activeScenario: SectorRotationScenario = useMemo(
    () => getSectorRotationScenarioById(localState.activeScenarioId),
    [localState.activeScenarioId]
  );

  const scenarioProgress = localState.scenarios[activeScenario.id];
  const playheadIndex = Math.max(
    1,
    Math.min(activeScenario.periods.length, scenarioProgress?.playheadIndex ?? 6)
  );
  const focusedSectorId =
    scenarioProgress?.focusedSectorId ?? activeScenario.defaultFocusedSectorId;
  const selectedActionId = scenarioProgress?.selectedActionId ?? null;
  const params = scenarioProgress?.params ?? activeScenario.defaultParams;
  const reflectionNote = scenarioProgress?.reflectionNote ?? '';

  useEffect(() => {
    const ids = new Set<string>(activeScenario.relatedTheoryIds);
    ids.add(activeScenario.phaseDiagnostics.awal_rotasi.linkedTheoryId);
    ids.add(activeScenario.phaseDiagnostics.puncak_divergensi.linkedTheoryId);
    ids.add(activeScenario.phaseDiagnostics.normalisasi.linkedTheoryId);
    for (const a of activeScenario.actions) ids.add(a.linkedTheoryId);
    loadPartsForIds([...ids])
      .then(() => setTheoryCatalogTick((t) => t + 1))
      .catch(() => {
        // Fallback labels remain usable
      });
  }, [activeScenario]);

  const simOutput = useMemo(
    () => computeSectorRotationSimulation(activeScenario, selectedActionId, params),
    [activeScenario, selectedActionId, params]
  );

  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = speedMultiplier === 2 ? 600 : 1050;
    const timer = window.setInterval(() => {
      if (playheadIndex >= activeScenario.periods.length) {
        setIsPlaying(false);
        return;
      }
      onChangePlayhead(activeScenario.id, playheadIndex + 1);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, speedMultiplier, playheadIndex, activeScenario.periods.length, activeScenario.id, onChangePlayhead]);

  const currentFlowPoint =
    simOutput.marketFlows[playheadIndex - 1] ?? simOutput.marketFlows[0];
  const currentPhaseDiag = activeScenario.phaseDiagnostics[currentFlowPoint.phase];
  const phaseLinkedTheory = getLoadedTheoryById(currentPhaseDiag.linkedTheoryId);

  const focusedSectorTrack =
    simOutput.simulatedSectors.find((s) => s.sector.id === focusedSectorId) ??
    simOutput.simulatedSectors[0];
  const focusedPoint =
    focusedSectorTrack.points[playheadIndex - 1] ?? focusedSectorTrack.points[0];
  const focusedQuadMeta = ROTATION_QUADRANT_META[focusedPoint.quadrant];

  const selectedEval = simOutput.selectedEvaluation;
  const selectedOutcomeStyle = OUTCOME_BADGE[selectedEval.effectiveOutcome];
  const SelectedOutcomeIcon = selectedOutcomeStyle.Icon;

  // RRG SVG Coordinate System (90..110 on both axes, center at 100,100)
  const rrgW = 680;
  const rrgH = 380;
  const padL = 54;
  const padR = 26;
  const padT = 26;
  const padB = 40;
  const plotW = rrgW - padL - padR;
  const plotH = rrgH - padT - padB;
  const minAxis = 90;
  const maxAxis = 110;

  const xRrg = (ratio: number) =>
    padL + ((ratio - minAxis) / (maxAxis - minAxis)) * plotW;
  const yRrg = (momentum: number) =>
    padT + plotH - ((momentum - minAxis) / (maxAxis - minAxis)) * plotH;

  const centerX = xRrg(100);
  const centerY = yRrg(100);

  // Flow SVG Coordinate System (M01..M12)
  const flowW = 680;
  const flowH = 156;
  const fPadL = 54;
  const fPadR = 26;
  const fTop = 22;
  const fBot = 126;
  const fMid = (fTop + fBot) / 2;
  const fPlotW = flowW - fPadL - fPadR;
  const fSlotW = fPlotW / simOutput.marketFlows.length;
  const fBarW = Math.max(6, Math.min(14, fSlotW * 0.3));
  const xFlow = (idxZero: number) => fPadL + fSlotW * (idxZero + 0.5);

  const tailLength = 4;
  void theoryCatalogTick;

  return (
    <section
      className="space-y-4"
      data-testid="theory-sector-rotation-lab"
      aria-label="Lab Rotasi Sektor dan Arus Dana Asing vs Ritel"
    >
      {/* Top Header, Scenario Switcher & Core Why/Action Strip */}
      <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[var(--wt-muted)] tabular-nums">
              <span className="font-semibold text-[var(--wt-text)]">
                Lab Rotasi Sektor &amp; Arus Dana
              </span>
              <span aria-hidden="true">·</span>
              <span>{SECTOR_ROTATION_SCENARIOS.length} Skenario Makro &amp; Arus</span>
              <span aria-hidden="true">·</span>
              <span>
                Periode: {currentFlowPoint.label} ({PHASE_LABEL[currentFlowPoint.phase]})
              </span>
              <span aria-hidden="true">·</span>
              <span>Tersimpan lokal</span>
            </div>
            <h2 className="text-[19px] sm:text-[21px] font-semibold text-[var(--wt-text)] [text-wrap:balance]">
              {activeScenario.title}
            </h2>
            <p className="text-[12.5px] text-[var(--wt-muted)] leading-relaxed">
              {activeScenario.macroTag} — {activeScenario.regimeContext}
            </p>
          </div>

          <button
            type="button"
            data-testid="rotation-reset-scenario-btn"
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

        {/* 4-Scenario Switcher */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
          role="listbox"
          aria-label="Pilih skenario rotasi sektor"
        >
          {visibleScenarios.map((sc) => {
            const isSelected = sc.id === activeScenario.id;
            const scProg = localState.scenarios[sc.id];
            const chosenAct = sc.actions.find((a) => a.id === scProg?.selectedActionId);
            return (
              <button
                key={sc.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-testid={`rotation-scenario-${sc.id}`}
                onClick={() => {
                  setIsPlaying(false);
                  onSelectScenario(sc.id);
                }}
                className={`text-left rounded-lg border p-3 transition-colors space-y-1.5 ${
                  isSelected
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)]/65'
                    : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 hover:bg-[var(--wt-elevated)]/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span className="font-medium text-[var(--wt-text)]">{sc.difficulty}</span>
                  <span>
                    {chosenAct ? `Uji Aksi ${chosenAct.code}` : 'Belum diuji'}
                  </span>
                </div>
                <div className="text-[12.5px] font-semibold text-[var(--wt-text)] leading-snug line-clamp-1">
                  {sc.shortTitle}
                </div>
                <div className="text-[11px] text-[var(--wt-muted)] truncate">
                  {sc.macroTag}
                </div>
              </button>
            );
          })}
        </div>

        {/* Core Why & Action Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[var(--wt-border)]">
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Mengapa Rotasi Sektor Ini Terjadi?
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.whySummary}
            </p>
          </div>
          <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Tindakan Alokasi Apa yang Harus Dilakukan?
            </div>
            <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
              {activeScenario.actionSummary}
            </p>
          </div>
        </div>
      </div>

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT STAGE: Live RRG Quadrant Map + Foreign vs Retail Flow Barometer + Action Comparison */}
        <div className="xl:col-span-7 space-y-4">
          {/* Live Relative Rotation Map */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="rotation-rrg-stage"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[var(--wt-blue)]" />
                <div>
                  <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                    Peta Gerak Rotasi Sektor (RS-Ratio × RS-Momentum)
                  </h3>
                  <p className="text-[11.5px] text-[var(--wt-muted)]">
                    Klik sektor pada grafik atau tombol di bawah untuk menyorot arah ekor jejak 4 bulan terakhir
                  </p>
                </div>
              </div>
              <div className="text-[11.5px] font-mono tabular-nums text-[var(--wt-muted)]">
                <span className="font-semibold text-[var(--wt-text)]">
                  {currentFlowPoint.label}
                </span>
                <span aria-hidden="true"> · </span>
                <span>Arah jarum jam</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${rrgW} ${rrgH}`}
                className="w-full min-w-[540px] h-auto select-none"
                data-testid="rotation-rrg-chart"
                role="img"
                aria-label="Peta kuadran rotasi sektor relative strength ratio vs momentum"
              >
                {/* Quadrant Background Tints */}
                <rect
                  x={padL}
                  y={padT}
                  width={centerX - padL}
                  height={centerY - padT}
                  fill={ROTATION_QUADRANT_META.improving.bgTint}
                />
                <rect
                  x={centerX}
                  y={padT}
                  width={rrgW - padR - centerX}
                  height={centerY - padT}
                  fill={ROTATION_QUADRANT_META.leading.bgTint}
                />
                <rect
                  x={centerX}
                  y={centerY}
                  width={rrgW - padR - centerX}
                  height={rrgH - padB - centerY}
                  fill={ROTATION_QUADRANT_META.weakening.bgTint}
                />
                <rect
                  x={padL}
                  y={centerY}
                  width={centerX - padL}
                  height={rrgH - padB - centerY}
                  fill={ROTATION_QUADRANT_META.lagging.bgTint}
                />

                {/* Outer Border & Center Crosshair Axes (100, 100) */}
                <rect
                  x={padL}
                  y={padT}
                  width={plotW}
                  height={plotH}
                  fill="none"
                  stroke="currentColor"
                  className="text-[var(--wt-border)]"
                />
                <line
                  x1={centerX}
                  x2={centerX}
                  y1={padT}
                  y2={rrgH - padB}
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]"
                  strokeWidth={1.2}
                  strokeDasharray="4 4"
                  opacity={0.7}
                />
                <line
                  x1={padL}
                  x2={rrgW - padR}
                  y1={centerY}
                  y2={centerY}
                  stroke="currentColor"
                  className="text-[var(--wt-muted)]"
                  strokeWidth={1.2}
                  strokeDasharray="4 4"
                  opacity={0.7}
                />

                {/* Quadrant Labels */}
                <text
                  x={padL + 10}
                  y={padT + 18}
                  className="fill-sky-700 dark:fill-sky-300 text-[11px] font-semibold"
                >
                  ↗ Improving (Mulai Pulih)
                </text>
                <text
                  x={rrgW - padR - 10}
                  y={padT + 18}
                  textAnchor="end"
                  className="fill-emerald-700 dark:fill-emerald-300 text-[11px] font-semibold"
                >
                  ▲ Leading (Memimpin)
                </text>
                <text
                  x={rrgW - padR - 10}
                  y={rrgH - padB - 10}
                  textAnchor="end"
                  className="fill-amber-700 dark:fill-amber-300 text-[11px] font-semibold"
                >
                  ↘ Weakening (Melambat)
                </text>
                <text
                  x={padL + 10}
                  y={rrgH - padB - 10}
                  className="fill-rose-700 dark:fill-rose-300 text-[11px] font-semibold"
                >
                  ▼ Lagging (Tertinggal)
                </text>

                {/* Axis Titles */}
                <text
                  x={padL + plotW / 2}
                  y={rrgH - 12}
                  textAnchor="middle"
                  className="fill-[var(--wt-muted)] text-[10.5px] font-medium"
                >
                  Kekuatan Relatif (RS-Ratio vs IHSG · Titik Netral 100)
                </text>
                <text
                  x={16}
                  y={padT + plotH / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 16 ${padT + plotH / 2})`}
                  className="fill-[var(--wt-muted)] text-[10.5px] font-medium"
                >
                  Momentum Relatif (RS-Momentum)
                </text>

                {/* Axis Tick Numbers */}
                {[92, 96, 100, 104, 108].map((tick) => (
                  <g key={`tick-${tick}`}>
                    <text
                      x={xRrg(tick)}
                      y={rrgH - padB + 14}
                      textAnchor="middle"
                      className="fill-[var(--wt-muted)] text-[9.5px] font-mono"
                    >
                      {tick}
                    </text>
                    <text
                      x={padL - 8}
                      y={yRrg(tick) + 3}
                      textAnchor="end"
                      className="fill-[var(--wt-muted)] text-[9.5px] font-mono"
                    >
                      {tick}
                    </text>
                  </g>
                ))}

                {/* Sector Trails & Active Nodes */}
                {simOutput.simulatedSectors.map((track) => {
                  const isFocused = track.sector.id === focusedSectorTrack.sector.id;
                  const startIdx = Math.max(0, playheadIndex - tailLength);
                  const tailPts = track.points.slice(startIdx, playheadIndex);
                  const headPt = tailPts[tailPts.length - 1];
                  if (!headPt) return null;

                  const pathD = tailPts
                    .map(
                      (p, idx) =>
                        `${idx === 0 ? 'M' : 'L'}${xRrg(p.rsRatio).toFixed(1)},${yRrg(
                          p.rsMomentum
                        ).toFixed(1)}`
                    )
                    .join(' ');

                  const headX = xRrg(headPt.rsRatio);
                  const headY = yRrg(headPt.rsMomentum);

                  return (
                    <g
                      key={track.sector.id}
                      onClick={() => onFocusSector(activeScenario.id, track.sector.id)}
                      className="cursor-pointer transition-opacity duration-200"
                      opacity={isFocused ? 1 : 0.62}
                    >
                      {/* Full orbit faint hint only for focused sector */}
                      {isFocused && (
                        <path
                          d={track.points
                            .map(
                              (p, idx) =>
                                `${idx === 0 ? 'M' : 'L'}${xRrg(p.rsRatio).toFixed(1)},${yRrg(
                                  p.rsMomentum
                                ).toFixed(1)}`
                            )
                            .join(' ')}
                          fill="none"
                          stroke={track.sector.colorHex}
                          strokeWidth={1.2}
                          strokeDasharray="3 4"
                          opacity={0.3}
                        />
                      )}

                      {/* Comet tail */}
                      {tailPts.length > 1 && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke={track.sector.colorHex}
                          strokeWidth={isFocused ? 3.2 : 2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}

                      {/* Trail Dots */}
                      {tailPts.slice(0, -1).map((tp, idx) => (
                        <circle
                          key={`${track.sector.id}-t-${tp.periodIndex}`}
                          cx={xRrg(tp.rsRatio)}
                          cy={yRrg(tp.rsMomentum)}
                          r={isFocused ? 2.4 + idx * 0.5 : 2}
                          fill={track.sector.colorHex}
                          opacity={0.38 + idx * 0.16}
                        />
                      ))}

                      {/* Head node */}
                      <circle
                        cx={headX}
                        cy={headY}
                        r={isFocused ? 8.5 : 6.2}
                        fill={track.sector.colorHex}
                        stroke="#ffffff"
                        strokeWidth={isFocused ? 2.4 : 1.6}
                      />
                      <text
                        x={headX + (headX > rrgW - 110 ? -12 : 12)}
                        y={headY + 4}
                        textAnchor={headX > rrgW - 110 ? 'end' : 'start'}
                        className={`text-[10.5px] font-mono ${
                          isFocused
                            ? 'fill-[var(--wt-text)] font-bold'
                            : 'fill-[var(--wt-muted)] font-medium'
                        }`}
                      >
                        {track.sector.code}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Interactive Sector Selector Buttons */}
            <div
              className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--wt-border)]"
              role="group"
              aria-label="Pilih sektor untuk difokuskan"
            >
              {simOutput.simulatedSectors.map((track) => {
                const isFocused = track.sector.id === focusedSectorTrack.sector.id;
                const pt = track.points[playheadIndex - 1] ?? track.points[0];
                const qMeta = ROTATION_QUADRANT_META[pt.quadrant];
                return (
                  <button
                    key={track.sector.id}
                    type="button"
                    data-testid={`rotation-sector-btn-${track.sector.id}`}
                    onClick={() => onFocusSector(activeScenario.id, track.sector.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11.5px] transition-colors whitespace-nowrap shrink-0 ${
                      isFocused
                        ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-elevated)] text-[var(--wt-text)] font-semibold'
                        : 'border-[var(--wt-border)] bg-[var(--wt-bg)]/45 text-[var(--wt-muted)] hover:text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]/45'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: track.sector.colorHex }}
                      aria-hidden="true"
                    />
                    <span>{track.sector.name}</span>
                    <span className={`font-mono text-[10.5px] ${qMeta.textClass}`}>
                      {qMeta.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Focused Sector Live Telemetry Strip */}
            <div
              className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-[12px] tabular-nums"
              data-testid="rotation-focused-sector-summary"
            >
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-[var(--wt-text)]">
                    {focusedSectorTrack.sector.name} ({focusedSectorTrack.sector.code})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-medium ${focusedQuadMeta.textClass}`}>
                    {focusedQuadMeta.label} ({focusedQuadMeta.shortDesc})
                  </span>
                </div>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  {focusedSectorTrack.sector.roleSummary}
                </p>
              </div>
              <div className="flex items-center gap-4 shrink-0 font-mono text-[11.5px]">
                <div>
                  <div className="text-[10px] text-[var(--wt-muted)]">RS-Ratio / Mom</div>
                  <div className="font-semibold text-[var(--wt-text)]">
                    {focusedPoint.rsRatio.toFixed(1)} / {focusedPoint.rsMomentum.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--wt-muted)]">Asing ({currentFlowPoint.label})</div>
                  <div
                    className={`font-semibold inline-flex items-center gap-0.5 ${
                      focusedPoint.foreignFlow >= 0
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {focusedPoint.foreignFlow >= 0 ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {formatSignedFlow(focusedPoint.foreignFlow)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[var(--wt-muted)]">Ritel ({currentFlowPoint.label})</div>
                  <div
                    className={`font-semibold inline-flex items-center gap-0.5 ${
                      focusedPoint.retailFlow >= 0
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-sky-700 dark:text-sky-300'
                    }`}
                  >
                    {focusedPoint.retailFlow >= 0 ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {formatSignedFlow(focusedPoint.retailFlow)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Aggregate Foreign vs Retail Flow Chart + Action Comparison */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-semibold text-[var(--wt-text)]">
                  Barometer Arus Dana Asing vs Ritel (M01 s.d. M12)
                </h3>
                <p className="text-[11.5px] text-[var(--wt-muted)]">
                  Klik batang bulan mana saja untuk melompat ke periode tersebut dan melihat divergensi arus
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] tabular-nums">
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                  <span className="w-2.5 h-2.5 bg-emerald-600 rounded-xs inline-block" />
                  Asing/Institusi
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                  <span className="w-2.5 h-2.5 bg-amber-500 rounded-xs inline-block" />
                  Ritel
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <svg
                viewBox={`0 0 ${flowW} ${flowH}`}
                className="w-full min-w-[520px] h-auto select-none"
                data-testid="rotation-flow-chart"
                role="img"
                aria-label="Grafik arus dana asing vs ritel per bulan"
              >
                <line
                  x1={fPadL}
                  x2={flowW - fPadR}
                  y1={fMid}
                  y2={fMid}
                  stroke="currentColor"
                  className="text-[var(--wt-border)]"
                />
                <text x={fPadL - 8} y={fTop + 6} textAnchor="end" className="fill-[var(--wt-muted)] text-[9.5px] font-mono">
                  +100
                </text>
                <text x={fPadL - 8} y={fMid + 3} textAnchor="end" className="fill-[var(--wt-muted)] text-[9.5px] font-mono">
                  0
                </text>
                <text x={fPadL - 8} y={fBot} textAnchor="end" className="fill-[var(--wt-muted)] text-[9.5px] font-mono">
                  -100
                </text>

                {simOutput.marketFlows.map((pt, idx) => {
                  const cx = xFlow(idx);
                  const isVisited = pt.periodIndex <= playheadIndex;
                  const isCurrent = pt.periodIndex === playheadIndex;
                  const maxHalfH = (fBot - fTop) / 2 - 4;

                  const fH = (Math.abs(pt.foreignNetFlow) / 100) * maxHalfH;
                  const fY = pt.foreignNetFlow >= 0 ? fMid - fH : fMid;
                  const rH = (Math.abs(pt.retailNetFlow) / 100) * maxHalfH;
                  const rY = pt.retailNetFlow >= 0 ? fMid - rH : fMid;

                  return (
                    <g
                      key={pt.periodIndex}
                      onClick={() => {
                        setIsPlaying(false);
                        onChangePlayhead(activeScenario.id, pt.periodIndex);
                      }}
                      className="cursor-pointer"
                    >
                      {isCurrent && (
                        <rect
                          x={cx - fSlotW * 0.44}
                          y={fTop - 4}
                          width={fSlotW * 0.88}
                          height={fBot - fTop + 8}
                          fill="rgba(2, 132, 199, 0.1)"
                          rx={4}
                        />
                      )}
                      <rect
                        x={cx - fBarW - 1}
                        y={fY}
                        width={fBarW}
                        height={Math.max(2, fH)}
                        fill={pt.foreignNetFlow >= 0 ? '#059669' : '#dc2626'}
                        opacity={isVisited ? 0.92 : 0.28}
                        rx={1.5}
                      />
                      <rect
                        x={cx + 1}
                        y={rY}
                        width={fBarW}
                        height={Math.max(2, rH)}
                        fill={pt.retailNetFlow >= 0 ? '#d97706' : '#0284c7'}
                        opacity={isVisited ? 0.88 : 0.25}
                        rx={1.5}
                      />
                      <text
                        x={cx}
                        y={flowH - 8}
                        textAnchor="middle"
                        className={`text-[9.5px] font-mono ${
                          isCurrent
                            ? 'fill-[var(--wt-blue)] font-semibold'
                            : 'fill-[var(--wt-muted)]'
                        }`}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Action Comparison Quantitative Strip */}
            <div
              className="pt-2.5 border-t border-[var(--wt-border)] space-y-2.5"
              data-testid="rotation-action-comparison"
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
                  <div className="text-[11px] text-[var(--wt-muted)]">Slippage Rotasi</div>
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

        {/* RIGHT DECK: Playback + Phase Diagnosis + Real-Time Action Test + Sliders + Reflection */}
        <div className="xl:col-span-5 space-y-4">
          {/* Playback Controls */}
          <div className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[var(--wt-blue)]" />
                <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                  Kontrol Gerak Peta Siklus
                </h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    onChangePlayhead(activeScenario.id, 1);
                  }}
                  className="px-2 py-1 rounded-md border border-[var(--wt-border)] text-[11px] font-mono text-[var(--wt-text)] hover:bg-[var(--wt-elevated)]"
                >
                  Awal M01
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
                data-testid="rotation-play-toggle"
                onClick={() => {
                  if (playheadIndex >= activeScenario.periods.length) {
                    onChangePlayhead(activeScenario.id, 1);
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
                  onChangePlayhead(activeScenario.id, Math.max(1, playheadIndex - 1));
                }}
                className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="range"
                min={1}
                max={activeScenario.periods.length}
                step={1}
                data-testid="rotation-timeline-scrubber"
                aria-label="Geser periode rotasi sektor M01 hingga M12"
                value={playheadIndex}
                onChange={(e) => {
                  setIsPlaying(false);
                  onChangePlayhead(activeScenario.id, Number(e.target.value));
                }}
                className="flex-1 accent-[var(--wt-blue-fill)]"
              />
              <button
                type="button"
                disabled={playheadIndex >= activeScenario.periods.length}
                onClick={() => {
                  setIsPlaying(false);
                  onChangePlayhead(
                    activeScenario.id,
                    Math.min(activeScenario.periods.length, playheadIndex + 1)
                  );
                }}
                className="p-1.5 rounded-lg border border-[var(--wt-border)] text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-40"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)]/55 p-3 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className="font-semibold text-[var(--wt-blue)]">
                  Periode {currentFlowPoint.label} · {PHASE_LABEL[currentFlowPoint.phase]}
                </span>
                <span className="text-[var(--wt-muted)]">
                  Divergensi: {formatSignedFlow(currentFlowPoint.divergenceGap)}
                </span>
              </div>
              <p className="text-[12px] text-[var(--wt-text)] leading-relaxed">
                {currentFlowPoint.headlineNote}
              </p>
            </div>
          </div>

          {/* Live Phase Diagnosis */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-2.5"
            data-testid="rotation-phase-diagnosis"
          >
            <div className="text-[13.5px] font-semibold text-[var(--wt-text)]">
              {currentPhaseDiag.title}
            </div>
            <div className="space-y-1.5 text-[12px]">
              <div>
                <span className="font-semibold text-[var(--wt-muted)] block">
                  Mengapa Terjadi Saat Ini:
                </span>
                <p className="text-[var(--wt-text)] leading-relaxed">
                  {currentPhaseDiag.whyItHappens}
                </p>
              </div>
              <div className="pt-1 border-t border-[var(--wt-border)]">
                <span className="font-semibold text-emerald-700 dark:text-emerald-300 block">
                  Tindakan yang Harus Dilakukan:
                </span>
                <p className="text-[var(--wt-text)] leading-relaxed">
                  {currentPhaseDiag.whatActionToTake}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenTheory(currentPhaseDiag.linkedTheoryId)}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--wt-blue)] hover:underline"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Pelajari Teori:{' '}
              {phaseLinkedTheory
                ? `${phaseLinkedTheory.code} · ${phaseLinkedTheory.title}`
                : currentPhaseDiag.linkedTheoryId}{' '}
              →
            </button>
          </div>

          {/* Real-Time Action Decision Test */}
          <div
            className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-4 space-y-3"
            data-testid="rotation-action-buttons"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[13.5px] font-semibold text-[var(--wt-text)]">
                Uji Keputusan Tindakan Alokasi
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
                    data-testid={`rotation-action-${act.id}`}
                    onClick={() => {
                      setIsPlaying(false);
                      onSelectAction(
                        activeScenario.id,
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

            <div
              className={`rounded-lg border ${selectedOutcomeStyle.borderClass} ${selectedOutcomeStyle.bgClass} p-3 space-y-1.5`}
              data-testid="rotation-action-feedback"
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
              data-testid="rotation-sandbox-sliders"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[var(--wt-text)]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                Uji Kondisi Arus Dana (What-If)
              </div>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Intensitas Arus Asing / Makro</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {params.foreignFlowIntensityPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={160}
                  step={5}
                  data-testid="rotation-slider-foreign"
                  aria-label="Intensitas Arus Asing dan Makro (%)"
                  value={params.foreignFlowIntensityPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      foreignFlowIntensityPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[var(--wt-blue-fill)]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[var(--wt-text)]">Kecepatan Reaksi FOMO Ritel</span>
                  <span className="font-mono font-semibold text-[var(--wt-blue)] tabular-nums">
                    {params.retailFomoSpeedPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={160}
                  step={5}
                  data-testid="rotation-slider-retail"
                  aria-label="Kecepatan Reaksi FOMO Ritel (%)"
                  value={params.retailFomoSpeedPct}
                  onChange={(e) =>
                    onChangeParams(activeScenario.id, {
                      retailFomoSpeedPct: Number(e.target.value),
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
            data-testid="rotation-reflection-panel"
          >
            <div className="space-y-1.5">
              <div className="text-[12.5px] font-semibold text-[var(--wt-text)]">
                Rujukan Teori Rotasi &amp; Perilaku Pasar
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeScenario.relatedTheoryIds.map((tid) => {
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
                  htmlFor="rotation-reflection-input"
                  className="font-semibold text-[var(--wt-text)]"
                >
                  Catatan Belajar &amp; Aturan Rotasi (Lokal)
                </label>
                <span className="font-mono text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  {reflectionNote.length}/400
                </span>
              </div>
              <textarea
                id="rotation-reflection-input"
                data-testid="rotation-reflection-textarea"
                rows={3}
                maxLength={400}
                value={reflectionNote}
                onChange={(e) => onChangeReflection(activeScenario.id, e.target.value)}
                placeholder="Catat aturan pribadi Anda saat membaca sinyal perpindahan kuadran dan divergensi arus asing vs ritel..."
                className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2 text-[12px] text-[var(--wt-text)] placeholder:text-[var(--wt-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--wt-blue-fill)]/35 resize-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
