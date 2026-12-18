import React, { useMemo, useState } from 'react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { exportChartDatasetCSV, getChartThemeTokens } from '../../lib/chartEngine.ts';
import { EChartBox } from '../ui/TerminalPrimitives.tsx';
import { ChartShell } from './ChartShell.tsx';

export interface DonutSliceInput { name: string; value: number; color?: string; }

export interface FinancialDonutChartProps {
  title?: string; subtitle?: string; badgeText?: string;
  slices: DonutSliceInput[];
  centerLabel?: string; centerValue?: string;
  innerRadius?: string; outerRadius?: string;
  height?: number; mobileHeight?: number;
  loading?: boolean; error?: string | null; emptyMessage?: string;
  exportFilename?: string; testId?: string;
  onSliceClick?: (p: { name: string; value: number; percent: number }) => void;
}

export function FinancialDonutChart({
  title, subtitle, badgeText, slices, centerLabel, centerValue,
  innerRadius = '58%', outerRadius = '82%',
  height = 300, mobileHeight, loading = false, error = null,
  emptyMessage = 'Belum ada data komposisi untuk ditampilkan.',
  exportFilename = 'WealthTerminal_DonutChart', testId, onSliceClick,
}: FinancialDonutChartProps) {
  const { theme } = useTerminal();
  const tokens = useMemo(() => getChartThemeTokens(theme), [theme]);
  const [showLegend, setShowLegend] = useState(true);
  const total = useMemo(() => slices.reduce((s, x) => s + (Number.isFinite(x.value) ? x.value : 0), 0), [slices]);

  const option = useMemo<EChartsCoreOption>(() => ({
    tooltip: { trigger: 'item', formatter: (p: any) => `${p.name}: ${Number(p.value).toLocaleString('id-ID')} (${p.percent}%)` },
    legend: showLegend ? { bottom: 0, left: 'center', textStyle: { color: tokens.muted, fontSize: 10.5 }, itemWidth: 10, itemHeight: 10 } : undefined,
    series: [{
      type: 'pie', radius: [innerRadius, outerRadius], center: ['50%', showLegend ? '45%' : '50%'],
      avoidLabelOverlap: true, padAngle: 2, itemStyle: { borderRadius: 6, borderColor: tokens.panel, borderWidth: 2 },
      label: { show: false },
      emphasis: { scale: true, scaleSize: 6, label: { show: true, fontSize: 12, fontWeight: 700, color: tokens.text } },
      labelLine: { show: false },
      data: slices.map((s, i) => ({ name: s.name, value: s.value, itemStyle: { color: s.color ?? tokens.palette[i % tokens.palette.length] } })),
    }],
    graphic: centerValue ? [
      { type: 'text', left: 'center', top: showLegend ? '40%' : '45%', style: { text: centerValue, fill: tokens.text, fontSize: 20, fontWeight: 700, fontFamily: 'IBM Plex Mono, monospace', textAlign: 'center' } },
      { type: 'text', left: 'center', top: showLegend ? '48%' : '54%', style: { text: centerLabel ?? '', fill: tokens.muted, fontSize: 10, fontFamily: 'Inter, sans-serif', textAlign: 'center' } },
    ] : undefined,
  }), [slices, tokens, showLegend, innerRadius, outerRadius, centerLabel, centerValue]);

  const insight = useMemo(() => {
    if (!slices.length || total <= 0) return undefined;
    const top = [...slices].sort((a,b)=>b.value-a.value)[0];
    return `Komposisi terbesar: ${top.name} (${((top.value/total)*100).toFixed(1)}% dari total ${total.toLocaleString('id-ID')}).`;
  }, [slices, total]);

  return (
    <ChartShell title={title} subtitle={subtitle} insight={insight} badgeText={badgeText} height={height} mobileHeight={mobileHeight}
      loading={loading} error={error} empty={slices.length === 0 || total <= 0} emptyMessage={emptyMessage}
      showLegendToggle showLegend={showLegend} onToggleLegend={() => setShowLegend(v=>!v)}
      onExportCsv={() => exportChartDatasetCSV(exportFilename, ['Nama','Nilai','Persen'], slices.map(s => [s.name, s.value, total>0?((s.value/total)*100).toFixed(2)+'%':'0%']))}
      testId={testId}>
      {({ effectiveHeight }) => (
        <EChartBox option={option} height={effectiveHeight} allowFullscreen={false} allowSvgExport exportFilename={exportFilename}
          onChartClick={(p) => { if(!onSliceClick) return; const name=String(p.name??''); const value=Number(p.value??0); const percent=Number((p as any).percent??0); if(name) onSliceClick({name,value,percent}); }} />
      )}
    </ChartShell>
  );
}
