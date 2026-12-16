import React, { useMemo, useState } from 'react';
import { RefreshCw, Play, Filter, ArrowUpRight, AlertTriangle } from 'lucide-react';
import {
  EChartBox,
  FinancialTable,
  MetricStrip,
  Panel,
  SectionHeader,
  SegmentedControl,
  StatusTextBadge,
  type FinancialColumn,
} from '../../components/ui/TerminalPrimitives.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../../lib/finance.ts';
import type {
  AlgoPaperSignalCycle,
  AlgoScreeningConfig,
  AlgoScreeningItem,
  ScreeningBucket,
} from '../../lib/algoTradingTypes.ts';
import {
  dataStatusTone,
  type AlgoOverviewResponse,
  type AlgoScreeningResponse,
} from './algoUiTypes.ts';

const ALL_BUCKETS: ScreeningBucket[] = [
  'Strong Trend',
  'Momentum Candidate',
  'Breakout Watchlist',
  'Mean Reversion Candidate',
  'High Risk / Low Liquidity',
  'Excluded',
];

export function MarketAndScreeningView({
  overview,
  screening,
  screeningLoading,
  paperCycleLoading,
  paperCycleError,
  paperCycleResult,
  onRunScreening,
  onRunPaperCycle,
  onSelectStockForSignal,
}: {
  overview: AlgoOverviewResponse;
  screening: AlgoScreeningResponse | null;
  screeningLoading: boolean;
  paperCycleLoading: boolean;
  paperCycleError: string | null;
  paperCycleResult: AlgoPaperSignalCycle | null;
  onRunScreening: (cfg: Partial<AlgoScreeningConfig> & { limit?: number }) => void;
  onRunPaperCycle: () => void;
  onSelectStockForSignal: (ticker: string, strategyId?: string | null) => void;
}) {
  const mkt = overview.marketOverview;
  const [minDailyValBillion, setMinDailyValBillion] = useState(
    Math.round((screening?.config.minAvgDailyValueIdr ?? 3_000_000_000) / 1e9)
  );
  const [maxVolPct, setMaxVolPct] = useState(screening?.config.maxAnnualizedVolatilityPct ?? 65);
  const [minPrice, setMinPrice] = useState(screening?.config.minPriceIdr ?? 100);
  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [listFilter, setListFilter] = useState<'ALL' | 'ELIGIBLE' | 'WATCHLIST' | 'EXCLUDED'>('ALL');
  const [bucketFilter, setBucketFilter] = useState<ScreeningBucket | 'ALL'>('ALL');

  const sectors = useMemo(
    () => ['ALL', ...mkt.sectorRanking.map((s) => s.sector)],
    [mkt.sectorRanking]
  );

  const sectorChartOption = useMemo(() => {
    const rows = mkt.sectorRanking.slice(0, 12);
    return {
      grid: { left: 132, right: 24, top: 16, bottom: 24 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        formatter: (params: Array<{ name: string; value: number }>) => {
          const item = params[0];
          if (!item) return '';
          return `${item.name}<br/>Rata-rata Perubahan: <b>${item.value >= 0 ? '+' : ''}${item.value.toFixed(2)}%</b>`;
        },
      },
      xAxis: {
        type: 'value',
        axisLabel: { formatter: '{value}%' },
        splitLine: { lineStyle: { opacity: 0.15 } },
      },
      yAxis: {
        type: 'category',
        inverse: true,
        data: rows.map((r) => r.sector),
        axisLabel: { width: 118, overflow: 'truncate' },
      },
      series: [
        {
          name: 'Perubahan Sektor (%)',
          type: 'bar',
          barMaxWidth: 16,
          data: rows.map((r) => ({
            value: r.avgChangePct,
            itemStyle: {
              color: r.avgChangePct >= 0 ? '#157347' : '#C1272D',
              borderRadius: r.avgChangePct >= 0 ? [0, 3, 3, 0] : [3, 0, 0, 3],
            },
          })),
        },
      ],
    };
  }, [mkt.sectorRanking]);

  const filteredItems = useMemo(() => {
    const base = screening?.items ?? [];
    return base.filter((item) => {
      if (listFilter !== 'ALL' && item.listType !== listFilter) return false;
      if (bucketFilter !== 'ALL' && item.bucket !== bucketFilter) return false;
      return true;
    });
  }, [screening, listFilter, bucketFilter]);

  const columns: FinancialColumn<AlgoScreeningItem>[] = [
    {
      key: 'ticker',
      label: 'Ticker & Emiten',
      sticky: true,
      sortValue: (r) => r.ticker,
      exportValue: (r) => `${r.ticker} - ${r.name}`,
      render: (r) => (
        <div className="min-w-[140px]">
          <div className="flex items-center gap-1.5">
            <span className="font-mono font-bold text-[var(--wt-blue)]">{r.ticker}</span>
            <span className="text-[10px] text-[var(--wt-muted)]">{r.sector}</span>
          </div>
          <div className="text-[11px] text-[var(--wt-text)] truncate max-w-[180px]" title={r.name}>
            {r.name}
          </div>
        </div>
      ),
    },
    {
      key: 'bucket',
      label: 'Kategori Screening',
      sortValue: (r) => r.bucket,
      exportValue: (r) => r.bucket,
      render: (r) => {
        const tone =
          r.bucket === 'Strong Trend'
            ? 'positive'
            : r.bucket === 'Momentum Candidate'
              ? 'info'
              : r.bucket === 'Breakout Watchlist' || r.bucket === 'Mean Reversion Candidate'
                ? 'warning'
                : 'negative';
        return <StatusTextBadge label={r.bucket} tone={tone} />;
      },
    },
    {
      key: 'close',
      label: 'Harga',
      align: 'right',
      sortValue: (r) => r.close,
      exportValue: (r) => r.close,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <div className="font-semibold text-[var(--wt-text)]">{formatIDR(r.close)}</div>
          <div className={`text-[10px] ${r.changePct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>
            {formatPct(r.changePct)}
          </div>
        </div>
      ),
    },
    {
      key: 'avgDailyValueIdr',
      label: 'Avg Nilai 20H',
      align: 'right',
      sortValue: (r) => r.avgDailyValueIdr,
      exportValue: (r) => Math.round(r.avgDailyValueIdr),
      render: (r) => (
        <span className="font-mono tabular-nums text-[var(--wt-text)]">
          {formatCompactIDR(r.avgDailyValueIdr)}
        </span>
      ),
    },
    {
      key: 'ret20dPct',
      label: 'Ret 20H / RS',
      align: 'right',
      sortValue: (r) => r.ret20dPct ?? -999,
      exportValue: (r) => r.ret20dPct ?? '',
      render: (r) => (
        <div className="font-mono tabular-nums text-[11px]">
          <div className={(r.ret20dPct ?? 0) >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}>
            {r.ret20dPct !== null ? formatPct(r.ret20dPct) : '—'}
          </div>
          <div className="text-[10px] text-[var(--wt-muted)]">
            RS {r.relativeStrengthPct !== null ? formatPct(r.relativeStrengthPct) : '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'indicators',
      label: 'RSI / ADX / Vol',
      align: 'right',
      sortValue: (r) => r.rsi14 ?? -1,
      exportValue: (r) =>
        `RSI:${r.rsi14?.toFixed(1) ?? 'N/A'} ADX:${r.adx14?.toFixed(1) ?? 'N/A'} Vol:${r.annualizedVolPct?.toFixed(1) ?? 'N/A'}%`,
      render: (r) => (
        <div className="font-mono tabular-nums text-[10.5px] text-[var(--wt-text)]">
          <span>RSI {r.rsi14 !== null ? r.rsi14.toFixed(1) : '—'}</span>
          <span className="mx-1 text-[var(--wt-muted)]">·</span>
          <span>ADX {r.adx14 !== null ? r.adx14.toFixed(1) : '—'}</span>
          <div className="text-[10px] text-[var(--wt-muted)]">
            Vol {r.annualizedVolPct !== null ? `${r.annualizedVolPct.toFixed(1)}%` : '—'}
          </div>
        </div>
      ),
    },
    {
      key: 'dataStatus',
      label: 'Status Data',
      sortValue: (r) => r.dataStatus,
      exportValue: (r) => `${r.dataStatus} (${r.priceDate ?? 'N/A'})`,
      render: (r) => (
        <div className="space-y-0.5">
          <StatusTextBadge label={r.dataStatus} tone={dataStatusTone(r.dataStatus)} />
          <div className="font-mono text-[9.5px] text-[var(--wt-muted)]">{r.priceDate ?? 'N/A'}</div>
        </div>
      ),
    },
    {
      key: 'reason',
      label: 'Alasan Lolos / Risiko / Eksklusi',
      render: (r) => {
        const primary =
          r.exclusionReasons.length > 0
            ? r.exclusionReasons[0]
            : r.passedReasons[0] || 'Tervalidasi';
        const secondary = r.riskNotes[0] || null;
        return (
          <div className="max-w-[280px] whitespace-normal text-[11px] leading-snug">
            <div className={r.exclusionReasons.length > 0 ? 'text-[var(--wt-negative)]' : 'text-[var(--wt-text)]'}>
              {primary}
            </div>
            {secondary && <div className="text-[10px] text-[var(--wt-muted)] mt-0.5">{secondary}</div>}
          </div>
        );
      },
    },
    {
      key: 'action',
      label: 'Aksi',
      align: 'right',
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelectStockForSignal(r.ticker, r.recommendedStrategyId);
          }}
          className="wt-btn-secondary !h-7 !px-2 text-[11px] whitespace-nowrap shrink-0"
        >
          <span>Analisis</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Section 11.1: Market Overview */}
      <MetricStrip
        columns={6}
        items={[
          {
            label: 'Benchmark IHSG (^JKSE)',
            value: mkt.benchmark.close !== null ? mkt.benchmark.close.toLocaleString('id-ID', { maximumFractionDigits: 2 }) : '—',
            subValue: `${formatPct(mkt.benchmark.changePct)} · ${mkt.benchmark.priceDate ?? 'N/A'}`,
            tone: mkt.benchmark.changePct >= 0 ? 'positive' : 'negative',
          },
          {
            label: 'Breadth Pasar BEI',
            value: `${mkt.breadth.advancers} Naik / ${mkt.breadth.decliners} Turun`,
            subValue: `${mkt.breadth.advanceRatioPct}% menguat dari ${mkt.breadth.totalActive} aktif`,
            tone: mkt.breadth.advanceRatioPct >= 50 ? 'positive' : 'warning',
          },
          {
            label: 'Nilai Transaksi Harian',
            value: formatCompactIDR(mkt.totalTradingValueIdr),
            subValue: `Vol ${(mkt.totalVolume / 1e9).toFixed(2)} M lembar`,
            tone: 'neutral',
          },
          {
            label: 'Volatilitas Pasar (20H)',
            value: mkt.marketVolatilityPct !== null ? `${mkt.marketVolatilityPct.toFixed(2)}%` : '—',
            subValue: 'Annualized IHSG realized vol',
            tone: (mkt.marketVolatilityPct ?? 0) > 22 ? 'warning' : 'neutral',
          },
          {
            label: 'Status Feed Data',
            value: mkt.feedStatus,
            subValue: `${mkt.benchmark.sourceProvider} · ${mkt.latestDate ?? 'N/A'}`,
            tone: mkt.feedStatus === 'INCOMPLETE' ? 'negative' : 'neutral',
          },
          {
            label: 'Mode Eksekusi',
            value: overview.config.executionMode.replace(/_/g, ' '),
            subValue: `Broker: ${overview.config.brokerIntegration}`,
            tone: overview.config.killSwitchActive ? 'negative' : 'positive',
          },
        ]}
      />

      {/* Sector Relative Strength Chart + Data Provenance */}
      <Panel>
        <SectionHeader
          title="Kekuatan Relatif Sektor BEI (Data Aktual Pasar)"
          subtitle="Distribusi rata-rata perubahan harian per sektor IDX-IC untuk konteks rotasi dan konsentrasi risiko."
          meta={[
            `Status: ${mkt.feedStatus}`,
            `Tanggal Pasar: ${mkt.latestDate ?? 'N/A'}`,
            `Cakupan: ${overview.kpi.dataQuality.validEquities}/${overview.kpi.dataQuality.totalUniverse} saham`,
          ]}
        />
        <div className="p-3 sm:p-4">
          <EChartBox
            option={sectorChartOption}
            height={270}
            exportFilename="AlgoTrading_Sector_Strength"
            fullscreenTitle="Kekuatan Relatif Sektor BEI"
          />
        </div>
      </Panel>

      <Panel emphasis="blue">
        <SectionHeader
          title="Paper Signal Cycle — Proposal, Bukan Eksekusi"
          subtitle="Memindai saham BEI memakai data tersimpan, mengevaluasi sinyal deterministik, dan hanya mengantrekan BUY yang lolos Risk Gate serta validasi OOS."
          meta={[
            overview.config.killSwitchActive
              ? 'Kill Switch aktif'
              : overview.config.executionMode.replace(/_/g, ' '),
            `${overview.paperTrading.paperSignalCycles.length} siklus tercatat`,
          ]}
          actions={
            <button
              type="button"
              disabled={
                paperCycleLoading ||
                overview.config.killSwitchActive ||
                !overview.config.paperTradingEnabled ||
                overview.config.executionMode !== 'PAPER_TRADING'
              }
              onClick={onRunPaperCycle}
              className="wt-btn-primary whitespace-nowrap shrink-0"
              title="Memerlukan mode Paper Trading aktif; proposal tetap menunggu persetujuan manusia."
            >
              {paperCycleLoading ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{paperCycleLoading ? 'Menjalankan Siklus...' : 'Jalankan Siklus Paper'}</span>
            </button>
          }
        />
        <div className="p-3 sm:p-4 space-y-3">
          <div className="text-[11px] text-[var(--wt-muted)]">
            Siklus hanya mempertimbangkan kandidat eligible dengan eksperimen Out-of-Sample berstatus
            <strong className="text-[var(--wt-text)]"> PASS FOR PAPER TRADING</strong> dan minimal 5 trade.
            Semua proposal memerlukan keputusan manusia; broker dan live trading tetap nonaktif.
          </div>
          {overview.config.executionMode !== 'PAPER_TRADING' && (
            <div className="text-[11px] text-[var(--wt-warning)]" role="status">
              Ganti Execution Mode ke PAPER TRADING pada Risk & Governance untuk mengaktifkan siklus.
            </div>
          )}
          {paperCycleError && (
            <div className="text-[11px] text-[var(--wt-negative)]" role="alert">
              {paperCycleError}
            </div>
          )}
          {(() => {
            const cycle = paperCycleResult ?? overview.paperTrading.paperSignalCycles[0];
            if (!cycle) {
              return (
                <div className="text-[11px] text-[var(--wt-muted)]">
                  Belum ada siklus sinyal Paper Trading tersimpan.
                </div>
              );
            }
            return (
              <div className="rounded-md border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50 p-3 space-y-1">
                <div className="flex flex-wrap justify-between gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-[var(--wt-text)]">
                    {cycle.cycleId} · {cycle.status}
                  </span>
                  <span className="font-mono text-[var(--wt-muted)]">
                    {new Date(cycle.startedAt).toLocaleString('id-ID')}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--wt-muted)]">
                  {cycle.scannedCount} dipindai · {cycle.eligibleCount} eligible · {cycle.evaluatedCount} dievaluasi ·{' '}
                  <strong className="text-[var(--wt-text)]">{cycle.proposalIds.length} proposal</strong> menunggu review ·{' '}
                  {cycle.skipped.length} dilewati
                </div>
                {cycle.failureReason && (
                  <div className="text-[11px] text-[var(--wt-negative)]">{cycle.failureReason}</div>
                )}
              </div>
            );
          })()}
        </div>
      </Panel>

      {/* Section 3.1.B & 17.1: Configurable Stock Universe Screener */}
      <Panel>
        <SectionHeader
          title="Stock Universe & Multi-Criteria Screening (Saham BEI Saja)"
          subtitle="Ambang likuiditas dan volatilitas dapat dikonfigurasi sesuai modal & horizon trading Anda. Peringkat screening BUKAN rekomendasi BUY otomatis."
          meta={[
            `Dipindai: ${screening?.summary.totalScanned ?? 0}`,
            `Eligible: ${screening?.summary.eligibleCount ?? 0}`,
            `Watchlist: ${screening?.summary.watchlistCount ?? 0}`,
            `Excluded: ${screening?.summary.excludedCount ?? 0}`,
          ]}
          actions={
            <button
              type="button"
              disabled={screeningLoading}
              onClick={() =>
                onRunScreening({
                  minAvgDailyValueIdr: minDailyValBillion * 1e9,
                  maxAnnualizedVolatilityPct: maxVolPct,
                  minPriceIdr: minPrice,
                  sectorFilter,
                  limit: 60,
                })
              }
              className="wt-btn-primary whitespace-nowrap shrink-0"
            >
              {screeningLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{screeningLoading ? 'Memindai...' : 'Jalankan Screening'}</span>
            </button>
          }
        />

        {/* Configurable Screening Controls */}
        <div className="p-3 sm:p-4 border-b border-[var(--wt-border)] space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[var(--wt-muted)]">
                Min. Nilai Transaksi Harian (Rp Miliar)
              </span>
              <input
                type="number"
                min={0}
                step={0.5}
                value={minDailyValBillion}
                onChange={(e) => setMinDailyValBillion(Math.max(0, Number(e.target.value)))}
                className="wt-input w-full font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[var(--wt-muted)]">
                Maks. Volatilitas Tahunan (%)
              </span>
              <input
                type="number"
                min={10}
                max={200}
                value={maxVolPct}
                onChange={(e) => setMaxVolPct(Math.max(10, Number(e.target.value)))}
                className="wt-input w-full font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[var(--wt-muted)]">
                Harga Minimum Saham (Rp)
              </span>
              <input
                type="number"
                min={50}
                step={50}
                value={minPrice}
                onChange={(e) => setMinPrice(Math.max(50, Number(e.target.value)))}
                className="wt-input w-full font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-medium text-[var(--wt-muted)]">Filter Sektor BEI</span>
              <select
                value={sectorFilter}
                onChange={(e) => setSectorFilter(e.target.value)}
                className="wt-select w-full"
              >
                {sectors.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec === 'ALL' ? 'Semua Sektor BEI' : sec}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* 6-Bucket Interactive Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-[var(--wt-muted)] mr-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setBucketFilter('ALL')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  bucketFilter === 'ALL'
                    ? 'bg-[var(--wt-blue-fill)] text-white'
                    : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                Semua ({screening?.summary.totalScanned ?? 0})
              </button>
              {ALL_BUCKETS.map((b) => {
                const count = screening?.summary.byBucket[b] ?? 0;
                const active = bucketFilter === b;
                return (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBucketFilter(b)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--wt-blue-fill)] text-white'
                        : 'bg-[var(--wt-elevated)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                    }`}
                  >
                    {b} ({count})
                  </button>
                );
              })}
            </div>

            <SegmentedControl
              ariaLabel="Filter daftar universe"
              value={listFilter}
              onChange={setListFilter}
              options={[
                { value: 'ALL', label: 'Semua' },
                { value: 'ELIGIBLE', label: 'Eligible' },
                { value: 'WATCHLIST', label: 'Watchlist' },
                { value: 'EXCLUDED', label: 'Excluded' },
              ]}
            />
          </div>

          <div className="flex items-start gap-2 text-[11px] text-[var(--wt-muted)] bg-[var(--wt-elevated)]/60 rounded-lg px-3 py-2 border border-[var(--wt-border)]">
            <AlertTriangle className="w-3.5 h-3.5 text-[var(--wt-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Prinsip Anti-Sinyal Prematur: Ranking screening hanya mengklasifikasikan struktur pasar awal. Klik{' '}
              <strong className="text-[var(--wt-text)]">Analisis</strong> pada salah satu saham untuk menjalankan validasi data, 8-tahap Risk Gate, dan evaluasi sinyal terstruktur.
            </span>
          </div>
        </div>

        <FinancialTable
          rows={filteredItems}
          columns={columns}
          rowKey={(r) => r.ticker}
          searchPlaceholder="Cari ticker atau nama emiten BEI..."
          exportFileName="AlgoTrading_Stock_Screening"
          initialSortKey="avgDailyValueIdr"
          initialSortDir="desc"
          onRowClick={(r) => onSelectStockForSignal(r.ticker, r.recommendedStrategyId)}
          emptyTitle="Belum ada hasil screening"
          emptyDescription="Klik Jalankan Screening untuk memindai semesta saham BEI sesuai batas likuiditas & volatilitas Anda."
        />
      </Panel>
    </div>
  );
}
