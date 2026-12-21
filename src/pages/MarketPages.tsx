import React, { useState, useEffect, useMemo } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  BookmarkPlus,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Download,
  Database,
} from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { fetchJson } from '../lib/apiClient.ts';
import { exportToCSV } from '../lib/exporters.ts';
import {
  Panel,
  SectionHeader,
  PageHeader,
  MetricStrip,
  SegmentedControl,
  AdaptiveColumnToggle,
  LightweightPriceChart,
  EChartBox,
  RangeTrackBar,
  TableSkeleton,
  EmptyState,
  type LWBar,
} from '../components/ui/TerminalPrimitives.tsx';
import { SemanticLegendBar } from '../components/ui/SemanticLegend.tsx';
import { PublicCompaniesAutoRefreshBar } from '../components/market/PublicCompaniesAutoRefreshBar.tsx';
import { formatEnumLabel, formatSourceProviderName } from '../lib/displayLabels.ts';
import { getChartTokens } from '../lib/designTokens.ts';
import { TransactionModal } from '../components/portfolio/TransactionModal.tsx';
import { SectorDistributionHeatmap } from '../components/market/SectorDistributionHeatmap.tsx';
import { GlobalMacroPulsePanel } from '../components/market/GlobalMacroPulsePanel.tsx';
import { IndexContributionPanel, MarketStructureTreemap, PriceVolumeConvictionPanel, ReturnDistributionPanel, StructureAnnotationsStrip } from '../components/market/MarketStructurePanels.tsx';
import { CompanyFingerprintPanel, CompanySelectionHint, CompareStrip, FundamentalQualityPanel, OwnershipSunburstPanel, ValuationBeeswarmPanel } from '../components/market/ListedCompanyIntelligencePanels.tsx';
import {
  formatIDR,
  formatCompactIDR,
  formatPct,
  calculateDCF,
  calculateDDM,
  computeSMA,
  computeRSI,
} from '../lib/finance.ts';
import { calculateExtendedValuationSuite } from '../lib/quantExpansion.ts';
import { calculateTwoStageDDM, calculateAPVValuation } from '../lib/quantModels.ts';
import { buildFundamentalNarrativeReport } from '../lib/fundamentalNarrative.ts';
import { FundamentalNarrativePanel } from '../components/research/FundamentalNarrativePanel.tsx';
import { BeiFinancialAutoImporter } from '../components/research/BeiFinancialAutoImporter.tsx';
import {
  AnalyticalViewsBar,
  FinancialBarChart,
  FinancialLineChart,
  FinancialWaterfall,
} from '../components/charts/index.ts';
import { buildDcfValuationBridge } from '../lib/chartEngine.ts';

function SortArrow({ active, dir }: { active: boolean; dir: 'asc' | 'desc' }) {
  if (!active) return <ArrowUpDown className="w-3 h-3 opacity-45 shrink-0" aria-hidden="true" />;
  return dir === 'asc' ? (
    <ArrowUp className="w-3 h-3 text-[var(--wt-blue)] shrink-0" aria-hidden="true" />
  ) : (
    <ArrowDown className="w-3 h-3 text-[var(--wt-blue)] shrink-0" aria-hidden="true" />
  );
}

