import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Scale, CheckCircle2, RefreshCw } from 'lucide-react';
import { useTerminal, type PortfolioRecord } from '../../context/TerminalContext.tsx';
import { fetchJson } from '../../lib/apiClient.ts';
import { buildAlignedPortfolioAnalysis, type DashboardPeriodKey } from '../../lib/analytics.ts';
import { formatCompactIDR, formatPct } from '../../lib/finance.ts';
import {
  AiNarrativeDiagnosisBox,
  type NarrativeDiagnosisResponse,
} from '../ui/AiNarrativeDiagnosisBox.tsx';

const LINE_COLORS = [
  '#2563EB', // blue
  '#10B981', // emerald
  '#F59E0B', // amber
  '#8B5CF6', // violet
  '#EC4899', // pink
];

const PERIOD_OPTIONS: Array<{ value: DashboardPeriodKey; label: string }> = [
  { value: '1M', label: '1B' },
  { value: '3M', label: '3B' },
  { value: '6M', label: '6B' },
  { value: 'YTD', label: 'YTD' },
  { value: '1Y', label: '1T' },
  { value: 'ALL', label: 'Semua' },
];

export interface PortfolioBenchmarkRow {
  id: string;
  name: string;
  isActive: boolean;
  totalValue: number;
  cashRatioPct: number;
  totalReturnPct: number | null;
  periodReturnPct: number | null;
  ihsgPeriodReturnPct: number | null;
  alphaVsIhsgPct: number | null;
  sharpeRatio: number | null;
  beta: number | null;
  maxDrawdownPct: number;
  holdingsCount: number;
}

export function buildMultiPortfolioBenchmarkComparison(input: {
  portfolios: PortfolioRecord[];
  activePortfolioId: string;
  ihsgBars: Array<{ date: string; close: number }>;
  holdingPriceMap: Record<string, Array<{ date: string; close: number }>>;
  period: DashboardPeriodKey;
}): {
  rows: PortfolioBenchmarkRow[];
  chartData: Array<Record<string, string | number>>;
  ihsgPeriodReturnPct: number | null;
} {
  const { portfolios, activePortfolioId, ihsgBars, holdingPriceMap, period } = input;
  const chartPointMap = new Map<string, Record<string, string | number>>();
  const rows: PortfolioBenchmarkRow[] = [];
  let ihsgPeriodReturnPct: number | null = null;

  for (const portfolio of portfolios) {
    const analysis = buildAlignedPortfolioAnalysis(
      ihsgBars,
      holdingPriceMap,
      portfolio.summary.holdings ?? [],
      period
    );

    if (analysis.series.length > 0) {
      const firstPt = analysis.series[0];
      const lastPt = analysis.series[analysis.series.length - 1];
      const pRet = lastPt.portfolioIdx - firstPt.portfolioIdx;
      const bRet = lastPt.ihsgIdx - firstPt.ihsgIdx;
      if (ihsgPeriodReturnPct === null) {
        ihsgPeriodReturnPct = bRet;
      }

      for (const pt of analysis.series) {
        const existing = chartPointMap.get(pt.date) ?? {
          date: pt.date,
          IHSG: Number(pt.ihsgIdx.toFixed(2)),
        };
        existing[portfolio.id] = Number(pt.portfolioIdx.toFixed(2));
        chartPointMap.set(pt.date, existing);
      }

      const cashRatioPct =
        portfolio.summary.totalValue > 0
          ? (portfolio.summary.cashBalance / portfolio.summary.totalValue) * 100
          : 0;

      rows.push({
        id: portfolio.id,
        name: portfolio.name,
        isActive: portfolio.id === activePortfolioId,
        totalValue: portfolio.summary.totalValue,
        cashRatioPct,
        totalReturnPct: portfolio.summary.totalReturnPct,
        periodReturnPct: pRet,
        ihsgPeriodReturnPct: bRet,
        alphaVsIhsgPct: pRet - bRet,
        sharpeRatio: analysis.risk.sharpeRatio,
        beta: analysis.risk.beta,
        maxDrawdownPct: analysis.risk.maxDrawdownPct,
        holdingsCount: (portfolio.summary.holdings ?? []).length,
      });
    } else {
      const cashRatioPct =
        portfolio.summary.totalValue > 0
          ? (portfolio.summary.cashBalance / portfolio.summary.totalValue) * 100
          : 0;
      rows.push({
        id: portfolio.id,
        name: portfolio.name,
        isActive: portfolio.id === activePortfolioId,
        totalValue: portfolio.summary.totalValue,
        cashRatioPct,
        totalReturnPct: portfolio.summary.totalReturnPct,
        periodReturnPct: null,
        ihsgPeriodReturnPct: null,
        alphaVsIhsgPct: null,
        sharpeRatio: null,
        beta: null,
        maxDrawdownPct: 0,
        holdingsCount: (portfolio.summary.holdings ?? []).length,
      });
    }
  }

  const chartData = [...chartPointMap.values()].sort((a, b) =>
    String(a.date).localeCompare(String(b.date))
  );

  return { rows, chartData, ihsgPeriodReturnPct };
}

