import React, { useMemo, useState, useEffect } from 'react';
import { ArrowRight, BarChart3, Bookmark, History, Sliders, Trash2, TrendingUp } from 'lucide-react';
import {
  buildDcfScenarios,
  type DcfModelInputs,
  type DcfScenarioDefinition,
  type DcfScenarioType,
} from '../../lib/dcfModelMath.ts';
import { DcfAiAnalysisPanel } from './DcfAiAnalysisPanel.tsx';
import { DcfScenarioHistoryPanel, recordDcfHistory } from './DcfScenarioHistoryPanel.tsx';
import { DcfPortfolioMosAllocator } from './DcfPortfolioMosAllocator.tsx';
import { DcfResearchReportModal } from './DcfResearchReportModal.tsx';

export interface SavedDcfPreset {
  id: string;
  name: string;
  createdAt: number;
  inputs: DcfModelInputs;
  weights: { bull: number; base: number; bear: number };
}

const STORAGE_KEY = 'wealthrio_dcf_custom_presets_v1';

function fmtRp(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

function fmtRpB(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (Math.abs(v) >= 1_000) return `Rp${(v / 1_000).toFixed(1)} T`;
  return `Rp${Math.round(v).toLocaleString('id-ID')} M`;
}

function fmtCompactRp(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}rb`;
  return Math.round(v).toLocaleString('id-ID');
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

const SCENARIO_COLORS: Record<DcfScenarioType, { stroke: string; fill: string; label: string }> = {
  bull: { stroke: '#059669', fill: 'rgba(5, 150, 105, 0.16)', label: 'Bull Case' },
  base: { stroke: '#0284c7', fill: 'rgba(2, 132, 199, 0.16)', label: 'Base Case' },
  bear: { stroke: '#e11d48', fill: 'rgba(225, 29, 72, 0.16)', label: 'Bear Case' },
};

export function DcfScenarioComparisonPanel({
  inputs,
  onApplyScenario,
  activeStockTicker = 'IDX',
  activeStockName = 'Analisis Valuasi DCF Multi-Skenario',
  activeSector = 'Pasar Modal Indonesia',
}: {
  inputs: DcfModelInputs;
  onApplyScenario: (scenarioInputs: DcfModelInputs) => void;
  activeStockTicker?: string;
  activeStockName?: string;
  activeSector?: string;
}) {
  const [weights, setWeights] = useState<Record<DcfScenarioType, number>>({
    bull: 20,
    base: 60,
    bear: 20,
  });
  const [viewMode, setViewMode] = useState<'cards' | 'chart'>('chart');
  const [savedPresets, setSavedPresets] = useState<SavedDcfPreset[]>([]);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [showSaveBox, setShowSaveBox] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setSavedPresets(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveCurrentPreset = () => {
    const name = presetNameInput.trim() || `Preset DCF ${new Date().toLocaleDateString('id-ID')}`;
    const newPreset: SavedDcfPreset = {
      id: `preset-${Date.now()}`,
      name,
      createdAt: Date.now(),
      inputs: { ...inputs },
      weights: { ...weights },
    };
    const nextList = [newPreset, ...savedPresets].slice(0, 12);
    setSavedPresets(nextList);
    setPresetNameInput('');
    setShowSaveBox(false);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // ignore
    }
    recordDcfHistory(`Preset: ${name}`, inputs, weights, expectedPrice);
  };

  const loadPreset = (preset: SavedDcfPreset) => {
    onApplyScenario(preset.inputs);
    setWeights({ ...preset.weights });
    recordDcfHistory(`Muat Preset: ${preset.name}`, preset.inputs, preset.weights, expectedPrice);
  };

  const handleLoadHistory = (targetInputs: DcfModelInputs, targetWeights: { bull: number; base: number; bear: number }) => {
    onApplyScenario(targetInputs);
    setWeights({ ...targetWeights });
    recordDcfHistory('Muat Histori Run', targetInputs, targetWeights, expectedPrice);
  };

  const deletePreset = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextList = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(nextList);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    } catch {
      // ignore
    }
  };

  const scenarios = useMemo(() => buildDcfScenarios(inputs), [inputs]);

  const updateWeight = (id: DcfScenarioType, val: number) => {
    const raw = Math.max(0, Math.min(100, Number(val)));
    const others = Object.keys(weights).filter((k) => k !== id) as DcfScenarioType[];
    const otherSum = others.reduce((acc, k) => acc + weights[k], 0);

    let nextWeights: Record<DcfScenarioType, number>;
    if (otherSum <= 0) {
      const split = (100 - raw) / others.length;
      nextWeights = {
        [id]: raw,
        [others[0]]: split,
        [others[1]]: split,
      } as Record<DcfScenarioType, number>;
    } else {
      const scale = (100 - raw) / otherSum;
      nextWeights = {
        [id]: raw,
        [others[0]]: Number((weights[others[0]] * scale).toFixed(1)),
        [others[1]]: Number((weights[others[1]] * scale).toFixed(1)),
      } as Record<DcfScenarioType, number>;
    }

    const total = nextWeights.bull + nextWeights.base + nextWeights.bear;
    if (Math.abs(total - 100) > 0.01) {
      nextWeights.base = Number((nextWeights.base + (100 - total)).toFixed(1));
    }
    setWeights(nextWeights);
  };

  const expectedPrice = useMemo(() => {
    let sumVal = 0;
    let totalW = 0;
    for (const sc of scenarios) {
      if (sc.output.valid && sc.output.intrinsicPrice !== null) {
        const w = weights[sc.id] / 100;
        sumVal += sc.output.intrinsicPrice * w;
        totalW += w;
      }
    }
    return totalW > 0 ? sumVal / totalW : null;
  }, [scenarios, weights]);

  const expectedUpside = useMemo(() => {
    if (expectedPrice === null || inputs.marketPrice <= 0) return null;
    return ((expectedPrice - inputs.marketPrice) / inputs.marketPrice) * 100;
  }, [expectedPrice, inputs.marketPrice]);

  const expectedUpsideTone =
    expectedUpside === null
      ? 'text-[var(--wt-text)]'
      : expectedUpside >= 15
        ? 'text-emerald-600 dark:text-emerald-400'
        : expectedUpside >= 0
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-rose-600 dark:text-rose-400';

  // SVG Chart Geometry for Cumulative Probability Curves
  const cW = 680;
  const cH = 250;
  const cPad = { l: 48, r: 24, t: 28, b: 36 };
  const cPlotW = cW - cPad.l - cPad.r;
  const cPlotH = cH - cPad.t - cPad.b;

  const validPrices = scenarios
    .map((s) => s.output.intrinsicPrice)
    .filter((p): p is number => p !== null && Number.isFinite(p));
  const minPrice = validPrices.length > 0 ? Math.min(...validPrices) * 0.7 : 1000;
  const maxPrice = validPrices.length > 0 ? Math.max(...validPrices) * 1.3 : 10000;
  const priceSpan = Math.max(500, maxPrice - minPrice);

  const cx = (p: number) => cPad.l + clamp((p - minPrice) / priceSpan, 0, 1) * cPlotW;

  const curveSteps = 60;
  const scenarioCurves = useMemo(() => {
    return scenarios.map((sc) => {
      const mu = sc.output.intrinsicPrice ?? inputs.marketPrice;
      const sigma = mu * 0.16;
      const w = weights[sc.id] / 100;
      const points: Array<{ price: number; y: number; cdf: number }> = [];

      const stepSize = priceSpan / curveSteps;
      for (let i = 0; i <= curveSteps; i++) {
        const p = minPrice + i * stepSize;
        const z = (p - mu) / sigma;
        const pdf = (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * z * z);
        points.push({ price: p, y: pdf * w * 1000, cdf: 0 });
      }
      return { id: sc.id, mu, sigma, points, weight: w };
    });
  }, [scenarios, weights, minPrice, priceSpan, inputs.marketPrice]);

  const maxPdfY = Math.max(
    1e-5,
    ...scenarioCurves.flatMap((c) => c.points.map((pt) => pt.y))
  );
  const cy = (pdfY: number) => cPad.t + cPlotH - (pdfY / (maxPdfY * 1.15)) * cPlotH;

  const marketX = cx(inputs.marketPrice);
  const expectedX = expectedPrice !== null ? cx(expectedPrice) : marketX;

  return (
    <div className="space-y-3" data-testid="dcf-scenario-comparison-panel">
      {/* Header & Expected Value Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30">
        <div>
          <div className="text-[12px] font-semibold text-[var(--wt-text)]">
            Perbandingan Multi-Skenario, Bobot Probabilitas &amp; Preset Lokal
          </div>
          <div className="text-[11px] text-[var(--wt-muted)]">
            Simpan dan muat preset kustom skenario &amp; bobot WACC langsung ke penyimpanan lokal browser.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {savedPresets.length > 0 && (
            <select
              aria-label="Pilih preset tersimpan"
              data-testid="dcf-preset-load-select"
              onChange={(e) => {
                const found = savedPresets.find((p) => p.id === e.target.value);
                if (found) loadPreset(found);
                e.target.value = '';
              }}
              defaultValue=""
              className="px-2 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-medium text-[var(--wt-text)]"
            >
              <option value="" disabled>
                Muat Preset Tersimpan ({savedPresets.length})...
              </option>
              {savedPresets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            data-testid="dcf-preset-save-toggle"
            onClick={() => setShowSaveBox((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)] text-[11px] font-medium text-[var(--wt-text)] transition-colors"
          >
            <Bookmark className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
            Simpan Preset
          </button>

          <button
            type="button"
            data-testid="dcf-snapshot-history-btn"
            onClick={() => {
              recordDcfHistory(
                `Uji DCF ${activeStockTicker ? `${activeStockTicker} ` : ''}(WACC ${inputs.waccPct.toFixed(1)}%, g ${inputs.terminalGrowthPct.toFixed(1)}%)`,
                inputs,
                weights,
                expectedPrice,
                activeSector
              );
            }}
            title="Catat hasil skenario ini ke histori pengujian"
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)] text-[11px] font-medium text-[var(--wt-text)] transition-colors"
          >
            <History className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
            Catat ke Histori
          </button>

          <DcfResearchReportModal
            inputs={inputs}
            output={scenarios.find((s) => s.id === 'base')?.output ?? scenarios[0]?.output}
            scenarios={scenarios}
            weights={weights}
            expectedPrice={expectedPrice}
            activeStockTicker={activeStockTicker}
            activeStockName={activeStockName}
            activeSector={activeSector}
          />

          <div className="flex items-center gap-3 bg-[var(--wt-surface)] px-3 py-1.5 rounded-md border border-[var(--wt-border)] tabular-nums">
            <div>
              <div className="text-[9.5px] text-[var(--wt-muted)]">Ekspektasi (E[V])</div>
              <div className="text-[13px] font-bold text-[var(--wt-blue)]" data-testid="dcf-expected-fair-value">
                {fmtRp(expectedPrice)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Save Preset Box */}
      {showSaveBox && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/25 text-[11px]" data-testid="dcf-save-preset-box">
          <input
            type="text"
            data-testid="dcf-preset-name-input"
            placeholder="Nama preset kustom (misal: Skenario Konservatif BBCA)..."
            value={presetNameInput}
            onChange={(e) => setPresetNameInput(e.target.value)}
            className="wt-input flex-1 min-w-[220px] !h-7 text-[11px]"
          />
          <button
            type="button"
            data-testid="dcf-preset-submit-save"
            onClick={saveCurrentPreset}
            className="px-3 py-1 rounded bg-[var(--wt-blue-fill)] text-white text-[11px] font-medium hover:opacity-90 transition-opacity"
          >
            Simpan ke Browser
          </button>
          <button
            type="button"
            onClick={() => setShowSaveBox(false)}
            className="px-2 py-1 rounded border border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)] text-[11px]"
          >
            Batal
          </button>
        </div>
      )}

      {/* Saved Presets Quick Chips */}
      {savedPresets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
          <span className="text-[var(--wt-muted)] font-medium">Preset Cepat:</span>
          {savedPresets.slice(0, 5).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => loadPreset(p)}
              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 hover:bg-[var(--wt-elevated)] text-[var(--wt-text)] transition-colors group"
            >
              <span>{p.name}</span>
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => deletePreset(p.id, e)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    deletePreset(p.id, e as unknown as React.MouseEvent);
                  }
                }}
                className="text-[var(--wt-muted)] hover:text-rose-500 cursor-pointer"
                title="Hapus preset"
              >
                ×
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Controls & View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/15">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-[280px]">
          {scenarios.map((sc) => (
            <div key={`weight-${sc.id}`} className="space-y-1">
              <div className="flex justify-between text-[11px] tabular-nums">
                <span className="font-medium text-[var(--wt-text)]">{sc.label.split(' ')[0]} Prob.</span>
                <span className="font-semibold text-[var(--wt-blue)]">{weights[sc.id].toFixed(0)}%</span>
              </div>
              <input
                type="range"
                data-testid={`dcf-weight-slider-${sc.id}`}
                min={0}
                max={100}
                step={1}
                value={weights[sc.id]}
                onChange={(e) => updateWeight(sc.id, Number(e.target.value))}
                className="w-full h-1.5 accent-[var(--wt-blue-fill)] cursor-pointer"
              />
            </div>
          ))}
        </div>

        <div className="inline-flex rounded-md border border-[var(--wt-border)] overflow-hidden text-[11px]">
          <button
            type="button"
            data-testid="dcf-scenario-view-chart"
            onClick={() => setViewMode('chart')}
            className={`px-2.5 py-1 font-medium flex items-center gap-1 transition-colors ${
              viewMode === 'chart'
                ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Grafik Distribusi
          </button>
          <button
            type="button"
            data-testid="dcf-scenario-view-cards"
            onClick={() => setViewMode('cards')}
            className={`px-2.5 py-1 font-medium border-l border-[var(--wt-border)] flex items-center gap-1 transition-colors ${
              viewMode === 'cards'
                ? 'bg-[var(--wt-blue-fill)]/15 text-[var(--wt-blue)]'
                : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            Kartu Skenario
          </button>
        </div>
      </div>

      {/* Conditional View: SVG Cumulative Probability Chart OR Side-by-Side Cards */}
      {viewMode === 'chart' ? (
        <div className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/60 p-3 space-y-2" data-testid="dcf-scenario-chart-view">
          <div className="flex flex-wrap items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--wt-text)]">
              Kurva Distribusi Probabilitas Kumulatif Skenario (Bull vs Base vs Bear)
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[var(--wt-muted)]">
              {scenarios.map((sc) => (
                <span key={sc.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-sm"
                    style={{ backgroundColor: SCENARIO_COLORS[sc.id].stroke }}
                  />
                  {SCENARIO_COLORS[sc.id].label} ({weights[sc.id].toFixed(0)}%)
                </span>
              ))}
            </div>
          </div>

          <svg
            viewBox={`0 0 ${cW} ${cH}`}
            className="w-full h-[240px] block"
            role="img"
            aria-label="Grafik perbandingan kurva distribusi probabilitas skenario Bull, Base, dan Bear"
          >
            {[0, 0.5, 1].map((f) => {
              const y = cPad.t + cPlotH - f * cPlotH;
              return (
                <g key={f}>
                  <line x1={cPad.l} y1={y} x2={cW - cPad.r} y2={y} stroke="var(--wt-border)" strokeDasharray="2 4" strokeOpacity={0.5} />
                  <text x={cPad.l - 6} y={y + 3} textAnchor="end" fontSize="9" fill="var(--wt-muted)" className="tabular-nums">
                    {Math.round(f * 100)}%
                  </text>
                </g>
              );
            })}

            <line x1={cPad.l} y1={cPad.t + cPlotH} x2={cW - cPad.r} y2={cPad.t + cPlotH} stroke="var(--wt-muted)" strokeWidth={1.1} />
            <line x1={cPad.l} y1={cPad.t + cPlotH} x2={cPad.l} y2={cPad.t} stroke="var(--wt-muted)" strokeWidth={1.1} />

            {/* Render Scenario Curves & Areas */}
            {scenarioCurves.map((curve) => {
              const col = SCENARIO_COLORS[curve.id];
              const pts = curve.points;
              const pathD = pts
                .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${cx(pt.price).toFixed(1)},${cy(pt.y).toFixed(1)}`)
                .join(' ');
              const areaD = `${pathD} L${cx(pts[pts.length - 1].price).toFixed(1)},${(cPad.t + cPlotH).toFixed(1)} L${cx(pts[0].price).toFixed(1)},${(cPad.t + cPlotH).toFixed(1)} Z`;

              return (
                <g key={curve.id}>
                  <path
                    d={areaD}
                    fill={col.fill}
                    style={{ transition: 'd 250ms cubic-bezier(0.22, 1, 0.36, 1), fill 200ms ease' }}
                  />
                  <path
                    d={pathD}
                    fill="none"
                    stroke={col.stroke}
                    strokeWidth={2.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ transition: 'd 250ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                  />
                </g>
              );
            })}

            {/* Reference Line: Market Price */}
            <line x1={marketX} y1={cPad.t} x2={marketX} y2={cPad.t + cPlotH} stroke="#d97706" strokeWidth={1.6} strokeDasharray="4 3" />
            <text x={marketX} y={cPad.t + 12} textAnchor="start" dx={4} fontSize="9" fontWeight="600" fill="#d97706" className="tabular-nums">
              Pasar {fmtCompactRp(inputs.marketPrice)}
            </text>

            {/* Reference Line: Expected Value E[V] */}
            {expectedPrice !== null && (
              <g style={{ transition: 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
                <line
                  x1={expectedX}
                  y1={cPad.t}
                  x2={expectedX}
                  y2={cPad.t + cPlotH}
                  stroke="#38bdf8"
                  strokeWidth={1.8}
                  style={{ transition: 'x1 250ms cubic-bezier(0.22, 1, 0.36, 1), x2 250ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                />
                <text
                  x={expectedX}
                  y={cPad.t - 6}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="700"
                  fill="#38bdf8"
                  className="tabular-nums"
                  style={{ transition: 'x 250ms cubic-bezier(0.22, 1, 0.36, 1)' }}
                >
                  E[V] {fmtCompactRp(expectedPrice)}
                </text>
              </g>
            )}

            {/* X-Axis Ticks */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const p = minPrice + f * priceSpan;
              return (
                <text key={f} x={cPad.l + f * cPlotW} y={cH - 14} textAnchor="middle" fontSize="9" fill="var(--wt-muted)" className="tabular-nums">
                  {fmtCompactRp(p)}
                </text>
              );
            })}
            <text x={cPad.l + cPlotW / 2} y={cH - 3} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="var(--wt-text)">
              Rentang Estimasi Nilai Wajar per Lembar (Rp)
            </text>
          </svg>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {scenarios.map((sc: DcfScenarioDefinition) => {
            const up = sc.output.upsidePct;
            const upTone =
              up === null
                ? 'text-[var(--wt-text)]'
                : up >= 15
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : up >= 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-600 dark:text-rose-400';

            return (
              <div
                key={sc.id}
                className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)]/60 p-3 space-y-2.5 flex flex-col justify-between"
                data-testid={`dcf-scenario-card-${sc.id}`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${sc.badgeTone}`}>
                      {sc.label} ({weights[sc.id].toFixed(0)}%)
                    </span>
                    <span className="text-[10px] text-[var(--wt-muted)] tabular-nums">
                      Market {fmtRp(inputs.marketPrice)}
                    </span>
                  </div>

                  {/* Intrinsic Price & Upside */}
                  <div className="p-2.5 rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/30 space-y-0.5">
                    <div className="text-[10px] text-[var(--wt-muted)]">Nilai Wajar / Lembar</div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[16px] font-bold text-[var(--wt-blue)] tabular-nums">
                        {fmtRp(sc.output.intrinsicPrice)}
                      </span>
                      <span className={`text-[12px] font-semibold tabular-nums ${upTone}`}>
                        {up === null ? '—' : `${up >= 0 ? '+' : ''}${up.toFixed(1)}%`}
                      </span>
                    </div>
                  </div>

                  {/* Parameter Assumptions */}
                  <div className="grid grid-cols-3 gap-1 text-[11px] tabular-nums text-center">
                    <div className="p-1.5 rounded bg-[var(--wt-elevated)]/20 border border-[var(--wt-border)]/50">
                      <div className="text-[9.5px] text-[var(--wt-muted)]">WACC</div>
                      <div className="font-semibold text-[var(--wt-text)]">{sc.inputs.waccPct.toFixed(2)}%</div>
                    </div>
                    <div className="p-1.5 rounded bg-[var(--wt-elevated)]/20 border border-[var(--wt-border)]/50">
                      <div className="text-[9.5px] text-[var(--wt-muted)]">FCF Growth</div>
                      <div className="font-semibold text-[var(--wt-text)]">{sc.inputs.fcfGrowthPct.toFixed(1)}%</div>
                    </div>
                    <div className="p-1.5 rounded bg-[var(--wt-elevated)]/20 border border-[var(--wt-border)]/50">
                      <div className="text-[9.5px] text-[var(--wt-muted)]">Terminal g</div>
                      <div className="font-semibold text-[var(--wt-text)]">{sc.inputs.terminalGrowthPct.toFixed(2)}%</div>
                    </div>
                  </div>

                  {/* Financial Breakdown */}
                  <div className="space-y-1 text-[11px] tabular-nums pt-0.5">
                    <div className="flex justify-between text-[var(--wt-muted)]">
                      <span>Enterprise Value</span>
                      <span className="font-medium text-[var(--wt-text)]">
                        {sc.output.valid ? fmtRpB(sc.output.enterpriseValueB) : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--wt-muted)]">
                      <span>PV Arus Kas (5 Thn)</span>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        {sc.output.valid ? fmtRpB(sc.output.sumPvFcfB) : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between text-[var(--wt-muted)]">
                      <span>Porsi Terminal Value</span>
                      <span className="font-medium text-amber-600 dark:text-amber-400">
                        {sc.output.valid ? `${sc.output.tvSharePct.toFixed(1)}%` : '—'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Button */}
                <button
                  type="button"
                  data-testid={`dcf-scenario-apply-${sc.id}`}
                  onClick={() => onApplyScenario(sc.inputs)}
                  className="w-full mt-2 py-1.5 px-3 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] hover:bg-[var(--wt-elevated)] text-[11px] font-medium text-[var(--wt-text)] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Terapkan ke Kalkulator</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--wt-blue)]" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Tactical Portfolio MOS Allocation Widget */}
      <DcfPortfolioMosAllocator
        inputs={inputs}
        scenarios={scenarios}
        weights={weights}
        expectedPrice={expectedPrice}
      />

      {/* AI Valuation Analysis Panel */}
      <DcfAiAnalysisPanel
        inputs={inputs}
        scenarios={scenarios}
        weights={weights}
        expectedPrice={expectedPrice}
      />

      {/* Scenario Test Run History Panel with Interactive Scatter Chart */}
      <DcfScenarioHistoryPanel
        currentMarketPrice={inputs.marketPrice}
        onLoadHistory={handleLoadHistory}
      />
    </div>
  );
}
