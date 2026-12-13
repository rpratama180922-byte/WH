import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { RefreshCw, Radar, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useTerminal } from '../context/TerminalContext.tsx';
import { useQuantLab } from '../context/QuantLabContext.tsx';
import { useModuleInsightOverride } from '../context/ModuleInsightContext.tsx';
import {
  FinancialTable,
  MetricStrip,
  PageHeader,
  Panel,
  SectionHeader,
  SegmentedControl,
  StatusTextBadge,
  type FinancialColumn,
  type LWBar,
} from '../components/ui/TerminalPrimitives.tsx';
import { formatCompactIDR, formatIDR, formatPct } from '../lib/finance.ts';
import type {
  SavedSmartMoneyReportItem,
  SmartMoneyNewsItem,
  SmartMoneyOverviewResponse,
  SmartMoneyRankMode,
  SmartMoneySectorRow,
  SmartMoneyStockAnalysis,
  SmartMoneyUniverseRow,
  StructuredResearchReport,
} from '../components/smartmoney/smartMoneyTypes.ts';
import { SmartMoneyStock360Tab } from '../components/smartmoney/SmartMoneyStock360Tab.tsx';
import { SmartMoneyBrokerL2Tab } from '../components/smartmoney/SmartMoneyBrokerL2Tab.tsx';
import { SmartMoneyNewsEventTab } from '../components/smartmoney/SmartMoneyNewsEventTab.tsx';
import { SmartMoneyResearchTab } from '../components/smartmoney/SmartMoneyResearchTab.tsx';
import { SemanticLegendBadge, SemanticLegendBar } from '../components/ui/SemanticLegend.tsx';
import { formatEnumLabel } from '../lib/displayLabels.ts';

type SmartMoneyTabId =
  | 'OVERVIEW'
  | 'MARKET_SECTOR'
  | 'BANDARMOLOGY_PROXY'
  | 'STOCK_360'
  | 'BROKER_L2'
  | 'NEWS_EVENT'
  | 'AI_RESEARCH';

const TAB_OPTIONS: Array<{ value: SmartMoneyTabId; label: string }> = [
  { value: 'OVERVIEW', label: 'Ringkasan & Peringkat' },
  { value: 'MARKET_SECTOR', label: 'Pasar & Sektor' },
  { value: 'BANDARMOLOGY_PROXY', label: 'Aliran Volume Institusional' },
  { value: 'STOCK_360', label: 'Analisis 360° & Aliran Order' },
  { value: 'BROKER_L2', label: 'Arus Broker & L2' },
  { value: 'NEWS_EVENT', label: 'Berita & Event Study' },
  { value: 'AI_RESEARCH', label: 'Riset AI 5 Level' },
];

const RANK_MODE_OPTIONS: Array<{ value: SmartMoneyRankMode; label: string }> = [
  { value: 'COMPOSITE', label: 'Komposit' },
  { value: 'ACCUMULATION_PROXY', label: 'Estimasi Akumulasi' },
  { value: 'VOLUME_ANOMALY', label: 'Anomali Volume' },
  { value: 'NEWS_CATALYST', label: 'Katalis Berita' },
  { value: 'RELATIVE_STRENGTH', label: 'Kekuatan Relatif IHSG' },
  { value: 'RISK_ADJUSTED', label: 'Sesuai Risiko' },
];

