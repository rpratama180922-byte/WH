import React, { useMemo, useState } from 'react';
import type * as echarts from '../../lib/echartsLoader.ts';
import { Calculator, Play, RefreshCw } from 'lucide-react';
import { Panel, MetricCard } from '../../components/ui/TerminalPrimitives.tsx';
import type {
  EconoAbmParams,
  EconoAbmResult,
  EconoCorrelationRmtNetworkResult,
  EconoRegimeLabel,
  EconoSingleStockReport,
} from '../../lib/econophysicsTypes.ts';
import {
  EconoEChart,
  formatNum,
  getEconoChartPalette,
  useIsDarkTheme,
  type EconoObiResult,
} from './econoUiTypes.ts';

interface RegimeProps {
  report: EconoSingleStockReport | null;
  networkResult: EconoCorrelationRmtNetworkResult | null;
  onRunNetwork: () => void;
  networkLoading: boolean;
}

export function RegimeAndInstabilityView({
  report,
  networkResult,
  onRunNetwork,
  networkLoading,
}: RegimeProps) {
  const isDark = useIsDarkTheme();
  const palette = useMemo(() => getEconoChartPalette(isDark), [isDark]);

  const timelineOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.regime.timeline.length === 0) return {};
    const rows = report.regime.timeline;
    return {
      animation: false,
      grid: { top: 36, right: 54, bottom: 38, left: 54 },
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
          name: 'Close (IDR)',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: palette.grid } },
          scale: true,
        },
        {
          type: 'value',
          name: 'Vol 20D (%) / CP Score',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Harga Penutupan',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.close),
          lineStyle: { color: palette.primary, width: 2 },
        },
        {
          name: 'Rolling Vol 20D (%)',
          type: 'line',
          yAxisIndex: 1,
          showSymbol: false,
          data: rows.map((r) => r.vol20dAnnPct),
          lineStyle: { color: palette.secondary, width: 1.6, type: 'dashed' },
        },
        {
          name: 'Change-Point Score (×10)',
          type: 'bar',
          yAxisIndex: 1,
          data: rows.map((r) => Number((r.changePointScore * 10).toFixed(2))),
          itemStyle: { color: palette.danger, opacity: 0.45 },
        },
      ],
    };
  }, [report, palette]);

  const herdingOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!networkResult || networkResult.herding.series.length === 0) return {};
    const rows = networkResult.herding.series;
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
          name: 'CSAD (%)',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: palette.grid } },
        },
        {
          type: 'value',
          name: 'Avg Corr',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'CSAD Cross-Section (%)',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.csadPct),
          lineStyle: { color: palette.primary, width: 1.8 },
        },
        {
          name: 'Avg Pairwise Corr',
          type: 'line',
          yAxisIndex: 1,
          showSymbol: false,
          data: rows.map((r) => r.avgPairwiseCorr),
          lineStyle: { color: palette.accent, width: 1.8, type: 'dashed' },
        },
      ],
    };
  }, [networkResult, palette]);

  if (!report) {
    return (
      <Panel title="Rezim Pasar, Change-Points, Herding & Bubble Dynamics">
        <p className="text-xs text-[var(--wt-muted)]">Pilih saham BEI untuk menganalisis rezim statistik dan dinamika instabilitas.</p>
      </Panel>
    );
  }

  const rg = report.regime;
  const probEntries = (Object.entries(rg.regimeProbabilities) as Array<[EconoRegimeLabel, number]>).sort(
    (a, b) => b[1] - a[1]
  );

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard
          label="Rezim Statistik Terkini"
          value={rg.currentRegime}
          sub={`Stabilitas rezim: ${rg.regimeStabilityPct.toFixed(1)}% · ${rg.changePoints.length} kandidat change-point`}
        />
        <MetricCard
          label="Bubble-Like / LPPL-Candidate"
          value={rg.bubbleDynamics.status}
          sub={`Explosiveness: ${rg.bubbleDynamics.explosivenessStat.toFixed(2)} · LPPL Accel: ${rg.bubbleDynamics.lpplAccelerationScore.toFixed(2)}`}
        />
        <MetricCard
          label="Korelasi & Contagion IHSG"
          value={formatNum(rg.contagionProfile.benchmarkCorrFull, 3)}
          sub={`Recent 60D: ${formatNum(rg.contagionProfile.benchmarkCorrRecent60d, 3)} · Downside Tail Co-Move: ${formatNum(rg.contagionProfile.downsideTailCoMovementPct, 1, '%')}`}
        />
        <MetricCard
          label="Cross-Section Herding (CSAD)"
          value={networkResult ? networkResult.herding.evidenceStatus : 'BELUM DIHITUNG'}
          sub={
            networkResult
              ? `γ₂ = ${networkResult.herding.herdingGamma2Coeff.toFixed(4)} · t-stat = ${networkResult.herding.herdingTStat.toFixed(2)}`
              : 'Jalankan analisis RMT/Jaringan untuk CSAD lintas saham'
          }
        />
      </div>

      {/* Regime Timeline */}
      <Panel
        title={`Timeline Rezim Pasar & Skor Change-Point — ${report.audit.ticker}`}
        subtitle="Menggabungkan lintasan harga, volatilitas bergulir 20 hari, dan kandidat lonjakan struktural (change-point)."
      >
        <EconoEChart option={timelineOption} height={300} ariaLabel="Timeline harga, volatilitas bergulir, dan skor change-point" />
      </Panel>

      {/* Probabilities, Contributions, Transition Matrix */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-4">
          <Panel
            title="Distribusi Probabilitas 8 Kelas Rezim"
            subtitle="Proporsi empiris kemunculan tiap rezim sepanjang histori pengamatan."
          >
            <div className="space-y-2 text-xs">
              {probEntries.map(([label, prob]) => (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between font-mono tabular-nums">
                    <span className="font-sans text-[var(--wt-text)]">{label}</span>
                    <span>{(prob * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded bg-[var(--wt-border)] overflow-hidden">
                    <div
                      className="h-full bg-[#0284C7] dark:bg-[#38BDF8]"
                      style={{ width: `${Math.min(100, prob * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-4">
          <Panel
            title="Kontribusi Fitur Rezim & Transisi Dominan"
            subtitle="Fitur statistik pendorong klasifikasi rezim terkini dan probabilitas perpindahan."
          >
            <div className="space-y-2 text-xs mb-3">
              {rg.featureContributions.map((fc, idx) => (
                <div key={idx} className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-[var(--wt-text)]">{fc.feature}</div>
                    <div className="text-[11px] text-[var(--wt-muted)]">{fc.influence}</div>
                  </div>
                  <div className="font-mono tabular-nums font-semibold text-right">{fc.value}</div>
                </div>
              ))}
            </div>
            <div className="text-[11px] font-semibold text-[var(--wt-muted)] mb-1.5">Transisi Rezim Paling Sering</div>
            <div className="space-y-1 text-[11px] font-mono tabular-nums">
              {rg.transitionMatrix.slice(0, 6).map((tr, i) => (
                <div key={i} className="flex justify-between border-b border-[var(--wt-border)] py-1">
                  <span className="font-sans text-[var(--wt-text)]">{tr.from} → {tr.to}</span>
                  <span>{(tr.probability * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-4">
          <Panel
            title="Kandidat Change-Point Struktural"
            subtitle="Perubahan mendadak pada varians atau drift return. Bukan kepastian perubahan permanen."
          >
            {rg.changePoints.length === 0 ? (
              <p className="text-xs text-[var(--wt-muted)]">Tidak ditemukan kandidat change-point signifikan pada ambang z-score standar.</p>
            ) : (
              <div className="space-y-2.5 text-xs max-h-[300px] overflow-y-auto">
                {rg.changePoints.map((cp, i) => (
                  <div key={i} className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] space-y-1">
                    <div className="flex items-center justify-between font-mono tabular-nums">
                      <span className="font-semibold text-[var(--wt-text)]">{cp.date}</span>
                      <span className="text-[#DC2626] dark:text-[#F87171]">|Z| = {cp.magnitudeZ.toFixed(2)}</span>
                    </div>
                    <div className="text-[11px] text-[var(--wt-text)]">{cp.variableChanged}</div>
                    <div className="text-[11px] font-mono text-[var(--wt-muted)]">
                      Sebelum: {cp.beforeMean.toFixed(3)} → Sesudah: {cp.afterMean.toFixed(3)}
                    </div>
                    <div className="text-[11px] text-[var(--wt-muted)]">{cp.uncertaintyNote}</div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Bubble Dynamics + Herding CSAD + Contagion */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6">
          <Panel
            title="Bubble-Like & LPPL-Candidate Dynamics (Wajib Peringatan False Positive)"
            subtitle={`Metode: ${rg.bubbleDynamics.method} · Periode: ${rg.bubbleDynamics.period}`}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs mb-3">
              <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                <div className="text-[10.5px] text-[var(--wt-muted)]">Status</div>
                <div className="font-mono font-semibold mt-0.5">{rg.bubbleDynamics.status}</div>
              </div>
              <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                <div className="text-[10.5px] text-[var(--wt-muted)]">Deviasi Tren (Z)</div>
                <div className="font-mono tabular-nums font-semibold mt-0.5">{rg.bubbleDynamics.priceDeviationFromTrendZ.toFixed(2)}</div>
              </div>
              <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                <div className="text-[10.5px] text-[var(--wt-muted)]">Abnormal Volume</div>
                <div className="font-mono tabular-nums font-semibold mt-0.5">{rg.bubbleDynamics.abnormalVolumeRatio.toFixed(2)}x</div>
              </div>
              <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                <div className="text-[10.5px] text-[var(--wt-muted)]">Drawdown Terkini</div>
                <div className="font-mono tabular-nums font-semibold mt-0.5">{rg.bubbleDynamics.maxRecentDrawdownPct.toFixed(2)}%</div>
              </div>
            </div>

            <div className="p-2.5 rounded border border-[#DC2626]/40 bg-[#DC2626]/5 text-xs text-[var(--wt-text)] mb-2.5">
              <strong>Peringatan False Positive:</strong> {rg.bubbleDynamics.falsePositiveWarning}
            </div>

            <div className="text-[11px] text-[var(--wt-muted)] space-y-1">
              <div className="font-semibold text-[var(--wt-text)]">Penjelasan Alternatif Wajib Dipertimbangkan:</div>
              {rg.bubbleDynamics.alternativeExplanations.map((alt, idx) => (
                <div key={idx}>• {alt}</div>
              ))}
              <div className="pt-1.5 border-t border-[var(--wt-border)]">
                <strong className="text-[var(--wt-text)]">Contagion IHSG:</strong> {rg.contagionProfile.interpretation}
              </div>
            </div>
          </Panel>
        </div>

        <div className="xl:col-span-6">
          <Panel
            title="Monitor Herding Lintas Saham (Chang-Cheng-Khorana CSAD / CSSD)"
            subtitle="Menguji apakah dispersi return saham menyempit secara non-linear (γ₂ negatif signifikan) saat pasar bergerak ekstrem."
            actions={
              <button
                type="button"
                onClick={onRunNetwork}
                disabled={networkLoading}
                className="wt-btn-secondary !h-7 !px-2.5 text-[11px] disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${networkLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{networkLoading ? 'Menghitung...' : 'Segarkan CSAD'}</span>
              </button>
            }
          >
            {networkResult ? (
              <>
                <div className="grid grid-cols-3 gap-2.5 text-xs mb-2.5 font-mono tabular-nums">
                  <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                    <div className="font-sans text-[10.5px] text-[var(--wt-muted)]">CSAD Mean / 20D</div>
                    <div className="font-semibold mt-0.5">{networkResult.herding.csadMean.toFixed(3)}% / {networkResult.herding.csadRecent20d.toFixed(3)}%</div>
                  </div>
                  <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                    <div className="font-sans text-[10.5px] text-[var(--wt-muted)]">Koefisien γ₂ / t-Stat</div>
                    <div className="font-semibold mt-0.5">{networkResult.herding.herdingGamma2Coeff.toFixed(4)} / {networkResult.herding.herdingTStat.toFixed(2)}</div>
                  </div>
                  <div className="p-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)]">
                    <div className="font-sans text-[10.5px] text-[var(--wt-muted)]">Konvergensi Korelasi</div>
                    <div className="font-semibold mt-0.5">{networkResult.herding.correlationConvergenceRecent.toFixed(3)} (Base {networkResult.herding.correlationBaseline.toFixed(3)})</div>
                  </div>
                </div>
                <EconoEChart option={herdingOption} height={210} ariaLabel="Grafik CSAD dan rata-rata korelasi lintas saham untuk riset herding" />
                <div className="mt-2 text-[11px] text-[var(--wt-muted)] space-y-0.5">
                  {networkResult.herding.alternativeExplanations.map((alt, i) => (
                    <div key={i}>• {alt}</div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-[var(--wt-muted)]">Klik &ldquo;Segarkan CSAD&rdquo; untuk menjalankan regresi herding cross-sectional pada universe saham BEI.</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

interface MicroAbmProps {
  report: EconoSingleStockReport | null;
  abmParams: EconoAbmParams;
  abmResult: EconoAbmResult | null;
  abmLoading: boolean;
  onChangeAbmParams: (next: Partial<EconoAbmParams>) => void;
  onRunAbm: () => void;
  onEvaluateObi: (bidDepth: number, askDepth: number) => Promise<EconoObiResult | null>;
}

export function MicrostructureAndAbmView({
  report,
  abmParams,
  abmResult,
  abmLoading,
  onChangeAbmParams,
  onRunAbm,
  onEvaluateObi,
}: MicroAbmProps) {
  const isDark = useIsDarkTheme();
  const palette = useMemo(() => getEconoChartPalette(isDark), [isDark]);
  const [bidDepth, setBidDepth] = useState<string>('12500');
  const [askDepth, setAskDepth] = useState<string>('9400');
  const [obiResult, setObiResult] = useState<EconoObiResult | null>(null);
  const [obiLoading, setObiLoading] = useState<boolean>(false);

  const amihudOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!report || report.microstructure.amihudIlliquidity.series.length === 0) return {};
    const rows = report.microstructure.amihudIlliquidity.series;
    return {
      animation: false,
      grid: { top: 36, right: 54, bottom: 38, left: 54 },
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
          name: 'Amihud (|%r|/Rp 1M)',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: palette.grid } },
        },
        {
          type: 'value',
          name: 'Nilai Transaksi (Rp M)',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Amihud ILLIQ',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.illiqPerBillionIdr),
          lineStyle: { color: palette.danger, width: 2 },
        },
        {
          name: 'Nilai Transaksi (Rp Miliar)',
          type: 'bar',
          yAxisIndex: 1,
          data: rows.map((r) => r.tradingValueBillionIdr),
          itemStyle: { color: palette.primary, opacity: 0.4 },
        },
      ],
    };
  }, [report, palette]);

  const abmPriceOption = useMemo<echarts.EChartsCoreOption>(() => {
    if (!abmResult) return {};
    const rows = abmResult.series;
    return {
      animation: false,
      grid: { top: 36, right: 50, bottom: 38, left: 54 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: palette.tooltipBg,
        borderColor: palette.tooltipBorder,
        textStyle: { color: palette.text, fontSize: 11 },
      },
      legend: { top: 4, textStyle: { color: palette.muted, fontSize: 11 } },
      xAxis: {
        type: 'category',
        data: rows.map((r) => `t${r.step}`),
        axisLabel: { color: palette.muted, fontSize: 10 },
      },
      yAxis: [
        {
          type: 'value',
          name: 'Harga Simulasi',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { lineStyle: { color: palette.grid } },
          scale: true,
        },
        {
          type: 'value',
          name: 'Order Imbalance',
          nameTextStyle: { color: palette.muted, fontSize: 10 },
          axisLabel: { color: palette.muted, fontSize: 10 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Harga Pasar Simulasi (ABM)',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.price),
          lineStyle: { color: palette.primary, width: 2 },
        },
        {
          name: 'Nilai Fundamental Sintetis',
          type: 'line',
          showSymbol: false,
          data: rows.map((r) => r.fundamentalValue),
          lineStyle: { color: palette.accent, width: 1.6, type: 'dashed' },
        },
        {
          name: 'Order Imbalance',
          type: 'bar',
          yAxisIndex: 1,
          data: rows.map((r) => r.orderImbalance),
          itemStyle: { color: palette.secondary, opacity: 0.45 },
        },
      ],
    };
  }, [abmResult, palette]);

  const handleCalcObi = async () => {
    const b = Number(bidDepth);
    const a = Number(askDepth);
    if (!Number.isFinite(b) || !Number.isFinite(a) || b < 0 || a < 0) return;
    setObiLoading(true);
    try {
      const res = await onEvaluateObi(b, a);
      if (res) setObiResult(res);
    } finally {
      setObiLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* PART A: Microstructure Proxies (DATA AKTUAL RISET) */}
      <Panel
        title="Bagian A — Mikrostruktur Pasar & Proxy Likuiditas (DATA AKTUAL RISET)"
        subtitle="Pengungkapan jujur: Order Book Level-2 & Tick Tape berstatus NOT AVAILABLE pada feed EOD; digunakan proxy Amihud, Roll, dan Corwin-Schultz."
      >
        {report ? (
          <div className="space-y-4">
            <div className="p-2.5 rounded border border-[var(--wt-warning)]/40 bg-[var(--wt-warning)]/5 text-xs text-[var(--wt-text)]">
              <strong>Status Order Book Level-2: {report.microstructure.orderBookStatus}</strong> — {report.microstructure.orderBookDisclosure}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <MetricCard
                label="Amihud ILLIQ (Median)"
                value={formatNum(report.microstructure.amihudIlliquidity.medianIlliqPerBillionIdr, 4)}
                sub={`Rezim: ${report.microstructure.amihudIlliquidity.liquidityRegime} · ${report.microstructure.amihudIlliquidity.unitNote}`}
              />
              <MetricCard
                label="Roll Effective Spread Proxy"
                value={formatNum(report.microstructure.rollSpreadProxyBps, 1, ' bps')}
                sub="Estimasi spread implisit dari autokovarians perubahan harga"
              />
              <MetricCard
                label="Corwin-Schultz High-Low Spread"
                value={formatNum(report.microstructure.corwinSchultzSpreadBps, 1, ' bps')}
                sub="Estimasi spread harian dari rasio rentang High-Low 2 hari"
              />
              <MetricCard
                label="Stress Likuiditas & Vol Nol"
                value={`${report.microstructure.turnoverStressEvents} kejadian`}
                sub={`Zero-volume share: ${report.microstructure.zeroVolumeSharePct.toFixed(2)}%`}
              />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-8">
                <EconoEChart option={amihudOption} height={270} ariaLabel="Grafik Amihud Illiquidity harian dan nilai transaksi emiten" />
              </div>
              <div className="xl:col-span-4">
                <div className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] space-y-3 h-full">
                  <div>
                    <div className="text-xs font-semibold text-[var(--wt-text)]">Kalkulator Eksperimental Order Book Imbalance (OBI)</div>
                    <div className="text-[11px] text-[var(--wt-muted)] mt-0.5">
                      Rumus: OBI = (Bid Depth − Ask Depth) / (Bid Depth + Ask Depth). Input manual bila peneliti memiliki snapshot L2 eksternal.
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--wt-muted)]">Bid Depth (Lot)</span>
                      <input
                        type="number"
                        min={0}
                        value={bidDepth}
                        onChange={(e) => setBidDepth(e.target.value)}
                        className="h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] font-mono"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] text-[var(--wt-muted)]">Ask Depth (Lot)</span>
                      <input
                        type="number"
                        min={0}
                        value={askDepth}
                        onChange={(e) => setAskDepth(e.target.value)}
                        className="h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] font-mono"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCalcObi()}
                    disabled={obiLoading}
                    className="wt-btn-secondary w-full !h-8 text-xs justify-center"
                  >
                    <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{obiLoading ? 'Menghitung OBI...' : 'Hitung OBI'}</span>
                  </button>
                  {obiResult && (
                    <div className="p-2.5 rounded border border-[var(--wt-border)] bg-[var(--wt-surface)] text-xs space-y-1">
                      <div className="font-mono tabular-nums font-semibold">
                        OBI = {obiResult.obi !== null ? obiResult.obi.toFixed(4) : 'NOT AVAILABLE'} ({obiResult.valid ? 'VALID' : 'NOT_AVAILABLE'})
                      </div>
                      <div className="text-[11px] text-[var(--wt-muted)]">{obiResult.interpretation}</div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--wt-muted)]">Pilih saham BEI untuk melihat audit mikrostruktur dan seri Amihud ILLIQ.</p>
        )}
      </Panel>

      {/* PART B: 6-Agent ABM Sandbox (SIMULASI_ABM_BUKAN_DATA_AKTUAL) */}
      <Panel
        title="Bagian B — Agent-Based Market Simulation (6-Agen) · SIMULASI_ABM_BUKAN_DATA_AKTUAL"
        subtitle="Eksperimen in-silico untuk menguji kemunculan fat tails dan volatility clustering dari interaksi agen heterogen. BUKAN data pasar BEI aktual dan BUKAN prediksi harga."
        actions={
          <button
            type="button"
            onClick={onRunAbm}
            disabled={abmLoading}
            className="wt-btn-primary !h-8 !px-3.5 text-xs disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{abmLoading ? 'Menjalankan Simulasi...' : 'Jalankan Simulasi ABM'}</span>
          </button>
        }
      >
        <div className="p-2.5 rounded border border-[#7C3AED]/40 bg-[#7C3AED]/5 text-xs text-[var(--wt-text)] mb-4">
          <strong>LABEL WAJIB: SIMULASI_ABM_BUKAN_DATA_AKTUAL</strong> — Seluruh harga, return, dan spread pada panel di bawah ini dihasilkan secara deterministik dari seed acak ({abmParams.seed}) untuk riset mekanisme mikro-makro.
        </div>

        {/* Parameter Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs mb-4">
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Random Seed</span>
            <input
              type="number"
              min={1}
              max={99999999}
              value={abmParams.seed}
              onChange={(e) => onChangeAbmParams({ seed: Math.max(1, Number(e.target.value) || 1) })}
              className="h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Langkah (Steps)</span>
            <input
              type="number"
              min={60}
              max={600}
              step={20}
              value={abmParams.steps}
              onChange={(e) => onChangeAbmParams({ steps: Math.max(60, Math.min(600, Number(e.target.value) || 240)) })}
              className="h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Herding Intensity ({abmParams.herdingIntensity.toFixed(2)})</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={abmParams.herdingIntensity}
              onChange={(e) => onChangeAbmParams({ herdingIntensity: Number(e.target.value) })}
              className="accent-[#7C3AED]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Liquidity Depth ({abmParams.liquidityDepth.toFixed(2)})</span>
            <input
              type="range"
              min={0.3}
              max={3.5}
              step={0.1}
              value={abmParams.liquidityDepth}
              onChange={(e) => onChangeAbmParams({ liquidityDepth: Number(e.target.value) })}
              className="accent-[#7C3AED]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-[var(--wt-muted)]">Biaya Transaksi (bps)</span>
            <input
              type="number"
              min={0}
              max={150}
              value={abmParams.transactionCostBps}
              onChange={(e) => onChangeAbmParams({ transactionCostBps: Math.max(0, Number(e.target.value) || 0) })}
              className="h-8 px-2 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] font-mono"
            />
          </label>

          {/* 6 Agent Weights */}
          {(
            [
              ['fundamentalistWeight', 'Fundamentalist'],
              ['chartistWeight', 'Chartist / Trend'],
              ['noiseTraderWeight', 'Noise Trader'],
              ['liquidityProviderWeight', 'Liquidity Provider'],
              ['institutionalWeight', 'Institutional-like'],
              ['marketMakerWeight', 'Market Maker'],
            ] as Array<[keyof EconoAbmParams, string]>
          ).map(([key, label]) => (
            <label key={key} className="flex flex-col gap-1">
              <span className="text-[11px] text-[var(--wt-muted)]">
                {label} ({Number(abmParams[key]).toFixed(2)})
              </span>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.02}
                value={Number(abmParams[key])}
                onChange={(e) => onChangeAbmParams({ [key]: Number(e.target.value) })}
                className="accent-[#0284C7]"
              />
            </label>
          ))}
        </div>

        {abmResult && (
          <div className="space-y-4">
            <EconoEChart option={abmPriceOption} height={300} ariaLabel="Lintasan harga simulasi ABM dibandingkan nilai fundamental sintetis" />

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
              <div className="xl:col-span-5">
                <div className="p-3 rounded border border-[var(--wt-border)] bg-[var(--wt-bg)] text-xs space-y-2">
                  <div className="font-semibold text-[var(--wt-text)]">Verifikasi Kemunculan Stylized Facts (Simulasi)</div>
                  <div className="grid grid-cols-2 gap-2 font-mono tabular-nums">
                    <div>Excess Kurtosis: <strong>{abmResult.stylizedFactComparison.simulatedExcessKurtosis.toFixed(2)}</strong></div>
                    <div>Skewness: <strong>{abmResult.stylizedFactComparison.simulatedSkewness.toFixed(3)}</strong></div>
                    <div>ACF(|r|, 1): <strong>{abmResult.stylizedFactComparison.simulatedLag1AbsAcf.toFixed(3)}</strong></div>
                    <div>Max Drawdown: <strong>{abmResult.stylizedFactComparison.simulatedMaxDrawdownPct.toFixed(2)}%</strong></div>
                    <div>Avg Spread: <strong>{abmResult.stylizedFactComparison.simulatedAvgSpreadBps.toFixed(1)} bps</strong></div>
                    <div>Std Return: <strong>{abmResult.stylizedFactComparison.simulatedStdPct.toFixed(2)}%</strong></div>
                  </div>
                  <div className="pt-2 border-t border-[var(--wt-border)] flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                    <span>Fat Tails Muncul: <strong>{abmResult.stylizedFactComparison.fatTailsEmerged ? 'YA' : 'TIDAK'}</strong></span>
                    <span>Vol Clustering Muncul: <strong>{abmResult.stylizedFactComparison.volClusteringEmerged ? 'YA' : 'TIDAK'}</strong></span>
                  </div>
                </div>
              </div>

              <div className="xl:col-span-7">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-[var(--wt-border)] text-left text-[11px] text-[var(--wt-muted)]">
                        <th className="py-1.5 pr-2">Tipe Agen (6-Agen ABM)</th>
                        <th className="py-1.5 px-2 text-right">Bobot</th>
                        <th className="py-1.5 px-2 text-right">Pangsa Order</th>
                        <th className="py-1.5 pl-2">Aturan Perilaku</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--wt-border)]">
                      {abmResult.agentSummary.map((ag) => (
                        <tr key={ag.agentType}>
                          <td className="py-1.5 pr-2 font-medium text-[var(--wt-text)]">{ag.agentType}</td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">{ag.weightPct.toFixed(1)}%</td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">{ag.avgOrderSharePct.toFixed(1)}%</td>
                          <td className="py-1.5 pl-2 text-[11px] text-[var(--wt-muted)]">{ag.behavioralRule}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
