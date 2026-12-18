import React, { useMemo } from 'react';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { getChartThemeTokens } from '../../lib/chartEngine.ts';
import { EChartBox } from '../ui/TerminalPrimitives.tsx';
import { ChartShell } from './ChartShell.tsx';

export interface FinancialGaugeChartProps {
  title?: string; subtitle?: string; badgeText?: string;
  value: number; min?: number; max?: number;
  label?: string; unit?: string;
  thresholds?: Array<{ value: number; color: string }>; // cumulative fractions 0..1
  height?: number; mobileHeight?: number;
  loading?: boolean; error?: string | null; emptyMessage?: string;
  exportFilename?: string; testId?: string;
}

export function FinancialGaugeChart({
  title, subtitle, badgeText, value, min = 0, max = 100, label = 'Skor', unit = '',
  thresholds,
  height = 280, mobileHeight, loading = false, error = null,
  emptyMessage = 'Belum ada data gauge.',
  exportFilename = 'WealthTerminal_GaugeChart', testId,
}: FinancialGaugeChartProps) {
  const { theme } = useTerminal();
  const tokens = useMemo(() => getChartThemeTokens(theme), [theme]);

  const option = useMemo<EChartsCoreOption>(() => {
    const axisColor = thresholds ?? [
      [0.33, '#DC4A4A'],
      [0.66, '#FF9A1F'],
      [1, '#2FBF8F'],
    ];
    return {
      series: [{
        type: 'gauge', min, max,
        radius: '92%', center: ['50%', '58%'],
        startAngle: 210, endAngle: -30,
        splitNumber: 5,
        axisLine: { lineStyle: { width: 12, color: axisColor as any, shadowBlur: 10, shadowColor: 'rgba(255,154,31,0.25)' } },
        pointer: { length: '62%', width: 5, itemStyle: { color: tokens.primary, shadowBlur: 8, shadowColor: 'rgba(255,154,31,0.45)' } },
        anchor: { show: true, size: 14, itemStyle: { color: tokens.primary, borderColor: tokens.warning, borderWidth: 2, shadowBlur: 10, shadowColor: 'rgba(255,154,31,0.5)' } },
        axisTick: { distance: -12, length: 4, lineStyle: { color: tokens.muted } },
        splitLine: { distance: -14, length: 10, lineStyle: { color: tokens.muted, width: 1.5 } },
        axisLabel: { distance: -22, color: tokens.muted, fontSize: 10 },
        title: { offsetCenter: [0, '72%'], color: tokens.muted, fontSize: 11 },
        detail: {
          valueAnimation: true, offsetCenter: [0, '44%'],
          formatter: (v: number) => `${Number(v).toLocaleString('id-ID')}${unit}`,
          color: tokens.text, fontSize: 22, fontWeight: 700, fontFamily: 'IBM Plex Mono, monospace',
        },
        data: [{ value, name: label }],
      }],
    };
  }, [value, min, max, label, unit, thresholds, tokens]);

  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
  const insight = `Nilai ${label}: ${value.toLocaleString('id-ID')}${unit} (${pct.toFixed(1)}% dari rentang ${min}-${max}).`;

  return (
    <ChartShell title={title} subtitle={subtitle} insight={insight} badgeText={badgeText} height={height} mobileHeight={mobileHeight}
      loading={loading} error={error} empty={!Number.isFinite(value)} emptyMessage={emptyMessage} testId={testId}>
      {({ effectiveHeight }) => <EChartBox option={option} height={effectiveHeight} allowFullscreen={false} allowSvgExport exportFilename={exportFilename} />}
    </ChartShell>
  );
}
