import React, { useMemo } from 'react';
import type * as echarts from '../../lib/echartsLoader.ts';
import { Panel, MetricCard } from '../../components/ui/TerminalPrimitives.tsx';
import type { EconoSingleStockReport } from '../../lib/econophysicsTypes.ts';
import { EconoEChart, formatNum, getEconoChartPalette, useIsDarkTheme } from './econoUiTypes.ts';

interface Props {
  report: EconoSingleStockReport | null;
}

export function ScalingAndComplexityView({ report }: Props) {
  const isDark = useIsDarkTheme();
  const palette = useMemo(() => getEconoChartPalette(isDark), [isDark]);

  const dfaLogLogOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.scaling.scalingPoints.length === 0) return {};
    const pts = report.scaling.scalingPoints;
    return {
      animation: false,
      grid: { top: 36, right: 20, bottom: 44, left: 54 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      legend: { top: 4, textStyle: { color: palette.muted, fontSize: 11 } },
      xAxis: {
        type: 'value',
        name: 'log10(Skala n Hari)',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      yAxis: {
        type: 'value',
        name: 'log10(F(n))',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'DFA log10(F_DFA(n))',
          type: 'line',
          symbolSize: 6,
          data: pts.map((p) => [p.logScale, p.logFluctuationDfa]),
          lineStyle: { color: palette.primary, width: 2 },
          itemStyle: { color: palette.primary },
        },
        {
          name: 'DMA log10(F_DMA(n))',
          type: 'line',
          symbolSize: 5,
          data: pts.map((p) => [p.logScale, p.logFluctuationDma]),
          lineStyle: { color: palette.secondary, width: 2, type: 'dashed' },
          itemStyle: { color: palette.secondary },
        },
      ],
    };
  }, [report, palette]);

  const mfdfaHqOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.scaling.multifractal.points.length === 0) return {};
    const pts = report.scaling.multifractal.points;
    return {
      animation: false,
      grid: { top: 36, right: 20, bottom: 40, left: 48 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      legend: { top: 4, textStyle: { color: palette.muted, fontSize: 11 } },
      xAxis: {
        type: 'category',
        name: 'Orde q',
        nameLocation: 'middle',
        nameGap: 24,
        data: pts.map((p) => p.q.toString()),
        axisLabel: { color: palette.muted, fontSize: 10 },
        axisLine: { lineStyle: { color: palette.axis } },
      },
      yAxis: {
        type: 'value',
        name: 'h(q)',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'h(q) Seri Aktual',
          type: 'line',
          symbolSize: 6,
          data: pts.map((p) => p.hq),
          lineStyle: { color: palette.primary, width: 2.2 },
          itemStyle: { color: palette.primary },
        },
        {
          name: 'h(q) Shuffled Surrogate',
          type: 'line',
          symbolSize: 5,
          data: pts.map((p) => p.hqSurrogate),
          lineStyle: { color: palette.accent, width: 1.8, type: 'dashed' },
          itemStyle: { color: palette.accent },
        },
      ],
    };
  }, [report, palette]);

  const singularityOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.scaling.multifractal.points.length === 0) return {};
    const pts = [...report.scaling.multifractal.points].sort((a, b) => a.alpha - b.alpha);
    return {
      animation: false,
      grid: { top: 28, right: 20, bottom: 42, left: 48 },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
        formatter: (p: { value?: [number, number] }) => {
          if (!Array.isArray(p.value)) return '';
          return `α: ${p.value[0].toFixed(3)}<br/>f(α): ${p.value[1].toFixed(3)}`;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Eksponen Holder α',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      yAxis: {
        type: 'value',
        name: 'f(α)',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'Spektrum Singularitas f(α)',
          type: 'line',
          smooth: true,
          symbolSize: 6,
          data: pts.map((p) => [p.alpha, p.fAlpha]),
          lineStyle: { color: palette.secondary, width: 2.2 },
          itemStyle: { color: palette.secondary },
        },
      ],
    };
  }, [report, palette]);

  const rollingEntropyOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.scaling.entropy.rollingEntropySeries.length === 0) return {};
    const rows = report.scaling.entropy.rollingEntropySeries;
    return {
      animation: false,
      grid: { top: 36, right: 20, bottom: 38, left: 48 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      legend: { top: 4, textStyle: { color: palette.muted, fontSize: 11 } },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.date),
        axisLabel: { color: palette.muted, fontSize: 10 },
        axisLine: { lineStyle: { color: palette.axis } },
      },
      yAxis: {
        type: 'value',
        name: 'Entropi',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'Permutation Entropy (Norm 0–1)',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.permutationEntropy),
          lineStyle: { color: palette.primary, width: 2 },
        },
        {
          name: 'Shannon Entropy (Normalized)',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.shannonEntropy),
          lineStyle: { color: palette.positive, width: 1.8, type: 'dashed' },
        },
      ],
    };
  }, [report, palette]);

  if (!report) {
    return (
      <Panel title="Scaling, Multifraktal & Entropi">
        <p className="text-xs text-[var(--wt-muted)]">Pilih saham BEI pada bilah atas untuk menjalankan analisis scaling dan kompleksitas.</p>
      </Panel>
    );
  }

  const sc = report.scaling;

  return (
    <div className="space-y-4">
      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Hurst Konsensus (DFA / DMA / R-S)"
          value={
            sc.hurstConsensus !== null
              ? `${sc.hurstConsensus.toFixed(3)} ± ${sc.hurstUncertaintyBand?.toFixed(3) ?? '0.000'}`
              : 'NOT AVAILABLE'
          }
          sub={`${sc.hurstInterpretation} · DFA ${formatNum(sc.hurstDfa, 3)} · DMA ${formatNum(sc.hurstDma, 3)} · R/S ${formatNum(sc.hurstRs, 3)}`}
        />
        <MetricCard
          label="Lebar Multifraktal Δα"
          value={formatNum(sc.multifractal.spectrumWidthDeltaAlpha, 3)}
          sub={`Shuffled surrogate Δα: ${formatNum(sc.multifractal.surrogateSpectrumWidthDeltaAlpha, 3)} · DFA R²: ${formatNum(sc.dfaR2, 3)}`}
        />
        <MetricCard
          label="Permutation & Shannon Entropy"
          value={`${formatNum(sc.entropy.permutationEntropyOrder3, 3)} / ${formatNum(sc.entropy.shannonEntropyBits, 2, ' bits')}`}
          sub={`Normalized Shannon: ${formatNum(sc.entropy.normalizedShannon, 3)} · Lempel-Ziv: ${formatNum(sc.entropy.lempelZivComplexity, 3)}`}
        />
        <MetricCard
          label="Sample / Approx / Transfer Entropy"
          value={`${formatNum(sc.entropy.sampleEntropy, 3)} / ${formatNum(sc.entropy.approximateEntropy, 3)}`}
          sub={`Transfer Entropy dari IHSG (^JKSE): ${formatNum(sc.entropy.transferEntropyFromBenchmark, 4, ' bits')}`}
        />
      </div>

      {/* DFA/DMA Log-Log Plot + Mandatory Log-Log Explanation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6">
          <Panel
            title="Scaling Law Plot — DFA & DMA (Skala Log-Log)"
            subtitle={`n = ${sc.sampleSize} return harian · Kemiringan kurva log10(F(n)) vs log10(n) adalah estimasi eksponen Hurst H.`}
          >
            <EconoEChart option={dfaLogLogOption} height={300} ariaLabel="Plot log-log Detrended Fluctuation Analysis dan Detrended Moving Average" />
            <div className="mt-2.5 p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[11px] text-[var(--wt-muted)] leading-relaxed">
              <strong className="text-[var(--wt-text)]">Penjelasan Skala Log-Log (Wajib Bagian 13.5):</strong> Sumbu horizontal adalah log10(skala jendela waktu n) dan sumbu vertikal adalah log10(fluktuasi F(n)). Hubungan pangkat F(n) ∝ n^H menjadi garis lurus dengan kemiringan H. Nilai H ≈ 0,50 menyerupai random walk; H &gt; 0,50 mengindikasikan persistensi statistik; H &lt; 0,50 mengindikasikan anti-persistensi. Ini bukan bukti kepastian prediktabilitas arah harga.
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-6">
          <Panel
            title="MF-DFA — Generalized Hurst h(q) vs Shuffled Surrogate"
            subtitle={sc.multifractal.longRangeShareNote}
          >
            <EconoEChart option={mfdfaHqOption} height={300} ariaLabel="Kurva Generalized Hurst h(q) dibanding surrogate teracak" />
            <div className="mt-2.5 text-[11px] text-[var(--wt-muted)] leading-relaxed">
              Kurva h(q) yang menurun terhadap q mengindikasikan struktur multifraktal. Membandingkannya dengan seri surrogate teracak (seeded) memisahkan kontribusi ekor berat (fat tails) dari korelasi memori jangka panjang.
            </div>
          </Panel>
        </div>
      </div>

      {/* Singularity Spectrum + Rolling Entropy */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5">
          <Panel
            title="Spektrum Singularitas Multifraktal f(α)"
            subtitle={`Lebar spektrum Δα = ${formatNum(sc.multifractal.spectrumWidthDeltaAlpha, 3)} · Surrogate Δα = ${formatNum(sc.multifractal.surrogateSpectrumWidthDeltaAlpha, 3)}`}
          >
            <EconoEChart option={singularityOption} height={280} ariaLabel="Spektrum singularitas multifraktal f alpha" />
          </Panel>
        </div>

        <div className="xl:col-span-7">
          <Panel
            title="Dinamika Entropi Bergulir (Rolling Permutation & Shannon Entropy)"
            subtitle="Penurunan entropi mengindikasikan keteraturan pola sementara; peningkatan mendekati 1 menandakan kompleksitas tinggi / mendekati acak."
          >
            <EconoEChart option={rollingEntropyOption} height={280} ariaLabel="Seri waktu rolling permutation entropy dan shannon entropy" />
          </Panel>
        </div>
      </div>

      {/* Sample Window Sensitivity & Scientific Caveats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6">
          <Panel
            title="Sensitivitas Estimasi Terhadap Panjang Sampel"
            subtitle="Menguji stabilitas Hurst DFA dan Permutation Entropy pada horizon 60D, 120D, dan seri penuh."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                    <th className="py-2 pr-3">Jendela Sampel</th>
                    <th className="py-2 px-2 text-right">Bar</th>
                    <th className="py-2 px-2 text-right">Hurst DFA</th>
                    <th className="py-2 pl-2 text-right">Permutation Entropy</th>
                  </tr>
                </thead>
                <tbody className="font-mono tabular-nums divide-y divide-[var(--wt-border)]">
                  {sc.sensitivityAcrossWindows.map((w) => (
                    <tr key={w.windowLabel}>
                      <td className="py-2 pr-3 font-sans font-medium text-[var(--wt-text)]">{w.windowLabel}</td>
                      <td className="py-2 px-2 text-right">{w.bars}</td>
                      <td className="py-2 px-2 text-right">{formatNum(w.hurstDfa, 3)}</td>
                      <td className="py-2 pl-2 text-right">{formatNum(w.permutationEntropy, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-6">
          <Panel
            title="Batasan Metodologis & Ketidakpastian Scaling"
            subtitle="Kejujuran ilmiah wajib pada interpretasi Hurst, MF-DFA, dan entropi."
          >
            <ul className="space-y-1.5 text-xs text-[var(--wt-muted)] leading-relaxed">
              {sc.caveats.map((c, idx) => (
                <li key={idx}>• {c}</li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
