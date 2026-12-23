import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  Minus,
  RefreshCw,
} from 'lucide-react';
import { buildDcfScenarios, type DcfModelInputs, type DcfModelOutput } from '../../lib/dcfModelMath.ts';
import type { StockFundamentalDcfProfile } from '../../lib/dcfStockFundamentals.ts';
import {
  buildValuationVsPriceSeries,
  computePriceChangeSummary,
  computeValuationGaugeMetrics,
  type DcfPricePoint,
  type DcfPriceRangeKey,
} from '../../lib/dcfValuationMarketChart.ts';

export interface DcfValuationComparisonChartProps {
  inputs: DcfModelInputs;
  output: DcfModelOutput;
  activeStockProfile: StockFundamentalDcfProfile | null;
  onMarketPriceSync?: (livePrice: number) => void;
}

const RANGE_OPTIONS: DcfPriceRangeKey[] = ['1M', '3M', '6M', '1Y'];
const LIVE_POLL_INTERVAL_MS = 60_000;

function fmtRp(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return `Rp${Math.round(v).toLocaleString('id-ID')}`;
}

function fmtSignedPct(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return '—';
  const sign = v >= 0 ? '+' : '';
  return `${sign}${v.toFixed(1)}%`;
}

function pctTone(v: number | null): string {
  if (v === null || !Number.isFinite(v)) return 'text-[var(--wt-muted)]';
  if (v >= 8) return 'text-emerald-600 dark:text-emerald-400';
  if (v <= -8) return 'text-rose-600 dark:text-rose-400';
  return 'text-amber-600 dark:text-amber-400';
}

