import React, { useMemo, useState } from 'react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { exportChartDatasetCSV, getChartThemeTokens } from '../../lib/chartEngine.ts';
import { EChartBox } from '../ui/TerminalPrimitives.tsx';
import { ChartShell } from './ChartShell.tsx';

export interface RadarIndicator { name: string; max: number; }
export interface RadarSeriesInput { name: string; values: number[]; color?: string; areaFill?: boolean; }

export interface FinancialRadarChartProps {
  title?: string; subtitle?: string; badgeText?: string;
  indicators: RadarIndicator[];
  series: RadarSeriesInput[];
  height?: number; mobileHeight?: number;
  loading?: boolean; error?: string | null; emptyMessage?: string;
  exportFilename?: string; testId?: string;
}

export function FinancialRadarChart({
  title, subtitle, badgeText, indicators, series,
  height = 320, mobileHeight, loading = false, error = null,
  emptyMessage = 'Belum ada data indikator untuk radar.',
  exportFilename = 'WealthTerminal_RadarChart', testId,
}: FinancialRadarChartProps) {
  const { theme } = useTerminal();
  const tokens = useMemo(() => getChartThemeTokens(theme), [theme]);
  const [showLegend, setShowLegend] = useState(series.length > 1);

  const option = useMemo<EChartsCoreOption>(() => ({
    tooltip: { trigger: 'item' },
    legend: showLegend ? { top: 2, left: 0, textStyle: { color: tokens.muted, fontSize: 10.5 } } : undefined,
    radar: {
      indicator: indicators.map((i) => ({ name: i.name, max: i.max })),
      axisName: { color: tokens.muted, fontSize: 10 },
      splitLine: { lineStyle: { color: tokens.gridLine } },
      splitArea: { areaStyle: { color: [ 'transparent', theme === 'dark' ? 'rgba(255,178,36,0.03)' : 'rgba(217,119,6,0.03)' ] } },
      axisLine: { lineStyle: { color: tokens.border } },
    },
    series: [{
      type: 'radar',
      data: series.map((s, idx) => {
        const clr = s.color ?? tokens.palette[idx % tokens.palette.length];
        return {
          name: s.name, value: s.values,
          lineStyle: { color: clr, width: 2, shadowBlur: 10, shadowColor: clr },
          itemStyle: { color: clr },
          areaStyle: s.areaFill ? { color: clr, opacity: 0.18 } : undefined,
          symbol: 'circle', symbolSize: 4,
        };
      }),
    }],
  }), [indicators, series, tokens, showLegend, theme]);

  const insight = useMemo(() => {
    if (!series.length || !indicators.length) return undefined;
    const s = series[0];
    let maxI = 0; for (let i=1;i<s.values.length;i++) if ((s.values[i]??0) > (s.values[maxI]??0)) maxI=i;
    return `${s.name}: kekuatan tertinggi pada ${indicators[maxI]?.name ?? '-'} (${s.values[maxI] ?? 0}).`;
  }, [series, indicators]);

  return (
    <ChartShell title={title} subtitle={subtitle} insight={insight} badgeText={badgeText} height={height} mobileHeight={mobileHeight}
      loading={loading} error={error} empty={indicators.length === 0 || series.length === 0} emptyMessage={emptyMessage}
      showLegendToggle={series.length>1} showLegend={showLegend} onToggleLegend={()=>setShowLegend(v=>!v)}
      onExportCsv={() => {
        const headers = ['Indikator', ...series.map(s=>s.name)];
        const rows = indicators.map((ind, i) => [ind.name, ...series.map(s=>s.values[i] ?? '')]);
        exportChartDatasetCSV(exportFilename, headers, rows);
      }} testId={testId}>
      {({ effectiveHeight }) => <EChartBox option={option} height={effectiveHeight} allowFullscreen={false} allowSvgExport exportFilename={exportFilename} />}
    </ChartShell>
  );
}
