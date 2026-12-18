import React, { useMemo, useState } from 'react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { exportChartDatasetCSV, getChartThemeTokens } from '../../lib/chartEngine.ts';
import { EChartBox } from '../ui/TerminalPrimitives.tsx';
import { ChartShell } from './ChartShell.tsx';

export interface ComboSeriesInput {
  name: string;
  type: 'bar' | 'line';
  values: Array<number | null>;
  color?: string;
  yAxisIndex?: number;
  areaFill?: boolean;
  smooth?: boolean;
}

export interface FinancialComboChartProps {
  title?: string; subtitle?: string; badgeText?: string;
  categories: string[];
  series: ComboSeriesInput[];
  yAxisLeftLabel?: string; yAxisRightLabel?: string;
  leftFormatter?: (v: number) => string; rightFormatter?: (v: number) => string;
  height?: number; mobileHeight?: number;
  loading?: boolean; error?: string | null; emptyMessage?: string;
  exportFilename?: string; testId?: string;
  onPointClick?: (p: { category: string; seriesName: string; value: number }) => void;
}

export function FinancialComboChart({
  title, subtitle, badgeText, categories, series,
  yAxisLeftLabel, yAxisRightLabel, leftFormatter, rightFormatter,
  height = 320, mobileHeight, loading = false, error = null,
  emptyMessage = 'Belum ada data untuk grafik kombinasi.',
  exportFilename = 'WealthTerminal_ComboChart', testId, onPointClick,
}: FinancialComboChartProps) {
  const { theme } = useTerminal();
  const tokens = useMemo(() => getChartThemeTokens(theme), [theme]);
  const [showLegend, setShowLegend] = useState(series.length > 1);
  const [showGrid, setShowGrid] = useState(true);
  const hasRight = series.some(s => s.yAxisIndex === 1);

  const option = useMemo<EChartsCoreOption>(() => ({
    tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
    legend: showLegend ? { top: 2, left: 0, textStyle: { color: tokens.muted, fontSize: 10.5 } } : undefined,
    grid: { left: 56, right: hasRight ? 52 : 18, top: showLegend ? 34 : 18, bottom: 28 },
    xAxis: { type: 'category', data: categories, axisLine: { lineStyle: { color: tokens.border } }, axisLabel: { color: tokens.muted, fontSize: 10, rotate: categories.length > 10 ? 24 : 0 } },
    yAxis: [
      { type: 'value', name: yAxisLeftLabel, nameTextStyle: { color: tokens.muted, fontSize: 10 }, splitLine: { show: showGrid, lineStyle: { color: tokens.gridLine } }, axisLabel: { color: tokens.muted, fontSize: 10, formatter: (v: number) => leftFormatter ? leftFormatter(v) : String(v) } },
      ...(hasRight ? [{ type: 'value' as const, name: yAxisRightLabel, nameTextStyle: { color: tokens.muted, fontSize: 10 }, splitLine: { show: false }, axisLabel: { color: tokens.muted, fontSize: 10, formatter: (v: number) => rightFormatter ? rightFormatter(v) : String(v) } }] : []),
    ],
    series: series.map((s, idx) => {
      const clr = s.color ?? tokens.palette[idx % tokens.palette.length];
      const base: any = { name: s.name, type: s.type, yAxisIndex: s.yAxisIndex ?? 0, data: s.values, itemStyle: { color: clr } };
      if (s.type === 'bar') { base.barMaxWidth = 28; base.emphasis = { focus: 'series' }; }
      if (s.type === 'line') {
        base.smooth = s.smooth ?? false; base.symbolSize = 5; base.showSymbol = categories.length <= 30;
        base.lineStyle = { width: 2.2, color: clr, shadowBlur: 10, shadowColor: clr };
        if (s.areaFill) base.areaStyle = { opacity: 0.2, color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: clr }, { offset: 1, color: 'rgba(255,122,26,0.02)' }] } };
      }
      return base;
    }),
  }), [categories, series, tokens, showLegend, showGrid, hasRight, yAxisLeftLabel, yAxisRightLabel, leftFormatter, rightFormatter]);

  const insight = useMemo(() => {
    const primary = series[0]; if (!primary) return undefined;
    const vals = primary.values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (vals.length < 2) return undefined;
    const a = vals[0], b = vals[vals.length-1]; if (a === 0) return `${primary.name}: ${b.toLocaleString('id-ID')} (periode terakhir).`;
    const pct = ((b-a)/Math.abs(a))*100; const sign = pct>=0?'+':'';
    return `${primary.name} ${sign}${pct.toFixed(2)}% sepanjang periode (${a.toLocaleString('id-ID')} → ${b.toLocaleString('id-ID')}).`;
  }, [series]);

  return (
    <ChartShell title={title} subtitle={subtitle} insight={insight} badgeText={badgeText} height={height} mobileHeight={mobileHeight}
      loading={loading} error={error} empty={categories.length === 0 || series.length === 0} emptyMessage={emptyMessage}
      showLegendToggle={series.length>1} showLegend={showLegend} onToggleLegend={()=>setShowLegend(v=>!v)}
      showGridToggle showGrid={showGrid} onToggleGrid={()=>setShowGrid(v=>!v)}
      onExportCsv={() => exportChartDatasetCSV(exportFilename, ['Kategori', ...series.map(s=>s.name)], categories.map((c,i)=>[c, ...series.map(s=>s.values[i] ?? '')]))}
      testId={testId}>
      {({ effectiveHeight }) => (
        <EChartBox option={option} height={effectiveHeight} allowFullscreen={false} allowSvgExport exportFilename={exportFilename}
          onChartClick={(p) => { if(!onPointClick) return; const idx = typeof p.dataIndex==='number'?p.dataIndex:-1; const v = typeof p.value==='number'?p.value:Number(p.value); if(idx>=0 && categories[idx] && Number.isFinite(v)) onPointClick({category: categories[idx], seriesName: String(p.seriesName??''), value:v}); }} />
      )}
    </ChartShell>
  );
}