export function DcfValuationComparisonChart({
  inputs,
  output,
  activeStockProfile,
  onMarketPriceSync,
}: DcfValuationComparisonChartProps) {
  const [range, setRange] = useState<DcfPriceRangeKey>('6M');
  const [priceHistory, setPriceHistory] = useState<DcfPricePoint[]>([]);
  const [stats52w, setStats52w] = useState<{ low: number | null; high: number | null }>({
    low: null,
    high: null,
  });
  const [loading, setLoading] = useState(false);
  const [fetchSource, setFetchSource] = useState<'live' | 'unavailable'>('unavailable');
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string | null>(null);

  const symbol = activeStockProfile?.symbol ?? null;

  const fetchLiveMarketSeries = useCallback(
    async (targetSymbol: string, syncInputPrice: boolean) => {
      setLoading(true);
      try {
        const res = await fetch(`/api/market/stocks/${encodeURIComponent(targetSymbol)}`);
        if (!res.ok) {
          setFetchSource('unavailable');
          return;
        }
        const data = await res.json();
        const rawPrices: DcfPricePoint[] = Array.isArray(data?.prices)
          ? data.prices
              .map((p: { date?: string; close?: number; volume?: number }) => ({
                date: String(p?.date ?? ''),
                close: Number(p?.close ?? NaN),
                volume: Number(p?.volume ?? 0),
              }))
              .filter((p: DcfPricePoint) => Boolean(p.date) && Number.isFinite(p.close) && p.close > 0)
          : [];

        if (rawPrices.length > 0) {
          const sorted = [...rawPrices].sort((a, b) => a.date.localeCompare(b.date));
          setPriceHistory(sorted);
          setFetchSource('live');
          const latest = sorted[sorted.length - 1];
          if (syncInputPrice && onMarketPriceSync && Number.isFinite(latest.close) && latest.close > 0) {
            onMarketPriceSync(Math.round(latest.close));
          }
          setLastUpdatedLabel(
            new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
          );
        } else {
          setPriceHistory([]);
          setFetchSource('unavailable');
        }

        const low52w = Number(data?.statistics?.low52w ?? NaN);
        const high52w = Number(data?.statistics?.high52w ?? NaN);
        setStats52w({
          low: Number.isFinite(low52w) && low52w > 0 ? low52w : null,
          high: Number.isFinite(high52w) && high52w > 0 ? high52w : null,
        });
      } catch {
        setFetchSource('unavailable');
      } finally {
        setLoading(false);
      }
    },
    [onMarketPriceSync]
  );

  // Fetch on symbol change & refresh periodically while a ticker is active
  useEffect(() => {
    if (!symbol) {
      setPriceHistory([]);
      setStats52w({ low: null, high: null });
      setFetchSource('unavailable');
      setLastUpdatedLabel(null);
      return;
    }

    void fetchLiveMarketSeries(symbol, false);
    const timer = window.setInterval(() => {
      void fetchLiveMarketSeries(symbol, true);
    }, LIVE_POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [symbol, fetchLiveMarketSeries]);

  const scenarios = useMemo(() => buildDcfScenarios(inputs), [inputs]);
  const bearPrice = scenarios.find((s) => s.id === 'bear')?.output.intrinsicPrice ?? null;
  const bullPrice = scenarios.find((s) => s.id === 'bull')?.output.intrinsicPrice ?? null;
  const basePrice = output.valid ? output.intrinsicPrice : null;

  const band = useMemo(
    () => ({
      bearPrice,
      basePrice,
      bullPrice,
      marketPrice: inputs.marketPrice,
      low52w: stats52w.low,
      high52w: stats52w.high,
    }),
    [bearPrice, basePrice, bullPrice, inputs.marketPrice, stats52w]
  );

  const gauge = useMemo(() => computeValuationGaugeMetrics(band), [band]);
  const series = useMemo(
    () => buildValuationVsPriceSeries(priceHistory, band, range),
    [priceHistory, band, range]
  );
  const priceSummary = useMemo(() => computePriceChangeSummary(series), [series]);

  const yDomain = useMemo<[number, number]>(() => {
    const vals: number[] = series.map((d) => d.close);
    if (inputs.marketPrice > 0) vals.push(inputs.marketPrice);
    if (bearPrice && bearPrice > 0) vals.push(bearPrice);
    if (basePrice && basePrice > 0) vals.push(basePrice);
    if (bullPrice && bullPrice > 0) vals.push(bullPrice);
    if (vals.length === 0) return [0, 1000];
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = Math.max((max - min) * 0.12, max * 0.05, 50);
    return [Math.max(0, Math.floor(min - pad)), Math.ceil(max + pad)];
  }, [series, inputs.marketPrice, bearPrice, basePrice, bullPrice]);

  const verdictIcon =
    gauge.verdict === 'UNDERVALUED' ? (
      <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
    ) : gauge.verdict === 'OVERVALUED' ? (
      <ArrowDownRight className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
    ) : (
      <Minus className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
    );

  const verdictTextTone =
    gauge.verdict === 'UNDERVALUED'
      ? 'text-emerald-600 dark:text-emerald-400'
      : gauge.verdict === 'OVERVALUED'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-amber-600 dark:text-amber-400';

  const activeBandLow =
    bearPrice !== null && bullPrice !== null ? Math.min(bearPrice, bullPrice) : null;
  const activeBandHigh =
    bearPrice !== null && bullPrice !== null ? Math.max(bearPrice, bullPrice) : null;

  return (
    <section
      className="border-b border-[var(--wt-border)] bg-[var(--wt-surface)]/30 px-4 py-3.5 space-y-3"
      data-testid="dcf-valuation-comparison-chart"
    >
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <h3 className="text-[12.5px] font-semibold text-[var(--wt-text)]">
              Valuasi DCF vs Harga Pasar Aktual
            </h3>
            <span className={`inline-flex items-center gap-0.5 text-[11.5px] font-medium ${verdictTextTone}`}>
              {verdictIcon}
              {gauge.verdictLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--wt-muted)] tabular-nums">
            <span>
              {activeStockProfile
                ? `${activeStockProfile.symbol} · ${activeStockProfile.name}`
                : 'Harga acuan parameter manual'}
            </span>
            {priceSummary.latestClose !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Terakhir {fmtRp(priceSummary.latestClose)}
                  {priceSummary.dailyDeltaPct !== null
                    ? ` (${fmtSignedPct(priceSummary.dailyDeltaPct)})`
                    : ''}
                </span>
              </>
            )}
            {lastUpdatedLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span>Diperbarui {lastUpdatedLabel}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {symbol && (
            <div
              className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--wt-elevated)]"
              role="group"
              aria-label="Rentang grafik harga historis"
            >
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRange(opt)}
                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors tabular-nums ${
                    range === opt
                      ? 'bg-[var(--wt-surface)] text-[var(--wt-text)] shadow-xs'
                      : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {symbol && (
            <button
              type="button"
              data-testid="dcf-refresh-live-price-btn"
              onClick={() => void fetchLiveMarketSeries(symbol, true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--wt-border)] bg-[var(--wt-surface)] text-[11px] font-medium text-[var(--wt-text)] hover:bg-[var(--wt-elevated)] disabled:opacity-50 transition-colors whitespace-nowrap"
              title="Perbarui harga pasar aktual dari endpoint bursa"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
              Perbarui Harga
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Time-Series Chart + Valuation Range Football-Field */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left: Real Historical Price vs DCF Band */}
        <div className="xl:col-span-8 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3 flex flex-col min-h-[235px]">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 text-[11px] text-[var(--wt-muted)]">
            <span className="font-medium text-[var(--wt-text)]">
              {symbol && fetchSource === 'live'
                ? `Pergerakan Harga ${symbol} vs Koridor Nilai Wajar DCF (${range})`
                : 'Koridor Harga Historis vs Nilai Wajar DCF'}
            </span>
            <div className="flex flex-wrap items-center gap-3 text-[10.5px] tabular-nums">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-[2px] bg-sky-500" />
                Harga Aktual
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-[2px] bg-[var(--wt-blue)]" />
                Base DCF
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-[2px] bg-emerald-500" />
                Bull
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-[2px] bg-rose-500" />
                Bear
              </span>
            </div>
          </div>

          {series.length >= 2 ? (
            <div className="flex-1 w-full min-h-[190px]">
              <ResponsiveContainer width="100%" height={195}>
                <ComposedChart data={series} margin={{ top: 8, right: 14, left: 4, bottom: 2 }}>
                  <defs>
                    <linearGradient id="dcfPriceAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0284c7" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#0284c7" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--wt-border)" opacity={0.55} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 10, fill: 'var(--wt-muted)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--wt-border)' }}
                    minTickGap={28}
                  />
                  <YAxis
                    domain={yDomain}
                    tick={{ fontSize: 10, fill: 'var(--wt-muted)' }}
                    tickLine={false}
                    axisLine={false}
                    width={54}
                    tickFormatter={(v: number) =>
                      v >= 1000 ? `${(v / 1000).toFixed(1)}rb` : String(Math.round(v))
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--wt-surface)',
                      border: '1px solid var(--wt-border)',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      color: 'var(--wt-text)',
                    }}
                    formatter={(value: unknown, name: unknown) => {
                      const num = Number(value);
                      const labelMap: Record<string, string> = {
                        close: 'Harga Aktual',
                      };
                      return [fmtRp(num), labelMap[String(name)] ?? String(name)];
                    }}
                    labelFormatter={(lbl, payload) => {
                      const first = payload?.[0]?.payload as { date?: string; gapToBasePct?: number | null } | undefined;
                      const gap =
                        first?.gapToBasePct !== null && first?.gapToBasePct !== undefined
                          ? ` · Gap ke DCF Base ${fmtSignedPct(first.gapToBasePct)}`
                          : '';
                      return `${first?.date ?? lbl}${gap}`;
                    }}
                  />
                  {activeBandLow !== null && activeBandHigh !== null && (
                    <ReferenceArea
                      y1={activeBandLow}
                      y2={activeBandHigh}
                      fill="#10b981"
                      fillOpacity={0.07}
                      ifOverflow="extendDomain"
                    />
                  )}
                  {bearPrice !== null && (
                    <ReferenceLine
                      y={bearPrice}
                      stroke="#e11d48"
                      strokeDasharray="4 4"
                      strokeWidth={1.25}
                    />
                  )}
                  {basePrice !== null && (
                    <ReferenceLine
                      y={basePrice}
                      stroke="var(--wt-blue)"
                      strokeWidth={1.75}
                    />
                  )}
                  {bullPrice !== null && (
                    <ReferenceLine
                      y={bullPrice}
                      stroke="#059669"
                      strokeDasharray="4 4"
                      strokeWidth={1.25}
                    />
                  )}
                  <Area
                    type="monotone"
                    dataKey="close"
                    stroke="#0284c7"
                    strokeWidth={2}
                    fill="url(#dcfPriceAreaGrad)"
                    dot={false}
                    activeDot={{ r: 4, fill: '#0284c7', stroke: 'var(--wt-surface)', strokeWidth: 2 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8 space-y-1.5 border border-dashed border-[var(--wt-border)] rounded-md bg-[var(--wt-elevated)]/20">
              <div className="text-[12.5px] font-medium text-[var(--wt-text)]">
                {loading
                  ? `Memuat histori harga aktual ${symbol}...`
                  : symbol
                    ? `Histori harga pasar untuk ${symbol} belum tersedia di server saat ini.`
                    : 'Pilih emiten BEI di panel tarik data di atas untuk menampilkan grafik harga pasar aktual.'}
              </div>
              <p className="text-[11.5px] text-[var(--wt-muted)] max-w-md">
                {symbol
                  ? 'Rentang valuasi DCF di samping tetap membandingkan harga acuan aktif dengan skenario Bear, Base, dan Bull secara langsung.'
                  : 'Saat ini panel rentang valuasi di samping membandingkan harga acuan manual terhadap hasil DCF real-time.'}
              </p>
            </div>
          )}
        </div>

        {/* Right: Real-Time Football-Field Valuation Range Bar & Table */}
        <div className="xl:col-span-4 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-surface)] p-3 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-[var(--wt-text)]">Rentang Nilai Wajar (Football Field)</span>
              <span className="text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                MOS {fmtSignedPct(gauge.marginOfSafetyPct)}
              </span>
            </div>

            {/* DCF Fair Value Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                <span>Koridor DCF (Bear – Bull)</span>
                <span>
                  {fmtRp(bearPrice)} – {fmtRp(bullPrice)}
                </span>
              </div>
              <div className="relative h-6 rounded-md bg-[var(--wt-elevated)] overflow-visible">
                {gauge.bearPct !== null && gauge.bullPct !== null && (
                  <div
                    className="absolute top-1.5 bottom-1.5 rounded bg-emerald-500/25 border border-emerald-500/45"
                    style={{
                      left: `${Math.min(gauge.bearPct, gauge.bullPct)}%`,
                      width: `${Math.max(2, Math.abs(gauge.bullPct - gauge.bearPct))}%`,
                    }}
                  />
                )}
                {gauge.basePct !== null && (
                  <div
                    className="absolute top-0.5 bottom-0.5 w-[2.5px] bg-[var(--wt-blue)] rounded-full"
                    style={{ left: `${gauge.basePct}%` }}
                    title={`Base DCF: ${fmtRp(basePrice)}`}
                  />
                )}
                <div
                  className="absolute -top-0.5 -bottom-0.5 w-[3px] bg-sky-500 rounded-full shadow-xs"
                  style={{ left: `${gauge.marketPct}%` }}
                  title={`Harga Pasar Aktual: ${fmtRp(inputs.marketPrice)}`}
                />
              </div>
              <div className="flex justify-between text-[10px] text-[var(--wt-muted)] tabular-nums">
                <span>{fmtRp(gauge.minScale)}</span>
                <span className="text-sky-600 dark:text-sky-400 font-medium">
                  Pasar {fmtRp(inputs.marketPrice)}
                </span>
                <span>{fmtRp(gauge.maxScale)}</span>
              </div>
            </div>

            {/* 52-Week Market Range Bar (only when real 52W data exists) */}
            {gauge.low52wPct !== null && gauge.high52wPct !== null && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[10.5px] text-[var(--wt-muted)] tabular-nums">
                  <span>Rentang Pasar 52 Minggu</span>
                  <span>
                    {fmtRp(stats52w.low)} – {fmtRp(stats52w.high)}
                  </span>
                </div>
                <div className="relative h-4 rounded-md bg-[var(--wt-elevated)]">
                  <div
                    className="absolute top-1 bottom-1 rounded bg-sky-500/25 border border-sky-500/40"
                    style={{
                      left: `${Math.min(gauge.low52wPct, gauge.high52wPct)}%`,
                      width: `${Math.max(2, Math.abs(gauge.high52wPct - gauge.low52wPct))}%`,
                    }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-[3px] bg-sky-500 rounded-full"
                    style={{ left: `${gauge.marketPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Compact Comparison Breakdown Table */}
          <table className="w-full text-[11.5px] tabular-nums border-t border-[var(--wt-border)]">
            <tbody className="divide-y divide-[var(--wt-border)]">
              <tr>
                <td className="py-1.5 text-[var(--wt-muted)]">Skenario Bear</td>
                <td className="py-1.5 text-right font-medium text-[var(--wt-text)]">{fmtRp(bearPrice)}</td>
                <td className={`py-1.5 text-right font-semibold w-16 ${pctTone(gauge.downsideToBearPct)}`}>
                  {fmtSignedPct(gauge.downsideToBearPct)}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 font-medium text-[var(--wt-text)]">Base (DCF Aktif)</td>
                <td className="py-1.5 text-right font-semibold text-[var(--wt-blue)]">{fmtRp(basePrice)}</td>
                <td className={`py-1.5 text-right font-semibold w-16 ${pctTone(gauge.upsideToBasePct)}`}>
                  {fmtSignedPct(gauge.upsideToBasePct)}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-[var(--wt-muted)]">Skenario Bull</td>
                <td className="py-1.5 text-right font-medium text-[var(--wt-text)]">{fmtRp(bullPrice)}</td>
                <td className={`py-1.5 text-right font-semibold w-16 ${pctTone(gauge.upsideToBullPct)}`}>
                  {fmtSignedPct(gauge.upsideToBullPct)}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-[var(--wt-muted)]">Harga Pasar Aktual</td>
                <td className="py-1.5 text-right font-semibold text-sky-600 dark:text-sky-400">
                  {fmtRp(inputs.marketPrice)}
                </td>
                <td className="py-1.5 text-right text-[var(--wt-muted)] w-16">
                  {priceSummary.dailyDeltaPct !== null ? fmtSignedPct(priceSummary.dailyDeltaPct) : 'Acuan'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