export function SmartMoneyLabPage() {
  const { symbol: routeSymbol } = useParams<{ symbol?: string }>();
  const navigate = useNavigate();
  const { stocks, apiFetch, notify } = useTerminal();
  const { setActiveSymbol } = useQuantLab();

  const [activeTab, setActiveTab] = useState<SmartMoneyTabId>(routeSymbol ? 'STOCK_360' : 'OVERVIEW');
  const [rankMode, setRankMode] = useState<SmartMoneyRankMode>('COMPOSITE');
  const [selectedSymbol, setSelectedSymbol] = useState<string>(
    routeSymbol ? routeSymbol.toUpperCase() : 'BBCA'
  );

  const [overview, setOverview] = useState<SmartMoneyOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [stockAnalysis, setStockAnalysis] = useState<SmartMoneyStockAnalysis | null>(null);
  const [loadingStock, setLoadingStock] = useState(false);
  const [priceBars, setPriceBars] = useState<LWBar[]>([]);

  const [researchReport, setResearchReport] = useState<StructuredResearchReport | null>(null);
  const [savedReports, setSavedReports] = useState<SavedSmartMoneyReportItem[]>([]);
  const [generatingReport, setGeneratingReport] = useState(false);

  const liveSmartMoneyInsight = useMemo(() => {
    if (!overview && !stockAnalysis) return null;
    const topLead = overview?.rankings?.[0];
    const totalScanned = overview?.rankings?.length ?? stocks.length;
    const regime = overview?.marketRegime?.currentRegime ?? 'Transisi';
    const fusion = stockAnalysis?.signalFusion;
    const brkAvail = Boolean(stockAnalysis?.brokerFlow?.isAvailable);
    const l2Avail = Boolean(stockAnalysis?.orderFlowL2?.isAvailable);

    if (activeTab !== 'OVERVIEW' && stockAnalysis && fusion) {
      const score = fusion.compositeScore ?? 0;
      const tone = score >= 62 ? 'positive' : score <= 42 ? 'negative' : 'warning';
      return {
        verdictBadge: formatEnumLabel(fusion.direction),
        tone: tone as 'positive' | 'negative' | 'warning',
        headline: `${selectedSymbol}: Skor Fusi ${score.toFixed(1)}/100 · Kesepakatan Sinyal ${fusion.signalAgreementPct?.toFixed(0) ?? '—'}% · Rezim IHSG ${regime}`,
        summary: `RVOL(20) ${stockAnalysis.volumeAnalytics?.rvol20?.toFixed(2) ?? '—'}x · Estimasi Aliran Volume ${stockAnalysis.bandarmologyProxy?.proxyScore?.toFixed(1) ?? '—'} · Broker Summary ${brkAvail ? 'Aktif' : 'Belum Diimpor'} · Order Book L2 ${l2Avail ? 'Aktif' : 'Belum Diimpor'}.`,
        actionPoints: [
          brkAvail || l2Avail
            ? `Fusi sinyal ${selectedSymbol} sudah menggabungkan data Broker/L2 aktif — cek konsistensi Top-3 Net Flow dan OBI.`
            : `Buka tab "Arus Broker & L2" untuk mengimpor CSV riil atau klik Paket Uji 1-Klik agar simulasi fusi Broker & L2 aktif.`,
          `Konfirmasi valuasi dan risiko likuiditas Amihud sebelum eksekusi ukuran lot besar pada ${selectedSymbol}.`,
        ],
      };
    }

    return {
      verdictBadge: `${totalScanned} Emiten Dipindai`,
      tone: 'info' as const,
      headline: topLead
        ? `Peringkat #1 (${RANK_MODE_OPTIONS.find((o) => o.value === rankMode)?.label ?? 'Komposit'}): ${topLead.symbol} (Skor ${topLead.compositeScore.toFixed(1)} · RVOL ${topLead.rvol20?.toFixed(2) ?? '—'}x)`
        : `Pemindai Smart Money Aktif pada ${totalScanned} Emiten BEI`,
      summary: `Rezim IHSG saat ini: ${regime}. Seluruh ${totalScanned} emiten BEI telah dihitung skor volume anomali, aliran OHLCV, kekuatan relatif, dan likuiditasnya.`,
      actionPoints: [
        `Klik baris emiten teratas di tabel untuk membuka inspeksi 360° dan grafik volume-harga.`,
        `Gunakan tab "Arus Broker & L2" (Paket Uji 1-Klik) dan "Berita & Event Study" untuk menguji sensitivitas katalis pada emiten pilihan.`,
      ],
    };
  }, [overview, stockAnalysis, activeTab, selectedSymbol, rankMode, stocks.length]);

  useModuleInsightOverride(
    liveSmartMoneyInsight,
    `${activeTab}|${selectedSymbol}|${rankMode}|${overview?.rankings?.length ?? 0}|${stockAnalysis?.signalFusion?.compositeScore ?? 'n'}|${stockAnalysis?.brokerFlow?.isAvailable ? 1 : 0}`
  );

  useEffect(() => {
    if (routeSymbol) {
      setSelectedSymbol(routeSymbol.toUpperCase());
      setActiveTab('STOCK_360');
    }
  }, [routeSymbol]);

  const availableSymbols = useMemo(() => {
    if (overview?.rankings?.length) {
      return overview.rankings.map((r) => ({ symbol: r.symbol, name: r.name }));
    }
    return stocks.map((s) => ({ symbol: s.symbol, name: s.name }));
  }, [overview, stocks]);

  const loadOverview = useCallback(async (mode: SmartMoneyRankMode) => {
    setLoadingOverview(true);
    try {
      const data = await apiFetch<SmartMoneyOverviewResponse>(
        `/api/smart-money/overview?mode=${encodeURIComponent(mode)}`
      );
      setOverview(data);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal memuat pemindai Smart Money.');
    } finally {
      setLoadingOverview(false);
    }
  }, [apiFetch, notify]);

  const loadStockDetail = useCallback(async (sym: string) => {
    if (!sym) return;
    setLoadingStock(true);
    try {
      const [smRes, mktRes] = await Promise.all([
        apiFetch<SmartMoneyStockAnalysis>(`/api/smart-money/stocks/${encodeURIComponent(sym)}`),
        apiFetch<{ prices?: LWBar[] }>(`/api/market/stocks/${encodeURIComponent(sym)}`).catch(() => ({ prices: [] })),
      ]);
      setStockAnalysis(smRes);
      setPriceBars(Array.isArray(mktRes?.prices) ? mktRes.prices : []);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : `Gagal memuat analisis 360° untuk ${sym}.`);
    } finally {
      setLoadingStock(false);
    }
  }, [apiFetch, notify]);

  const loadSavedReports = useCallback(async () => {
    try {
      const res = await apiFetch<{ reports: SavedSmartMoneyReportItem[] }>('/api/smart-money/reports');
      setSavedReports(res.reports ?? []);
    } catch {
      // non-fatal
    }
  }, [apiFetch]);

  useEffect(() => {
    void loadOverview(rankMode);
  }, [rankMode, loadOverview]);

  useEffect(() => {
    void loadStockDetail(selectedSymbol);
  }, [selectedSymbol, loadStockDetail]);

  useEffect(() => {
    void loadSavedReports();
  }, [loadSavedReports]);

  const handleRowOpenStock = (sym: string) => {
    setSelectedSymbol(sym);
    setActiveTab('STOCK_360');
  };

  const handleImportBrokerCsv = async (sym: string, csv: string) => {
    try {
      const res = await apiFetch<{ message: string }>('/api/smart-money/broker-flow/import', {
        method: 'POST',
        body: JSON.stringify({ symbol: sym, csv }),
      });
      notify('success', res.message || `Broker flow ${sym} berhasil diimpor.`);
      await Promise.all([loadStockDetail(sym), loadOverview(rankMode)]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengimpor CSV Broker Flow.');
    }
  };

  const handleClearBrokerFlow = async (sym: string) => {
    try {
      await apiFetch(`/api/smart-money/broker-flow/${encodeURIComponent(sym)}`, { method: 'DELETE' });
      notify('info', `Data Broker Flow riil untuk ${sym} dihapus (status kembali belum diimpor).`);
      await Promise.all([loadStockDetail(sym), loadOverview(rankMode)]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus Broker Flow.');
    }
  };

  const handleImportOrderFlowCsv = async (sym: string, csv: string) => {
    try {
      const res = await apiFetch<{ message: string }>('/api/smart-money/order-flow/import', {
        method: 'POST',
        body: JSON.stringify({ symbol: sym, csv }),
      });
      notify('success', res.message || `Order Book L2 ${sym} berhasil diimpor.`);
      await Promise.all([loadStockDetail(sym), loadOverview(rankMode)]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal mengimpor CSV Order Book L2.');
    }
  };

  const handleClearOrderFlow = async (sym: string) => {
    try {
      await apiFetch(`/api/smart-money/order-flow/${encodeURIComponent(sym)}`, { method: 'DELETE' });
      notify('info', `Snapshot L2 untuk ${sym} dihapus (status kembali belum diimpor).`);
      await Promise.all([loadStockDetail(sym), loadOverview(rankMode)]);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menghapus data L2.');
    }
  };

  const handleAnalyzeCustomNews = async (payload: {
    title: string;
    snippet: string;
    sourceName: string;
    eventStudySymbol: string;
  }) => {
    const res = await apiFetch<{ analysis: SmartMoneyNewsItem; eventStudy: SmartMoneyStockAnalysis['eventStudy'] | null }>(
      '/api/smart-money/news/analyze',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    notify('success', `Katalis diklasifikasikan (${res.analysis.polarity}, Impact ${res.analysis.impactScore.toFixed(1)}).`);
    await Promise.all([loadStockDetail(selectedSymbol), loadOverview(rankMode)]);
    return res;
  };

  const handleGenerateReport = async (sym: string, userFocus?: string) => {
    setGeneratingReport(true);
    try {
      const res = await apiFetch<{ id: string | null; report: StructuredResearchReport }>(
        '/api/smart-money/research-report',
        {
          method: 'POST',
          body: JSON.stringify({ symbol: sym, userFocus }),
        }
      );
      setResearchReport(res.report);
      notify('success', `Laporan 5-Level (22 Bagian) ${sym} selesai disusun.`);
      void loadSavedReports();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Gagal menyusun laporan riset 5-Level.');
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleCreateAlert = async (payload: {
    symbol: string;
    conditionType: 'PRICE_ABOVE' | 'PRICE_BELOW' | 'RVOL_ABOVE' | 'PROXY_ACCUM_SCORE';
    thresholdValue: number;
  }) => {
    const res = await apiFetch<{ message: string }>('/api/smart-money/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    notify('success', res.message || `Alert untuk ${payload.symbol} diaktifkan.`);
  };

  const rankingColumns: FinancialColumn<SmartMoneyUniverseRow>[] = [
    {
      key: 'symbol',
      label: 'Emiten',
      sticky: true,
      sortValue: (r) => r.symbol,
      render: (r) => (
        <div className="min-w-[110px]">
          <div className="font-mono font-semibold text-[var(--wt-blue)]">{r.symbol}</div>
          <div className="text-[10px] text-[var(--wt-muted)] truncate max-w-[140px]">{r.sector}</div>
        </div>
      ),
    },
    {
      key: 'close',
      label: 'Harga & 1D',
      align: 'right',
      sortValue: (r) => r.change1dPct,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <div>{formatIDR(r.close)}</div>
          <div className={`text-[10.5px] ${r.change1dPct >= 0 ? 'text-[#166534] dark:text-[#22C55E]' : 'text-[#B91C1C] dark:text-[#F87171]'}`}>
            {formatPct(r.change1dPct)}
          </div>
        </div>
      ),
    },
    {
      key: 'rvol20',
      label: 'RVOL(20) / Anomali',
      align: 'right',
      sortValue: (r) => r.rvol20,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <div className="font-semibold">{r.rvol20 !== null ? `${r.rvol20.toFixed(2)}x` : '—'}</div>
          <div className="text-[10px] text-[var(--wt-muted)]">
            {r.anomalyClass} {r.volumeZScore20 !== null ? `· Z ${r.volumeZScore20.toFixed(1)}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'proxyScore',
      label: 'Estimasi Akumulasi',
      align: 'right',
      sortValue: (r) => r.proxyScore,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <div className={`font-semibold ${(r.proxyScore ?? 0) >= 20 ? 'text-[var(--wt-positive)]' : (r.proxyScore ?? 0) <= -20 ? 'text-[var(--wt-negative)]' : 'text-[var(--wt-legend-assumption)]'}`}>
            {r.proxyScore !== null ? r.proxyScore.toFixed(1) : '—'}
          </div>
          <div className="text-[10px] text-[var(--wt-muted)]">{formatEnumLabel(r.proxyClassification)}</div>
        </div>
      ),
    },
    {
      key: 'brokerFlowStatus',
      label: 'Arus Broker & L2',
      sortValue: (r) => r.brokerFlowStatus,
      render: (r) => (
        <SemanticLegendBadge
          type={r.brokerFlowStatus === 'AVAILABLE' ? 'live' : 'benchmark'}
          label={r.brokerFlowStatus === 'AVAILABLE' ? 'Broker Riil' : 'Belum Diimpor'}
          compact
        />
      ),
    },
    {
      key: 'rs20dPct',
      label: 'Kekuatan Relatif 20H',
      align: 'right',
      sortValue: (r) => r.rs20dPct,
      render: (r) => (
        <span className={`font-mono tabular-nums ${(r.rs20dPct ?? 0) >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>
          {formatPct(r.rs20dPct)}
        </span>
      ),
    },
    {
      key: 'compositeScore',
      label: 'Skor Komposit',
      align: 'right',
      sortValue: (r) => r.compositeScore,
      render: (r) => (
        <div className="font-mono tabular-nums">
          <span className={`font-bold ${r.compositeScore >= 18 ? 'text-[var(--wt-positive)]' : r.compositeScore <= -18 ? 'text-[var(--wt-negative)]' : 'text-[var(--wt-text)]'}`}>
            {r.compositeScore > 0 ? '+' : ''}{r.compositeScore.toFixed(1)}
          </span>
          <div className="text-[10px] text-[var(--wt-muted)]">
            {formatEnumLabel(r.direction)} · {formatEnumLabel(r.confidenceLevel)}
          </div>
        </div>
      ),
    },
    {
      key: 'probPositive5DPct',
      label: 'Peluang 5 Hari',
      align: 'right',
      sortValue: (r) => r.probPositive5DPct,
      render: (r) => (
        <span className="font-mono tabular-nums text-[11px]">
          {r.probPositive5DPct !== null ? `${r.probPositive5DPct.toFixed(1)}%` : '—'}
        </span>
      ),
    },
    {
      key: 'gates',
      label: 'Gerbang Risiko',
      sortValue: (r) => (r.isBlockedByRiskGate ? 1 : 0),
      render: (r) =>
        r.isBlockedByRiskGate ? (
          <StatusTextBadge label="Tertahan" tone="negative" />
        ) : (
          <StatusTextBadge label="Lolos" tone="positive" />
        ),
    },
  ];

  const proxyColumns: FinancialColumn<SmartMoneyUniverseRow>[] = [
    {
      key: 'symbol',
      label: 'Emiten',
      sticky: true,
      sortValue: (r) => r.symbol,
      render: (r) => (
        <div>
          <div className="font-mono font-semibold text-[var(--wt-blue)]">{r.symbol}</div>
          <div className="text-[10px] text-[var(--wt-muted)] truncate max-w-[130px]">{r.name}</div>
        </div>
      ),
    },
    {
      key: 'proxyScore',
      label: 'Skor Estimasi Volume',
      align: 'right',
      sortValue: (r) => r.proxyScore,
      render: (r) => (
        <span className={`font-mono tabular-nums font-semibold ${(r.proxyScore ?? 0) >= 20 ? 'text-[var(--wt-positive)]' : (r.proxyScore ?? 0) <= -20 ? 'text-[var(--wt-negative)]' : 'text-[var(--wt-legend-assumption)]'}`}>
          {r.proxyScore !== null ? r.proxyScore.toFixed(1) : '—'}
        </span>
      ),
    },
    {
      key: 'proxyClassification',
      label: 'Klasifikasi Aliran',
      sortValue: (r) => r.proxyClassification,
      render: (r) => (
        <SemanticLegendBadge
          type={(r.proxyScore ?? 0) <= -20 ? 'risk' : 'assumption'}
          label={formatEnumLabel(r.proxyClassification)}
          compact
        />
      ),
    },
    {
      key: 'clv',
      label: 'CLV (1H)',
      align: 'right',
      sortValue: (r) => r.clv,
      render: (r) => (
        <span className="font-mono tabular-nums">{r.clv !== null ? r.clv.toFixed(3) : '—'}</span>
      ),
    },
    {
      key: 'vwapSignal',
      label: 'Sinyal VWAP 20',
      sortValue: (r) => r.vwapSignal,
      render: (r) => (
        <span className="text-[11px]">{formatEnumLabel(r.vwapSignal)}</span>
      ),
    },
    {
      key: 'divergencePattern',
      label: 'Divergensi 10H',
      sortValue: (r) => r.divergencePattern ?? '',
      render: (r) => (
        <span className="text-[11px]">{formatEnumLabel(r.divergencePattern ?? 'Normal')}</span>
      ),
    },
    {
      key: 'absorptionDetected',
      label: 'Absorpsi',
      sortValue: (r) => (r.absorptionDetected ? 1 : 0),
      render: (r) =>
        r.absorptionDetected ? (
          <SemanticLegendBadge type="quant" label="Absorpsi Terdeteksi" compact />
        ) : (
          <span className="text-[11px] text-[var(--wt-muted)]">Tidak</span>
        ),
    },
  ];

  const sectorColumns: FinancialColumn<SmartMoneySectorRow>[] = [
    {
      key: 'sector',
      label: 'Sektor IDX-IC',
      sticky: true,
      sortValue: (r) => r.sector,
      render: (r) => <span className="font-medium text-[var(--wt-text)]">{r.sector}</span>,
    },
    {
      key: 'stockCount',
      label: 'Emiten',
      align: 'right',
      sortValue: (r) => r.stockCount,
      render: (r) => <span className="font-mono tabular-nums">{r.stockCount}</span>,
    },
    {
      key: 'avgCompositeScore',
      label: 'Rerata Komposit',
      align: 'right',
      sortValue: (r) => r.avgCompositeScore,
      render: (r) => (
        <span className={`font-mono tabular-nums font-semibold ${r.avgCompositeScore >= 10 ? 'text-[var(--wt-positive)]' : r.avgCompositeScore <= -10 ? 'text-[var(--wt-negative)]' : ''}`}>
          {r.avgCompositeScore > 0 ? '+' : ''}{r.avgCompositeScore.toFixed(1)}
        </span>
      ),
    },
    {
      key: 'avgProxyScore',
      label: 'Rerata Estimasi Volume',
      align: 'right',
      sortValue: (r) => r.avgProxyScore,
      render: (r) => <span className="font-mono tabular-nums">{r.avgProxyScore.toFixed(1)}</span>,
    },
    {
      key: 'avgRs20dPct',
      label: 'Rerata RS 20H',
      align: 'right',
      sortValue: (r) => r.avgRs20dPct,
      render: (r) => (
        <span className={`font-mono tabular-nums ${r.avgRs20dPct >= 0 ? 'text-[var(--wt-positive)]' : 'text-[var(--wt-negative)]'}`}>
          {formatPct(r.avgRs20dPct)}
        </span>
      ),
    },
    {
      key: 'avgRvol20',
      label: 'Rerata RVOL 20',
      align: 'right',
      sortValue: (r) => r.avgRvol20,
      render: (r) => <span className="font-mono tabular-nums">{r.avgRvol20.toFixed(2)}x</span>,
    },
    {
      key: 'unusualVolumeCount',
      label: 'Anomali Volume',
      align: 'right',
      sortValue: (r) => r.unusualVolumeCount,
      render: (r) => <span className="font-mono tabular-nums">{r.unusualVolumeCount}</span>,
    },
  ];

  const avail = overview?.dataAvailabilitySummary;

  return (
    <div className="space-y-3 min-w-0">
      <PageHeader
        title="Smart Money & Catalyst Intelligence Lab"
        subtitle="Audit aliran volume BEI, estimasi akumulasi berbasis OHLCV, integritas Broker Flow dan L2, Event Study katalis berita, serta Riset Strategis 5 Level."
        meta={[
          `Universe: ${overview?.universeCount ?? stocks.length} emiten BEI`,
          `Rezim: ${formatEnumLabel(overview?.marketRegime.currentRegime, 'Memuat...')}`,
          `Emiten Fokus: ${selectedSymbol}`,
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                void loadOverview(rankMode);
                void loadStockDetail(selectedSymbol);
              }}
              disabled={loadingOverview || loadingStock}
              className="wt-btn-secondary !h-8 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${(loadingOverview || loadingStock) ? 'animate-spin' : ''}`} />
              <span>Segarkan Lab</span>
            </button>
          </div>
        }
      />

      <SemanticLegendBar
        contextLabel="Legenda Smart Money Lab"
        items={[
          { type: 'live', label: 'Harga & Volume BEI Aktual', note: 'Diambil dari perdagangan harian BEI serta arsip broker KSEI/L2 yang diimpor pengguna.' },
          { type: 'assumption', label: 'Estimasi Aliran OHLCV', note: 'Skor akumulasi dan distribusi diestimasi secara matematis dari pola harga dan volume harian.' },
          { type: 'quant', label: 'Indikator Divergensi & Absorpsi', note: 'Sinyal OBV, CMF, MFI, VWAP, dan deteksi absorpsi likuiditas.' },
          { type: 'ai', label: 'Riset Strategis AI', note: 'Sintesis 5 level yang sepenuhnya bersandar pada data terverifikasi.' },
        ]}
      />

      {/* Clean Data Availability Strip */}
      <Panel className="wt-panel-pad">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-[11px]">
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50">
            <span className="text-[var(--wt-muted)]">Umpan OHLCV</span>
            <SemanticLegendBadge type="live" label={avail ? `${avail.ohlcvAvailableCount} Emiten` : 'Memuat'} compact />
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50">
            <span className="text-[var(--wt-muted)]">Aliran Volume</span>
            <SemanticLegendBadge type="assumption" label="Estimasi OHLCV" compact />
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50">
            <span className="text-[var(--wt-muted)]">Broker KSEI</span>
            <SemanticLegendBadge
              type={(avail?.realBrokerFlowCount ?? 0) > 0 ? 'live' : 'benchmark'}
              label={(avail?.realBrokerFlowCount ?? 0) > 0 ? `${avail?.realBrokerFlowCount} Terimpor` : 'Belum Diimpor'}
              compact
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50">
            <span className="text-[var(--wt-muted)]">Order Book L2</span>
            <SemanticLegendBadge
              type={(avail?.realOrderBookL2Count ?? 0) > 0 ? 'live' : 'benchmark'}
              label={(avail?.realOrderBookL2Count ?? 0) > 0 ? `${avail?.realOrderBookL2Count} Terimpor` : 'Belum Diimpor'}
              compact
            />
          </div>
          <div className="col-span-2 sm:col-span-1 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-[var(--wt-border)] bg-[var(--wt-elevated)]/50">
            <span className="text-[var(--wt-muted)]">Berita Katalis</span>
            <span className="font-semibold tabular-nums text-[var(--wt-text)]">
              {overview ? `${overview.newsCatalog.length} Item` : '—'}
            </span>
          </div>
        </div>
      </Panel>

      {/* Main 7-Tab Navigation */}
      <div className="w-full min-w-0">
        <SegmentedControl
          value={activeTab}
          onChange={setActiveTab}
          options={TAB_OPTIONS}
          ariaLabel="Tab modul Smart Money & Catalyst Intelligence Lab"
        />
      </div>

      {/* TAB 1: OVERVIEW & RANKING */}
      {activeTab === 'OVERVIEW' && (
        <div className="space-y-3 min-w-0">
          <Panel className="wt-panel-pad">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--wt-text)]">
                <Radar className="w-4 h-4 text-[var(--wt-blue)] shrink-0" />
                <span>Mode Pemeringkatan Universe BEI (Klik baris emiten untuk membuka Stock 360°)</span>
              </div>
              <div className="overflow-x-auto max-w-full pb-0.5">
                <SegmentedControl
                  value={rankMode}
                  onChange={setRankMode}
                  options={RANK_MODE_OPTIONS}
                  ariaLabel="Pilih mode ranking Smart Money"
                />
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <SectionHeader
              title={`Peringkat Smart Money & Catalyst — Mode ${RANK_MODE_OPTIONS.find((o) => o.value === rankMode)?.label ?? formatEnumLabel(rankMode)}`}
              meta={[`Rezim IHSG: ${overview?.marketRegime.currentRegime ?? '—'}`, 'Klik baris untuk inspeksi 360°']}
            />
            <FinancialTable
              rows={overview?.rankings ?? []}
              columns={rankingColumns}
              rowKey={(r) => r.symbol}
              onRowClick={(r) => handleRowOpenStock(r.symbol)}
              searchPlaceholder="Cari ticker atau sektor (contoh: BBCA, Energi)..."
              exportFileName={`WealthRio_SmartMoney_${rankMode}`}
              maxHeightClass="max-h-[520px]"
            />
          </Panel>
        </div>
      )}

      {/* TAB 2: MARKET & SEKTOR */}
      {activeTab === 'MARKET_SECTOR' && (
        <div className="space-y-3 min-w-0">
          <MetricStrip
            columns={4}
            items={[
              {
                label: 'Rezim IHSG Saat Ini',
                value: overview?.marketRegime.currentRegime ?? '—',
                subValue: `Confidence: ${overview?.marketRegime.confidencePct?.toFixed(1) ?? '—'}%`,
                tone: 'neutral',
              },
              {
                label: 'HMM Calm vs Stress',
                value: `${overview?.marketRegime.hmmCalmProbPct?.toFixed(1) ?? '—'}% / ${overview?.marketRegime.hmmStressProbPct?.toFixed(1) ?? '—'}%`,
                subValue: 'Probabilitas stabilitas vs tekanan',
                tone: (overview?.marketRegime.hmmStressProbPct ?? 0) >= 50 ? 'warning' : 'positive',
              },
              {
                label: 'Emiten Estimasi Akumulasi ≥ 20',
                value: `${(overview?.rankings ?? []).filter((r) => (r.proxyScore ?? 0) >= 20).length}`,
                subValue: `Dari ${overview?.universeCount ?? 0} emiten BEI`,
                tone: 'positive',
              },
              {
                label: 'Lonjakan Volume Unusual/Extreme',
                value: `${(overview?.rankings ?? []).filter((r) => r.anomalyClass === 'Unusual' || r.anomalyClass === 'Extreme').length}`,
                subValue: 'RVOL >= 1.7x atau Z-Score >= 1.5',
                tone: 'warning',
              },
            ]}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-w-0">
            <Panel className="lg:col-span-6 overflow-hidden">
              <SectionHeader title="Skor Komposit Rata-Rata per Sektor IDX-IC" />
              <div className="p-3 h-[260px] min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(overview?.sectorIntelligence ?? []).slice(0, 10)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" horizontal={false} />
                    <XAxis type="number" domain={[-50, 50]} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <YAxis type="category" dataKey="sector" width={120} tick={{ fontSize: 10, fill: '#94A3B8' }} />
                    <Tooltip
                      formatter={(v) => [`${Number(v ?? 0).toFixed(1)}`, 'Avg Komposit']}
                      contentStyle={{ backgroundColor: '#0F172A', border: '1px solid #334155', borderRadius: 6, fontSize: 11, color: '#F1F5F9' }}
                    />
                    <ReferenceLine x={0} stroke="#64748B" />
                    <Bar dataKey="avgCompositeScore" radius={[2, 2, 2, 2]} barSize={15}>
                      {(overview?.sectorIntelligence ?? []).slice(0, 10).map((sec, idx) => (
                        <Cell
                          key={idx}
                          fill={sec.avgCompositeScore >= 10 ? '#16A34A' : sec.avgCompositeScore <= -10 ? '#EF4444' : '#3B82F6'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel className="lg:col-span-6 overflow-hidden">
              <SectionHeader title="Kesesuaian Strategi Terhadap Rezim Pasar" />
              <div className="wt-panel-pad space-y-3 text-xs">
                <div className="border border-[#16A34A]/30 bg-[#16A34A]/8 rounded p-2.5 space-y-1">
                  <div className="font-semibold text-[#166534] dark:text-[#22C55E] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Strategi yang Cocok pada Rezim Ini</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    {(overview?.marketRegime.suitableStrategies ?? ['Momentum selektif pada emiten berlikuiditas tinggi']).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="border border-[#EF4444]/30 bg-[#EF4444]/8 rounded p-2.5 space-y-1">
                  <div className="font-semibold text-[#B91C1C] dark:text-[#F87171] flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Strategi Berisiko Tinggi / Perlu Pembatasan</span>
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                    {(overview?.marketRegime.riskyStrategies ?? ['Breakout agresif pada saham illiquid atau volatilitas tinggi']).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </Panel>
          </div>

          <Panel className="overflow-hidden">
            <SectionHeader title="Tabel Intelijen Rotasi Sektor BEI" />
            <FinancialTable
              rows={overview?.sectorIntelligence ?? []}
              columns={sectorColumns}
              rowKey={(r) => r.sector}
              searchPlaceholder="Cari sektor..."
              initialSortKey="avgCompositeScore"
              initialSortDir="desc"
              maxHeightClass="max-h-[380px]"
            />
          </Panel>
        </div>
      )}

      {/* TAB 3: ALIRAN VOLUME INSTITUSIONAL */}
      {activeTab === 'BANDARMOLOGY_PROXY' && (
        <div className="space-y-3 min-w-0">
          <Panel className="wt-panel-pad text-xs text-[var(--wt-muted)] flex flex-wrap items-center gap-2">
            <SemanticLegendBadge type="assumption" label="Estimasi Model OHLCV" compact />
            <span>
              Seluruh metrik di bawah (OBV, ADL, CMF, MFI, EOM, VSA, CLV, Sinyal VWAP, Divergensi 6 Pola, dan Absorpsi) dihitung dari harga serta volume harian sebagai indikasi potensi akumulasi atau distribusi, bukan identitas kode broker KSEI tunggal.
            </span>
          </Panel>

          <Panel className="overflow-hidden">
            <SectionHeader
              title="Pemindai Aliran Volume Institusional & Divergensi Harga-Volume"
              meta={['Klik baris untuk membuka grafik & detail 360°']}
            />
            <FinancialTable
              rows={overview?.rankings ?? []}
              columns={proxyColumns}
              rowKey={(r) => r.symbol}
              onRowClick={(r) => handleRowOpenStock(r.symbol)}
              searchPlaceholder="Filter emiten atau pola divergensi..."
              initialSortKey="proxyScore"
              initialSortDir="desc"
              exportFileName="WealthRio_Aliran_Volume"
              maxHeightClass="max-h-[500px]"
            />
          </Panel>
        </div>
      )}

      {/* TAB 4: STOCK 360° & ORDER FLOW */}
      {activeTab === 'STOCK_360' && (
        <SmartMoneyStock360Tab
          symbol={selectedSymbol}
          availableSymbols={availableSymbols}
          onSelectSymbol={setSelectedSymbol}
          stockAnalysis={stockAnalysis}
          priceBars={priceBars}
          loading={loadingStock}
          onCreateAlert={handleCreateAlert}
          onNavigateBacktest={(sym) => {
            setActiveSymbol(sym);
            navigate('/quant-lab/backtesting');
          }}
          onNavigateBuilder={(sym) => {
            setActiveSymbol(sym);
            navigate('/quant-lab/strategy-builder');
          }}
        />
      )}

      {/* TAB 5: BROKER FLOW & L2 IMPORT */}
      {activeTab === 'BROKER_L2' && (
        <SmartMoneyBrokerL2Tab
          symbol={selectedSymbol}
          availableSymbols={availableSymbols}
          onSelectSymbol={setSelectedSymbol}
          stockAnalysis={stockAnalysis}
          onImportBrokerCsv={handleImportBrokerCsv}
          onClearBrokerFlow={handleClearBrokerFlow}
          onImportOrderFlowCsv={handleImportOrderFlowCsv}
          onClearOrderFlow={handleClearOrderFlow}
        />
      )}

      {/* TAB 6: NEWS & EVENT STUDY */}
      {activeTab === 'NEWS_EVENT' && (
        <SmartMoneyNewsEventTab
          symbol={selectedSymbol}
          availableSymbols={availableSymbols}
          onSelectSymbol={setSelectedSymbol}
          newsItems={overview?.newsCatalog ?? []}
          eventStudy={stockAnalysis?.eventStudy ?? null}
          onAnalyzeCustomNews={handleAnalyzeCustomNews}
        />
      )}

      {/* TAB 7: AI STRATEGIC RESEARCH (5-LEVEL / 22-SECTION / OPTION A-E) */}
      {activeTab === 'AI_RESEARCH' && (
        <SmartMoneyResearchTab
          symbol={selectedSymbol}
          availableSymbols={availableSymbols}
          onSelectSymbol={setSelectedSymbol}
          report={researchReport}
          savedReports={savedReports}
          generating={generatingReport}
          onGenerateReport={handleGenerateReport}
          onSelectSavedReport={(r) => setResearchReport(r)}
          onNotify={notify}
        />
      )}
    </div>
  );
}
