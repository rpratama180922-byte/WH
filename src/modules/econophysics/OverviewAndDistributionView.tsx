import React, { useMemo } from 'react';
import type * as echarts from '../../lib/echartsLoader.ts';
import { Panel, MetricCard } from '../../components/ui/TerminalPrimitives.tsx';
import type { EconoSingleStockReport } from '../../lib/econophysicsTypes.ts';
import {
  EconoEChart,
  formatNum,
  getEconoChartPalette,
  useIsDarkTheme,
  type EconoOverviewResponse,
} from './econoUiTypes.ts';

interface Props {
  overview: EconoOverviewResponse | null;
  report: EconoSingleStockReport | null;
  loading: boolean;
}

export function OverviewAndDistributionView({ overview, report, loading }: Props) {
  const isDark = useIsDarkTheme();
  const palette = useMemo(() => getEconoChartPalette(isDark), [isDark]);

  const histogramOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.distribution.histogram.length === 0) return {};
    const bins = report.distribution.histogram;
    return {
      animation: false,
      grid: { top: 36, right: 20, bottom: 42, left: 50 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      legend: {
        top: 4,
        textStyle: { color: palette.muted, fontSize: 11 },
      },
      xAxis: {
        type: 'category',
        data: bins.map((b) => `${b.binCenterPct.toFixed(1)}%`),
        axisLabel: { color: palette.muted, fontSize: 10, interval: 2 },
        axisLine: { lineStyle: { color: palette.axis } },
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
          name: 'Empiris Saham',
          type: 'bar',
          data: bins.map((b) => b.empiricalDensity),
          itemStyle: { color: palette.primary, opacity: 0.72 },
          barWidth: '82%',
        },
        {
          name: 'Gaussian (Normal)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: bins.map((b) => b.gaussianDensity),
          lineStyle: { color: palette.accent, width: 2, type: 'dashed' },
        },
        {
          name: 'Student-t (df=4)',
          type: 'line',
          smooth: true,
          showSymbol: false,
          data: bins.map((b) => b.studentTDensity),
          lineStyle: { color: palette.secondary, width: 2 },
        },
      ],
    };
  }, [report, palette]);

  const qqOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.distribution.qqPlot.length === 0) return {};
    const pts = report.distribution.qqPlot;
    const minZ = Math.min(...pts.map((p) => p.theoreticalZ), -3);
    const maxZ = Math.max(...pts.map((p) => p.theoreticalZ), 3);
    return {
      animation: false,
      grid: { top: 28, right: 20, bottom: 44, left: 50 },
      tooltip: {
        trigger: 'item',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
        formatter: (p: { value?: [number, number] }) => {
          if (!Array.isArray(p.value)) return '';
          return `Z Teoretis Normal: ${p.value[0].toFixed(2)}<br/>Z Empiris Return: ${p.value[1].toFixed(2)}`;
        },
      },
      xAxis: {
        type: 'value',
        name: 'Kuantil Normal Z',
        nameLocation: 'middle',
        nameGap: 26,
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      yAxis: {
        type: 'value',
        name: 'Kuantil Empiris Z',
        nameTextStyle: { color: palette.muted, fontSize: 10 },
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'Garis Normal 45°',
          type: 'line',
          showSymbol: false,
          silent: true,
          data: [
            [minZ, minZ],
            [maxZ, maxZ],
          ],
          lineStyle: { color: palette.accent, width: 1.5, type: 'dashed' },
        },
        {
          name: 'Kuantil Empiris',
          type: 'scatter',
          symbolSize: 5,
          data: pts.map((p) => [p.theoreticalZ, p.empiricalZ]),
          itemStyle: { color: palette.primary },
        },
      ],
    };
  }, [report, palette]);

  const volClusterOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.distribution.volatilityClustering.rollingVolSeries.length === 0) return {};
    const rows = report.distribution.volatilityClustering.rollingVolSeries;
    return {
      animation: false,
      grid: { top: 36, right: 50, bottom: 38, left: 48 },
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
      yAxis: [
        {
          type: 'value',
          name: 'Vol 20D Ann (%)',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: palette.grid } },
        },
        {
          type: 'value',
          name: '|Return| (%)',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Rolling Vol 20D (% Ann)',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.vol20dAnnPct),
          lineStyle: { color: palette.secondary, width: 2 },
          areaStyle: { color: palette.secondary, opacity: 0.1 },
        },
        {
          name: '|Return Harian| (%)',
          type: 'bar',
          yAxisIndex: 1,
          data: rows.map((r) => r.absReturnPct),
          itemStyle: { color: palette.primary, opacity: 0.45 },
        },
      ],
    };
  }, [report, palette]);

  const acfOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.distribution.acfSeries.length === 0) return {};
    const acf = report.distribution.acfSeries;
    const bound = acf[0]?.confBound ?? 0.15;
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
        data: acf.map((p) => `L${p.lag}`),
        axisLabel: { color: palette.muted, fontSize: 10 },
        axisLine: { lineStyle: { color: palette.axis } },
      },
      yAxis: {
        type: 'value',
        min: -0.5,
        max: 0.8,
        axisLabel: { color: palette.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: palette.grid } },
      },
      series: [
        {
          name: 'ACF Return r_t',
          type: 'bar',
          data: acf.map((p) => p.returnAcf),
          itemStyle: { color: palette.neutral },
        },
        {
          name: 'ACF |r_t| (Vol Cluster)',
          type: 'line',
          symbolSize: 5,
          data: acf.map((p) => p.absReturnAcf),
          lineStyle: { color: palette.primary, width: 2 },
          itemStyle: { color: palette.primary },
        },
        {
          name: 'ACF r_t²',
          type: 'line',
          symbolSize: 4,
          data: acf.map((p) => p.sqReturnAcf),
          lineStyle: { color: palette.secondary, width: 1.5 },
          itemStyle: { color: palette.secondary },
        },
        {
          name: '+95% Band (±1.96/√n)',
          type: 'line',
          showSymbol: false,
          silent: true,
          data: acf.map(() => bound),
          lineStyle: { color: palette.danger, width: 1, type: 'dashed' },
        },
        {
          name: '-95% Band',
          type: 'line',
          showSymbol: false,
          silent: true,
          data: acf.map(() => -bound),
          lineStyle: { color: palette.danger, width: 1, type: 'dashed' },
        },
      ],
    };
  }, [report, palette]);

  if (loading && !report) {
    return (
      <Panel title="Memuat Audit Data & Stylized Facts Saham...">
        <p className="text-xs text-[var(--wt-muted)]">Mengambil seri historis saham BEI dan menghitung statistik distribusi.</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      {/* Market Complexity Overview Strip (Section 13.3) */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <MetricCard
            label="Universe Saham BEI"
            value={`${overview.marketSummary.equitiesWithPrices} / ${overview.marketSummary.totalEquitiesTracked}`}
            sub={`${overview.marketSummary.sectorCount} sektor · Tanggal terakhir ${overview.marketSummary.latestPriceDate ?? 'N/A'}`}
          />
          <MetricCard
            label="Benchmark IHSG (^JKSE)"
            value={overview.marketSummary.benchmarkClose !== null ? overview.marketSummary.benchmarkClose.toLocaleString('id-ID') : 'NOT AVAILABLE'}
            numericValue={overview.marketSummary.benchmarkClose ?? undefined}
            numericFormat={(v) => v.toLocaleString('id-ID')}
            sub={`Perubahan harian ${overview.marketSummary.benchmarkChangePct >= 0 ? '+' : ''}${overview.marketSummary.benchmarkChangePct}% · ${overview.marketSummary.benchmarkBarsCount} bar`}
          />
          <MetricCard
            label="Klasifikasi Ekor & Volatilitas"
            value={report ? report.distribution.tailClassification : '—'}
            sub={report ? `Vol Ann ${formatNum(report.distribution.annualizedVolPct, 2, '%')} · Excess Kurt ${formatNum(report.distribution.excessKurtosis, 2)}` : 'Pilih saham'}
          />
          <MetricCard
            label="Status Order Book L2 & Mode"
            value="RESEARCH_ONLY"
            sub="Auto Signal: OFF · Order Book L2: NOT AVAILABLE"
          />
        </div>
      )}

      {/* Data Quality & Normalization Audit Strip */}
      {report && (
        <Panel
          title={`Audit Kualitas Data & Normalisasi — ${report.audit.ticker} (${report.audit.exchange})`}
          subtitle={`${report.dataLabel} · Status: ${report.audit.dataStatus} · Versi Dataset: ${report.datasetVersion} · Experiment ID: ${report.experimentId}`}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="text-[11px] text-[var(--wt-muted)]">Periode & Sampel</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
                {report.audit.totalBars} bar ({report.audit.returnCount} ret)
              </div>
              <div className="text-[10.5px] font-mono text-[var(--wt-muted)] mt-0.5">
                {report.audit.periodStart ?? 'N/A'} → {report.audit.periodEnd ?? 'N/A'}
              </div>
            </div>
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="text-[11px] text-[var(--wt-muted)]">Missing / Duplikat</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
                {report.audit.missingBarsCount} / {report.audit.duplicateDatesCount}
              </div>
              <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
                Invalid harga: {report.audit.invalidPriceBarsCount}
              </div>
            </div>
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="text-[11px] text-[var(--wt-muted)]">Outlier & Vol Nol</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
                {report.audit.outlierBarsCount} / {report.audit.zeroVolumeBarsCount}
              </div>
              <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
                Outlier &gt; 4σ / Zero volume
              </div>
            </div>
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="text-[11px] text-[var(--wt-muted)]">Corporate Actions</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
                {report.audit.corporateActionsCount} aksi
              </div>
              <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
                Adjusted close: {report.audit.corporateActionAdjusted ? 'Ya' : 'Tidak'}
              </div>
            </div>
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="text-[11px] text-[var(--wt-muted)]">Uji Normalitas KS</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
                D = {report.distribution.ksDistanceNormal.toFixed(4)}
              </div>
              <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
                {report.distribution.ksRejectsNormal5Pct ? 'Tolak Gaussian (α=5%)' : 'Belum menolak (α=5%)'}
              </div>
            </div>
            <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="text-[11px] text-[var(--wt-muted)]">Hill Tail Index α</div>
              <div className="font-mono tabular-nums font-semibold text-[var(--wt-text)] mt-0.5">
                {formatNum(report.distribution.hillTailIndexAlpha, 2)}
              </div>
              <div className="text-[10.5px] text-[var(--wt-muted)] mt-0.5">
                |Z|≥3: {report.distribution.tailExceedance3SigmaPct.toFixed(2)}% (Norm 0.27%)
              </div>
            </div>
          </div>

          {(report.audit.sampleWarning || report.audit.issues.length > 0) && (
            <div className="mt-3 p-2.5 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 text-xs text-[var(--wt-text)] space-y-1">
              {report.audit.sampleWarning && <div>Peringatan Sampel: {report.audit.sampleWarning}</div>}
              {report.audit.issues.map((iss, i) => (
                <div key={i} className="text-[var(--wt-muted)]">• {iss}</div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* Histogram + QQ Plot */}
      {report && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7">
            <Panel
              title={`Distribusi Return (${report.distribution.returnType}) vs Gaussian & Student-t(df=4)`}
              subtitle={`Mean ${formatNum(report.distribution.meanPct, 3, '%')} · Std ${formatNum(report.distribution.stdPct, 3, '%')} · Skew ${formatNum(report.distribution.skewness, 3)} · Excess Kurtosis ${formatNum(report.distribution.excessKurtosis, 2)} · JB ${formatNum(report.distribution.jarqueBeraStat, 1)}`}
            >
              <EconoEChart option={histogramOption} height={310} ariaLabel="Histogram distribusi return empiris dibanding Gaussian dan Student-t" />
              <div className="mt-2 text-[11px] text-[var(--wt-muted)] font-mono flex flex-wrap gap-x-4 gap-y-1">
                <span>Q01: {report.distribution.quantilesPct.q01.toFixed(2)}%</span>
                <span>Q05: {report.distribution.quantilesPct.q05.toFixed(2)}%</span>
                <span>Median: {report.distribution.quantilesPct.q50.toFixed(2)}%</span>
                <span>Q95: {report.distribution.quantilesPct.q95.toFixed(2)}%</span>
                <span>Q99: {report.distribution.quantilesPct.q99.toFixed(2)}%</span>
              </div>
            </Panel>
          </div>
          <div className="xl:col-span-5">
            <Panel
              title="Quantile-Quantile (QQ) Plot vs Distribusi Normal"
              subtitle="Deviasi sistematis di ujung kiri/kanan garis 45° mengindikasikan fat tails (ekor berat)."
            >
              <EconoEChart option={qqOption} height={310} ariaLabel="QQ Plot return empiris terhadap distribusi normal" />
            </Panel>
          </div>
        </div>
      )}

      {/* Volatility Clustering + ACF/PACF */}
      {report && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7">
            <Panel
              title="Volatility Cluster Map — Rolling Volatilitas 20 Hari & |Return|"
              subtitle={`Klasterisasi: ${report.distribution.volatilityClustering.clusteringDetected ? 'TERDETEKSI' : 'LEMAH'} · ARCH-LM Proxy: ${formatNum(report.distribution.volatilityClustering.archLmProxyStat, 2)} · GARCH Persistence Proxy: ${formatNum(report.distribution.volatilityClustering.garchPersistenceProxy, 3)}`}
            >
              <EconoEChart option={volClusterOption} height={290} ariaLabel="Peta klasterisasi volatilitas harian dan rolling 20 hari" />
            </Panel>
          </div>
          <div className="xl:col-span-5">
            <Panel
              title="Autokorelasi (ACF) Return r_t, |r_t|, dan r_t²"
              subtitle={`ACF |r| lag-1: ${formatNum(report.distribution.volatilityClustering.lag1AbsReturnAcf, 3)} · lag-5: ${formatNum(report.distribution.volatilityClustering.lag5AbsReturnAcf, 3)} · lag-10: ${formatNum(report.distribution.volatilityClustering.lag10AbsReturnAcf, 3)}`}
            >
              <EconoEChart option={acfOption} height={290} ariaLabel="Grafik autokorelasi return, nilai absolut return, dan kuadrat return" />
            </Panel>
          </div>
        </div>
      )}

      {/* Gain-Loss Asymmetry, Volume-Price & Aggregational Gaussianity */}
      {report && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5">
            <Panel
              title="Gain-Loss Asymmetry & Relasi Volume-Harga"
              subtitle="Stylized facts asimetri arah pergerakan dan korelasi aktivitas perdagangan."
            >
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="text-[11px] text-[var(--wt-muted)]">Hari Positif / Negatif</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    {report.distribution.gainLossAsymmetry.positiveDaysPct.toFixed(1)}% / {report.distribution.gainLossAsymmetry.negativeDaysPct.toFixed(1)}%
                  </div>
                </div>
                <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="text-[11px] text-[var(--wt-muted)]">Rata-rata Gain / Loss</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    +{report.distribution.gainLossAsymmetry.avgGainPct.toFixed(2)}% / {report.distribution.gainLossAsymmetry.avgLossPct.toFixed(2)}%
                  </div>
                </div>
                <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="text-[11px] text-[var(--wt-muted)]">Rasio Vol Downside/Upside</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    {report.distribution.gainLossAsymmetry.downsideUpsideVolRatio.toFixed(2)}x
                  </div>
                </div>
                <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="text-[11px] text-[var(--wt-muted)]">Max Drawdown Periode</div>
                  <div className="font-mono tabular-nums font-semibold text-[#DC2626] dark:text-[#F87171] mt-0.5">
                    {report.distribution.gainLossAsymmetry.maxDrawdownPct.toFixed(2)}%
                  </div>
                </div>
                <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="text-[11px] text-[var(--wt-muted)]">Corr(Vol, |r|)</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    {report.distribution.volumePriceRelation.corrVolumeAbsReturn.toFixed(3)}
                  </div>
                </div>
                <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                  <div className="text-[11px] text-[var(--wt-muted)]">Corr(Vol, r) & Corr(Vol, σ20)</div>
                  <div className="font-mono tabular-nums font-semibold mt-0.5">
                    {report.distribution.volumePriceRelation.corrVolumeSignedReturn.toFixed(3)} / {report.distribution.volumePriceRelation.corrVolumeVolatility.toFixed(3)}
                  </div>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] text-[var(--wt-muted)] leading-relaxed">
                {report.distribution.volumePriceRelation.note}
              </p>
            </Panel>
          </div>

          <div className="lg:col-span-7">
            <Panel
              title="Aggregational Gaussianity (1D vs 5D vs 20D)"
              subtitle="Menguji apakah excess kurtosis dan jarak KS menurun mendekati Gaussian saat horizon agregasi diperpanjang."
            >
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                      <th className="py-2 pr-3">Horizon</th>
                      <th className="py-2 px-2 text-right">n</th>
                      <th className="py-2 px-2 text-right">Mean (%)</th>
                      <th className="py-2 px-2 text-right">Std (%)</th>
                      <th className="py-2 px-2 text-right">Skewness</th>
                      <th className="py-2 px-2 text-right">Excess Kurtosis</th>
                      <th className="py-2 pl-2 text-right">KS Normal</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums divide-y divide-[var(--wt-border)]">
                    {report.distribution.aggregationalGaussianity.map((row) => (
                      <tr key={row.horizonLabel}>
                        <td className="py-2 pr-3 font-sans font-medium text-[var(--wt-text)]">{row.horizonLabel}</td>
                        <td className="py-2 px-2 text-right">{row.sampleSize}</td>
                        <td className="py-2 px-2 text-right">{row.meanPct.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right">{row.stdPct.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right">{row.skewness.toFixed(3)}</td>
                        <td className="py-2 px-2 text-right">{row.excessKurtosis.toFixed(2)}</td>
                        <td className="py-2 pl-2 text-right">{row.ksDistanceNormal.toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {report.distribution.methodNotes.length > 0 && (
                <div className="mt-3 pt-2.5 border-t border-[var(--wt-border)] space-y-1 text-[11px] text-[var(--wt-muted)]">
                  {report.distribution.methodNotes.map((note, idx) => (
                    <div key={idx}>• {note}</div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}
