import React, { useMemo } from 'react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { getChartThemeTokens } from '../../lib/chartEngine.ts';
import { EChartBox } from '../ui/TerminalPrimitives.tsx';
import type { WnieSpec } from '../../lib/wnie/types.ts';

/**
 * Modern animated chart for WNIE narrative data.
 * Picks the best visual from real spec data (series -> trend, comparisons -> bars,
 * else metric magnitudes). No fabricated values.
 */
export function NarrativeMetricChart({ spec, height = 260 }: { spec: WnieSpec; height?: number }) {
  const { theme } = useTerminal();
  const tokens = useMemo(() => getChartThemeTokens(theme), [theme]);

  const option = useMemo<EChartsCoreOption | null>(() => {
    const usable = spec.metrics.filter((m) => typeof m.value === 'number' && Number.isFinite(m.value as number));

    // 1) Trend / composition series -> animated area-line
    if (spec.series && spec.series.length >= 2) {
      const labels = spec.series.map((p) => p.label);
      const values = spec.series.map((p) => p.value);
      return {
        tooltip: { trigger: 'axis' },
        grid: { left: 48, right: 18, top: 24, bottom: 28 },
        xAxis: { type: 'category', data: labels, axisLabel: { color: tokens.muted, fontSize: 10 }, axisLine: { lineStyle: { color: tokens.border } } },
        yAxis: { type: 'value', axisLabel: { color: tokens.muted, fontSize: 10 }, splitLine: { lineStyle: { color: tokens.gridLine } } },
        series: [{
          name: spec.title, type: 'line', data: values, smooth: true, symbol: 'circle', symbolSize: 7, showSymbol: true,
          lineStyle: { width: 3, color: tokens.primary, shadowBlur: 14, shadowColor: tokens.primary },
          itemStyle: { color: tokens.primary, borderColor: tokens.warning, borderWidth: 2 },
          areaStyle: { opacity: 0.28, color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: tokens.primary }, { offset: 1, color: 'rgba(255,122,26,0.02)' }] } },
          markPoint: {
            symbolSize: 44,
            data: [
              { type: 'max', name: 'Puncak' },
              { type: 'min', name: 'Terendah' },
            ],
            label: { fontSize: 9, fontWeight: 700 },
          },
        }],
      };
    }

    // 2) Comparisons -> animated grouped bars (current vs comparison)
    const withCmp = usable.filter((m) => m.comparison && typeof m.comparison.value === 'number' && Number.isFinite(m.comparison.value as number));
    if (withCmp.length >= 1) {
      const labels = withCmp.map((m) => m.label);
      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: { top: 0, textStyle: { color: tokens.muted, fontSize: 10 } },
        grid: { left: 48, right: 16, top: 30, bottom: 28 },
        xAxis: { type: 'category', data: labels, axisLabel: { color: tokens.muted, fontSize: 10, interval: 0, rotate: labels.length > 4 ? 18 : 0 }, axisLine: { lineStyle: { color: tokens.border } } },
        yAxis: { type: 'value', axisLabel: { color: tokens.muted, fontSize: 10 }, splitLine: { lineStyle: { color: tokens.gridLine } } },
        series: [
          { name: withCmp[0].comparison?.label ?? 'Pembanding', type: 'bar', data: withCmp.map((m) => m.comparison?.value ?? null), itemStyle: { color: tokens.muted, borderRadius: [4,4,0,0] }, barMaxWidth: 26 },
          { name: spec.periodLabel, type: 'bar', data: withCmp.map((m) => m.value), itemStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: tokens.primary }, { offset: 1, color: tokens.warning }] }, borderRadius: [6,6,0,0], shadowBlur: 10, shadowColor: 'rgba(255,154,31,0.35)' }, barMaxWidth: 26 },
        ],
      };
    }

    // 3) Fallback: metric magnitudes as animated horizontal bars
    if (usable.length >= 2) {
      const sorted = [...usable].sort((a,b) => Math.abs((b.value as number)) - Math.abs((a.value as number))).slice(0, 8);
      const labels = sorted.map((m) => m.label).reverse();
      const values = sorted.map((m) => m.value as number).reverse();
      return {
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { left: 110, right: 24, top: 12, bottom: 20 },
        xAxis: { type: 'value', axisLabel: { color: tokens.muted, fontSize: 10 }, splitLine: { lineStyle: { color: tokens.gridLine } } },
        yAxis: { type: 'category', data: labels, axisLabel: { color: tokens.muted, fontSize: 10, width: 100, overflow: 'truncate' }, axisLine: { lineStyle: { color: tokens.border } } },
        series: [{
          type: 'bar', data: values, barMaxWidth: 18,
          itemStyle: { borderRadius: [0,6,6,0], color: { type: 'linear', x: 0, y: 0, x2: 1, y2: 0, colorStops: [{ offset: 0, color: tokens.warning }, { offset: 1, color: tokens.primary }] }, shadowBlur: 8, shadowColor: 'rgba(255,154,31,0.3)' },
          label: { show: true, position: 'right', color: tokens.text, fontSize: 10, formatter: (p: any) => Number(p.value).toLocaleString('id-ID') },
        }],
      };
    }

    return null;
  }, [spec, tokens]);

  if (!option) return null;

  return (
    <div data-testid="wnie-narrative-chart" className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-surface)] p-2">
      <div className="flex items-center justify-between gap-2 px-1 pb-1">
        <div className="text-[11px] font-semibold text-[var(--wt-text)]">Visualisasi Naratif (Animasi)</div>
        <div className="text-[10px] text-[var(--wt-muted)] font-mono">{spec.periodLabel}</div>
      </div>
      <EChartBox option={option} height={height} allowFullscreen={false} allowSvgExport exportFilename={`WNIE_NarrativeChart_${spec.periodLabel}`} />
    </div>
  );
}