export const PortfolioBenchmarkComparisonPanel: React.FC = () => {
  const { portfolios, activePortfolioId, setActivePortfolioId } = useTerminal();
  const [period, setPeriod] = useState<DashboardPeriodKey>('6M');
  const [ihsgBars, setIhsgBars] = useState<Array<{ date: string; close: number }>>([]);
  const [holdingPriceMap, setHoldingPriceMap] = useState<Record<string, Array<{ date: string; close: number }>>>({});
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<NarrativeDiagnosisResponse | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const uniqueSymbols = useMemo(() => {
    const syms = new Set<string>();
    for (const p of portfolios) {
      for (const h of p.summary.holdings ?? []) {
        if (h.symbol) syms.add(h.symbol.toUpperCase());
      }
    }
    return [...syms].slice(0, 18);
  }, [portfolios]);

  const symbolKey = uniqueSymbols.join(',');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetchJson<{ bars?: Array<{ date: string; close: number }> }>('/api/market/indices/%5EJKSE/history')
        .then((d) => d.bars ?? [])
        .catch(() => []),
      Promise.all(
        uniqueSymbols.map((sym) =>
          fetchJson<{ prices?: Array<{ date: string; close: number }> }>(`/api/market/stocks/${encodeURIComponent(sym)}`)
            .then((d) => ({ sym, prices: d.prices ?? [] }))
            .catch(() => ({ sym, prices: [] }))
        )
      ),
    ])
      .then(([bars, priceResults]) => {
        if (cancelled) return;
        setIhsgBars(bars);
        const map: Record<string, Array<{ date: string; close: number }>> = {};
        for (const r of priceResults) {
          map[r.sym] = r.prices;
        }
        setHoldingPriceMap(map);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [symbolKey]);

  const comparison = useMemo(
    () =>
      buildMultiPortfolioBenchmarkComparison({
        portfolios,
        activePortfolioId,
        ihsgBars,
        holdingPriceMap,
        period,
      }),
    [portfolios, activePortfolioId, ihsgBars, holdingPriceMap, period]
  );

  const handleRunAiDiagnosis = useCallback(async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const topPortfolio = [...comparison.rows].sort(
        (a, b) => (b.alphaVsIhsgPct ?? -999) - (a.alphaVsIhsgPct ?? -999)
      )[0];
      const activeRow = comparison.rows.find((r) => r.isActive) ?? comparison.rows[0];
      const data = await fetchJson<NarrativeDiagnosisResponse>(
        '/api/v1/intelligence/narrative-diagnosis',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            domain: 'RISK_DOCTOR',
            subjectLabel: `Perbandingan Multi-Portofolio vs IHSG (${period})`,
            metrics: {
              portfolioCount: comparison.rows.length,
              ihsgPeriodReturnPct:
                comparison.ihsgPeriodReturnPct !== null
                  ? Number(comparison.ihsgPeriodReturnPct.toFixed(2))
                  : null,
              activePortfolioAlphaPct:
                activeRow?.alphaVsIhsgPct !== null && activeRow?.alphaVsIhsgPct !== undefined
                  ? Number(activeRow.alphaVsIhsgPct.toFixed(2))
                  : null,
              cashPct: activeRow ? Number(activeRow.cashRatioPct.toFixed(1)) : 0,
              healthScore:
                activeRow && (activeRow.alphaVsIhsgPct ?? 0) >= 0 ? 84 : 72,
            },
            highlights: [
              topPortfolio
                ? `Kinerja alpha tertinggi: ${topPortfolio.name} (${formatPct(topPortfolio.alphaVsIhsgPct)} vs IHSG)`
                : 'Belum ada data pembanding alpha historis.',
              ...comparison.rows.slice(0, 4).map(
                (r) =>
                  `${r.name}: Return ${formatPct(r.periodReturnPct)}, Alpha ${formatPct(r.alphaVsIhsgPct)}, Sharpe ${r.sharpeRatio !== null ? r.sharpeRatio.toFixed(2) : '—'}`
              ),
            ],
          }),
        }
      );
      setAiResult(data);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : 'Gagal menyusun diagnosis AI perbandingan portofolio.'
      );
    } finally {
      setAiLoading(false);
    }
  }, [comparison, period]);

  return (
    <div
      data-testid="portfolio-benchmark-comparison-panel"
      className="wt-glass rounded-xl border border-[var(--wt-border)] p-3.5 space-y-3"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[var(--wt-border)]">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--wt-blue-soft)] border border-[var(--wt-cyan)]/25 flex items-center justify-center text-[var(--wt-blue-text)] shrink-0">
            <Scale className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-heading text-xs sm:text-[13px] font-semibold text-[var(--wt-text)]">
              Perbandingan Multi-Portofolio &amp; Tolok Ukur IHSG (^JKSE)
            </h3>
            <p className="text-[11px] text-[var(--wt-muted)]">
              Kurva kinerja terindeks (Base = 100), alpha relatif terhadap IHSG, Sharpe Ratio, Beta, dan Max Drawdown seluruh portofolio Anda.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[var(--wt-elevated)] p-1 rounded-lg border border-[var(--wt-border)] self-start sm:self-auto">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPeriod(opt.value)}
              className={`px-2 py-0.5 rounded text-[10.5px] font-mono transition-colors ${
                period === opt.value
                  ? 'bg-[var(--wt-blue-fill)] text-white font-semibold'
                  : 'text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {loading && comparison.chartData.length === 0 ? (
        <div className="h-56 flex items-center justify-center gap-2 text-xs text-[var(--wt-muted)]">
          <RefreshCw className="w-4 h-4 animate-spin" />
          <span>Menyelaraskan kurva historis portofolio terhadap IHSG...</span>
        </div>
      ) : comparison.chartData.length > 1 ? (
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={comparison.chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--wt-border)" opacity={0.5} />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: 'var(--wt-muted)' }}
                tickFormatter={(v) => String(v).slice(5, 10)}
                minTickGap={28}
              />
              <YAxis
                tick={{ fontSize: 10, fill: 'var(--wt-muted)' }}
                domain={['auto', 'auto']}
                width={42}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--wt-surface)',
                  borderColor: 'var(--wt-border)',
                  borderRadius: '0.5rem',
                  fontSize: '11px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Line
                type="monotone"
                dataKey="IHSG"
                name="IHSG (^JKSE)"
                stroke="#94A3B8"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
              {portfolios.map((p, idx) => (
                <Line
                  key={p.id}
                  type="monotone"
                  dataKey={p.id}
                  name={p.name}
                  stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                  strokeWidth={p.id === activePortfolioId ? 2.5 : 1.75}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="p-4 rounded-lg border border-[var(--wt-border)] bg-[var(--wt-elevated)]/40 text-xs text-[var(--wt-muted)] text-center">
          Data historis IHSG atau posisi saham belum cukup untuk menampilkan grafik perbandingan periode {period}.
        </div>
      )}

      {/* Comparison Matrix Table */}
      <div className="overflow-x-auto border border-[var(--wt-border)] rounded-lg">
        <table className="w-full text-[11px] border-collapse">
          <thead>
            <tr className="wt-table-head">
              <th className="px-2.5 py-1.5 text-left">Portofolio</th>
              <th className="px-2.5 py-1.5 text-right">Nilai Total</th>
              <th className="px-2.5 py-1.5 text-right">Kas RDN</th>
              <th className="px-2.5 py-1.5 text-right">Return ({period})</th>
              <th className="px-2.5 py-1.5 text-right">Alpha vs IHSG</th>
              <th className="px-2.5 py-1.5 text-right">Sharpe</th>
              <th className="px-2.5 py-1.5 text-right">Beta</th>
              <th className="px-2.5 py-1.5 text-right">Max DD</th>
              <th className="px-2.5 py-1.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {comparison.ihsgPeriodReturnPct !== null && (
              <tr className="wt-table-row bg-[var(--wt-elevated)]/40 font-mono">
                <td className="px-2.5 py-1.5 font-sans font-semibold text-[var(--wt-muted)]">
                  IHSG (^JKSE Benchmark)
                </td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-[var(--wt-muted)]">—</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-[var(--wt-muted)]">—</td>
                <td
                  className={`px-2.5 py-1.5 text-right tabular-nums font-semibold ${
                    comparison.ihsgPeriodReturnPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                  }`}
                >
                  {formatPct(comparison.ihsgPeriodReturnPct)}
                </td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-[var(--wt-muted)]">0.00%</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-[var(--wt-muted)]">—</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-[var(--wt-muted)]">1.00</td>
                <td className="px-2.5 py-1.5 text-right tabular-nums text-[var(--wt-muted)]">—</td>
                <td className="px-2.5 py-1.5 text-right text-[10px] text-[var(--wt-muted)]">Acuan</td>
              </tr>
            )}
            {comparison.rows.map((row) => (
              <tr key={row.id} className="wt-table-row">
                <td className="px-2.5 py-1.5 font-medium text-[var(--wt-text)]">
                  <div className="flex items-center gap-1.5">
                    <span>{row.name}</span>
                    {row.isActive && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--wt-positive)] shrink-0" />
                    )}
                    <span className="font-mono text-[10px] text-[var(--wt-muted)]">
                      ({row.holdingsCount} emiten)
                    </span>
                  </div>
                </td>
                <td className="px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold">
                  {formatCompactIDR(row.totalValue)}
                </td>
                <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-[var(--wt-muted)]">
                  {row.cashRatioPct.toFixed(1)}%
                </td>
                <td
                  className={`px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold ${
                    (row.periodReturnPct ?? 0) >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                  }`}
                >
                  {formatPct(row.periodReturnPct)}
                </td>
                <td
                  className={`px-2.5 py-1.5 text-right font-mono tabular-nums font-semibold ${
                    (row.alphaVsIhsgPct ?? 0) >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'
                  }`}
                >
                  {formatPct(row.alphaVsIhsgPct)}
                </td>
                <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                  {row.sharpeRatio !== null ? row.sharpeRatio.toFixed(2) : '—'}
                </td>
                <td className="px-2.5 py-1.5 text-right font-mono tabular-nums">
                  {row.beta !== null ? row.beta.toFixed(2) : '—'}
                </td>
                <td className="px-2.5 py-1.5 text-right font-mono tabular-nums text-[var(--wt-negative)]">
                  {formatPct(row.maxDrawdownPct, 2, false)}
                </td>
                <td className="px-2.5 py-1.5 text-right">
                  {row.isActive ? (
                    <span className="text-[10.5px] font-medium text-[var(--wt-positive)]">Aktif</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActivePortfolioId(row.id)}
                      className="text-[10.5px] font-medium text-[var(--wt-blue-text)] hover:underline"
                    >
                      Aktifkan
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AiNarrativeDiagnosisBox
        title="Diagnosis AI Perbandingan Portofolio vs IHSG"
        loading={aiLoading}
        result={aiResult}
        error={aiError}
        onRefresh={() => void handleRunAiDiagnosis()}
      />
    </div>
  );
};
