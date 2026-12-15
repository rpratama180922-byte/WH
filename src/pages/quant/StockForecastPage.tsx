import React, { useMemo, useState } from 'react';
import { AlertTriangle, Play } from 'lucide-react';
import { useQuantLab } from '../../context/QuantLabContext.tsx';
import { useTerminal } from '../../context/TerminalContext.tsx';
import { QuantLabChrome } from '../../components/quant/QuantLabChrome.tsx';
import {
  EmptyState,
  MetricStrip,
  Panel,
  SectionHeader,
  StatusTextBadge,
} from '../../components/ui/TerminalPrimitives.tsx';
import { EChartBox } from '../../components/ui/TerminalPrimitives.tsx';
import type { EChartsCoreOption } from '../../lib/echartsLoader.ts';
import { formatIDR } from '../../lib/finance.ts';

interface HorizonForecast {
  horizonDays: number;
  forecast: number;
  lowerP10: number;
  medianP50: number;
  upperP90: number;
}

interface ForecastResult {
  symbol: string;
  model: string;
  horizons: HorizonForecast[];
  evaluation: Array<{
    horizonDays: number;
    lstm: { mae: number; rmse: number; mapePct: number; observations: number };
  }>;
  benchmarks: Record<string, Array<{
    horizonDays: number;
    mae: number;
    rmse: number;
    mapePct: number;
    observations: number;
  }>>;
  chronologicalSplit: {
    train: { end: string; bars: number };
    validation: { end: string; bars: number };
    holdout: { end: string; bars: number };
  };
  walkForward: Array<{ fold: number; trainEnd: string; testEnd: string; trainBars: number; testBars: number }>;
  scenarios: { bearish: number[]; base: number[]; bullish: number[] };
  dataQuality: { bars: number; from: string; to: string; duplicatesRemoved: number };
  governance: Record<string, unknown>;
  generatedAt: string;
}

