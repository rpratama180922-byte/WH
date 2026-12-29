import React, { useMemo } from 'react';
import type * as echarts from '../../lib/echartsLoader.ts';
import { RefreshCw } from 'lucide-react';
import { Panel, MetricCard } from '../../components/ui/TerminalPrimitives.tsx';
import type {
  EconoCorrMethod,
  EconoCorrelationRmtNetworkResult,
} from '../../lib/econophysicsTypes.ts';
import { EconoEChart, getEconoChartPalette, useIsDarkTheme } from './econoUiTypes.ts';

interface Props {
  result: EconoCorrelationRmtNetworkResult | null;
  loading: boolean;
  universeSize: number;
  corrMethod: EconoCorrMethod;
  edgeThreshold: number;
  rollingWindow: number;
  onChangeParams: (next: {
    universeSize?: number;
    corrMethod?: EconoCorrMethod;
    edgeThreshold?: number;
    rollingWindow?: number;
  }) => void;
  onRun: () => void;
}

export function CorrelationRmtNetworkView({
  result,
  loading,
  universeSize,
  corrMethod,
  edgeThreshold,
  rollingWindow,
  onChangeParams,
  onRun,
}: Props) {
  const isDark = useIsDarkTheme();
  const palette = useMemo(() => getEconoChartPalette(isDark), [isDark]);

  const heatmapOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result) return {};
    const data: Array<[number, number, number]> = [];
    for (let i = 0; i < result.tickers.length; i++) {
      for (let j = 0; j < result.tickers.length; j++) {
        data.push([j, i, Number((result.correlationMatrix[i]?.[j] ?? 0).toFixed(2))]);
      }
    }
    return {
      animation: false,
      grid: { top: 14, right: 64, bottom: 56, left: 56 },
      tooltip: {
        position: 'top',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
        formatter: (p: { value?: [number, number, number] }) => {
          if (!Array.isArray(p.value)) return '';
          const [col, row, val] = p.value;
          return `${result.tickers[row]} ↔ ${result.tickers[col]}<br/>${result.corrMethod}: <b>${val.toFixed(2)}</b>`;
        },
      },
      xAxis: {
        type: 'category',
        data: result.tickers,
        axisLabel: { color: palette.muted, fontSize: 10, rotate: 45 },
      },
      yAxis: {
        type: 'category',
        data: result.tickers,
        axisLabel: { color: palette.muted, fontSize: 10 },
      },
      visualMap: {
        min: -0.5,
        max: 1,
        calculable: false,
        orient: 'vertical',
        right: 6,
        top: 'center',
        itemHeight: 150,
        textStyle: { color: palette.muted, fontSize: 10 },
        inRange: {
          color: isDark
            ? ['#991B1B', '#1E293B', '#0284C7', '#38BDF8']
            : ['#DC2626', '#F1F5F9', '#38BDF8', '#0369A1'],
        },
      },
      series: [
        {
          name: 'Korelasi',
          type: 'heatmap',
          data,
          emphasis: { itemStyle: { borderColor: palette.accent, borderWidth: 1 } },
        },
      ],
    };
  }, [result, palette, isDark]);

  const rmtSpectrumOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result) return {};
    const spec = result.rmt.eigenSpectrum;
    return {
      animation: false,
      grid: { top: 36, right: 20, bottom: 38, left: 48 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: spec.map((s) => `λ${s.index}`),
        axisLabel: { color: palette.muted, fontSize: 10 },
      },
      yAxis: {
        type: 'value',
        name: 'Eigenvalue λ',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'Eigenvalue Empiris',
          type: 'bar',
          data: spec.map((s) => ({
            value: s.eigenvalue,
            itemStyle: {
              color:
                s.classification === 'MARKET_MODE'
                  ? palette.danger
                  : s.classification === 'SECTOR_MODE'
                  ? palette.accent
                  : palette.primary,
            },
          })),
          markLine: {
            silent: true,
            symbol: 'none',
            label: { color: palette.text, fontSize: 10, formatter: `MP λ+ = ${result.rmt.lambdaMaxMp.toFixed(2)}` },
            lineStyle: { color: palette.danger, type: 'dashed', width: 1.5 },
            data: [{ yAxis: result.rmt.lambdaMaxMp }],
          },
        },
      ],
    };
  }, [result, palette]);

  const mpDensityOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result) return {};
    const curve = result.rmt.mpDensityCurve;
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
        data: curve.map((c) => c.lambda.toFixed(2)),
        axisLabel: { color: palette.muted, fontSize: 10, interval: 3 },
      },
      yAxis: {
        type: 'value',
        name: 'Densitas',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'Densitas Empiris Eigenvalue',
          type: 'bar',
          data: curve.map((c) => c.empiricalDensity),
          itemStyle: { color: palette.primary, opacity: 0.65 },
        },
        {
          name: 'Hukum Marchenko-Pastur (Noise)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: curve.map((c) => c.theoreticalDensity),
          lineStyle: { color: palette.danger, width: 2 },
        },
      ],
    };
  }, [result, palette]);

  const networkGraphOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result) return {};
    const communities = Array.from(new Set(result.network.nodes.map((n) => n.communityLabel)));
    return {
      animation: false,
      tooltip: {
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      legend: {
        top: 2,
        textStyle: { color: palette.muted, fontSize: 10 },
        data: communities,
      },
      series: [
        {
          type: 'graph',
          layout: 'force',
          roam: true,
          draggable: true,
          force: {
            repulsion: 220,
            edgeLength: [55, 130],
            gravity: 0.12,
          },
          categories: communities.map((name, idx) => ({
            name,
            itemStyle: { color: palette.communities[idx % palette.communities.length] },
          })),
          nodes: result.network.nodes.map((n) => ({
            id: n.ticker,
            name: n.ticker,
            category: communities.indexOf(n.communityLabel),
            symbolSize: Math.max(18, Math.min(42, 16 + n.eigenvectorCentrality * 44)),
            value: `Sektor: ${n.sector} · Degree: ${n.degree} · Eigenvector: ${n.eigenvectorCentrality.toFixed(3)} · Betweenness: ${n.betweennessCentrality.toFixed(3)}`,
            label: { show: true, fontSize: 10, color: palette.text },
          })),
          links: result.network.edges.map((e) => ({
            source: e.source,
            target: e.target,
            value: e.weight,
            lineStyle: {
              width: Math.max(1, e.weight * 3.2),
              opacity: Math.max(0.25, Math.min(0.85, e.weight)),
              color: palette.axis,
            },
          })),
          emphasis: { focus: 'adjacency' },
        },
      ],
    };
  }, [result, palette]);

  const stabilityOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!result || result.network.dynamicStabilitySeries.length === 0) return {};
    const rows = result.network.dynamicStabilitySeries;
    return {
      animation: false,
      grid: { top: 36, right: 48, bottom: 38, left: 48 },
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
      },
      yAxis: [
        {
          type: 'value',
          name: 'Corr / Density',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: palette.grid } },
        },
        {
          type: 'value',
          name: 'λ_max',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Rata-rata Korelasi',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.avgCorr),
          lineStyle: { color: palette.primary, width: 2 },
        },
        {
          name: 'Network Density',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.density),
          lineStyle: { color: palette.positive, width: 1.8, type: 'dashed' },
        },
        {
          name: 'Eigenvalue Terbesar λ_max',
          type: 'line',
          yAxisIndex: 1,
          showSymbol: false,
          data: rows.map((r) => r.maxEigenvalue),
          lineStyle: { color: palette.danger, width: 1.8 },
        },
      ],
    };
  }, [result, palette]);

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <Panel
        title="Konfigurasi Analisis Korelasi, Random Matrix Theory & Jaringan Saham"
        subtitle="Seluruh saham disinkronkan pada tanggal perdagangan yang sama sebelum estimasi korelasi dan spektrum eigenvalue."
      >
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Ukuran Universe (Saham BEI)</span>
            <select
              value={universeSize}
              onChange={(e) => onChangeParams({ universeSize: Number(e.target.value) })}
              className="h-8 px-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
            >
              {[8, 12, 16, 20, 24].map((n) => (
                <option key={n} value={n}>{n} emiten likuid</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Metode Korelasi</span>
            <select
              value={corrMethod}
              onChange={(e) => onChangeParams({ corrMethod: e.target.value as EconoCorrMethod })}
              className="h-8 px-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
            >
              <option value="PEARSON">PEARSON (Linear)</option>
              <option value="SPEARMAN">SPEARMAN (Rank)</option>
              <option value="KENDALL">KENDALL (Concordance)</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Edge Threshold (ρ ≥ {edgeThreshold.toFixed(2)})</span>
            <input
              type="range"
              min={0.15}
              max={0.7}
              step={0.05}
              value={edgeThreshold}
              onChange={(e) => onChangeParams({ edgeThreshold: Number(e.target.value) })}
              className="w-36 accent-[#0284C7]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Rolling Window</span>
            <select
              value={rollingWindow}
              onChange={(e) => onChangeParams({ rollingWindow: Number(e.target.value) })}
              className="h-8 px-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
            >
              {[30, 45, 60, 90].map((w) => (
                <option key={w} value={w}>{w} hari</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={onRun}
            disabled={loading}
            className="wt-btn-primary !h-8 !px-3.5 text-xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{loading ? 'Menghitung RMT...' : 'Jalankan Analisis RMT & Jaringan'}</span>
          </button>
        </div>
      </Panel>

      {!result ? (
        <Panel title="Data RMT & Jaringan Belum Dimuat">
          <p className="text-xs text-[var(--wt-muted)]">Klik &ldquo;Jalankan Analisis RMT &amp; Jaringan&rdquo; untuk menghitung matriks korelasi, spektrum Marchenko-Pastur, dan graf saham BEI.</p>
        </Panel>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <MetricCard
              label="Mode di Atas Marchenko-Pastur"
              value={`${result.rmt.eigenvaluesAboveMp} mode`}
              sub={`Batas MP [λ-=${result.rmt.lambdaMinMp.toFixed(2)}, λ+=${result.rmt.lambdaMaxMp.toFixed(2)}] · Q=N/T=${result.rmt.qRatioNOverT.toFixed(3)}`}
            />
            <MetricCard
              label="Market / Sector / Noise Varians"
              value={`${result.rmt.marketModeVariancePct.toFixed(1)}% / ${result.rmt.sectorModesVariancePct.toFixed(1)}%`}
              sub={`Noise Bulk: ${result.rmt.noiseBulkVariancePct.toFixed(1)}% · ${result.universeCount} saham × ${result.syncedObservations} hari`}
            />
            <MetricCard
              label="Topologi Jaringan Saham"
              value={`${result.network.edgeCount} edge · ρ≥${result.edgeThreshold.toFixed(2)}`}
              sub={`Density ${result.network.networkDensity.toFixed(3)} · Clustering ${result.network.avgClusteringCoefficient.toFixed(3)} · Modularity ${result.network.modularity.toFixed(3)}`}
            />
            <MetricCard
              label="Deteksi Komunitas & Herding"
              value={`${result.network.communityCount} komunitas`}
              sub={`CSAD Herding: ${result.herding.evidenceStatus} (γ₂=${result.herding.herdingGamma2Coeff.toFixed(3)})`}
            />
          </div>

          {/* Heatmap + RMT Spectrum */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-6">
              <Panel
                title={`Correlation Matrix Heatmap (${result.corrMethod})`}
                subtitle={`Periode sinkron ${result.periodStart} s.d. ${result.periodEnd} (${result.syncedObservations} hari). Korelasi tinggi bukan bukti kausalitas.`}
              >
                <EconoEChart option={heatmapOption} height={360} ariaLabel="Heatmap matriks korelasi lintas saham BEI" />
              </Panel>
            </div>
            <div className="xl:col-span-6 space-y-4">
              <Panel
                title="Random Matrix Theory — Spektrum Eigenvalue vs Batas λ+"
                subtitle="Merah: Market Mode · Oranye: Sector/Cluster Modes · Biru: Noise Bulk dalam batas Marchenko-Pastur."
              >
                <EconoEChart option={rmtSpectrumOption} height={165} ariaLabel="Spektrum eigenvalue matriks korelasi terhadap batas Marchenko-Pastur" />
              </Panel>
              <Panel
                title="Densitas Eigenvalue Empiris vs Hukum Marchenko-Pastur"
                subtitle="Eigenvalue di dalam kurva merah konsisten dengan matriks korelasi acak (noise)."
              >
                <EconoEChart option={mpDensityOption} height={165} ariaLabel="Perbandingan densitas eigenvalue empiris dengan kurva Marchenko-Pastur" />
              </Panel>
            </div>
          </div>

          {/* Interactive Stock Network Graph + Rolling Stability */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-7">
              <Panel
                title="Dynamic Stock Market Network (Graf Korelasi Saham BEI)"
                subtitle={`${result.network.edgeDefinition} · Ukuran simpul = Eigenvector Centrality · Warna = Komunitas deteksi label-propagation.`}
              >
                <EconoEChart option={networkGraphOption} height={360} ariaLabel="Graf jaringan dinamis korelasi saham BEI" />
                <div className="mt-2 p-2.5 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 text-[11px] text-[var(--wt-text)]">
                  <strong>Peringatan Ilmiah:</strong> {result.network.causationWarning}
                </div>
              </Panel>
            </div>

            <div className="xl:col-span-5">
              <Panel
                title={`Stabilitas Dinamis Jaringan (Rolling ${result.rollingWindow} Hari)`}
                subtitle="Evolusi rata-rata korelasi, kepadatan jaringan, dan eigenvalue terbesar λ_max."
              >
                <EconoEChart option={stabilityOption} height={360} ariaLabel="Seri stabilitas jaringan saham bergulir" />
              </Panel>
            </div>
          </div>

          {/* Centrality Table & Threshold Sensitivity */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-8">
              <Panel
                title="Tabel Metrik Sentralitas & Komunitas Simpul Saham"
                subtitle="Diurutkan berdasarkan Eigenvector Centrality (pengaruh struktural dalam jaringan korelasi, bukan hubungan sebab-akibat)."
              >
                <div className="overflow-x-auto max-h-[320px]">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-[var(--wt-surface)]">
                      <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                        <th className="py-2 pr-2">Ticker</th>
                        <th className="py-2 px-2">Sektor</th>
                        <th className="py-2 px-2">Komunitas</th>
                        <th className="py-2 px-2 text-right">Deg</th>
                        <th className="py-2 px-2 text-right">Eigenvector</th>
                        <th className="py-2 px-2 text-right">Betweenness</th>
                        <th className="py-2 px-2 text-right">Clustering</th>
                        <th className="py-2 pl-2 text-right">Market Mode</th>
                      </tr>
                    </thead>
                    <tbody className="font-mono tabular-nums divide-y divide-[var(--wt-border)]">
                      {[...result.network.nodes]
                        .sort((a, b) => b.eigenvectorCentrality - a.eigenvectorCentrality)
                        .map((n) => (
                          <tr key={n.ticker}>
                            <td className="py-1.5 pr-2 font-semibold text-[var(--wt-text)]">{n.ticker}</td>
                            <td className="py-1.5 px-2 font-sans text-[var(--wt-muted)]">{n.sector}</td>
                            <td className="py-1.5 px-2 font-sans text-[var(--wt-muted)]">{n.communityLabel}</td>
                            <td className="py-1.5 px-2 text-right">{n.degree}</td>
                            <td className="py-1.5 px-2 text-right">{n.eigenvectorCentrality.toFixed(3)}</td>
                            <td className="py-1.5 px-2 text-right">{n.betweennessCentrality.toFixed(3)}</td>
                            <td className="py-1.5 px-2 text-right">{n.clusteringCoefficient.toFixed(3)}</td>
                            <td className="py-1.5 pl-2 text-right">{n.marketModeLoading.toFixed(3)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            </div>

            <div className="xl:col-span-4">
              <Panel
                title="Uji Sensitivitas Threshold Edge"
                subtitle="Memverifikasi apakah struktur komunitas dan simpul utama stabil terhadap perubahan ambang korelasi."
              >
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                      <th className="py-2 pr-2">ρ Min</th>
                      <th className="py-2 px-2 text-right">Edge</th>
                      <th className="py-2 px-2 text-right">Density</th>
                      <th className="py-2 px-2 text-right">Kom.</th>
                      <th className="py-2 pl-2 text-right">Top Simpul</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums divide-y divide-[var(--wt-border)]">
                    {result.network.thresholdSensitivity.map((row) => (
                      <tr key={row.threshold}>
                        <td className="py-1.5 pr-2">{row.threshold.toFixed(2)}</td>
                        <td className="py-1.5 px-2 text-right">{row.edgeCount}</td>
                        <td className="py-1.5 px-2 text-right">{row.density.toFixed(3)}</td>
                        <td className="py-1.5 px-2 text-right">{row.communityCount}</td>
                        <td className="py-1.5 pl-2 text-right font-semibold">{row.topCentralTicker}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] space-y-1 text-[11px] text-[var(--wt-muted)]">
                  {result.rmt.assumptions.map((a, i) => (
                    <div key={i}>• {a}</div>
                  ))}
                </div>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