// 1. /markets — IDX Market Overview (Indices, Movers, USD/IDR, Sector Pulse)
export function MarketsPage() {
  const { overview, stocks, marketLoading, syncLiveMarket, syncingLive, lastSyncedAt } = useTerminal();
  const [selectedIndex, setSelectedIndex] = useState('^JKSE');
  const [indexBars, setIndexBars] = useState<LWBar[]>([]);
  const [selectedSector, setSelectedSector] = useState<string>('ALL');
  const [indexMembershipFilter, setIndexMembershipFilter] = useState<string>('ALL');

  const syncEpoch = overview?.freshness?.lastSyncedAt ?? lastSyncedAt ?? overview?.freshness?.latestDate;

  useEffect(() => {
    fetchJson<{ bars?: LWBar[] }>(`/api/market/indices/${encodeURIComponent(selectedIndex)}/history`)
      .then((d) => {
        if (d.bars) setIndexBars(d.bars);
      })
      .catch(() => {});
  }, [selectedIndex, syncEpoch]);

  const idxObj = overview?.indices.find((i) => i.symbol === selectedIndex) ?? overview?.indices[0];
  const syncedTimeStr = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB'
    : null;

  const indexScopedStocks = useMemo(() => {
    if (indexMembershipFilter === 'ALL') return stocks;
    if (indexMembershipFilter === 'ISSI') return stocks.filter((s) => s.isSyariah);
    return stocks.filter((s) => s.indicesMembership.includes(indexMembershipFilter));
  }, [stocks, indexMembershipFilter]);

  const sectorStats = useMemo(() => {
    const map = new Map<
      string,
      { sector: string; totalCap: number; weightedChangeNum: number; adv: number; dec: number; unch: number; totalVolValue: number; count: number }
    >();
    for (const s of indexScopedStocks) {
      const key = s.sectorName || 'Lainnya';
      const cur = map.get(key) ?? {
        sector: key,
        totalCap: 0,
        weightedChangeNum: 0,
        adv: 0,
        dec: 0,
        unch: 0,
        totalVolValue: 0,
        count: 0,
      };
      const cap = Math.max(1e9, s.marketCap ?? 0);
      cur.totalCap += cap;
      cur.weightedChangeNum += cap * s.changePct;
      cur.totalVolValue += s.tradingValue || 0;
      cur.count += 1;
      if (s.changePct > 0.0001) cur.adv += 1;
      else if (s.changePct < -0.0001) cur.dec += 1;
      else cur.unch += 1;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.totalCap - a.totalCap);
  }, [indexScopedStocks]);

  const filteredStocks = useMemo(() => {
    if (selectedSector === 'ALL') return indexScopedStocks;
    return indexScopedStocks.filter((s) => s.sectorName === selectedSector);
  }, [indexScopedStocks, selectedSector]);

  const filteredTopMovers = useMemo(() => {
    const gainers = [...filteredStocks].sort((a, b) => b.changePct - a.changePct).slice(0, 6);
    const losers = [...filteredStocks].sort((a, b) => a.changePct - b.changePct).slice(0, 6);
    const active = [...filteredStocks].sort((a, b) => (b.tradingValue ?? 0) - (a.tradingValue ?? 0)).slice(0, 6);
    return { gainers, losers, active };
  }, [filteredStocks]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Market Update — Kondisi Bursa Saham BEI Hari Ini"
        subtitle="Pantau pergerakan IHSG, kurs USD/IDR, dan saham top movers yang paling ramai ditransaksikan hari ini."
        meta={[
          overview?.usdIdr ? `USD/IDR: Rp ${overview.usdIdr.rate.toLocaleString('id-ID')}` : 'USD/IDR: —',
          `Data: ${overview?.freshness.latestDate ?? '—'}`,
          ...(syncedTimeStr ? [`Sync ${syncedTimeStr}`] : []),
        ]}
        actions={
          <button
            type="button"
            onClick={() => syncLiveMarket()}
            disabled={syncingLive}
            className="wt-btn-primary"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingLive ? 'animate-spin' : ''}`} />
            <span>{syncingLive ? 'Menyinkronkan...' : 'Sinkronkan Live'}</span>
          </button>
        }
      />

      <SemanticLegendBar
        contextLabel="Legenda Pasar BEI"
        items={[
          { type: 'live', label: 'Harga & Volume BEI Aktual' },
          { type: 'benchmark', label: 'Indeks Acuan IHSG & LQ45' },
          { type: 'quant', label: 'Breadth & Rotasi Sektor' },
        ]}
      />

      {/* Indices Selector Strip */}
      <Panel className="overflow-hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E2E7F0] dark:divide-[#232A3B]">
          {(overview?.indices ?? []).map((idx) => {
            const active = selectedIndex === idx.symbol;
            return (
              <button
                key={idx.symbol}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedIndex(idx.symbol)}
                className={`text-left px-4 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--wt-blue)]/50 ${
                  active
                    ? 'bg-[var(--wt-blue-soft)]'
                    : 'hover:bg-[#F1F4F9] dark:hover:bg-[#1B2030]/70'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className={`font-mono font-semibold ${active ? 'text-[var(--wt-blue)]' : ''}`}>
                    {idx.symbol}
                  </span>
                  <span
                    className={`font-mono tabular-nums font-semibold ${
                      idx.changePct >= 0
                        ? 'text-[#065F46] dark:text-[#1FD195]'
                        : 'text-[#B91C1C] dark:text-[#FF808B]'
                    }`}
                  >
                    {formatPct(idx.changePct)}
                  </span>
                </div>
                <div className="text-[11px] text-[#475569] dark:text-[#8C95AA] truncate mt-0.5">{idx.name}</div>
                <div className="font-mono tabular-nums text-base font-semibold mt-1 text-[#0F172A] dark:text-[#F1F5F9]">
                  {idx.close.toLocaleString('id-ID', { maximumFractionDigits: 2 })}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <SectionHeader
          title={`Grafik Indeks ${idxObj?.name ?? selectedIndex} (${selectedIndex})`}
          meta={[`Sumber: ${formatSourceProviderName(idxObj?.sourceProvider)}`, `Terakhir: ${idxObj?.priceDate ?? '—'}`]}
        />
        <div className="p-3">
          {indexBars.length > 0 ? (
            <LightweightPriceChart bars={indexBars} chartType="area" height={320} testId="market-index-chart" />
          ) : (
            <TableSkeleton rows={4} cols={4} />
          )}
        </div>
      </Panel>

      <PriceVolumeConvictionPanel bars={indexBars} symbol={selectedIndex} indexName={idxObj?.name} loading={marketLoading} />

      {/* Power BI Interactive Cross-Filter Studio */}
      <AnalyticalViewsBar
        scope="markets"
        currentFilters={{
          selectedSector,
          indexFilter: indexMembershipFilter,
        }}
        activeFilterLabels={[
          ...(indexMembershipFilter !== 'ALL' ? [`Indeks: ${indexMembershipFilter}`] : []),
          ...(selectedSector !== 'ALL' ? [`Sektor: ${selectedSector}`] : []),
        ]}
        onApplyView={(f) => {
          setSelectedSector(f.selectedSector ?? 'ALL');
          setIndexMembershipFilter(f.indexFilter ?? 'ALL');
        }}
        onResetFilters={() => {
          setSelectedSector('ALL');
          setIndexMembershipFilter('ALL');
        }}
      />

      <Panel>
        <SectionHeader
          title="Intelijen Lintas Sektor & Breadth BEI (Klik Sektor untuk Cross-Filter)"
          meta={[
            `${filteredStocks.length} Emiten Aktif`,
            selectedSector === 'ALL' ? 'Semua Sektor' : `Filter: ${selectedSector}`,
          ]}
          actions={
            <SegmentedControl
              value={indexMembershipFilter}
              onChange={setIndexMembershipFilter}
              ariaLabel="Slicer keanggotaan indeks"
              options={[
                { value: 'ALL', label: 'Semua' },
                { value: 'LQ45', label: 'LQ45' },
                { value: 'IDX30', label: 'IDX30' },
                { value: 'ISSI', label: 'Syariah' },
              ]}
            />
          }
        />
        <div className="p-3 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <MarketStructureTreemap
            stocks={indexScopedStocks}
            selectedSector={selectedSector}
            onSelectSector={(sector) => setSelectedSector((prev) => (prev === sector ? 'ALL' : sector))}
            loading={marketLoading}
          />

          <div className="space-y-4">
            <FinancialBarChart
              title={
                selectedSector === 'ALL'
                  ? 'Market Breadth per Sektor (Naik vs Turun)'
                  : `Perubahan Harian Emiten — ${selectedSector}`
              }
              subtitle={
                selectedSector === 'ALL'
                  ? 'Klik batang sektor untuk menyaring daftar emiten'
                  : 'Klik emiten atau Reset untuk kembali ke semua sektor'
              }
              height={285}
              loading={marketLoading}
              categories={
                selectedSector === 'ALL'
                  ? sectorStats.slice(0, 8).map((s) => s.sector)
                  : filteredStocks.slice(0, 10).map((s) => s.symbol)
              }
              series={
                selectedSector === 'ALL'
                  ? [
                      {
                        name: 'Naik',
                        values: sectorStats.slice(0, 8).map((s) => s.adv),
                        color: '#16A34A',
                        stack: 'breadth',
                      },
                      {
                        name: 'Tetap',
                        values: sectorStats.slice(0, 8).map((s) => s.unch),
                        color: '#64748B',
                        stack: 'breadth',
                      },
                      {
                        name: 'Turun',
                        values: sectorStats.slice(0, 8).map((s) => -s.dec),
                        color: '#EF4444',
                        stack: 'breadth',
                      },
                    ]
                  : [
                      {
                        name: 'Perubahan (%)',
                        values: filteredStocks.slice(0, 10).map((s) => Number(s.changePct.toFixed(2))),
                        colorBySign: true,
                      },
                    ]
              }
              onBarClick={(p) => {
                if (selectedSector === 'ALL') {
                  setSelectedSector((prev) => (prev === p.category ? 'ALL' : p.category));
                }
              }}
              exportFilename="WealthTerminal_Markets_Breadth"
              testId="markets-breadth-chart"
            />
          </div>
        </div>
      </Panel>

      {/* D3 Sectoral Performance & Daily Gain/Loss Distribution Heatmap */}
      <SectorDistributionHeatmap stocks={filteredStocks} loading={marketLoading} />

      {/* Cross-Asset Global Indices, FX & Commodities */}
      <GlobalMacroPulsePanel />

      <StructureAnnotationsStrip stocks={indexScopedStocks} indexSymbol={selectedIndex} indexChangePct={idxObj?.changePct ?? null} bars={indexBars} />

      <ReturnDistributionPanel stocks={stocks} sectorFilter={selectedSector} loading={marketLoading} />

      <IndexContributionPanel stocks={indexScopedStocks} indexSymbol={selectedIndex} indexChangePct={idxObj?.changePct ?? null} loading={marketLoading} />

      {/* Movers (Cross-Filtered by Selected Sector & Index Slicer) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {[
          {
            title: selectedSector === 'ALL' ? 'Top Gainers BEI' : `Top Gainers · ${selectedSector}`,
            rows: selectedSector === 'ALL' && indexMembershipFilter === 'ALL' ? (overview?.topGainers ?? []) : filteredTopMovers.gainers,
          },
          {
            title: selectedSector === 'ALL' ? 'Top Losers BEI' : `Top Losers · ${selectedSector}`,
            rows: selectedSector === 'ALL' && indexMembershipFilter === 'ALL' ? (overview?.topLosers ?? []) : filteredTopMovers.losers,
          },
          {
            title: selectedSector === 'ALL' ? 'Nilai Transaksi Terbesar' : `Most Active · ${selectedSector}`,
            rows: selectedSector === 'ALL' && indexMembershipFilter === 'ALL' ? (overview?.mostActive ?? []) : filteredTopMovers.active,
          },
        ].map((box) => (
          <Panel key={box.title}>
            <SectionHeader title={box.title} meta={[`${filteredStocks.length} Saham Dipantau`]} />
            {marketLoading ? (
              <TableSkeleton rows={5} cols={3} />
            ) : (
              <div className="divide-y divide-[#E2E7F0]/70 dark:divide-[#232A3B]/70">
                {box.rows.map((r) => (
                  <Link
                    key={r.symbol}
                    to={`/stocks/${r.symbol}`}
                    className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-[#F1F4F9] dark:hover:bg-[#1B2030] transition-colors"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-mono font-semibold text-[var(--wt-blue)]">{r.symbol}</div>
                      <div className="text-[11px] text-[#475569] dark:text-[#8C95AA] truncate max-w-[160px]">
                        {r.name}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono tabular-nums font-medium">{formatIDR(r.close)}</div>
                      <div
                        className={`font-mono tabular-nums text-[11px] flex items-center justify-end ${
                          r.changePct >= 0
                            ? 'text-[#065F46] dark:text-[#1FD195]'
                            : 'text-[#B91C1C] dark:text-[#F05A66]'
                        }`}
                      >
                        {r.changePct >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                        {formatPct(r.changePct)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Panel>
        ))}
      </div>
    </div>
  );
}

// 2. /stocks — Daftar Lengkap Perusahaan Terbuka Bursa Efek Indonesia (116+ Emiten Tbk)
export function StocksListPage() {
  const { stocks, marketLoading, refreshMarket, theme } = useTerminal();
  const isDark = theme === 'dark';
  const ct = getChartTokens(isDark);

  const [query, setQuery] = useState('');
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [industryFilter, setIndustryFilter] = useState('ALL');
  const [indexFilter, setIndexFilter] = useState('ALL');
  const [presetFilter, setPresetFilter] = useState<'ALL' | 'HIGH_DIV' | 'UNDERVALUED' | 'SYARIAH' | 'MEGA_CAP'>('ALL');
  const [marketCapFilter, setMarketCapFilter] = useState<'ALL' | 'MEGA' | 'LARGE' | 'MID' | 'SMALL'>('ALL');
  const [valuationFilter, setValuationFilter] = useState<'ALL' | 'LOW_PER' | 'LOW_PBV' | 'HIGH_EV_EBITDA'>('ALL');
  const [profitabilityFilter, setProfitabilityFilter] = useState<'ALL' | 'PROFITABLE' | 'HIGH_ROE' | 'LOSS_MAKING'>('ALL');
  const [sortBy, setSortBy] = useState<'symbol' | 'marketCap' | 'changePct' | 'per' | 'roePct' | 'dividendYieldPct'>('marketCap');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [showAllCols, setShowAllCols] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [compareSymbols, setCompareSymbols] = useState<string[]>([]);

  const sectorsList = useMemo(
    () => Array.from(new Set(stocks.map((s) => s.sectorName))).sort(),
    [stocks]
  );
  const industryList = useMemo(() => {
    const src = sectorFilter === 'ALL' ? stocks : stocks.filter((s) => s.sectorName === sectorFilter);
    return Array.from(new Set(src.map((s) => s.industryName).filter(Boolean))).sort();
  }, [stocks, sectorFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = stocks.filter((s) => {
      if (sectorFilter !== 'ALL' && s.sectorName !== sectorFilter) return false;
      if (industryFilter !== 'ALL' && s.industryName !== industryFilter) return false;
      if (indexFilter !== 'ALL') {
        if (indexFilter === 'ISSI') {
          if (!s.isSyariah) return false;
        } else if (!s.indicesMembership.includes(indexFilter)) {
          return false;
        }
      }
      if (presetFilter === 'SYARIAH' && !s.isSyariah) return false;
      if (presetFilter === 'HIGH_DIV' && (s.ratios?.dividendYieldPct ?? 0) < 4) return false;
      if (presetFilter === 'UNDERVALUED' && ((s.ratios?.per ?? 999) <= 0 || (s.ratios?.per ?? 999) > 13 || (s.ratios?.roePct ?? 0) < 13)) return false;
      if (presetFilter === 'MEGA_CAP' && (s.marketCap ?? 0) < 50e12) return false;
      const cap = s.marketCap ?? 0;
      if (marketCapFilter === 'MEGA' && cap < 50_000_000_000_000) return false;
      if (marketCapFilter === 'LARGE' && (cap < 10_000_000_000_000 || cap >= 50_000_000_000_000)) return false;
      if (marketCapFilter === 'MID' && (cap < 1_000_000_000_000 || cap >= 10_000_000_000_000)) return false;
      if (marketCapFilter === 'SMALL' && (cap <= 0 || cap >= 1_000_000_000_000)) return false;
      const per = s.ratios?.per ?? null;
      const pbv = s.ratios?.pbv ?? null;
      const ev = s.ratios?.evEbitda ?? null;
      if (valuationFilter === 'LOW_PER' && !(per != null && per > 0 && per <= 12)) return false;
      if (valuationFilter === 'LOW_PBV' && !(pbv != null && pbv > 0 && pbv <= 1)) return false;
      if (valuationFilter === 'HIGH_EV_EBITDA' && !(ev != null && ev > 20)) return false;
      const roe = s.ratios?.roePct ?? null;
      const nm = s.ratios?.netMarginPct ?? null;
      if (profitabilityFilter === 'PROFITABLE' && !((roe != null && roe > 0) || (nm != null && nm > 0))) return false;
      if (profitabilityFilter === 'HIGH_ROE' && !(roe != null && roe >= 15)) return false;
      if (profitabilityFilter === 'LOSS_MAKING' && !((roe != null && roe < 0) || (nm != null && nm < 0))) return false;
      if (q && !s.symbol.toLowerCase().includes(q) && !s.name.toLowerCase().includes(q) && !s.sectorName.toLowerCase().includes(q) && !s.industryName.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const getVal = (item: typeof a): number | string => {
        if (sortBy === 'symbol') return item.symbol;
        if (sortBy === 'marketCap') return item.marketCap ?? 0;
        if (sortBy === 'changePct') return item.changePct;
        if (sortBy === 'per') return item.ratios?.per ?? 9999;
        if (sortBy === 'roePct') return item.ratios?.roePct ?? -999;
        return item.ratios?.dividendYieldPct ?? 0;
      };
      const va = getVal(a); const vb = getVal(b);
      if (typeof va === 'string' && typeof vb === 'string') return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      return sortDir === 'asc' ? Number(va) - Number(vb) : Number(vb) - Number(va);
    });
  }, [stocks, query, sectorFilter, industryFilter, indexFilter, presetFilter, marketCapFilter, valuationFilter, profitabilityFilter, sortBy, sortDir]);

  const directoryMetrics = useMemo(() => {
    const totalCap = filtered.reduce((acc, s) => acc + (s.marketCap ?? 0), 0);
    const syariahCount = filtered.filter((s) => s.isSyariah).length;
    const validPer = filtered.map((s) => s.ratios?.per).filter((v): v is number => v != null && v > 0 && v < 80);
    const validRoe = filtered.map((s) => s.ratios?.roePct).filter((v): v is number => v != null && Math.abs(v) < 120);
    const validYield = filtered.map((s) => s.ratios?.dividendYieldPct).filter((v): v is number => v != null && v > 0 && v <= 25);
    const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
    return {
      totalCap,
      syariahCount,
      avgPer: avg(validPer),
      avgRoe: avg(validRoe),
      avgYield: avg(validYield),
    };
  }, [filtered]);

  // Finance Viz 1: Sector Market Cap & Issuer Count Bar Chart
  const sectorCapOption = useMemo(() => {
    const bySector = new Map<string, { capT: number; count: number }>();
    for (const s of filtered) {
      const cur = bySector.get(s.sectorName) ?? { capT: 0, count: 0 };
      cur.capT += (s.marketCap ?? 0) / 1e12;
      cur.count += 1;
      bySector.set(s.sectorName, cur);
    }
    const rows = Array.from(bySector.entries())
      .map(([sec, v]) => ({ sec, short: sec.length > 16 ? `${sec.slice(0, 15)}…` : sec, capT: Number(v.capT.toFixed(1)), count: v.count }))
      .sort((a, b) => b.capT - a.capT);

    return {
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: ct.text, fontSize: 11 },
      },
      grid: { left: 48, right: 20, top: 22, bottom: 52 },
      xAxis: {
        type: 'category',
        data: rows.map((r) => r.short),
        axisLabel: { color: ct.muted, fontSize: 9.5, rotate: 24 },
        axisLine: { lineStyle: { color: ct.axisLine } },
      },
      yAxis: {
        type: 'value',
        name: 'Kap (Rp T)',
        nameTextStyle: { color: ct.muted, fontSize: 10 },
        axisLabel: { color: ct.muted, fontSize: 10 },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Kapitalisasi (Rp T)',
          type: 'bar',
          barMaxWidth: 22,
          data: rows.map((r) => r.capT),
          itemStyle: { color: ct.series[0], borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [filtered, ct]);

  // Finance Viz 2: PER vs Dividend Yield Scatter across Listed Companies
  const perYieldScatterOption = useMemo(() => {
    const pts = filtered
      .filter((s) => (s.ratios?.per ?? 0) > 0 && (s.ratios?.per ?? 999) <= 45 && (s.ratios?.dividendYieldPct ?? 0) <= 20)
      .map((s) => ({
        name: s.symbol,
        sector: s.sectorName,
        value: [
          Number((s.ratios?.per ?? 0).toFixed(1)),
          Number((s.ratios?.dividendYieldPct ?? 0).toFixed(2)),
          Number(((s.marketCap ?? 1e12) / 1e12).toFixed(1)),
        ],
      }));

    return {
      tooltip: {
        trigger: 'item',
        backgroundColor: ct.tooltipBg,
        borderColor: ct.tooltipBorder,
        borderWidth: 1,
        textStyle: { color: ct.text, fontSize: 11 },
        formatter: (p: { data?: { name?: string; sector?: string; value?: number[] } }) => {
          const d = p.data;
          if (!d?.value) return '';
          return `<div style="font-weight:600">${d.name} (${d.sector})</div>
            <div>PER: <b>${d.value[0]}x</b> · Div. Yield: <b>${d.value[1]}%</b></div>
            <div>Kapitalisasi: <b>Rp ${d.value[2]} T</b></div>`;
        },
      },
      grid: { left: 46, right: 18, top: 22, bottom: 34 },
      xAxis: {
        type: 'value',
        name: 'PER (x)',
        nameLocation: 'middle',
        nameGap: 20,
        nameTextStyle: { color: ct.muted, fontSize: 10 },
        min: 0,
        max: 40,
        axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}x' },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      yAxis: {
        type: 'value',
        name: 'Div. Yield (%)',
        nameTextStyle: { color: ct.muted, fontSize: 10 },
        axisLabel: { color: ct.muted, fontSize: 10, formatter: '{value}%' },
        splitLine: { lineStyle: { color: ct.splitLine, type: 'dashed' } },
      },
      series: [
        {
          name: 'Emiten Tbk',
          type: 'scatter',
          data: pts,
          symbolSize: (val: number[]) => Math.max(8, Math.min(24, 7 + Math.sqrt(val[2] || 1) * 0.9)),
          itemStyle: { color: ct.positive, opacity: 0.72 },
        },
      ],
    };
  }, [filtered, ct]);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir(col === 'symbol' ? 'asc' : 'desc');
    }
  };

  const toggleCompare = (symbol: string) => {
    setSelectedSymbol(symbol);
    setCompareSymbols((prev) => prev.includes(symbol) ? prev.filter((x) => x !== symbol) : (prev.length >= 6 ? [...prev.slice(1), symbol] : [...prev, symbol]));
  };
  const selectedStock = useMemo(() => stocks.find((s) => s.symbol === selectedSymbol) ?? null, [stocks, selectedSymbol]);
  const selectedSectorPeers = useMemo(() => {
    if (!selectedStock) return filtered;
    return stocks.filter((s) => s.sectorName === selectedStock.sectorName);
  }, [stocks, selectedStock, filtered]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Direktori Perusahaan Terbuka Bursa Efek Indonesia (Emiten Tbk)"
        subtitle={`Katalog terpadu ${stocks.length} emiten Tbk lintas 11 sektor IDX-IC (LQ45, IDX30, IDX80, Kompas100, JII, ISSI & High Dividend) dengan pembaruan otomatis Python multi-sumber.`}
        meta={[
          `${stocks.length} Perusahaan Terbuka`,
          `${sectorsList.length} Sektor IDX-IC`,
          `${directoryMetrics.syariahCount} Syariah (ISSI)`,
        ]}
        actions={
          <Link to="/screener" className="wt-btn-primary">
            Buka Multi-Factor Screener →
          </Link>
        }
      />

      <SemanticLegendBar
        contextLabel="Legenda Direktori Emiten Tbk"
        items={[
          { type: 'live', label: 'Harga & Fundamental Otomatis Python' },
          { type: 'quant', label: 'Rasio PER, PBV, ROE & Dividen' },
          { type: 'benchmark', label: 'Keanggotaan Indeks BEI' },
        ]}
      />

      {/* Automatic Multi-Source Python Refresh Status & Controls */}
      <PublicCompaniesAutoRefreshBar
        totalCompanies={stocks.length}
        onDatasetRefreshed={() => void refreshMarket()}
      />

      {/* Directory Financial Summary KPI Strip */}
      <MetricStrip
        columns={5}
        items={[
          { label: 'Emiten Ditampilkan', value: `${filtered.length}`, subValue: `Dari ${stocks.length} emiten Tbk` },
          { label: 'Total Kapitalisasi', value: formatCompactIDR(directoryMetrics.totalCap), subValue: 'Akumulasi emiten tersaring' },
          { label: 'Rerata PER', value: `${directoryMetrics.avgPer.toFixed(1)}x`, subValue: 'Emiten laba positif' },
          { label: 'Rerata ROE', value: `${directoryMetrics.avgRoe.toFixed(1)}%`, subValue: 'Efisiensi ekuitas', tone: 'positive' },
          { label: 'Rerata Div. Yield', value: `${directoryMetrics.avgYield.toFixed(2)}%`, subValue: 'Emiten pembagi dividen', tone: 'positive' },
        ]}
      />

      {/* 2 Finance Visualizations for Public Companies Universe */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        <Panel className="lg:col-span-6 overflow-hidden">
          <SectionHeader
            title="Distribusi Kapitalisasi Pasar per Sektor IDX-IC"
            meta={[`${filtered.length} Emiten`]}
          />
          <div className="p-2.5">
            <EChartBox option={sectorCapOption} height={235} fullscreenTitle="Distribusi Kapitalisasi Pasar per Sektor IDX-IC" />
          </div>
        </Panel>
        <Panel className="lg:col-span-6 overflow-hidden">
          <SectionHeader
            title="Peta Valuasi PER vs Dividend Yield Emiten Tbk"
            subtitle="Kiri-atas menunjukkan emiten bervaluasi murah dengan imbal hasil dividen tinggi."
          />
          <div className="p-2.5">
            <EChartBox option={perYieldScatterOption} height={235} fullscreenTitle="Peta PER vs Dividend Yield Emiten Tbk" />
          </div>
        </Panel>
      </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
        <div className="xl:col-span-7">
          <ValuationBeeswarmPanel stocks={filtered} sector={sectorFilter} onSectorChange={(v) => { setSectorFilter(v); setIndustryFilter('ALL'); }} sectors={sectorsList} />
        </div>
        <div className="xl:col-span-5">
          <OwnershipSunburstPanel symbol={selectedSymbol} />
        </div>
      </div>

      <FundamentalQualityPanel
        stocks={filtered}
        sector={sectorFilter}
        sectors={sectorsList}
        onSectorChange={(v) => { setSectorFilter(v); setIndustryFilter('ALL'); }}
        selected={compareSymbols}
        onToggleCompare={toggleCompare}
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
        <div className="xl:col-span-7">
          <CompanyFingerprintPanel stock={selectedStock} peers={selectedSectorPeers} />
        </div>
        <div className="xl:col-span-5">
          <Panel className="overflow-hidden h-full">
            <SectionHeader title="Catatan Integritas Data" subtitle="Transparansi sumber untuk discovery visual ? bukan rekomendasi investasi." />
            <div className="p-3 space-y-2 text-[10px] text-[var(--wt-muted)]">
              <div><span className="text-[var(--wt-text)] font-mono">Periode rasio:</span> {selectedStock?.ratios?.asOfDate ?? 'Snapshot rasio terbaru per emiten (campuran periode; lihat fingerprint).'}</div>
              <div><span className="text-[var(--wt-text)] font-mono">Mata uang:</span> IDR (rasio ditampilkan dalam unit asli rasio; market cap/volume dalam IDR).</div>
              <div><span className="text-[var(--wt-text)] font-mono">Sumber:</span> {selectedStock?.sourceProvider ?? 'Market snapshot WealthRio / provider yang dikonfigurasi'}.</div>
              <div><span className="text-[var(--wt-text)] font-mono">Pembaruan terakhir:</span> snapshot runtime aplikasi (lihat status refresh di atas).</div>
              <div><span className="text-[var(--wt-text)] font-mono">Field kosong:</span> ditampilkan sebagai MISSING/INSUFFICIENT DATA; tidak diisi estimasi diam-diam.</div>
              <div className="rounded-md border border-[rgba(255,189,89,0.25)] bg-[rgba(255,189,89,0.06)] px-2.5 py-2 text-[10px] text-[var(--wt-text)]">
                Caveat: PER/PBV rendah tidak otomatis berarti undervalued. Laba negatif membuat PER tidak bermakna. Persentil adalah posisi relatif terhadap sampel snapshot, bukan kualitas absolut.
              </div>
              <CompanySelectionHint selectedSymbol={selectedSymbol} onOpenWorkspace={() => { if (selectedSymbol) window.location.assign('/stocks/' + selectedSymbol); }} />
            </div>
          </Panel>
        </div>
      </div>

      <CompareStrip symbols={compareSymbols} stocks={stocks} onRemove={(sym) => setCompareSymbols((p) => p.filter((x) => x !== sym))} onFocus={(sym) => setSelectedSymbol(sym)} />

<Panel>
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-[var(--wt-border)] space-y-2.5 text-xs">
          {/* Quick Institutional Preset Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', `Semua (${stocks.length})`],
                ['UNDERVALUED', 'Valuasi Diskon (PER ≤ 13x & ROE ≥ 13%)'],
                ['HIGH_DIV', 'Dividen Tinggi (≥ 4%)'],
                ['SYARIAH', 'Saham Syariah (ISSI)'],
                ['MEGA_CAP', 'Blue-Chip Kap ≥ Rp 50 T'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPresetFilter(k)}
                className={`h-6 px-2.5 rounded-full border text-[10.5px] font-medium transition-colors ${
                  presetFilter === k
                    ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)] font-semibold'
                    : 'border-[var(--wt-border)] text-[var(--wt-muted)] hover:text-[var(--wt-text)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kode, nama PT Tbk, atau sektor..."
              aria-label="Cari kode atau nama emiten"
              className="wt-input w-full sm:w-60"
            />
            <select
              value={sectorFilter}
              onChange={(e) => { setSectorFilter(e.target.value); setIndustryFilter('ALL'); }}
              aria-label="Filter Sektor IDX-IC"
              className="wt-select flex-1 sm:flex-none min-w-0"
            >
              <option value="ALL">Semua Sektor IDX-IC</option>
              {sectorsList.map((sec) => (
                <option key={sec} value={sec}>{sec}</option>
              ))}
            </select>
            <select
              value={indexFilter}
              onChange={(e) => setIndexFilter(e.target.value)}
              aria-label="Filter Indeks BEI"
              className="wt-select flex-1 sm:flex-none min-w-0"
            >
              <option value="ALL">Semua Indeks</option>
              <option value="LQ45">LQ45</option>
              <option value="IDX30">IDX30</option>
              <option value="IDX80">IDX80</option>
              <option value="KOMPAS100">KOMPAS100</option>
              <option value="JII">JII (Jakarta Islamic Index)</option>
              <option value="IDXHIDIV20">IDX High Dividend 20</option>
              <option value="ISSI">ISSI (Syariah)</option>
            </select>
            <select value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)} aria-label="Filter Industri" className="wt-select flex-1 sm:flex-none min-w-0 max-w-[220px]">
              <option value="ALL">Semua Industri</option>
              {industryList.map((ind) => (<option key={ind} value={ind}>{ind}</option>))}
            </select>
            <select value={marketCapFilter} onChange={(e) => setMarketCapFilter(e.target.value as any)} aria-label="Filter Kapitalisasi" className="wt-select flex-1 sm:flex-none min-w-0">
              <option value="ALL">Semua Market Cap</option>
              <option value="MEGA">Mega ? Rp 50 T</option>
              <option value="LARGE">Large Rp 10?50 T</option>
              <option value="MID">Mid Rp 1?10 T</option>
              <option value="SMALL">Small &lt; Rp 1 T</option>
            </select>
            <select value={valuationFilter} onChange={(e) => setValuationFilter(e.target.value as any)} aria-label="Filter Valuasi" className="wt-select flex-1 sm:flex-none min-w-0">
              <option value="ALL">Semua Valuasi</option>
              <option value="LOW_PER">PER ? 12x (screen)</option>
              <option value="LOW_PBV">PBV ? 1x (screen)</option>
              <option value="HIGH_EV_EBITDA">EV/EBITDA &gt; 20x</option>
            </select>
            <select value={profitabilityFilter} onChange={(e) => setProfitabilityFilter(e.target.value as any)} aria-label="Filter Profitabilitas" className="wt-select flex-1 sm:flex-none min-w-0">
              <option value="ALL">Semua Profitabilitas</option>
              <option value="PROFITABLE">Profitabel (ROE/Net Margin &gt; 0)</option>
              <option value="HIGH_ROE">ROE ? 15%</option>
              <option value="LOSS_MAKING">Rugi (ROE/Net Margin &lt; 0)</option>
            </select>
            <div className="ml-auto flex items-center gap-2">
              <AdaptiveColumnToggle
                showAllColumns={showAllCols}
                onToggle={() => setShowAllCols((v) => !v)}
              />
              <button
                type="button"
                onClick={() =>
                  exportToCSV(
                    'WealthRio_Perusahaan_Terbuka_BEI',
                    ['Kode', 'Nama Perusahaan', 'Sektor', 'Harga IDR', 'Perubahan 1H %', 'Kapitalisasi IDR', 'PER', 'PBV', 'ROE %', 'Div Yield %'],
                    filtered.map((s) => [
                      s.symbol,
                      s.name,
                      s.sectorName,
                      s.close,
                      s.changePct,
                      s.marketCap ?? '',
                      s.ratios?.per ?? '',
                      s.ratios?.pbv ?? '',
                      s.ratios?.roePct ?? '',
                      s.ratios?.dividendYieldPct ?? '',
                    ])
                  )
                }
                className="wt-btn-secondary !h-7 !px-2 text-[11px]"
                title="Ekspor daftar perusahaan terbuka ke CSV"
              >
                <Download className="w-3 h-3" />
                <span className="hidden sm:inline">CSV</span>
              </button>
              <span className="font-mono tabular-nums text-[var(--wt-muted)]">
                {filtered.length} emiten
              </span>
            </div>
          </div>
        </div>

        {marketLoading ? (
          <TableSkeleton rows={8} cols={7} />
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabel Direktori Perusahaan Terbuka BEI"
            className="wt-responsive-table-wrap max-h-[680px]"
          >
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-20">
                <tr className="wt-table-head">
                  <th className="text-left px-3 sm:px-4 py-2 sm:py-2.5 font-medium wt-sticky-col">
                    <button
                      type="button"
                      onClick={() => toggleSort('symbol')}
                      className="inline-flex items-center gap-1 hover:text-[var(--wt-text)] transition-colors"
                    >
                      <span>Emiten Tbk</span>
                      <SortArrow active={sortBy === 'symbol'} dir={sortDir} />
                    </button>
                  </th>
                  <th className={`text-left px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    Sektor &amp; Indeks
                  </th>
                  <th className="text-right px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap">Harga (IDR)</th>
                  <th className="text-right px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('changePct')}
                      className="inline-flex items-center gap-1 ml-auto hover:text-[var(--wt-text)] transition-colors"
                    >
                      <span>1H %</span>
                      <SortArrow active={sortBy === 'changePct'} dir={sortDir} />
                    </button>
                  </th>
                  <th className={`text-right px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('marketCap')}
                      className="inline-flex items-center gap-1 ml-auto hover:text-[var(--wt-text)] transition-colors"
                    >
                      <span>Kapitalisasi</span>
                      <SortArrow active={sortBy === 'marketCap'} dir={sortDir} />
                    </button>
                  </th>
                  <th className={`text-right px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('per')}
                      className="inline-flex items-center gap-1 ml-auto hover:text-[var(--wt-text)] transition-colors"
                    >
                      <span>PER</span>
                      <SortArrow active={sortBy === 'per'} dir={sortDir} />
                    </button>
                  </th>
                  <th className={`text-right px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    PBV
                  </th>
                  <th className={`text-right px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('roePct')}
                      className="inline-flex items-center gap-1 ml-auto hover:text-[var(--wt-text)] transition-colors"
                    >
                      <span>ROE %</span>
                      <SortArrow active={sortBy === 'roePct'} dir={sortDir} />
                    </button>
                  </th>
                  <th className={`text-left px-3 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    Rentang 52M
                  </th>
                  <th className={`text-right px-4 py-2 sm:py-2.5 font-medium whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                    <button
                      type="button"
                      onClick={() => toggleSort('dividendYieldPct')}
                      className="inline-flex items-center gap-1 ml-auto hover:text-[var(--wt-text)] transition-colors"
                    >
                      <span>Div. Yield</span>
                      <SortArrow active={sortBy === 'dividendYieldPct'} dir={sortDir} />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.symbol} className={`wt-table-row cursor-pointer ${selectedSymbol === s.symbol ? 'bg-[var(--wt-blue-soft)]' : ''}`} onClick={() => setSelectedSymbol(s.symbol)}>
                    <td className="px-3 sm:px-4 py-2 sm:py-2.5 wt-sticky-col">
                      <div className="flex items-center gap-1.5">
                        <button type="button" title={compareSymbols.includes(s.symbol) ? 'Hapus dari perbandingan' : 'Tambah ke perbandingan'} onClick={(e) => { e.stopPropagation(); toggleCompare(s.symbol); }} className={`w-4 h-4 rounded border text-[9px] leading-none ${compareSymbols.includes(s.symbol) ? 'border-[var(--wt-blue-fill)] bg-[var(--wt-blue-soft)] text-[var(--wt-blue)]' : 'border-[var(--wt-border)] text-[var(--wt-muted)]'}`}>{compareSymbols.includes(s.symbol) ? '?' : '+'}</button>
                        <Link
                          to={`/stocks/${s.symbol}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono font-semibold text-[var(--wt-blue)] hover:underline"
                        >
                          {s.symbol}
                        </Link>
                        {s.isSyariah && (
                          <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-[var(--wt-legend-live-bg)] text-[var(--wt-legend-live)] border border-[var(--wt-legend-live-border)] font-semibold">
                            Syariah
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--wt-muted)] truncate max-w-[140px] sm:max-w-[220px]">{s.name}</div>
                    </td>
                    <td className={`px-3 py-2 sm:py-2.5 text-[var(--wt-muted)] whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                      <div className="text-[var(--wt-text)]">{s.sectorName}</div>
                      <div className="text-[10px]">{s.indicesMembership.slice(0, 3).join(' · ')}</div>
                    </td>
                    <td className="px-3 py-2 sm:py-2.5 text-right font-mono tabular-nums font-medium whitespace-nowrap">{formatIDR(s.close)}</td>
                    <td
                      className={`px-3 py-2 sm:py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                        s.changePct >= 0
                          ? 'text-[var(--wt-positive)]'
                          : 'text-[var(--wt-negative)]'
                      }`}
                    >
                      {formatPct(s.changePct)}
                    </td>
                    <td className={`px-3 py-2 sm:py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>{formatCompactIDR(s.marketCap)}</td>
                    <td className={`px-3 py-2 sm:py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                      {s.ratios?.per ? `${s.ratios.per.toFixed(1)}x` : '—'}
                    </td>
                    <td className={`px-3 py-2 sm:py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                      {s.ratios?.pbv ? `${s.ratios.pbv.toFixed(2)}x` : '—'}
                    </td>
                    <td className={`px-3 py-2 sm:py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                      {s.ratios?.roePct !== null && s.ratios?.roePct !== undefined ? `${s.ratios.roePct.toFixed(1)}%` : '—'}
                    </td>
                    <td className={`px-3 py-2 sm:py-2.5 ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                      <RangeTrackBar compact low={s.low52w} high={s.high52w} current={s.close} />
                    </td>
                    <td className={`px-4 py-2 sm:py-2.5 text-right font-mono tabular-nums text-[var(--wt-positive)] whitespace-nowrap ${showAllCols ? '' : 'hidden lg:table-cell'}`}>
                      {s.ratios?.dividendYieldPct ? `${s.ratios.dividendYieldPct.toFixed(2)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

// 3. /stocks/:symbol — Comprehensive Company Research Terminal
interface StockDetailPayload {
  asset: {
    symbol: string;
    yahooSymbol: string;
    name: string;
    board: string;
    listingDate: string | null;
    isSyariah: boolean;
    indicesMembership: string[];
    sharesOutstanding: number | null;
    sectorName: string;
    industryName: string;
  };
  profile: {
    descriptionId: string | null;
    descriptionEn: string | null;
    website: string | null;
    headquarters: string | null;
    ceoName: string | null;
    employeesCount: number | null;
  } | null;
  shareholders: Array<{
    holderName: string;
    holderType: string;
    shares: number;
    ownershipPct: number;
    isController: boolean;
  }>;
  statements: Array<{
    id: string;
    statementType: string;
    fiscalYear: number;
    periodLabel: string;
    sourceProvider: string;
    items: Array<{ lineCode: string; lineName: string; amount: number }>;
  }>;
  ratios: Array<{
    fiscalYear: number;
    periodLabel: string;
    per: number | null;
    pbv: number | null;
    evEbitda: number | null;
    roePct: number | null;
    roaPct: number | null;
    roicPct: number | null;
    der: number | null;
    currentRatio: number | null;
    grossMarginPct: number | null;
    operatingMarginPct: number | null;
    netMarginPct: number | null;
    revenueGrowthPct: number | null;
    netIncomeGrowthPct: number | null;
    dividendYieldPct: number | null;
    payoutRatioPct: number | null;
    eps: number | null;
    bvps: number | null;
    freeCashFlow: number | null;
  }>;
  dividends: Array<{
    id: string;
    fiscalYear: number;
    dividendType: string;
    dps: number;
    cumDate: string | null;
    exDate: string;
    paymentDate: string | null;
  }>;
  corporateActions: Array<{
    id: string;
    actionType: string;
    effectiveDate: string;
    description: string;
  }>;
  statistics: {
    marketCap: number | null;
    high52w: number | null;
    low52w: number | null;
    beta1y: number | null;
  } | null;
  prices: Array<LWBar & { adjClose: number; sourceProvider: string }>;
}

function matchesStatementType(
  rawType: string,
  target: 'INCOME' | 'BALANCE' | 'CASHFLOW'
): boolean {
  const norm = rawType.toUpperCase();
  if (target === 'INCOME') return norm === 'INCOME' || norm === 'INCOME_STATEMENT';
  if (target === 'BALANCE') return norm === 'BALANCE' || norm === 'BALANCE_SHEET';
  return norm === 'CASHFLOW' || norm === 'CASH_FLOW';
}

export function StockDetailPage({ symbol: symbolProp }: { symbol?: string } = {}) {
  const { symbol: routeSymbol } = useParams<{ symbol: string }>();
  const symbol = symbolProp || routeSymbol;
  const navigate = useNavigate();
  const { watchlists, addWatchlistItem, theses, notes, notify, stocks, activePortfolio } = useTerminal();

  const [detail, setDetail] = useState<StockDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'FINANCIALS' | 'VALUATION' | 'NARRATIVE' | 'DIVIDENDS' | 'NOTES'>('OVERVIEW');
  const [stmtTab, setStmtTab] = useState<'INCOME' | 'BALANCE' | 'CASHFLOW'>('INCOME');
  const [syncingFinancials, setSyncingFinancials] = useState(false);
  const [beiImporterOpen, setBeiImporterOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);

  const loadStockDetail = async (sym: string) => {
    const d = await fetchJson<StockDetailPayload>(`/api/market/stocks/${encodeURIComponent(sym.toUpperCase())}`);
    setDetail(d);
  };

  useEffect(() => {
    if (!symbol) return;
    setLoading(true);
    setError(null);
    loadStockDetail(symbol)
      .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat emiten.'))
      .finally(() => setLoading(false));
  }, [symbol]);

  const handleSyncFinancials = async () => {
    if (!detail) return;
    setSyncingFinancials(true);
    try {
      const res = await fetchJson<{ ok: boolean; periodsUpdated: number; sourceProvider: string; error?: string }>(
        `/api/market/stocks/${encodeURIComponent(detail.asset.symbol)}/financials/sync`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }
      );
      await loadStockDetail(detail.asset.symbol);
      notify(
        'success',
        `Laporan keuangan tahunan ${detail.asset.symbol} diperbarui dari web (${res.periodsUpdated} tahun · ${res.sourceProvider}).`
      );
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : `Gagal menyinkronkan laporan keuangan ${detail.asset.symbol} dari web.`
      );
    } finally {
      setSyncingFinancials(false);
    }
  };

  const closes = useMemo(() => (detail?.prices ?? []).map((p) => p.close), [detail]);
  const sma20 = useMemo(() => computeSMA(closes, 20), [closes]);
  const sma50 = useMemo(() => computeSMA(closes, 50), [closes]);
  const rsi14 = useMemo(() => computeRSI(closes, 14), [closes]);

  const fundamentalNarrativeReport = useMemo(() => {
    if (!detail) return null;
    const latestP = detail.prices[detail.prices.length - 1]?.close ?? 0;
    const latestR = detail.ratios[detail.ratios.length - 1];
    const latestBsStmt = detail.statements
      .filter((s) => matchesStatementType(s.statementType, 'BALANCE'))
      .sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
    const latestIsStmt = detail.statements
      .filter((s) => matchesStatementType(s.statementType, 'INCOME'))
      .sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
    const latestCfStmt = detail.statements
      .filter((s) => matchesStatementType(s.statementType, 'CASHFLOW'))
      .sort((a, b) => b.fiscalYear - a.fiscalYear)[0];

    const findLine = (stmt: typeof latestIsStmt, codes: string[]) => {
      if (!stmt) return null;
      for (const c of codes) {
        const hit = stmt.items.find((i) => i.lineCode.toUpperCase() === c.toUpperCase());
        if (hit) return hit.amount;
      }
      return null;
    };

    const cashVal = findLine(latestBsStmt, ['CASH']) ?? 0;
    const debtVal = findLine(latestBsStmt, ['TOTAL_DEBT']) ?? 0;
    const netDebtVal = debtVal - cashVal;
    const sharesVal = detail.asset.sharesOutstanding ?? null;
    const fcfVal = latestR?.freeCashFlow ?? findLine(latestCfStmt, ['FCF']);

    const baseDcfVal = calculateDCF({
      freeCashFlow: fcfVal,
      sharesOutstanding: sharesVal,
      netDebt: netDebtVal,
      growthRate5Y: 0.08,
      terminalGrowthRate: 0.04,
      wacc: 0.105,
      currentPrice: latestP,
    });
    const bullDcfVal = calculateDCF({
      freeCashFlow: fcfVal,
      sharesOutstanding: sharesVal,
      netDebt: netDebtVal,
      growthRate5Y: 0.11,
      terminalGrowthRate: 0.045,
      wacc: 0.095,
      currentPrice: latestP,
    });
    const bearDcfVal = calculateDCF({
      freeCashFlow: fcfVal,
      sharesOutstanding: sharesVal,
      netDebt: netDebtVal,
      growthRate5Y: 0.05,
      terminalGrowthRate: 0.035,
      wacc: 0.12,
      currentPrice: latestP,
    });

    const latestDivVal = detail.dividends[0]?.dps ?? null;
    const ddmVal = calculateDDM(latestDivVal, 0.05, 0.11, latestP);
    const twoStageDdmVal = calculateTwoStageDDM({
      dps0: latestDivVal,
      highGrowthRatePct: 10,
      highGrowthYears: 5,
      stableGrowthRatePct: 5,
      costOfEquityPct: 11,
      currentPrice: latestP,
    });
    const apvValRes = calculateAPVValuation({
      freeCashFlow: fcfVal,
      sharesOutstanding: sharesVal,
      totalDebt: debtVal,
      cash: cashVal,
      unleveredKePct: 11,
      growth5yPct: 8,
      terminalGrowthPct: 4,
      taxRatePct: 22,
      distressProbPct: 3,
      distressCostPctOfEv: 20,
      currentPrice: latestP,
    });
    const extSuite = calculateExtendedValuationSuite({
      symbol: detail.asset.symbol,
      sectorName: detail.asset.sectorName,
      currentPrice: latestP,
      sharesOutstanding: sharesVal,
      netDebt: netDebtVal,
      freeCashFlow: fcfVal,
      netIncome: findLine(latestIsStmt, ['NET_INCOME', 'PROFIT_FOR_YEAR']),
      operatingCashFlow: findLine(latestCfStmt, ['CFO', 'OCF', 'OPERATING_CASH_FLOW']),
      capex: findLine(latestCfStmt, ['CAPEX', 'CAPITAL_EXPENDITURE']),
      totalEquity: findLine(latestBsStmt, ['TOTAL_EQUITY', 'EQUITY']),
      eps: latestR?.eps ?? null,
      bvps: latestR?.bvps ?? null,
      roePct: latestR?.roePct ?? null,
      historicalRevGrowthPct: latestR?.revenueGrowthPct ?? null,
      waccPct: 10.5,
      costOfEquityPct: 11,
      terminalGrowthPct: 4,
    });

    const stockMeta = stocks.find((s) => s.symbol === detail.asset.symbol) ?? null;

    return buildFundamentalNarrativeReport({
      symbol: detail.asset.symbol,
      companyName: detail.asset.name,
      sectorName: detail.asset.sectorName,
      currentPrice: latestP,
      sharesOutstanding: sharesVal,
      stock: stockMeta,
      stocksUniverse: stocks,
      activePortfolio,
      statements: detail.statements,
      ratios: detail.ratios,
      dividends: detail.dividends,
      dcf: baseDcfVal,
      bullDcf: bullDcfVal,
      bearDcf: bearDcfVal,
      ddm: ddmVal,
      twoStageDdm: twoStageDdmVal,
      apvVal: apvValRes,
      extendedSuite: extSuite,
      valuationAssumptions: {
        waccPct: 10.5,
        growth5yPct: 8.0,
        terminalGrowthPct: 4.0,
        costOfEquityPct: 11.0,
        ddmGrowthPct: 5.0,
      },
    });
  }, [detail, stocks, activePortfolio]);

  if (loading) return <TableSkeleton rows={8} cols={4} />;
  if (error || !detail) {
    return (
      <EmptyState
        title="Data Emiten Tidak Ditemukan"
        description={error || 'Kode saham tidak tersedia di katalog BEI.'}
        actionLabel="Kembali ke Daftar Saham"
        onAction={() => navigate('/stocks')}
      />
    );
  }

  const latestPrice = detail.prices[detail.prices.length - 1];
  const prevPrice = detail.prices[detail.prices.length - 2] ?? latestPrice;
  const close = latestPrice?.close ?? 0;
  const changePct = prevPrice && prevPrice.close > 0 ? ((close - prevPrice.close) / prevPrice.close) * 100 : 0;
  const latestRatio = detail.ratios[detail.ratios.length - 1];

  // Statements grouped by fiscalYear
  const years = Array.from(new Set(detail.statements.map((s) => s.fiscalYear)))
    .filter((yr) => yr > 0)
    .sort((a, b) => a - b);
  const activeStmts = detail.statements.filter((s) => matchesStatementType(s.statementType, stmtTab));
  const lineCodeMap = new Map<string, string>();
  for (const st of activeStmts) {
    for (const it of st.items) {
      if (!lineCodeMap.has(it.lineCode)) {
        lineCodeMap.set(it.lineCode, it.lineName);
      }
    }
  }
  const lineCodes = Array.from(lineCodeMap.entries()).map(([code, name]) => ({ code, name }));

  const financialSourceProvider =
    activeStmts.find((s) => s.sourceProvider)?.sourceProvider ??
    detail.statements.find((s) => s.sourceProvider)?.sourceProvider ??
    'IDX_REFERENCE';
  const yearSpanLabel = years.length > 0 ? `FY${years[0]} – FY${years[years.length - 1]}` : 'Tahunan';
  const sourceLabel =
    financialSourceProvider === 'YAHOO_FUNDAMENTALS'
      ? 'Sumber Web: Yahoo Finance Fundamentals (Terverifikasi)'
      : `Sumber: ${financialSourceProvider}`;

  // Latest Balance Sheet for net debt in quick DCF
  const latestBs = detail.statements
    .filter((s) => matchesStatementType(s.statementType, 'BALANCE'))
    .sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
  const cashItem = latestBs?.items.find((i) => i.lineCode === 'CASH')?.amount ?? 0;
  const debtItem = latestBs?.items.find((i) => i.lineCode === 'TOTAL_DEBT')?.amount ?? 0;
  const netDebt = debtItem - cashItem;

  const dcf = calculateDCF({
    freeCashFlow: latestRatio?.freeCashFlow ?? null,
    sharesOutstanding: detail.asset.sharesOutstanding,
    netDebt,
    growthRate5Y: 0.08,
    terminalGrowthRate: 0.04,
    wacc: 0.105,
    currentPrice: close,
  });

  const latestDiv = detail.dividends[0]?.dps ?? null;
  const ddm = calculateDDM(latestDiv, 0.05, 0.11, close);

  const symTheses = theses.filter((t) => t.symbol === detail.asset.symbol);
  const symNotes = notes.filter((n) => n.symbol === detail.asset.symbol);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`${detail.asset.symbol} — ${detail.asset.name}`}
        meta={[
          detail.asset.sectorName,
          detail.asset.board,
          ...(detail.asset.isSyariah ? ['Syariah (ISSI)'] : []),
          ...(detail.asset.indicesMembership.length > 0 ? [detail.asset.indicesMembership.join(', ')] : []),
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {watchlists[0] && (
              <button
                type="button"
                onClick={() => addWatchlistItem(watchlists[0].id, detail.asset.symbol)}
                className="wt-btn-secondary"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>+ Watchlist</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTxOpen(true)}
              className="wt-btn-primary"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Transaksi</span>
            </button>
          </div>
        }
      />

      <MetricStrip
        columns={6}
        items={[
          {
            label: 'Harga Penutupan',
            value: formatIDR(close),
            tone: changePct >= 0 ? 'positive' : 'negative',
            subValue: `${formatPct(changePct)} · ${latestPrice?.date ?? '—'}`,
          },
          {
            label: 'Kapitalisasi Pasar',
            value: formatCompactIDR(
              detail.asset.sharesOutstanding ? close * detail.asset.sharesOutstanding : detail.statistics?.marketCap
            ),
            subValue: `52W: ${formatIDR(detail.statistics?.low52w)} - ${formatIDR(detail.statistics?.high52w)}`,
          },
          {
            label: 'PER / PBV',
            value: `${latestRatio?.eps && close > 0 ? (close / latestRatio.eps).toFixed(1) : latestRatio?.per?.toFixed(1) ?? '—'}x / ${
              latestRatio?.bvps && close > 0 ? (close / latestRatio.bvps).toFixed(2) : latestRatio?.pbv?.toFixed(2) ?? '—'
            }x`,
            subValue: `EV/EBITDA: ${latestRatio?.evEbitda?.toFixed(1) ?? '—'}x`,
          },
          {
            label: 'ROE / Net Margin',
            value: `${latestRatio?.roePct?.toFixed(1) ?? '—'}% / ${latestRatio?.netMarginPct?.toFixed(1) ?? '—'}%`,
            subValue: `DER: ${latestRatio?.der?.toFixed(2) ?? '—'}x`,
          },
          {
            label: 'Dividen Yield / Payout',
            value: `${latestRatio?.dividendYieldPct?.toFixed(2) ?? '—'}%`,
            subValue: `Payout: ${latestRatio?.payoutRatioPct?.toFixed(1) ?? '—'}%`,
          },
          {
            label: 'RSI (14) / Beta 1Y',
            value: `${rsi14[rsi14.length - 1]?.toFixed(1) ?? '—'} / ${detail.statistics?.beta1y?.toFixed(2) ?? '—'}`,
            subValue: `Sumber: ${latestPrice?.sourceProvider ?? 'BEI'}`,
          },
        ]}
      />

      {/* Underline Tab Bar */}
      <div
        role="tablist"
        aria-label="Bagian analisis emiten"
        className="flex items-center gap-1 overflow-x-auto border-b border-[#E2E7F0] dark:border-[#232A3B]"
      >
        {(
          [
            ['OVERVIEW', 'Ringkasan & Grafik'],
            ['FINANCIALS', `Laporan Keuangan (${years.length || 4} Tahun)`],
            ['VALUATION', 'Valuasi DCF & DDM'],
            ['NARRATIVE', 'Narrative Analysis & Putusan'],
            ['DIVIDENDS', 'Dividen & Aksi Korporasi'],
            ['NOTES', `Tesis & Catatan (${symTheses.length + symNotes.length})`],
          ] as const
        ).map(([k, lbl]) => {
          const active = activeTab === k;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(k)}
              className={`px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 -mb-px transition-colors duration-150 ${
                active
                  ? 'border-[var(--wt-blue)] text-[var(--wt-blue)]'
                  : 'border-transparent text-[#475569] dark:text-[#8C95AA] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {lbl}
            </button>
          );
        })}
      </div>

      {activeTab === 'OVERVIEW' && (
        <div className="space-y-4">
          <Panel className="overflow-hidden">
            <SectionHeader
              title={`Grafik Harga Historis ${detail.asset.symbol} + SMA 20 & SMA 50`}
              meta={[`${detail.prices.length} Hari Bursa`, `Sumber: ${latestPrice?.sourceProvider ?? 'BEI'}`]}
              actions={
                <Link
                  to={`/technical?symbol=${detail.asset.symbol}`}
                  className="text-xs font-medium text-[var(--wt-blue)] hover:underline"
                >
                  Buka Terminal Teknikal →
                </Link>
              }
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#E2E7F0] dark:bg-[#232A3B] border-b border-[#E2E7F0] dark:border-[#232A3B]">
              <div className="px-3.5 py-2.5 bg-white dark:bg-[#141824]">
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#475569] dark:text-[#8C95AA]">
                  Symbol
                </div>
                <div className="font-mono text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-0.5">
                  {detail.asset.symbol}
                </div>
                <div className="text-[10px] text-[#475569] dark:text-[#8C95AA] truncate">{detail.asset.name}</div>
              </div>
              <div className="px-3.5 py-2.5 bg-white dark:bg-[#141824]">
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#475569] dark:text-[#8C95AA]">
                  Harga Terkini
                </div>
                <div className="font-mono tabular-nums text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-0.5">
                  {formatIDR(close)}
                </div>
                <div className="text-[10px] font-mono text-[#475569] dark:text-[#8C95AA]">{latestPrice?.date ?? '—'}</div>
              </div>
              <div className="px-3.5 py-2.5 bg-white dark:bg-[#141824]">
                <div className="text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#475569] dark:text-[#8C95AA]">
                  Perubahan 1H
                </div>
                <div
                  className={`font-mono tabular-nums text-sm font-bold mt-0.5 ${
                    changePct >= 0 ? 'text-[#065F46] dark:text-[#1FD195]' : 'text-[#B91C1C] dark:text-[#F05A66]'
                  }`}
                >
                  {formatPct(changePct)}
                </div>
                <div className="text-[10px] font-mono text-[#475569] dark:text-[#8C95AA]">
                  {formatIDR(close - (prevPrice?.close ?? close), true)}
                </div>
              </div>
              <div className="px-3.5 py-2 bg-white dark:bg-[#141824]">
                <RangeTrackBar low={detail.statistics?.low52w} high={detail.statistics?.high52w} current={close} />
              </div>
            </div>
            <div className="p-3">
              <LightweightPriceChart
                bars={detail.prices}
                chartType="candlestick"
                allowModeToggle
                height={360}
                mobileHeight={255}
                overlays={{ sma20, sma50 }}
                testId="stock-detail-chart"
              />
            </div>
          </Panel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel>
              <SectionHeader title="Profil Emiten & Tata Kelola" />
              <div className="p-4 space-y-3 text-xs">
                <p className="text-[#0F172A] dark:text-[#F1F5F9] leading-relaxed">
                  {detail.profile?.descriptionId || detail.profile?.descriptionEn || 'Profil perusahaan tersedia di dokumentasi BEI.'}
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#E2E7F0] dark:border-[#232A3B]">
                  <div>
                    <span className="text-[#475569] dark:text-[#8C95AA]">Direktur Utama:</span>{' '}
                    <span className="font-medium">{detail.profile?.ceoName ?? '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#475569] dark:text-[#8C95AA]">Kantor Pusat:</span>{' '}
                    <span className="font-medium">{detail.profile?.headquarters ?? 'Jakarta'}</span>
                  </div>
                  <div>
                    <span className="text-[#475569] dark:text-[#8C95AA]">Tanggal IPO:</span>{' '}
                    <span className="font-mono tabular-nums">{detail.asset.listingDate ?? '—'}</span>
                  </div>
                  <div>
                    <span className="text-[#475569] dark:text-[#8C95AA]">Saham Beredar:</span>{' '}
                    <span className="font-mono tabular-nums">
                      {detail.asset.sharesOutstanding ? `${(detail.asset.sharesOutstanding / 1e9).toFixed(2)} M` : '—'}
                    </span>
                  </div>
                </div>
              </div>
            </Panel>

            <Panel>
              <SectionHeader title="Struktur Pemegang Saham Utama" />
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="wt-table-head">
                      <th className="text-left px-4 py-2 font-medium">Pemegang Saham</th>
                      <th className="text-left px-3 py-2 font-medium">Tipe</th>
                      <th className="text-right px-4 py-2 font-medium">Kepemilikan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.shareholders.map((sh, i) => (
                      <tr key={i} className="wt-table-row">
                        <td className="px-4 py-2.5 font-medium">
                          {sh.holderName} {sh.isController ? '(Pengendali)' : ''}
                        </td>
                        <td className="px-3 py-2.5 text-[#475569] dark:text-[#8C95AA]">{sh.holderType}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{sh.ownershipPct.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {activeTab === 'FINANCIALS' && (
        <div className="space-y-4">
          <Panel>
            <SectionHeader
              title="Laporan Keuangan Tahunan (IDR)"
              meta={[yearSpanLabel, sourceLabel]}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <SegmentedControl
                    value={stmtTab}
                    onChange={setStmtTab}
                    ariaLabel="Jenis laporan keuangan"
                    options={[
                      { value: 'INCOME', label: 'Laba Rugi' },
                      { value: 'BALANCE', label: 'Neraca' },
                      { value: 'CASHFLOW', label: 'Arus Kas' },
                    ]}
                  />
                  <button
                    type="button"
                    onClick={() => setBeiImporterOpen(true)}
                    className="wt-btn-primary !h-7 !px-2.5 text-[11px]"
                    title="Audit kelengkapan 39 pos, impor otomatis BEI (idx.co.id + Web + AI), atau unggah PDF Laporan Tahunan"
                  >
                    <Database className="w-3 h-3" />
                    <span>Impor Lengkap BEI / PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSyncFinancials}
                    disabled={syncingFinancials}
                    className="wt-btn-secondary !h-7 !px-2.5 text-[11px]"
                    title="Ambil ulang laporan keuangan tahunan lengkap 39 pos"
                  >
                    <RefreshCw className={`w-3 h-3 ${syncingFinancials ? 'animate-spin' : ''}`} />
                    <span>{syncingFinancials ? 'Mengambil...' : 'Segarkan dari Web'}</span>
                  </button>
                </div>
              }
            />
            {lineCodes.length === 0 ? (
              <EmptyState
                title="Laporan Keuangan Belum Tersedia"
                description="Klik tombol di bawah untuk mengambil laporan keuangan tahunan emiten langsung dari web tepercaya."
                actionLabel={syncingFinancials ? 'Mengambil Data...' : 'Segarkan dari Web'}
                onAction={handleSyncFinancials}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="wt-table-head">
                      <th className="text-left px-3 sm:px-4 py-2.5 font-medium wt-sticky-col">Akun Laporan Keuangan</th>
                      {years.map((yr) => (
                        <th key={yr} className="text-right px-3 sm:px-4 py-2.5 font-medium font-mono whitespace-nowrap">FY{yr}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lineCodes.map((lc) => (
                      <tr key={lc.code} className="wt-table-row">
                        <td className="px-3 sm:px-4 py-2.5 font-medium wt-sticky-col max-w-[155px] sm:max-w-none truncate">{lc.name}</td>
                        {years.map((yr) => {
                          const stmt = activeStmts.find((s) => s.fiscalYear === yr);
                          const val = stmt?.items.find((it) => it.lineCode === lc.code)?.amount ?? null;
                          return (
                            <td key={yr} className="px-3 sm:px-4 py-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                              {val !== null ? formatCompactIDR(val) : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel>
              <SectionHeader title="Tren Rasio Profitabilitas & Margin" />
              <div className="p-3">
                <FinancialLineChart
                  labels={detail.ratios.map((r) => `FY${r.fiscalYear}`)}
                  series={[
                    { name: 'ROE (%)', values: detail.ratios.map((r) => r.roePct ?? null), color: '#3B82F6' },
                    { name: 'Net Margin (%)', values: detail.ratios.map((r) => r.netMarginPct ?? null), color: '#16A34A' },
                  ]}
                  yAxisSuffix="%"
                  height={240}
                  exportFilename={`WealthTerminal_${detail.asset.symbol}_Ratios`}
                />
              </div>
            </Panel>

            <Panel>
              <SectionHeader title="Perbandingan Pendapatan, Laba Bersih & FCF (Triliun IDR)" />
              <div className="p-3">
                <FinancialBarChart
                  categories={years.map((y) => `FY${y}`)}
                  series={[
                    {
                      name: 'Pendapatan',
                      values: years.map((y) => {
                        const st = detail.statements.find(
                          (s) => s.fiscalYear === y && matchesStatementType(s.statementType, 'INCOME')
                        );
                        const val = st?.items.find((i) => i.lineCode === 'REVENUE')?.amount ?? null;
                        return val !== null ? Number((val / 1e12).toFixed(2)) : null;
                      }),
                      color: '#3B82F6',
                    },
                    {
                      name: 'Laba Bersih',
                      values: years.map((y) => {
                        const st = detail.statements.find(
                          (s) => s.fiscalYear === y && matchesStatementType(s.statementType, 'INCOME')
                        );
                        const val = st?.items.find((i) => i.lineCode === 'NET_INCOME')?.amount ?? null;
                        return val !== null ? Number((val / 1e12).toFixed(2)) : null;
                      }),
                      color: '#16A34A',
                    },
                    {
                      name: 'Free Cash Flow',
                      values: years.map((y) => {
                        const r = detail.ratios.find((x) => x.fiscalYear === y);
                        return r?.freeCashFlow !== null && r?.freeCashFlow !== undefined
                          ? Number((r.freeCashFlow / 1e12).toFixed(2))
                          : null;
                      }),
                      color: '#22D3EE',
                    },
                  ]}
                  valueSuffix=" T"
                  height={240}
                  exportFilename={`WealthTerminal_${detail.asset.symbol}_Financials`}
                />
              </div>
            </Panel>
          </div>

          {fundamentalNarrativeReport && (
            <FundamentalNarrativePanel report={fundamentalNarrativeReport} />
          )}
        </div>
      )}

      {activeTab === 'VALUATION' && (
        <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel>
            <SectionHeader
              title="Ringkasan Valuasi DCF (5 Tahun + Terminal Value)"
              meta={['Asumsi Dasar: WACC 10.5% · Growth 8.0% · Terminal 4.0%']}
              actions={
                <Link
                  to={`/valuation?symbol=${detail.asset.symbol}`}
                  className="text-xs font-medium text-[var(--wt-blue)] hover:underline"
                >
                  Buka Lab Valuasi Penuh →
                </Link>
              }
            />
            <div className="divide-y divide-[#E2E7F0] dark:divide-[#232A3B] text-xs">
              {dcf.status === 'VALID' ? (
                <>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-[#475569] dark:text-[#8C95AA]">Nilai Intrinsik per Saham</span>
                    <span className="font-mono tabular-nums font-bold text-sm text-[var(--wt-blue)]">
                      {formatIDR(dcf.intrinsicValuePerShare)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-[#475569] dark:text-[#8C95AA]">Harga Pasar Saat Ini</span>
                    <span className="font-mono tabular-nums">{formatIDR(close)}</span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-[#475569] dark:text-[#8C95AA]">Margin of Safety</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        (dcf.marginOfSafetyPct ?? 0) >= 0
                          ? 'text-[#065F46] dark:text-[#1FD195]'
                          : 'text-[#B91C1C] dark:text-[#F05A66]'
                      }`}
                    >
                      {formatPct(dcf.marginOfSafetyPct)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="p-4 text-[var(--wt-warning)]">{dcf.reason}</div>
              )}
            </div>
          </Panel>

          <Panel>
            <SectionHeader title="Ringkasan Dividend Discount Model (Gordon Growth)" meta={['Asumsi Ke 11.0% · g 5.0%']} />
            <div className="divide-y divide-[#E2E7F0] dark:divide-[#232A3B] text-xs">
              {ddm.status === 'VALID' ? (
                <>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-[#475569] dark:text-[#8C95AA]">Dividen Terakhir (DPS)</span>
                    <span className="font-mono tabular-nums">{formatIDR(latestDiv)}</span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-[#475569] dark:text-[#8C95AA]">Nilai Wajar DDM</span>
                    <span className="font-mono tabular-nums font-bold text-sm text-[var(--wt-blue)]">
                      {formatIDR(ddm.fairValue)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-[#475569] dark:text-[#8C95AA]">Potensi Upside / Downside</span>
                    <span
                      className={`font-mono tabular-nums font-semibold ${
                        (ddm.upsidePct ?? 0) >= 0
                          ? 'text-[#065F46] dark:text-[#1FD195]'
                          : 'text-[#B91C1C] dark:text-[#F05A66]'
                      }`}
                    >
                      {formatPct(ddm.upsidePct)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="p-4 text-[#475569] dark:text-[#8C95AA]">{ddm.reason}</div>
              )}
            </div>
          </Panel>
        </div>

        {dcf.status === 'VALID' && (
          <Panel>
            <SectionHeader title={`Jembatan Valuasi DCF Enterprise → Equity (${detail.asset.symbol})`} />
            <div className="p-3">
              <FinancialWaterfall
                steps={buildDcfValuationBridge({
                  pvStage1: dcf.pvProjectedCashflows ?? 0,
                  pvTerminal: dcf.pvTerminalValue ?? 0,
                  cashAndEquivalents: cashItem,
                  totalDebt: debtItem,
                })}
                height={265}
                exportFilename={`WealthTerminal_${detail.asset.symbol}_DCF_Bridge`}
              />
            </div>
          </Panel>
        )}

        {fundamentalNarrativeReport && (
          <FundamentalNarrativePanel report={fundamentalNarrativeReport} />
        )}
        </div>
      )}

      {activeTab === 'NARRATIVE' && fundamentalNarrativeReport && (
        <FundamentalNarrativePanel report={fundamentalNarrativeReport} />
      )}

      {activeTab === 'DIVIDENDS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel>
            <SectionHeader title="Riwayat Dividen Tunai BEI" />
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="wt-table-head">
                    <th className="text-left px-4 py-2 font-medium">Tahun Buku</th>
                    <th className="text-left px-3 py-2 font-medium">Tipe</th>
                    <th className="text-left px-3 py-2 font-medium">Ex-Date</th>
                    <th className="text-right px-4 py-2 font-medium">DPS (IDR)</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.dividends.map((d) => (
                    <tr key={d.id} className="wt-table-row">
                      <td className="px-4 py-2.5 font-mono tabular-nums">{d.fiscalYear}</td>
                      <td className="px-3 py-2.5">{d.dividendType}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">{d.exDate}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums font-medium">{formatIDR(d.dps)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel>
            <SectionHeader title="Riwayat Aksi Korporasi" />
            <div className="divide-y divide-[#E2E7F0] dark:divide-[#232A3B] text-xs">
              {detail.corporateActions.length === 0 ? (
                <div className="p-4 text-[#475569] dark:text-[#8C95AA]">
                  Tidak ada catatan aksi korporasi non-dividen dalam arsip.
                </div>
              ) : (
                detail.corporateActions.map((ca) => (
                  <div key={ca.id} className="px-4 py-3">
                    <div className="flex justify-between font-mono text-[11px] text-[var(--wt-blue)]">
                      <span>{ca.actionType}</span>
                      <span>{ca.effectiveDate}</span>
                    </div>
                    <div className="mt-1 text-[#0F172A] dark:text-[#F1F5F9]">{ca.description}</div>
                  </div>
                ))
              )}
            </div>
          </Panel>
        </div>
      )}

      {activeTab === 'NOTES' && (
        <Panel>
          <SectionHeader
            title={`Tesis & Catatan Riset untuk ${detail.asset.symbol}`}
            actions={
              <Link to="/journal" className="text-xs font-medium text-[var(--wt-blue)] hover:underline">
                Kelola di Jurnal Investasi →
              </Link>
            }
          />
          {symTheses.length === 0 && symNotes.length === 0 ? (
            <EmptyState
              title="Belum Ada Catatan"
              description={`Belum ada tesis atau catatan riset tertaut untuk ${detail.asset.symbol}.`}
            />
          ) : (
            <div className="divide-y divide-[#E2E7F0] dark:divide-[#232A3B] text-xs">
              {symTheses.map((t) => (
                <div key={t.id} className="px-4 py-3">
                  <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{t.title}</div>
                  <div className="text-[11px] text-[#475569] dark:text-[#8C95AA] mt-0.5 font-mono">
                    Keyakinan: {t.conviction} · Horizon: {t.horizon} · Target: {formatIDR(t.targetPrice)}
                  </div>
                  <p className="mt-1.5 leading-relaxed">{t.entryRationale}</p>
                </div>
              ))}
              {symNotes.map((n) => (
                <div key={n.id} className="px-4 py-3">
                  <div className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{n.title}</div>
                  <div className="text-[11px] text-[#475569] dark:text-[#8C95AA] font-mono mt-0.5">{n.category}</div>
                  <p className="mt-1.5 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      <TransactionModal open={txOpen} onClose={() => setTxOpen(false)} defaultSymbol={detail.asset.symbol} />
      <BeiFinancialAutoImporter
        symbol={detail.asset.symbol}
        asModal
        isOpen={beiImporterOpen}
        onClose={() => setBeiImporterOpen(false)}
        onImported={() => void loadStockDetail(detail.asset.symbol)}
      />
    </div>
  );
}