export function StockForecastPage() {
  const { activeSymbol } = useQuantLab();
  const { apiV1Fetch } = useQuantLab();
  const { notify } = useTerminal();
  const [symbol, setSymbol] = useState(activeSymbol || 'BBCA');
  const [horizonsText, setHorizonsText] = useState('1,5,10,20');
  const [lookback, setLookback] = useState(20);
  const [epochs, setEpochs] = useState(25);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ForecastResult | null>(null);

  const runForecast = async (event: React.FormEvent) => {
    event.preventDefault();
    setRunning(true);
    setError(null);
    try {
      const horizons = horizonsText
        .split(',')
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isInteger(value) && value > 0 && value <= 60);
      if (horizons.length === 0) throw new Error('Masukkan minimal satu horizon, misalnya 1,5,10,20.');
      const response = await apiV1Fetch<ForecastResult>('/forecast/stock', {
        method: 'POST',
        body: JSON.stringify({
          symbol: symbol.trim().toUpperCase(),
          horizons,
          lookback,
          epochs,
        }),
      });
      setResult(response);
      notify('success', `Forecast LSTM ${response.symbol} selesai.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Forecast gagal dijalankan.';
      setError(message);
      notify('error', message);
    } finally {
      setRunning(false);
    }
  };

  const chartOption = useMemo<EChartsCoreOption>(() => {
    if (!result) return {};
    const labels = result.horizons.map((row) => `${row.horizonDays}D`);
    return {
      grid: { top: 28, right: 22, bottom: 32, left: 70 },
      tooltip: { trigger: 'axis' },
      legend: { top: 0, textStyle: { fontSize: 11 } },
      xAxis: { type: 'category', data: labels },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => formatIDR(v) } },
      series: [
        { name: 'Bearish P10', type: 'line', data: result.scenarios.bearish, lineStyle: { type: 'dashed', color: '#EF4444' } },
        { name: 'Base P50', type: 'line', data: result.scenarios.base, lineStyle: { color: '#38BDF8', width: 2 } },
        { name: 'Bullish P90', type: 'line', data: result.scenarios.bullish, lineStyle: { type: 'dashed', color: '#22C55E' } },
      ],
    };
  }, [result]);

  return (
    <div className="space-y-3" data-testid="stock-forecast-page">
      <QuantLabChrome
        title="Stock Price Forecasting Engine"
        subtitle="Direct-multi-horizon LSTM dengan split kronologis, scaling fit hanya pada train, benchmark nyata, walk-forward, dan interval residual."
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        <Panel className="xl:col-span-4 p-3.5 space-y-3">
          <SectionHeader title="Konfigurasi Forecast" />
          <form onSubmit={runForecast} className="space-y-2.5 text-xs">
            <label className="block">
              <span className="block text-[10px] text-[var(--wt-muted)] mb-1">Ticker IDX</span>
              <input
                value={symbol}
                onChange={(event) => setSymbol(event.target.value)}
                className="wt-input w-full !h-8 font-mono text-[11px]"
                aria-label="Ticker forecast"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] text-[var(--wt-muted)] mb-1">Horizon (hari bursa)</span>
              <input
                value={horizonsText}
                onChange={(event) => setHorizonsText(event.target.value)}
                className="wt-input w-full !h-8 font-mono text-[11px]"
                aria-label="Horizon forecast"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className="block text-[10px] text-[var(--wt-muted)] mb-1">Lookback</span>
                <input type="number" min={5} max={60} value={lookback} onChange={(event) => setLookback(Number(event.target.value))} className="wt-input w-full !h-8" />
              </label>
              <label>
                <span className="block text-[10px] text-[var(--wt-muted)] mb-1">Epochs</span>
                <input type="number" min={1} max={100} value={epochs} onChange={(event) => setEpochs(Number(event.target.value))} className="wt-input w-full !h-8" />
              </label>
            </div>
            <button type="submit" disabled={running} className="wt-primary-button w-full" aria-label="Run stock forecast">
              {running ? 'Training LSTM...' : <><Play className="w-3.5 h-3.5" /> Jalankan Forecast</>}
            </button>
          </form>

          {error && (
            <div className="rounded border border-red-500/30 bg-red-500/10 p-2.5 text-[11px] text-red-300" role="alert">
              <div className="flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" /> Data atau runtime belum memenuhi syarat</div>
              <div className="mt-1">{error}</div>
            </div>
          )}
        </Panel>

        <div className="xl:col-span-8 space-y-3">
          {!result && !error && (
            <EmptyState
              title="Belum ada forecast"
              description="Pilih ticker dan horizon, lalu jalankan engine. Hasil hanya dibuat dari OHLCV historis yang tersedia."
            />
          )}
          {result && (
            <>
              <MetricStrip
                items={[
                  { label: 'Model', value: 'LSTM Direct', tone: 'neutral' },
                  { label: 'Bars', value: String(result.dataQuality.bars), tone: 'neutral' },
                  { label: 'Train End', value: result.chronologicalSplit.train.end, tone: 'positive' },
                  { label: 'Holdout End', value: result.chronologicalSplit.holdout.end, tone: 'warning' },
                ]}
              />
              <Panel className="p-3.5">
                <SectionHeader title="Skenario Prediksi & Interval Residual" />
                <EChartBox option={chartOption} height={280} />
                <p className="mt-2 text-[10px] text-[var(--wt-muted)]">
                  Interval residual empiris bukan jaminan hasil; proyeksi ini untuk riset analitis, bukan rekomendasi investasi.
                </p>
              </Panel>
              <Panel className="p-3.5">
                <SectionHeader title="Forecast per Horizon" />
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]" data-testid="forecast-horizons-table">
                    <thead className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                      <tr><th className="text-left py-2">Horizon</th><th className="text-right">Bearish P10</th><th className="text-right">Base P50</th><th className="text-right">Bullish P90</th></tr>
                    </thead>
                    <tbody>
                      {result.horizons.map((row) => (
                        <tr key={row.horizonDays} className="border-b border-[var(--wt-border)]/50">
                          <td className="py-2 font-mono">{row.horizonDays} hari</td>
                          <td className="text-right font-mono">{formatIDR(row.lowerP10)}</td>
                          <td className="text-right font-mono text-[var(--wt-blue-text)]">{formatIDR(row.medianP50)}</td>
                          <td className="text-right font-mono">{formatIDR(row.upperP90)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
              <Panel className="p-3.5">
                <SectionHeader title="Evaluasi Holdout: LSTM vs Benchmark" />
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px]" data-testid="forecast-benchmark-table">
                    <thead className="text-[var(--wt-muted)] border-b border-[var(--wt-border)]">
                      <tr>
                        <th className="text-left py-2">Horizon / Model</th>
                        <th className="text-right">MAE</th>
                        <th className="text-right">RMSE</th>
                        <th className="text-right">MAPE</th>
                        <th className="text-right">Observasi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.evaluation.flatMap((row) => {
                        const models: Array<{
                          name: string;
                          metrics: { mae: number; rmse: number; mapePct: number; observations: number };
                        }> = [{ name: 'LSTM', metrics: row.lstm }];
                        for (const [name, values] of Object.entries(result.benchmarks)) {
                          const metrics = values.find((value) => value.horizonDays === row.horizonDays);
                          if (metrics) models.push({ name, metrics });
                        }
                        return models.map((entry) => (
                          <tr key={`${row.horizonDays}-${entry.name}`} className="border-b border-[var(--wt-border)]/50">
                            <td className="py-2 font-mono">{row.horizonDays}D · {entry.name}</td>
                            <td className="text-right font-mono">{formatIDR(entry.metrics.mae)}</td>
                            <td className="text-right font-mono">{formatIDR(entry.metrics.rmse)}</td>
                            <td className="text-right font-mono">{entry.metrics.mapePct.toFixed(2)}%</td>
                            <td className="text-right font-mono">{entry.metrics.observations}</td>
                          </tr>
                        ));
                      })}
                    </tbody>
                  </table>
                </div>
              </Panel>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Panel className="p-3.5">
                  <SectionHeader title="Walk-Forward Holdout" />
                  {result.walkForward.map((fold) => (
                    <div key={fold.fold} className="flex items-center justify-between py-1.5 border-b border-[var(--wt-border)]/40 text-[11px]">
                      <span>Fold {fold.fold}</span>
                      <span className="font-mono text-[var(--wt-muted)]">{fold.trainEnd} → {fold.testEnd}</span>
                    </div>
                  ))}
                </Panel>
                <Panel className="p-3.5">
                  <SectionHeader title="Governance" />
                  <div className="flex flex-wrap gap-2">
                    <StatusTextBadge label="Train-only scaling" tone="positive" />
                    <StatusTextBadge label="No shuffle" tone="positive" />
                    <StatusTextBadge label="Past-only features" tone="info" />
                  </div>
                  <div className="mt-2 text-[10.5px] text-[var(--wt-muted)]">
                    {result.dataQuality.from} – {result.dataQuality.to} · {result.dataQuality.duplicatesRemoved} duplikat dihapus
                  </div>
                </Panel>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
